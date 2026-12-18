import { config } from "./config.mjs";
import { getBusy } from "./calendar.mjs";
import { addDays, fromMinutes, todayInTz, toMinutes, weekday, zonedToUtc } from "./time.mjs";

/** Candidate slots for one date, ignoring the calendar. [{time, start, end}] */
export function candidateSlots(dateStr, now = Date.now(), cfg = config) {
  const tz = cfg.timezone;
  const today = todayInTz(tz, now);
  if (dateStr < today || dateStr > addDays(today, cfg.maxDaysAhead)) return [];
  if (cfg.blockedDates.includes(dateStr)) return [];
  const ranges = cfg.hours[weekday(dateStr)] || [];
  const earliest = now + cfg.minNoticeHours * 3600_000;
  const out = [];
  for (const [from, to] of ranges) {
    for (let m = toMinutes(from); m + cfg.meetingMinutes <= toMinutes(to); m += cfg.slotStepMinutes) {
      const time = fromMinutes(m);
      const start = zonedToUtc(dateStr, time, tz);
      const end = start + cfg.meetingMinutes * 60_000;
      if (start >= earliest) out.push({ time, start, end });
    }
  }
  return out;
}

function isFree(slot, busy, cfg) {
  const pad = cfg.bufferMinutes * 60_000;
  return !busy.some((b) => slot.start - pad < b.end && slot.end + pad > b.start);
}

/** Open slots for a list of dates, checked against the calendar in one call. */
export async function openSlots(dates, now = Date.now(), cfg = config) {
  const byDate = Object.fromEntries(dates.map((d) => [d, candidateSlots(d, now, cfg)]));
  const all = Object.values(byDate).flat();
  if (!all.length) return Object.fromEntries(dates.map((d) => [d, []]));
  const pad = cfg.bufferMinutes * 60_000;
  const busy = await getBusy(Math.min(...all.map((s) => s.start)) - pad, Math.max(...all.map((s) => s.end)) + pad);
  return Object.fromEntries(Object.entries(byDate).map(([d, slots]) => [d, slots.filter((s) => isFree(s, busy, cfg))]));
}
