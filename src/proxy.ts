import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { editorMayOpen, staffApiRequirement, staffRole } from "@/lib/auth/roles";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const apiNeeds = pathname.startsWith("/api/") ? staffApiRequirement(pathname, request.method) : null;

  // Public API routes pass straight through without a session lookup.
  if (!isAdminPage && !apiNeeds) return NextResponse.next({ request });

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();
  const role = staffRole(user);

  if (apiNeeds) {
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const allowed = role === "admin" || (apiNeeds === "editor" && role === "editor");
    if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return supabaseResponse;
  }

  // Admin pages. Not staff (logged out, or a customer account): send home and
  // don't reveal the admin exists.
  if (!role) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Editors can only access blog routes + profile/settings
  if (role === "editor" && !editorMayOpen(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/blog";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

export const config = {
  matcher: ["/admin/:path*", "/api/:path*"],
};
