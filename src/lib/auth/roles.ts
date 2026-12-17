import type { User } from "@supabase/supabase-js";

/**
 * Staff roles live in app_metadata, which only the server (service role) can
 * write. user_metadata is editable by the user themselves through
 * supabase.auth.updateUser(), so it must never decide access.
 */
export type StaffRole = "admin" | "editor";

export function staffRole(user: Pick<User, "app_metadata"> | null | undefined): StaffRole | null {
  const role = user?.app_metadata?.role;
  return role === "admin" || role === "editor" ? role : null;
}

export function isAdmin(user: Pick<User, "app_metadata"> | null | undefined): boolean {
  return staffRole(user) === "admin";
}

export function isStaff(user: Pick<User, "app_metadata"> | null | undefined): boolean {
  return staffRole(user) !== null;
}

type Rule = { pattern: RegExp; methods?: string[]; editor?: boolean };

const WRITE = ["POST", "PUT", "PATCH", "DELETE"];

/**
 * API routes that only staff may call. Anything not listed here is public or
 * does its own per-user check (checkout, student course tools, comments...).
 * `editor: true` means blog editors may call it too; otherwise admin only.
 */
const STAFF_API_RULES: Rule[] = [
  { pattern: /^\/api\/admin(\/|$)/ },
  { pattern: /^\/api\/members(\/|$)/ },
  { pattern: /^\/api\/editors(\/|$)/ },
  { pattern: /^\/api\/clients(\/|$)/ },
  { pattern: /^\/api\/subscribers(\/|$)/ },
  { pattern: /^\/api\/email\/send-campaign$/ },
  { pattern: /^\/api\/email\/booking-confirm$/ },
  { pattern: /^\/api\/auth\/google-calendar$/ },
  { pattern: /^\/api\/upload$/, editor: true },
  { pattern: /^\/api\/blog(\/|$)/, methods: WRITE, editor: true },
  { pattern: /^\/api\/blog-categories(\/|$)/, methods: WRITE, editor: true },
  { pattern: /^\/api\/blog-post-categories(\/|$)/, methods: WRITE, editor: true },
  { pattern: /^\/api\/blog-comments\/[^/]+$/, methods: WRITE, editor: true },
  { pattern: /^\/api\/curated(\/|$)/, methods: WRITE },
  { pattern: /^\/api\/youtube(\/|$)/, methods: WRITE },
  { pattern: /^\/api\/products$/, methods: WRITE },
  { pattern: /^\/api\/products\/[0-9a-f-]{36}$/, methods: WRITE },
  { pattern: /^\/api\/product-categories(\/|$)/, methods: WRITE },
  { pattern: /^\/api\/course-categories(\/|$)/, methods: WRITE },
  { pattern: /^\/api\/course-tags(\/|$)/, methods: WRITE },
  { pattern: /^\/api\/courses$/, methods: WRITE },
  { pattern: /^\/api\/courses\/[^/]+$/, methods: WRITE },
  { pattern: /^\/api\/courses\/[^/]+\/(announcements|resources|quizzes)$/, methods: WRITE },
  { pattern: /^\/api\/booking-sessions(\/|$)/, methods: WRITE },
  { pattern: /^\/api\/booking-slots(\/|$)/ },
  { pattern: /^\/api\/booking-questions(\/|$)/, methods: WRITE },
  { pattern: /^\/api\/bookings\/admin$/ },
  { pattern: /^\/api\/bookings\/[^/]+\/remind$/ },
  { pattern: /^\/api\/bookings\/[0-9a-f-]{36}$/, methods: WRITE },
];

/** Returns which staff level an API call needs, or null if it is not a staff route. */
export function staffApiRequirement(pathname: string, method: string): "admin" | "editor" | null {
  for (const rule of STAFF_API_RULES) {
    if (!rule.pattern.test(pathname)) continue;
    if (rule.methods && !rule.methods.includes(method.toUpperCase())) continue;
    return rule.editor ? "editor" : "admin";
  }
  return null;
}

/** Admin pages a blog editor may open. */
export function editorMayOpen(pathname: string): boolean {
  return (
    pathname === "/admin/blog" ||
    pathname.startsWith("/admin/blog/") ||
    pathname === "/admin/profile" ||
    pathname === "/admin/settings"
  );
}
