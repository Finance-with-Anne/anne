"use client";

import Link from "next/link";
import { useState } from "react";
import { useAdminTheme } from "@/lib/admin-theme";

type Named = { name: string; visits: number };

export type AnalyticsSummary = {
  days: number;
  totals: { visitors: number; visits: number; views: number; avgTimeMs: number; bounceRate: number; pagesPerVisit: number };
  sources: Named[];
  pages: { path: string; views: number; visitors: number; entries: number; avgTimeMs: number }[];
  countries: Named[];
  devices: Named[];
  daily: { date: string; views: number; visitors: number }[];
};

const COUNTRY_NAMES: Record<string, string> = {
  NG: "Nigeria", GB: "United Kingdom", US: "United States", CA: "Canada", GH: "Ghana", KE: "Kenya",
  ZA: "South Africa", IE: "Ireland", AE: "UAE", DE: "Germany", NL: "Netherlands", FR: "France", AU: "Australia",
};

function fmtTime(ms: number) {
  if (!ms) return "0s";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${String(s % 60).padStart(2, "0")}s`;
}

function pageLabel(path: string) {
  if (path === "/") return "Home";
  return path;
}

export default function AnalyticsDashboard({ summary }: { summary: AnalyticsSummary }) {
  const { dark } = useAdminTheme();
  const [hover, setHover] = useState<number | null>(null);
  const { totals, daily } = summary;

  const card = dark ? "bg-[#111318] border-white/5" : "bg-white border-gray-200";
  const heading = dark ? "text-white" : "text-gray-900";
  const sub = dark ? "text-white/40" : "text-gray-500";
  const tHead = dark ? "text-white/30 border-white/5" : "text-gray-400 border-gray-100";
  const tRow = dark ? "border-white/5" : "border-gray-100";
  const tText = dark ? "text-white/80" : "text-gray-800";
  const barTrack = dark ? "bg-white/5" : "bg-gray-100";
  const tab = (a: boolean) => a ? dark ? "bg-white/10 text-white" : "bg-brand text-white" : dark ? "text-white/40 hover:text-white/70 hover:bg-white/5" : "text-gray-500 hover:text-gray-800 hover:bg-gray-100";

  const maxDay = Math.max(1, ...daily.map(d => d.views));
  const hovered = hover != null ? daily[hover] : null;
  const empty = totals.views === 0;

  const stats = [
    { label: "Visitors", value: totals.visitors.toLocaleString(), hint: "Unique people" },
    { label: "Visits", value: totals.visits.toLocaleString(), hint: "Browsing sessions" },
    { label: "Page views", value: totals.views.toLocaleString(), hint: `${totals.pagesPerVisit.toFixed(1)} pages per visit` },
    { label: "Avg. time on page", value: fmtTime(totals.avgTimeMs), hint: "Across all pages" },
    { label: "Bounce rate", value: `${Math.round(totals.bounceRate * 100)}%`, hint: "Left after one page" },
  ];

  const ranked = (title: string, items: Named[], label: (n: string) => string = n => n) => {
    const total = items.reduce((a, i) => a + i.visits, 0) || 1;
    return (
      <div className={`rounded-xl border p-5 ${card}`}>
        <h2 className={`text-sm font-semibold ${heading}`}>{title}</h2>
        {items.length === 0 ? (
          <p className={`mt-4 text-sm ${sub}`}>No data yet.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {items.map(i => (
              <li key={i.name}>
                <div className="flex items-center justify-between text-sm">
                  <span className={tText}>{label(i.name)}</span>
                  <span className={sub}>{i.visits.toLocaleString()} · {Math.round((i.visits / total) * 100)}%</span>
                </div>
                <div className={`mt-1.5 h-1.5 rounded-full ${barTrack}`}>
                  <div className="h-1.5 rounded-full bg-[#0822C0]" style={{ width: `${(i.visits / total) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className={`text-xl font-bold ${heading}`}>Analytics</h1>
          <p className={`text-sm mt-0.5 ${sub}`}>Who visits the website, where they come from, and what they read.</p>
        </div>
        <div className="flex items-center gap-1">
          {[7, 30, 90].map(d => (
            <Link key={d} href={`/admin/analytics?range=${d}`} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${tab(summary.days === d)}`}>
              Last {d} days
            </Link>
          ))}
        </div>
      </div>

      {empty && (
        <div className={`rounded-xl border px-5 py-4 text-sm ${card} ${sub}`}>
          Tracking is on. Numbers appear here as soon as people visit the website.
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {stats.map(s => (
          <div key={s.label} className={`rounded-xl border p-5 ${card}`}>
            <p className={`text-xs font-medium ${sub}`}>{s.label}</p>
            <p className={`mt-2 text-2xl font-bold ${heading}`}>{s.value}</p>
            <p className={`mt-1 text-xs ${sub}`}>{s.hint}</p>
          </div>
        ))}
      </div>

      <div className={`rounded-xl border p-5 ${card}`}>
        <div className="flex items-center justify-between">
          <h2 className={`text-sm font-semibold ${heading}`}>Page views per day</h2>
          <p className={`text-xs ${sub}`}>
            {hovered
              ? `${new Date(hovered.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}: ${hovered.views} views, ${hovered.visitors} visitors`
              : "Hover a bar for details"}
          </p>
        </div>
        <div className="mt-5 flex h-40 items-end gap-[3px]" onMouseLeave={() => setHover(null)}>
          {daily.map((d, i) => (
            <div key={d.date} className="flex h-full flex-1 items-end" onMouseEnter={() => setHover(i)}>
              <div
                className={`w-full rounded-t transition-colors ${hover === i ? "bg-[#05148a]" : "bg-[#0822C0]"}`}
                style={{ height: `${Math.max(d.views ? 4 : 1, (d.views / maxDay) * 100)}%`, opacity: d.views ? 1 : 0.15 }}
              />
            </div>
          ))}
        </div>
        <div className={`mt-2 flex justify-between text-[11px] ${sub}`}>
          <span>{new Date(daily[0].date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
          <span>Today</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {ranked("Where visitors come from", summary.sources)}
        {ranked("Countries", summary.countries, c => COUNTRY_NAMES[c] ?? c)}
        {ranked("Devices", summary.devices)}
      </div>

      <div className={`rounded-xl border ${card}`}>
        <div className="px-5 py-4">
          <h2 className={`text-sm font-semibold ${heading}`}>Top pages</h2>
          <p className={`text-xs mt-0.5 ${sub}`}>&quot;Entry visits&quot; counts how often a page was the first one someone landed on.</p>
        </div>
        {summary.pages.length === 0 ? (
          <p className={`px-5 pb-5 text-sm ${sub}`}>No data yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className={`border-y text-xs uppercase tracking-wide ${tHead}`}>
                  <th className="px-5 py-3 text-left font-medium">Page</th>
                  <th className="px-5 py-3 text-right font-medium">Views</th>
                  <th className="px-5 py-3 text-right font-medium">Visitors</th>
                  <th className="px-5 py-3 text-right font-medium">Entry visits</th>
                  <th className="px-5 py-3 text-right font-medium">Avg. time</th>
                </tr>
              </thead>
              <tbody>
                {summary.pages.map(p => (
                  <tr key={p.path} className={`border-b last:border-0 ${tRow}`}>
                    <td className={`px-5 py-3 ${tText}`}>
                      <a href={p.path} target="_blank" rel="noreferrer" className="hover:underline">{pageLabel(p.path)}</a>
                    </td>
                    <td className={`px-5 py-3 text-right font-medium ${tText}`}>{p.views.toLocaleString()}</td>
                    <td className={`px-5 py-3 text-right ${sub}`}>{p.visitors.toLocaleString()}</td>
                    <td className={`px-5 py-3 text-right ${sub}`}>{p.entries.toLocaleString()}</td>
                    <td className={`px-5 py-3 text-right ${sub}`}>{fmtTime(p.avgTimeMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
