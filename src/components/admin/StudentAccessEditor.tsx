"use client";

import { useMemo, useState } from "react";

export type AccessOutline = {
  id: string;
  title: string;
  lessons: { id: string; title: string; type: string; level: number }[];
}[];

export type AccessLevel = { rank: number; name: string };

export type AccessState = { level: number; unlocked_lessons: string[]; locked_lessons: string[] };

/**
 * Lets the admin choose a student's level in one course and switch single
 * lessons on or off for that person.
 */
export default function StudentAccessEditor({
  userId,
  courseId,
  levels,
  outline,
  initial,
  dark,
  onSaved,
}: {
  userId: string;
  courseId: string;
  levels: AccessLevel[];
  outline: AccessOutline;
  initial: AccessState;
  dark: boolean;
  onSaved: (next: AccessState) => void;
}) {
  const [level, setLevel] = useState(initial.level);
  const [unlocked, setUnlocked] = useState<Set<string>>(new Set(initial.unlocked_lessons));
  const [locked, setLocked] = useState<Set<string>>(new Set(initial.locked_lessons));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const tText = dark ? "text-white/85" : "text-gray-800";
  const tSub = dark ? "text-white/40" : "text-gray-500";
  const rowHover = dark ? "hover:bg-[#1b1f28]" : "hover:bg-white";
  const selectClass = dark
    ? "bg-[#0f1218] border-white/10 text-white/80"
    : "bg-white border-gray-200 text-gray-800";

  const allLessons = useMemo(() => outline.flatMap((s) => s.lessons), [outline]);

  function isOpen(l: { id: string; level: number }) {
    if (locked.has(l.id)) return false;
    if (unlocked.has(l.id)) return true;
    return l.level <= level;
  }

  function toggle(l: { id: string; level: number }) {
    const nextOpen = !isOpen(l);
    const byLevel = l.level <= level;
    const u = new Set(unlocked);
    const k = new Set(locked);
    u.delete(l.id);
    k.delete(l.id);
    if (nextOpen !== byLevel) (nextOpen ? u : k).add(l.id);
    setUnlocked(u);
    setLocked(k);
    setMessage(null);
  }

  function changeLevel(next: number) {
    setLevel(next);
    // Drop overrides that now match what the level gives anyway.
    const byId = new Map(allLessons.map((l) => [l.id, l]));
    setUnlocked((u) => new Set([...u].filter((id) => (byId.get(id)?.level ?? 1) > next)));
    setLocked((k) => new Set([...k].filter((id) => (byId.get(id)?.level ?? 1) <= next)));
    setMessage(null);
  }

  function resetOverrides() {
    setUnlocked(new Set());
    setLocked(new Set());
    setMessage(null);
  }

  async function save() {
    setSaving(true);
    setMessage(null);
    const res = await fetch(`/api/admin/students/${userId}/access`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        course_id: courseId,
        level,
        unlocked_lessons: [...unlocked],
        locked_lessons: [...locked],
      }),
    });
    const json = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setMessage({ ok: false, text: json.error ?? "Could not save." });
      return;
    }
    setMessage({ ok: true, text: "Saved. They see the change next time they open the course." });
    onSaved({ level: json.level, unlocked_lessons: json.unlocked_lessons, locked_lessons: json.locked_lessons });
  }

  const openCount = allLessons.filter(isOpen).length;
  const overrideCount = unlocked.size + locked.size;

  return (
    <div className={`mt-3 rounded-xl border p-3 space-y-3 ${dark ? "border-white/10 bg-[#14171e]" : "border-gray-200 bg-gray-50"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <label className={`text-xs font-semibold ${tText}`} htmlFor={`level-${courseId}`}>Level</label>
        <select
          id={`level-${courseId}`}
          value={level}
          onChange={(e) => changeLevel(Number(e.target.value))}
          className={`rounded-lg border px-2 py-1.5 text-xs focus:outline-none ${selectClass}`}
        >
          {levels.map((l) => (
            <option key={l.rank} value={l.rank}>{l.name}</option>
          ))}
        </select>
        <span className={`ml-auto text-xs ${tSub}`}>{openCount} of {allLessons.length} lessons open</span>
      </div>

      {levels.length === 1 && (
        <p className={`text-xs ${tSub}`}>
          This course has one level. Add more under Courses › Edit › Pricing &amp; Publish › Access Levels, or switch single lessons below.
        </p>
      )}

      {allLessons.length === 0 ? (
        <p className={`text-xs ${tSub}`}>This course has no lessons yet.</p>
      ) : (
        <div className="max-h-80 overflow-y-auto space-y-3 pr-1">
          {outline.map((section, si) => (
            <div key={section.id}>
              <p className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${tSub}`}>
                {si + 1}. {section.title || "Section"}
              </p>
              <ul>
                {section.lessons.map((l) => {
                  const open = isOpen(l);
                  const custom = unlocked.has(l.id) || locked.has(l.id);
                  return (
                    <li key={l.id}>
                      <button
                        type="button"
                        onClick={() => toggle(l)}
                        className={`w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors ${rowHover}`}
                      >
                        <span
                          aria-hidden
                          className={`relative h-4 w-7 shrink-0 rounded-full transition-colors ${open ? "bg-[#0822C0]" : dark ? "bg-white/15" : "bg-gray-300"}`}
                        >
                          <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${open ? "left-3.5" : "left-0.5"}`} />
                        </span>
                        <span className={`flex-1 min-w-0 truncate text-xs ${open ? tText : tSub}`}>{l.title || "Untitled lesson"}</span>
                        {custom && (
                          <span className="shrink-0 rounded bg-amber-500 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                            {unlocked.has(l.id) ? "Unlocked" : "Locked"}
                          </span>
                        )}
                        {levels.length > 1 && (
                          <span className={`shrink-0 text-[10px] font-semibold ${tSub}`}>
                            {levels.find((x) => x.rank === l.level)?.name ?? `Level ${l.level}`}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="rounded-lg bg-[#0822C0] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0a2fd4] disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save access"}
        </button>
        {overrideCount > 0 && (
          <button type="button" onClick={resetOverrides} className={`text-xs font-medium ${tSub} hover:underline`}>
            Clear {overrideCount} custom switch{overrideCount === 1 ? "" : "es"}
          </button>
        )}
        {message && (
          <span className={`text-xs ${message.ok ? "text-green-500" : "text-red-500"}`}>{message.text}</span>
        )}
      </div>
    </div>
  );
}
