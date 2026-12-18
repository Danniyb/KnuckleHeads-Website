// Google Calendar access with a service account (no dependencies).
//
// Required environment variables (set them in Netlify > Site configuration > Environment variables):
//   GOOGLE_CALENDAR_ID            e.g. knuckleheadsmarketing@gmail.com
//   GOOGLE_SERVICE_ACCOUNT_EMAIL  e.g. booking-bot@your-project.iam.gserviceaccount.com
//   GOOGLE_PRIVATE_KEY            the "private_key" value from the service account JSON key
//
// If they are missing, the site runs in DEMO MODE: bookings are kept in memory only
// and never reach a real calendar. Useful for previewing locally.

import crypto from "node:crypto";

const SCOPE = "https://www.googleapis.com/auth/calendar";
const API = "https://www.googleapis.com/calendar/v3";

export function isDemoMode() {
  return !(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_PRIVATE_KEY && process.env.GOOGLE_CALENDAR_ID);
}

const calendarId = () => process.env.GOOGLE_CALENDAR_ID;

// ---------- auth ----------
let cachedToken = null; // { token, exp }

function b64url(input) {
  return Buffer.from(input).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
}

async function accessToken() {
  if (cachedToken && cachedToken.exp > Date.now() + 60_000) return cachedToken.token;
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({
    iss: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    scope: SCOPE,
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  }));
  const key = process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n");
  const sig = crypto.createSign("RSA-SHA256").update(`${header}.${claim}`).sign(key);
  const jwt = `${header}.${claim}.${b64url(sig)}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
  });
  if (!res.ok) throw new Error(`Google auth failed: ${res.status} ${await res.text()}`);
  const data = await res.json();
  cachedToken = { token: data.access_token, exp: Date.now() + data.expires_in * 1000 };
  return cachedToken.token;
}

async function gfetch(path, init = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${await accessToken()}`, "content-type": "application/json", ...(init.headers || {}) },
  });
  if (!res.ok) throw new Error(`Google Calendar error: ${res.status} ${await res.text()}`);
  return res.json();
}

// ---------- demo store ----------
const demoEvents = globalThis.__kmDemoEvents || (globalThis.__kmDemoEvents = []);

// ---------- public API ----------

/** Busy intervals [{start: ms, end: ms}] between two instants. */
export async function getBusy(timeMinMs, timeMaxMs) {
  if (isDemoMode()) {
    return demoEvents.filter((e) => e.end > timeMinMs && e.start < timeMaxMs).map(({ start, end }) => ({ start, end }));
  }
  const data = await gfetch("/freeBusy", {
    method: "POST",
    body: JSON.stringify({
      timeMin: new Date(timeMinMs).toISOString(),
      timeMax: new Date(timeMaxMs).toISOString(),
      items: [{ id: calendarId() }],
    }),
  });
  const cal = data.calendars?.[calendarId()];
  if (cal?.errors?.length) throw new Error(`Calendar not readable: ${JSON.stringify(cal.errors)}. Share the calendar with the service account.`);
  return (cal?.busy || []).map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) }));
}

/** Create the meeting on the calendar. Returns { id, htmlLink }. */
export async function createEvent({ startMs, endMs, timezone, summary, description, location }) {
  if (isDemoMode()) {
    const id = `demo-${crypto.randomUUID()}`;
    demoEvents.push({ id, start: startMs, end: endMs, summary });
    return { id, htmlLink: null, demo: true };
  }
  const ev = await gfetch(`/calendars/${encodeURIComponent(calendarId())}/events`, {
    method: "POST",
    body: JSON.stringify({
      summary,
      description,
      location,
      start: { dateTime: new Date(startMs).toISOString(), timeZone: timezone },
      end: { dateTime: new Date(endMs).toISOString(), timeZone: timezone },
      reminders: { useDefault: true },
      colorId: "6",
    }),
  });
  return { id: ev.id, htmlLink: ev.htmlLink };
}
