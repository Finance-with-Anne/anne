"use client";

import { useState } from "react";
import type { BookingSession, BookingQuestion } from "@/types";
import { zoomSchedulerUrl } from "@/lib/zoom-scheduler";

type Step = "form" | "pay" | "done";

function formatPrice(session: BookingSession, currency: string): string | null {
  if (currency === "GBP" && session.price_gbp) return `£${session.price_gbp.toLocaleString()}`;
  if (currency === "USD" && session.price_usd) return `$${session.price_usd.toLocaleString()}`;
  if (session.price_ngn) return `₦${session.price_ngn.toLocaleString()}`;
  if (session.price_usd) return `$${session.price_usd.toLocaleString()}`;
  if (session.price_gbp) return `£${session.price_gbp.toLocaleString()}`;
  return null;
}

export default function BookingFlow({
  session,
  defaultCurrency = "NGN",
  initialName = "",
  initialEmail = "",
  backHref,
}: {
  session: BookingSession;
  defaultCurrency?: string;
  initialName?: string;
  initialEmail?: string;
  backHref?: string;
}) {
  const questions = (session.questions ?? []) as BookingQuestion[];

  const [step, setStep] = useState<Step>("form");
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [phone, setPhone] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currency, setCurrency] = useState(defaultCurrency);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [bookingId, setBookingId] = useState<string | null>(null);

  const price = formatPrice(session, currency);
  const whatYouGetLines = session.what_you_get?.split("\n").filter(Boolean) ?? [];

  const inputCls = "w-full rounded-xl border border-gray-200 dark:border-white/8 bg-white dark:bg-white/3 px-4 py-3 text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-white/25 focus:outline-none focus:border-gray-300 dark:focus:border-white/20 transition-colors";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    for (const q of questions) {
      if (q.required && !answers[q.id]?.trim()) { setError(`Please answer: ${q.question}`); return; }
    }
    setSubmitting(true); setError("");
    const res = await fetch("/api/bookings", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: session.id, client_name: name, client_email: email, phone: phone || null, answers }),
    });
    const json = await res.json();
    if (!res.ok) { setError(json.error ?? "Something went wrong."); setSubmitting(false); return; }
    setBookingId(json.bookingId);
    setStep(json.requiresPayment ? "pay" : "done");
    setSubmitting(false);
  }

  async function handlePay() {
    if (!bookingId) return;
    setSubmitting(true); setError("");
    const res = await fetch("/api/bookings/pay", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ booking_id: bookingId, currency }),
    });
    const json = await res.json();
    if (!res.ok) { setError(json.error ?? "Payment initialization failed."); setSubmitting(false); return; }
    window.location.href = json.payment_url;
  }

  // ── Left info panel ──────────────────────────────────────────────────────────
  const InfoPanel = () => (
    <div className="lg:w-64 shrink-0">
      {session.cover_image && (
        <img src={session.cover_image} alt={session.title} className="w-full aspect-square object-cover rounded-2xl mb-5" />
      )}
      <h1 className="text-xl font-bold text-gray-900 dark:text-white leading-snug mb-4">{session.title}</h1>

      <div className="space-y-2.5 mb-5">
        <div className="flex items-center gap-2.5 text-sm text-gray-500 dark:text-white/50">
          <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2"/></svg>
          {session.duration_minutes} min
        </div>
        <div className="flex items-center gap-2.5 text-sm text-gray-500 dark:text-white/50">
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden>
            <rect width="24" height="24" rx="6" fill="#0B5CFF"/>
            <path d="M5.5 9a1.5 1.5 0 011.5-1.5h6A1.5 1.5 0 0114.5 9v6a1.5 1.5 0 01-1.5 1.5H7A1.5 1.5 0 015.5 15V9zm10 1.6l2.6-1.9a.5.5 0 01.8.4v5.8a.5.5 0 01-.8.4l-2.6-1.9v-2.8z" fill="#fff"/>
          </svg>
          Zoom
        </div>
        {!session.is_free && price && (
          <div className="flex items-center gap-2.5 text-sm font-semibold text-gray-900 dark:text-white">
            <svg className="h-4 w-4 shrink-0 text-gray-400 dark:text-white/30" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"/><path strokeLinecap="round" d="M2 10h20"/></svg>
            {price}
          </div>
        )}
      </div>

      {whatYouGetLines.length > 0 && (
        <div className="space-y-1.5">
          {whatYouGetLines.map((line, i) => (
            <p key={i} className="text-sm text-gray-500 dark:text-white/50">{line}</p>
          ))}
        </div>
      )}

      <ol className="mt-6 space-y-3 rounded-xl border border-gray-100 dark:border-white/5 bg-gray-50 dark:bg-white/3 px-4 py-4">
        {[
          "Enter your details",
          session.is_free ? "Confirm your booking" : "Pay securely with Flutterwave",
          "Pick a date and time that suits you on Zoom",
        ].map((t, i) => (
          <li key={t} className="flex items-start gap-3 text-sm text-gray-600 dark:text-white/50">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-[11px] font-semibold text-white">{i + 1}</span>
            {t}
          </li>
        ))}
      </ol>
    </div>
  );

  // ── Done ─────────────────────────────────────────────────────────────────────
  if (step === "done") return (
    <div className="flex flex-col lg:flex-row gap-8 lg:gap-16">
      <InfoPanel />
      <div className="flex-1 flex items-center justify-center min-h-[420px]">
        <div className="text-center space-y-4">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-green-50 dark:bg-green-400/10 mb-2">
            <svg className="h-7 w-7 text-green-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"/></svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">You&apos;re booked!</h2>
          <p className="text-sm text-gray-500 dark:text-white/40 max-w-xs mx-auto">Last step: choose a date and time that suits you on Zoom. We&apos;ve also emailed you this link.</p>
          <a href={zoomSchedulerUrl(session)} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white hover:opacity-90 transition-opacity">
            Pick your time on Zoom →
          </a>
        </div>
      </div>
    </div>
  );

  // ── Pay ───────────────────────────────────────────────────────────────────────
  if (step === "pay") return (
    <div className="flex flex-col lg:flex-row gap-8 lg:gap-16">
      <InfoPanel />
      <div className="flex-1 space-y-5 max-w-sm min-h-[420px]">
        <button type="button" onClick={() => setStep("form")} className="flex items-center gap-1.5 text-sm text-gray-400 dark:text-white/30 hover:opacity-70 mb-1">
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7"/></svg>
          Back
        </button>
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Complete Payment</h2>
        <p className="text-sm text-gray-500 dark:text-white/40">Once payment is confirmed, you&apos;ll pick a date and time that suits you on Zoom.</p>
        {price && (
          <div className="rounded-xl border border-gray-100 dark:border-white/8 bg-gray-50 dark:bg-white/3 px-4 py-3">
            <p className="text-xs text-gray-400 dark:text-white/30 mb-0.5">Amount due</p>
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{price}</p>
          </div>
        )}
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button onClick={handlePay} disabled={submitting} className="w-full rounded-xl bg-brand py-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50 transition-opacity">
          {submitting ? "Redirecting…" : "Pay with Flutterwave →"}
        </button>
      </div>
    </div>
  );

  // ── Form ──────────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col lg:flex-row gap-8 lg:gap-16">
      <InfoPanel />
      <form onSubmit={handleSubmit} className="flex-1 space-y-4 max-w-sm min-h-[420px]">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Your details</h2>
        <div>
          <label className="block text-xs font-medium text-gray-500 dark:text-white/40 mb-1.5">Full Name *</label>
          <input required value={name} onChange={e => setName(e.target.value)} placeholder="Your full name" className={inputCls} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 dark:text-white/40 mb-1.5">Email *</label>
          <input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className={inputCls} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 dark:text-white/40 mb-1.5">Phone (optional)</label>
          <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+234…" className={inputCls} />
        </div>
        {questions.map(q => (
          <div key={q.id}>
            <label className="block text-xs font-medium text-gray-500 dark:text-white/40 mb-1.5">{q.question.replace(/\s*\*+\s*$/, "")}{q.required && " *"}</label>
            {q.type === "textarea" ? (
              <textarea required={q.required} value={answers[q.id] ?? ""} onChange={e => setAnswers(a => ({ ...a, [q.id]: e.target.value }))} rows={3} className={inputCls} />
            ) : q.type === "select" ? (
              <select required={q.required} value={answers[q.id] ?? ""} onChange={e => setAnswers(a => ({ ...a, [q.id]: e.target.value }))} className={inputCls}>
                <option value="">Select…</option>
                {(q.options ?? []).map(opt => <option key={opt} value={opt}>{opt}</option>)}
              </select>
            ) : (
              <input required={q.required} value={answers[q.id] ?? ""} onChange={e => setAnswers(a => ({ ...a, [q.id]: e.target.value }))} className={inputCls} />
            )}
          </div>
        ))}
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button type="submit" disabled={submitting} className="w-full rounded-xl bg-brand py-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50 transition-opacity">
          {submitting ? "Booking…" : session.is_free ? "Confirm Booking →" : "Continue to Payment →"}
        </button>
      </form>
    </div>
  );
}
