"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAdminTheme } from "@/lib/admin-theme";

const mainNav = [
  { label: "Dashboard", href: "/admin", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /> },
  { label: "Blog", href: "/admin/blog", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /> },
  { label: "Products", href: "/admin/products", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /> },
  { label: "Orders", href: "/admin/orders", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M9 14l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /> },
  { label: "Booking", href: "/admin/booking", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /> },
  { label: "Courses", href: "/admin/courses", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" /> },
  { label: "Clients", href: "/admin/clients", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /> },
  { label: "Users", href: "/admin/users", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /> },
  { label: "Chats", href: "/admin/chats", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /> },
  { label: "Analytics", href: "/admin/analytics", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" /> },
  { label: "Reports", href: "/admin/reports", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /> },
];

const otherNav = [
  { label: "Community", href: "/admin/community", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" /> },
  { label: "Email", href: "/admin/email", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /> },
  { label: "YouTube", href: "/admin/youtube", icon: <><path strokeLinecap="round" strokeLinejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></> },
  { label: "Calculators", href: "/admin/calculators", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" /> },
];

export default function AdminSidebar({ userRole, userName, userEmail, userAvatar }: { userRole?: string; userName?: string; userEmail?: string; userAvatar?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();
  const { dark } = useAdminTheme();
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>(
    pathname.startsWith("/admin/blog") ? "/admin/blog"
    : pathname.startsWith("/admin/booking") ? "/admin/booking"
    : pathname.startsWith("/admin/products") ? "/admin/products"
    : pathname.startsWith("/admin/courses") ? "/admin/courses"
    : null
  );
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const isEditor = userRole === "editor";

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/auth");
  }

  function isActive(href: string) {
    return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
  }

  const allNav = [...mainNav, ...otherNav];
  const filtered = search ? allNav.filter((i) => i.label.toLowerCase().includes(search.toLowerCase())) : null;

  const bg = dark ? "bg-[#111318] border-white/5" : "bg-white border-gray-200";
  const searchBg = dark ? "bg-white/5 border-white/5 text-white/70 placeholder-white/20 focus:border-white/20" : "bg-gray-100 border-gray-200 text-gray-700 placeholder-gray-400 focus:border-gray-300";
  const sectionLabel = dark ? "text-white/20" : "text-gray-400";
  const divider = dark ? "border-white/5" : "border-gray-200";

  return (
    <aside className={`flex h-full flex-col border-r transition-all duration-300 ${bg} ${collapsed ? "w-14" : "w-64"}`}>
      {/* Header */}
      <div className={`flex h-14 items-center justify-between px-4 border-b ${divider}`}>
        {!collapsed && (
          <div className="flex items-center gap-2.5">
            <img src="/fwa-light.svg" alt="FWA" className="h-7 w-7" />
            <span className={`text-sm font-semibold truncate ${dark ? "text-white" : "text-gray-900"}`}>Finance with Anne</span>
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={`ml-auto rounded-md p-1.5 transition-colors ${dark ? "text-white/30 hover:text-white/70 hover:bg-white/5" : "text-gray-400 hover:text-gray-700 hover:bg-gray-100"}`}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d={collapsed ? "M13 5l7 7-7 7M5 5l7 7-7 7" : "M11 19l-7-7 7-7m8 14l-7-7 7-7"} />
          </svg>
        </button>
      </div>

      <div className="flex flex-col flex-1 overflow-y-auto py-3 px-2 gap-0.5">
        {/* Search */}
        {!collapsed && (
          <div className="relative mb-2 px-1">
            <svg className={`absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 ${dark ? "text-white/30" : "text-gray-400"}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`w-full rounded-lg border pl-8 pr-8 py-2 text-xs focus:outline-none transition-colors ${searchBg}`}
            />
            <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono ${dark ? "text-white/20" : "text-gray-400"}`}>⌘K</span>
          </div>
        )}

        {(filtered ?? mainNav)
          .filter(item => isEditor ? item.href === "/admin/blog" : true)
          .map((item) => !filtered || filtered.includes(item) ? (
          <div key={item.href}>
            {/* Blog gets a toggle instead of direct nav */}
            {item.href === "/admin/products" && !collapsed ? (
              <div>
                <button
                  onClick={() => setExpandedSection(expandedSection === "/admin/products" ? null : "/admin/products")}
                  className={`relative w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-all ${
                    isActive("/admin/products")
                      ? dark ? "text-white" : "text-brand"
                      : dark ? "text-white/40 hover:text-white/70 hover:bg-white/5" : "text-gray-400 hover:text-brand hover:bg-brand/5"
                  }`}
                >
                  {isActive("/admin/products") && (
                    <span className={`absolute inset-0 rounded-lg ${dark ? "bg-gradient-to-r from-blue-600/30 to-brand/40 border border-white/10" : "bg-gradient-to-r from-blue-100/80 to-brand/10 border border-brand/20"}`} />
                  )}
                  <span className={`relative shrink-0 ${isActive("/admin/products") ? dark ? "text-blue-400" : "text-brand" : ""}`}>
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">{item.icon}</svg>
                  </span>
                  <span className="relative text-xs font-medium flex-1 text-left">{item.label}</span>
                  <svg className={`relative h-3 w-3 transition-transform ${expandedSection === "/admin/products" ? "rotate-180" : ""} ${dark ? "text-white/20" : "text-gray-300"}`} fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {expandedSection === "/admin/products" && (
                  <div className={`ml-4 mt-0.5 mb-1 space-y-0.5 border-l pl-3 ${dark ? "border-white/5" : "border-gray-200"}`}>
                    {[
                      { label: "All Products", href: "/admin/products/all" },
                      { label: "Add New",      href: "/admin/products/new" },
                      { label: "Categories",   href: "/admin/products/categories" },
                    ].map((sub) => (
                      <Link key={sub.href} href={sub.href}
                        className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-xs transition-colors ${
                          pathname.startsWith(sub.href)
                            ? dark ? "text-white font-medium" : "text-brand font-medium"
                            : dark ? "text-white/30 hover:text-white/60" : "text-gray-400 hover:text-brand"
                        }`}
                      >
                        <span className={`h-1 w-1 rounded-full shrink-0 ${pathname.startsWith(sub.href) ? dark ? "bg-blue-400" : "bg-brand" : dark ? "bg-white/20" : "bg-gray-300"}`} />
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : item.href === "/admin/courses" && !collapsed ? (
              <div>
                <button
                  onClick={() => setExpandedSection(expandedSection === "/admin/courses" ? null : "/admin/courses")}
                  className={`relative w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-all ${
                    isActive("/admin/courses")
                      ? dark ? "text-white" : "text-brand"
                      : dark ? "text-white/40 hover:text-white/70 hover:bg-white/5" : "text-gray-400 hover:text-brand hover:bg-brand/5"
                  }`}
                >
                  {isActive("/admin/courses") && (
                    <span className={`absolute inset-0 rounded-lg ${dark ? "bg-gradient-to-r from-blue-600/30 to-brand/40 border border-white/10" : "bg-gradient-to-r from-blue-100/80 to-brand/10 border border-brand/20"}`} />
                  )}
                  <span className={`relative shrink-0 ${isActive("/admin/courses") ? dark ? "text-blue-400" : "text-brand" : ""}`}>
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">{item.icon}</svg>
                  </span>
                  <span className="relative text-xs font-medium flex-1 text-left">{item.label}</span>
                  <svg className={`relative h-3 w-3 transition-transform ${expandedSection === "/admin/courses" ? "rotate-180" : ""} ${dark ? "text-white/20" : "text-gray-300"}`} fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {expandedSection === "/admin/courses" && (
                  <div className={`ml-4 mt-0.5 mb-1 space-y-0.5 border-l pl-3 ${dark ? "border-white/5" : "border-gray-200"}`}>
                    {[
                      { label: "All Courses", href: "/admin/courses/all" },
                      { label: "Add New",     href: "/admin/courses/new" },
                      { label: "Categories",  href: "/admin/courses/categories" },
                      { label: "Tags",        href: "/admin/courses/tags" },
                      { label: "Students",    href: "/admin/courses/students" },
                      { label: "Reports",     href: "/admin/courses/reports" },
                    ].map(sub => (
                      <Link key={sub.href} href={sub.href}
                        className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-xs transition-colors ${
                          pathname.startsWith(sub.href)
                            ? dark ? "text-white font-medium" : "text-brand font-medium"
                            : dark ? "text-white/30 hover:text-white/60" : "text-gray-400 hover:text-brand"
                        }`}
                      >
                        <span className={`h-1 w-1 rounded-full shrink-0 ${pathname.startsWith(sub.href) ? dark ? "bg-blue-400" : "bg-brand" : dark ? "bg-white/20" : "bg-gray-300"}`} />
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : item.href === "/admin/booking" && !collapsed ? (
              <div>
                <button
                  onClick={() => setExpandedSection(expandedSection === "/admin/booking" ? null : "/admin/booking")}
                  className={`relative w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-all ${
                    isActive("/admin/booking")
                      ? dark ? "text-white" : "text-brand"
                      : dark ? "text-white/40 hover:text-white/70 hover:bg-white/5" : "text-gray-400 hover:text-brand hover:bg-brand/5"
                  }`}
                >
                  {isActive("/admin/booking") && (
                    <span className={`absolute inset-0 rounded-lg ${dark ? "bg-gradient-to-r from-blue-600/30 to-brand/40 border border-white/10" : "bg-gradient-to-r from-blue-100/80 to-brand/10 border border-brand/20"}`} />
                  )}
                  <span className={`relative shrink-0 ${isActive("/admin/booking") ? dark ? "text-blue-400" : "text-brand" : ""}`}>
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">{item.icon}</svg>
                  </span>
                  <span className="relative text-xs font-medium flex-1 text-left">{item.label}</span>
                  <svg className={`relative h-3 w-3 transition-transform ${expandedSection === "/admin/booking" ? "rotate-180" : ""} ${dark ? "text-white/20" : "text-gray-300"}`} fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {expandedSection === "/admin/booking" && (
                  <div className={`ml-4 mt-0.5 mb-1 space-y-0.5 border-l pl-3 ${dark ? "border-white/5" : "border-gray-200"}`}>
                    {[
                      { label: "All Bookings", href: "/admin/booking",             active: pathname === "/admin/booking" && searchParams.get("tab") !== "packages" },
                      { label: "New Booking",  href: "/admin/booking/new",        active: pathname === "/admin/booking/new" },
                      { label: "Packages",     href: "/admin/booking?tab=packages", active: pathname === "/admin/booking" && searchParams.get("tab") === "packages" },
                      { label: "Settings",     href: "/admin/booking/settings",   active: pathname === "/admin/booking/settings" },
                    ].map((sub) => (
                      <Link key={sub.label} href={sub.href}
                        className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-xs transition-colors ${
                          sub.active
                            ? dark ? "text-white font-medium" : "text-brand font-medium"
                            : dark ? "text-white/30 hover:text-white/60" : "text-gray-400 hover:text-brand"
                        }`}
                      >
                        <span className={`h-1 w-1 rounded-full shrink-0 ${sub.active ? dark ? "bg-blue-400" : "bg-brand" : dark ? "bg-white/20" : "bg-gray-300"}`} />
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : item.href === "/admin/blog" && !collapsed ? (
              <div>
                <button
                  onClick={() => setExpandedSection(expandedSection === "/admin/blog" ? null : "/admin/blog")}
                  className={`relative w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-all ${
                    isActive("/admin/blog")
                      ? dark ? "text-white" : "text-brand"
                      : dark ? "text-white/40 hover:text-white/70 hover:bg-white/5" : "text-gray-400 hover:text-brand hover:bg-brand/5"
                  }`}
                >
                  {isActive("/admin/blog") && (
                    <span className={`absolute inset-0 rounded-lg ${dark ? "bg-gradient-to-r from-blue-600/30 to-brand/40 border border-white/10" : "bg-gradient-to-r from-blue-100/80 to-brand/10 border border-brand/20"}`} />
                  )}
                  <span className={`relative shrink-0 ${isActive("/admin/blog") ? dark ? "text-blue-400" : "text-brand" : ""}`}>
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                      {item.icon}
                    </svg>
                  </span>
                  <span className="relative text-xs font-medium flex-1 text-left">{item.label}</span>
                  <svg className={`relative h-3 w-3 transition-transform ${expandedSection === "/admin/blog" ? "rotate-180" : ""} ${dark ? "text-white/20" : "text-gray-300"}`} fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {expandedSection === "/admin/blog" && (
                  <div className={`ml-4 mt-0.5 mb-1 space-y-0.5 border-l pl-3 ${dark ? "border-white/5" : "border-gray-200"}`}>
                    {[
                      { label: "All Posts",    href: "/admin/blog" },
                      { label: "New Post",     href: "/admin/blog/new" },
                      { label: "Categories",   href: "/admin/blog/categories" },
                      { label: "Archives",     href: "/admin/blog/archives" },
                      ...(isEditor ? [] : [
                        { label: "Post Metrics", href: "/admin/blog/metrics" },
                        { label: "Comments",     href: "/admin/blog/comments" },
                        { label: "Curated",      href: "/admin/blog/curated" },
                        { label: "Editors",      href: "/admin/editors" },
                      ]),
                    ].map((sub) => (
                      <Link key={sub.href} href={sub.href}
                        className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-xs transition-colors ${
                          pathname === sub.href
                            ? dark ? "text-white font-medium" : "text-brand font-medium"
                            : dark ? "text-white/30 hover:text-white/60" : "text-gray-400 hover:text-brand"
                        }`}
                      >
                        <span className={`h-1 w-1 rounded-full shrink-0 ${pathname === sub.href ? dark ? "bg-blue-400" : "bg-brand" : dark ? "bg-white/20" : "bg-gray-300"}`} />
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <NavItem item={item} active={isActive(item.href)} collapsed={collapsed} dark={dark} />
            )}
          </div>
        ) : null)}

        {!filtered && !isEditor && (
          <>
            <div className={`my-2 border-t mx-1 ${divider}`} />
            {!collapsed && <p className={`px-3 py-1 text-[10px] font-semibold uppercase tracking-widest ${sectionLabel}`}>Other</p>}
            {otherNav.map((item) => (
              <NavItem key={item.href} item={item} active={isActive(item.href)} collapsed={collapsed} dark={dark} />
            ))}
          </>
        )}

        {filtered?.length === 0 && (
          <p className={`px-3 py-4 text-xs text-center ${dark ? "text-white/30" : "text-gray-400"}`}>No results</p>
        )}
      </div>

      {/* Bottom */}
      <div className={`border-t p-2 space-y-1 ${divider}`}>
        <Link
          href="/"
          className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs transition-colors ${dark ? "text-white/30 hover:text-white/60 hover:bg-white/5" : "text-gray-400 hover:text-gray-600 hover:bg-gray-100"}`}
        >
          <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
          {!collapsed && <span>View Site</span>}
        </Link>

        <div className="relative" ref={userMenuRef}>
          <button
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors ${
              dark
                ? "bg-white/5 hover:bg-white/10"
                : "bg-gray-100 hover:bg-gray-200/70"
            }`}
          >
            {(isEditor && userAvatar) || (!isEditor && userAvatar) ? (
              <img src={userAvatar} alt={userName ?? "User"} className="h-7 w-7 rounded-full object-cover shrink-0 ring-1 ring-white/10" />
            ) : isEditor ? (
              <div className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold uppercase ${dark ? "bg-white/10 text-white/70" : "bg-brand/10 text-brand"}`}>
                {(userName ?? "E")[0]}
              </div>
            ) : (
              <img src="/anne-profile.png" alt="Admin" className="h-7 w-7 rounded-full object-cover shrink-0 ring-1 ring-white/10" />
            )}
            {!collapsed && (
              <>
                <div className="flex-1 text-left min-w-0">
                  <p className={`text-xs font-medium truncate ${dark ? "text-white/80" : "text-gray-800"}`}>{userName ?? "Finance with Anne"}</p>
                  <p className={`text-[10px] truncate ${dark ? "text-white/30" : "text-gray-400"}`}>{userEmail ?? "webtech.fwa@gmail.com"}</p>
                </div>
                <svg className={`h-3 w-3 shrink-0 transition-transform ${userMenuOpen ? "rotate-180" : ""} ${dark ? "text-white/20" : "text-gray-400"}`} fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </>
            )}
          </button>

          {userMenuOpen && (
            <div className={`absolute bottom-full mb-2 left-0 w-64 rounded-2xl border py-2 z-50 ${dark ? "bg-[#1c1f27] border-white/10 shadow-[0_-6px_16px_rgba(0,0,0,0.25)]" : "bg-white border-gray-200 shadow-lg"}`}>
              {/* Profile header */}
              <div className={`flex items-center gap-3 px-4 py-3 border-b mb-1 ${dark ? "border-white/5" : "border-gray-100"}`}>
                {userAvatar ? (
                  <img src={userAvatar} alt={userName ?? "User"} className="h-11 w-11 rounded-full object-cover ring-2 ring-white/10 shrink-0" />
                ) : isEditor ? (
                  <div className={`h-11 w-11 rounded-full flex items-center justify-center shrink-0 text-lg font-bold uppercase ${dark ? "bg-white/10 text-white/70" : "bg-brand/10 text-brand"}`}>
                    {(userName ?? "E")[0]}
                  </div>
                ) : (
                  <img src="/anne-profile.png" alt="Anne" className="h-11 w-11 rounded-full object-cover ring-2 ring-white/10 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className={`text-sm font-bold truncate ${dark ? "text-white" : "text-gray-900"}`}>{userName ?? "Finance with Anne"}</p>
                  <p className={`text-xs truncate ${dark ? "text-white/30" : "text-gray-400"}`}>{userEmail ?? "webtech.fwa@gmail.com"}</p>
                </div>
              </div>

              {[
                { label: "Profile",  href: "/admin/profile",  icon: <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />, editorOnly: false },
                { label: "Settings", href: "/admin/settings", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />, editorOnly: false },
                { label: "Wallet",   href: "/admin/wallet",   icon: <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />, editorOnly: true },
              ].filter(item => !isEditor || !item.editorOnly).map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setUserMenuOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3 text-sm transition-colors ${dark ? "text-white/60 hover:text-white hover:bg-white/5" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"}`}
                >
                  <svg className="h-[18px] w-[18px] shrink-0 opacity-60" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">{item.icon}</svg>
                  <span className="flex-1 font-medium">{item.label}</span>
                  <svg className="h-3.5 w-3.5 opacity-30" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </Link>
              ))}

              <div className={`border-t my-1 mx-3 ${dark ? "border-white/5" : "border-gray-100"}`} />

              <button
                onClick={handleSignOut}
                className="flex w-full items-center gap-3 px-4 py-3 text-sm text-red-400 hover:bg-red-400/5 transition-colors rounded-b-2xl"
              >
                <svg className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                <span className="font-medium">Sign out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

function NavItem({ item, active, collapsed, dark }: { item: (typeof mainNav)[0]; active: boolean; collapsed: boolean; dark: boolean }) {
  return (
    <Link
      href={item.href}
      title={collapsed ? item.label : undefined}
      className={`relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-all ${
        active
          ? dark ? "text-white" : "text-brand"
          : dark ? "text-white/40 hover:text-white/70 hover:bg-white/5" : "text-gray-400 hover:text-brand hover:bg-brand/5"
      }`}
    >
      {active && (
        <span className={`absolute inset-0 rounded-lg ${
          dark
            ? "bg-gradient-to-r from-blue-600/30 to-brand/40 border border-white/10"
            : "bg-gradient-to-r from-blue-100/80 to-brand/10 border border-brand/20"
        }`} />
      )}
      <span className={`relative shrink-0 ${active ? dark ? "text-blue-400" : "text-brand" : ""}`}>
        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
          {item.icon}
        </svg>
      </span>
      {!collapsed && <span className="relative text-xs font-medium">{item.label}</span>}
    </Link>
  );
}
