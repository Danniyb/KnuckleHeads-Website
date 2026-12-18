// GET /api/availability?month=2027-01  -> { days: { "2027-01-04": 15, ... } }
// GET /api/availability?date=2027-01-04 -> { slots: [{ time: "09:00", start: "...Z" }, ...] }
import { config as site } from "../../lib/config.mjs";
import { isDemoMode } from "../../lib/calendar.mjs";
import { json } from "../../lib/http.mjs";
import { openSlots } from "../../lib/slots.mjs";
import { DATE_RE, MONTH_RE, pad } from "../../lib/time.mjs";

export default async (req) => {
  const url = new URL(req.url);
  const month = url.searchParams.get("month");
  const date = url.searchParams.get("date");
  const meta = { timezone: site.timezone, meetingMinutes: site.meetingMinutes, demo: isDemoMode() };

  try {
    if (date) {
      if (!DATE_RE.test(date)) return json({ error: "Invalid date" }, 400);
      const slots = (await openSlots([date]))[date];
      return json({ ...meta, date, slots: slots.map((s) => ({ time: s.time, start: new Date(s.start).toISOString() })) });
    }
    if (month) {
      if (!MONTH_RE.test(month)) return json({ error: "Invalid month" }, 400);
      const [y, m] = month.split("-").map(Number);
      const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const dates = Array.from({ length: days }, (_, i) => `${month}-${pad(i + 1)}`);
      const open = await openSlots(dates);
      return json({ ...meta, month, days: Object.fromEntries(dates.map((d) => [d, open[d].length])) });
    }
    return json({ error: "Pass ?month=YYYY-MM or ?date=YYYY-MM-DD" }, 400);
  } catch (err) {
    console.error(err);
    return json({ error: "Could not load availability. Please try again shortly." }, 502);
  }
};

export const config = { path: "/api/availability" };
