/**
 * Bookings are paid for on the site, then the client picks their actual time on
 * Anne's Zoom Scheduler page, so availability is managed entirely in Zoom.
 *
 * bookings.date / bookings.time are NOT NULL in the DB, so Zoom-scheduled bookings
 * store the day they were booked in `date` and this marker in `time`.
 */
export const ZOOM_TIME_MARKER = "Zoom";

export const DEFAULT_ZOOM_SCHEDULER_URL =
  process.env.NEXT_PUBLIC_ZOOM_SCHEDULER_URL || "https://scheduler.zoom.us/anne-m67q90/finance-coaching-session";

/** A session can override the default with its own Zoom Scheduler link (stored in the legacy google_meet_link column). */
export function zoomSchedulerUrl(session?: { google_meet_link?: string | null } | null): string {
  const custom = session?.google_meet_link?.trim();
  return custom && /zoom\.us\//i.test(custom) ? custom : DEFAULT_ZOOM_SCHEDULER_URL;
}

export function isZoomScheduled(booking: { time?: string | null }): boolean {
  return booking.time === ZOOM_TIME_MARKER;
}

/** "Time picked on Zoom" for Zoom bookings, otherwise "4 Dec 2026 · 11:30". */
export function bookingWhen(booking: { date?: string | null; time?: string | null }): string {
  if (isZoomScheduled(booking)) return "Time picked on Zoom";
  const d = booking.date
    ? new Date(booking.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "";
  return [d, booking.time].filter(Boolean).join(" · ");
}
