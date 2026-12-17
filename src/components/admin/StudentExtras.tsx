"use client";

import { useRef, useState } from "react";

export type Extra = { id: string; title: string; url: string; kind: string; note: string | null; created_at: string };

/**
 * Files or links the admin gives one person on top of what they bought.
 * They show under "Added for you by Anne" on the student's Files page.
 */
export default function StudentExtras({
  userId,
  initial,
  dark,
}: {
  userId: string;
  initial: Extra[];
  dark: boolean;
}) {
  const [extras, setExtras] = useState<Extra[]>(initial);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [kind, setKind] = useState<"link" | "file">("link");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const card = dark ? "bg-[#111318] border-white/5" : "bg-gray-50 border-gray-200";
  const tText = dark ? "text-white/85" : "text-gray-800";
  const tSub = dark ? "text-white/35" : "text-gray-500";
  const input = dark
    ? "bg-[#0f1218] border-white/10 text-white/85 placeholder-white/25"
    : "bg-white border-gray-200 text-gray-800 placeholder-gray-400";

  async function upload(file: File) {
    setUploading(true);
    setError("");
    const form = new FormData();
    form.append("file", file);
    form.append("folder", "member-extras");
    const res = await fetch("/api/upload", { method: "POST", body: form });
    const json = await res.json().catch(() => ({}));
    setUploading(false);
    if (!res.ok || !json.url) {
      setError(json.error ?? "Upload failed.");
      return;
    }
    setUrl(json.url);
    setKind("file");
    if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, ""));
  }

  async function add() {
    setSaving(true);
    setError("");
    const res = await fetch(`/api/admin/students/${userId}/extras`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, url, kind, note }),
    });
    const json = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(json.error ?? "Could not add.");
      return;
    }
    setExtras((x) => [json as Extra, ...x]);
    setTitle("");
    setUrl("");
    setNote("");
    setKind("link");
  }

  async function remove(id: string) {
    setRemoving(id);
    const res = await fetch(`/api/admin/students/${userId}/extras`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setRemoving(null);
    if (res.ok) setExtras((x) => x.filter((e) => e.id !== id));
  }

  return (
    <div>
      <p className={`text-xs font-semibold mb-2.5 ${tSub}`}>EXTRAS FOR THIS PERSON ({extras.length})</p>
      <div className={`rounded-2xl border p-4 space-y-3 ${card}`}>
        <p className={`text-xs ${tSub}`}>
          Give this person a file or link on top of what they bought, like a template or a bonus video.
          It shows on their Files page under &ldquo;Added for you by Anne&rdquo;.
        </p>

        <div className="space-y-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title, e.g. Budget template"
            className={`w-full rounded-lg border px-3 py-2 text-xs focus:outline-none ${input}`}
          />
          <div className="flex gap-2">
            <input
              value={url}
              onChange={(e) => { setUrl(e.target.value); setKind("link"); }}
              placeholder="Paste a link (Google Drive, YouTube…) or upload a file"
              className={`flex-1 min-w-0 rounded-lg border px-3 py-2 text-xs focus:outline-none ${input}`}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className={`shrink-0 rounded-lg border px-3 py-2 text-xs font-semibold ${dark ? "border-white/10 text-white/70 hover:text-white" : "border-gray-200 text-gray-700 hover:bg-gray-100"} disabled:opacity-60`}
            >
              {uploading ? "Uploading…" : "Upload"}
            </button>
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }}
            />
          </div>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Short note for them (optional)"
            className={`w-full rounded-lg border px-3 py-2 text-xs focus:outline-none ${input}`}
          />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={add}
              disabled={saving || uploading || !title.trim() || !url.trim()}
              className="rounded-lg bg-[#0822C0] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0a2fd4] disabled:opacity-50"
            >
              {saving ? "Adding…" : "Add for this person"}
            </button>
            {error && <span className="text-xs text-red-500">{error}</span>}
          </div>
        </div>

        {extras.length > 0 && (
          <ul className={`divide-y ${dark ? "divide-white/5" : "divide-gray-200"}`}>
            {extras.map((x) => (
              <li key={x.id} className="flex items-center gap-3 py-2">
                <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase text-white ${x.kind === "file" ? "bg-[#0822C0]" : "bg-green-600"}`}>
                  {x.kind === "file" ? "File" : "Link"}
                </span>
                <a href={x.url} target="_blank" rel="noopener noreferrer" className={`flex-1 min-w-0 truncate text-xs font-medium hover:underline ${tText}`}>
                  {x.title}
                </a>
                <button
                  type="button"
                  onClick={() => remove(x.id)}
                  disabled={removing === x.id}
                  className="shrink-0 text-xs text-red-500 hover:text-red-600 disabled:opacity-50"
                >
                  {removing === x.id ? "Removing…" : "Remove"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
