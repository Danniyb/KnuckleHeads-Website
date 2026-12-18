// POST /api/book  { date, time, name, email, phone, business, service, notes }
import { config as site } from "../../lib/config.mjs";
import { createEvent } from "../../lib/calendar.mjs";
import { json } from "../../lib/http.mjs";
import { openSlots } from "../../lib/slots.mjs";
import { DATE_RE, TIME_RE } from "../../lib/time.mjs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const clean = (v, max = 200) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let body;
  try { body = await req.json(); } catch { return json({ error: "Invalid request" }, 400); }

  // Honeypot field: real people never fill it in.
  if (body.website) return json({ ok: true });

  const date = clean(body.date, 10);
  const time = clean(body.time, 5);
  const name = clean(body.name, 100);
  const email = clean(body.email, 150);
  const phone = clean(body.phone, 40);
  const business = clean(body.business, 120);
  const service = clean(body.service, 60);
  const notes = String(body.notes ?? "").trim().slice(0, 1500);

  const errors = {};
  if (!DATE_RE.test(date)) errors.date = "Pick a date.";
  if (!TIME_RE.test(time)) errors.time = "Pick a time.";
  if (name.length < 2) errors.name = "Tell us your name.";
  if (!EMAIL_RE.test(email)) errors.email = "Enter a valid email.";
  if (phone && phone.replace(/\D/g, "").length < 7) errors.phone = "Enter a valid phone number.";
  if (service && !site.services.includes(service)) errors.service = "Pick a service.";
  if (Object.keys(errors).length) return json({ error: "Please fix the highlighted fields.", fields: errors }, 400);

  try {
    // Re-check against the live calendar right before booking.
    const slot = (await openSlots([date]))[date].find((s) => s.time === time);
    if (!slot) return json({ error: "Sorry, that time was just taken. Please pick another slot.", code: "slot_taken" }, 409);

    const lines = ["Booked from the website.", "", `Name: ${name}`, `Email: ${email}`];
    if (phone) lines.push(`Phone: ${phone}`);
    if (business) lines.push(`Business: ${business}`);
    if (service) lines.push(`Interested in: ${service}`);
    if (notes) lines.push("", "Notes:", notes);
    const description = lines.join("\n");

    const ev = await createEvent({
      startMs: slot.start,
      endMs: slot.end,
      timezone: site.timezone,
      summary: `Strategy call: ${name}${business ? ` (${business})` : ""}`,
      description,
      location: phone ? `Phone: ${phone}` : undefined,
    });

    return json({
      ok: true,
      demo: !!ev.demo,
      start: new Date(slot.start).toISOString(),
      end: new Date(slot.end).toISOString(),
      timezone: site.timezone,
    });
  } catch (err) {
    console.error(err);
    return json({ error: "We couldn't save your booking. Please try again or email us." }, 502);
  }
};

export const config = { path: "/api/book" };
