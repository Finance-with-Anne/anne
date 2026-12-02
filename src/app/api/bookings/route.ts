import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { resend, EMAIL_FROM } from "@/lib/resend";
import { BookingConfirmationEmail } from "@/lib/emails/booking-confirmation";
import { AdminBookingNotifyEmail } from "@/lib/emails/booking-admin-notify";
import { ZOOM_TIME_MARKER, zoomSchedulerUrl } from "@/lib/zoom-scheduler";
import * as React from "react";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? EMAIL_FROM;

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { session_id, client_name, client_email, phone, answers } = body;

  if (!client_name || !client_email || !session_id) {
    return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
  }

  const { data: session, error: sessionErr } = await supabaseAdmin
    .from("booking_sessions")
    .select("*, questions:booking_questions(*)")
    .eq("id", session_id)
    .eq("is_active", true)
    .single();
  if (sessionErr || !session) return NextResponse.json({ error: "Session not found." }, { status: 404 });

  // The client picks their time on Anne's Zoom Scheduler after paying, so no slot is reserved here.
  const today = new Date().toISOString().slice(0, 10);
  const { data: booking, error: bookingErr } = await supabaseAdmin
    .from("bookings")
    .insert({
      client_name,
      client_email,
      phone: phone ?? null,
      service: session.title,
      date: today,
      time: ZOOM_TIME_MARKER,
      session_id,
      answers: answers ?? null,
      status: "pending",
      is_paid: false,
    })
    .select()
    .single();
  if (bookingErr) return NextResponse.json({ error: bookingErr.message }, { status: 500 });

  // If paid, return booking id so frontend can redirect to payment
  if (!session.is_free) {
    return NextResponse.json({ bookingId: booking.id, requiresPayment: true });
  }

  // Free booking: send confirmation with the Zoom Scheduler link
  const schedulerUrl = zoomSchedulerUrl(session);

  await Promise.allSettled([
    resend.emails.send({
      from: EMAIL_FROM,
      to: client_email,
      subject: `Booking Confirmed: ${session.title}`,
      react: React.createElement(BookingConfirmationEmail, {
        clientName: client_name,
        service: session.title,
        date: "",
        time: "",
        zoomSchedulerLink: schedulerUrl,
        answers: answers ?? undefined,
        questions: session.questions ?? [],
        isPaid: false,
      }),
    }),
    resend.emails.send({
      from: EMAIL_FROM,
      to: ADMIN_EMAIL,
      subject: `New Booking: ${client_name} (${session.title})`,
      react: React.createElement(AdminBookingNotifyEmail, {
        clientName: client_name,
        clientEmail: client_email,
        phone: phone ?? undefined,
        service: session.title,
        date: "Client picks it on your Zoom Scheduler",
        time: "",
        answers: answers ?? undefined,
        questions: session.questions ?? [],
      }),
    }),
  ]);

  await supabaseAdmin.from("bookings").update({ status: "confirmed" }).eq("id", booking.id);

  return NextResponse.json({ bookingId: booking.id, requiresPayment: false });
}
