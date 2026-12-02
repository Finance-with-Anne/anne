import { supabaseAdmin } from "@/lib/supabase/admin";
import AnalyticsDashboard, { type AnalyticsSummary } from "@/components/admin/AnalyticsDashboard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analytics | Admin" };

type Row = {
  visitor_id: string;
  session_id: string;
  path: string;
  source: string;
  country: string | null;
  device: string | null;
  duration_ms: number | null;
  created_at: string;
};

const RANGES = [7, 30, 90] as const;
const PAGE = 1000;

async function loadRows(days: number): Promise<Row[]> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const rows: Row[] = [];
  for (let from = 0; from < 200_000; from += PAGE) {
    const { data, error } = await supabaseAdmin
      .from("page_views")
      .select("visitor_id, session_id, path, source, country, device, duration_ms, created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error || !data) break;
    rows.push(...(data as Row[]));
    if (data.length < PAGE) break;
  }
  return rows;
}

function countBy<T>(items: T[], key: (t: T) => string) {
  const m = new Map<string, number>();
  for (const it of items) m.set(key(it), (m.get(key(it)) ?? 0) + 1);
  return m;
}

function summarise(rows: Row[], days: number): AnalyticsSummary {
  const visitors = new Set(rows.map(r => r.visitor_id)).size;
  const sessions = new Map<string, Row[]>();
  for (const r of rows) {
    const s = sessions.get(r.session_id);
    if (s) s.push(r); else sessions.set(r.session_id, [r]);
  }
  const timed = rows.filter(r => r.duration_ms != null && r.duration_ms > 0);
  const avgTimeMs = timed.length ? timed.reduce((a, r) => a + r.duration_ms!, 0) / timed.length : 0;
  const bounced = [...sessions.values()].filter(s => s.length === 1).length;

  // Source is decided by the first page of each visit
  const firstOfVisit = [...sessions.values()].map(s => s[0]);
  const sources = [...countBy(firstOfVisit, r => r.source)].map(([name, visits]) => ({ name, visits })).sort((a, b) => b.visits - a.visits);

  const pageMap = new Map<string, { views: number; visitors: Set<string>; time: number; timed: number; entries: number }>();
  for (const r of rows) {
    const p = pageMap.get(r.path) ?? { views: 0, visitors: new Set(), time: 0, timed: 0, entries: 0 };
    p.views++;
    p.visitors.add(r.visitor_id);
    if (r.duration_ms && r.duration_ms > 0) { p.time += r.duration_ms; p.timed++; }
    pageMap.set(r.path, p);
  }
  for (const r of firstOfVisit) { const p = pageMap.get(r.path); if (p) p.entries++; }
  const pages = [...pageMap].map(([path, p]) => ({
    path, views: p.views, visitors: p.visitors.size, entries: p.entries, avgTimeMs: p.timed ? p.time / p.timed : 0,
  })).sort((a, b) => b.views - a.views);

  const daily: { date: string; views: number; visitors: number }[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    daily.push({ date: d.toISOString().slice(0, 10), views: 0, visitors: 0 });
  }
  const dayIdx = new Map(daily.map((d, i) => [d.date, i]));
  const dayVisitors = new Map<string, Set<string>>();
  for (const r of rows) {
    const key = r.created_at.slice(0, 10);
    const i = dayIdx.get(key);
    if (i == null) continue;
    daily[i].views++;
    const s = dayVisitors.get(key) ?? new Set();
    s.add(r.visitor_id);
    dayVisitors.set(key, s);
  }
  for (const d of daily) d.visitors = dayVisitors.get(d.date)?.size ?? 0;

  const toList = (m: Map<string, number>) => [...m].map(([name, visits]) => ({ name, visits })).sort((a, b) => b.visits - a.visits);

  return {
    days,
    totals: {
      visitors,
      visits: sessions.size,
      views: rows.length,
      avgTimeMs,
      bounceRate: sessions.size ? bounced / sessions.size : 0,
      pagesPerVisit: sessions.size ? rows.length / sessions.size : 0,
    },
    sources,
    pages: pages.slice(0, 25),
    countries: toList(countBy(firstOfVisit, r => r.country ?? "Unknown")).slice(0, 10),
    devices: toList(countBy(firstOfVisit, r => r.device ?? "Unknown")),
    daily,
  };
}

export default async function AdminAnalyticsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams;
  const days = RANGES.find(r => String(r) === range) ?? 30;
  const rows = await loadRows(days);
  return <AnalyticsDashboard summary={summarise(rows, days)} />;
}
