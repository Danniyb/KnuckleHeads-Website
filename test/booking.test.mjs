import test from "node:test";
import assert from "node:assert/strict";
import { zonedToUtc, addDays, todayInTz } from "../lib/time.mjs";
import { candidateSlots } from "../lib/slots.mjs";
import { config } from "../lib/config.mjs";
import availability from "../netlify/functions/availability.mjs";
import book from "../netlify/functions/book.mjs";

delete process.env.GOOGLE_PRIVATE_KEY; // force demo mode

test("zonedToUtc handles EST and EDT", () => {
  assert.equal(new Date(zonedToUtc("2027-01-04", "09:00", "America/New_York")).toISOString(), "2027-01-04T14:00:00.000Z");
  assert.equal(new Date(zonedToUtc("2027-07-05", "09:00", "America/New_York")).toISOString(), "2027-07-05T13:00:00.000Z");
});

test("candidate slots follow weekly hours, notice and blocked dates", () => {
  const now = Date.parse("2027-01-01T12:00:00Z"); // Friday
  assert.equal(candidateSlots("2027-01-02", now).length, 0); // Saturday
  const mon = candidateSlots("2027-01-04", now);
  assert.equal(mon.length, 16); // 9-17, 30 min
  assert.equal(mon[0].time, "09:00");
  assert.equal(mon.at(-1).time, "16:30");
  assert.equal(candidateSlots("2027-01-01", now).length, 0); // blocked holiday
  assert.equal(candidateSlots(addDays("2027-01-01", config.maxDaysAhead + 1), now).length, 0);
});

function nextOpenDate() {
  let d = addDays(todayInTz(config.timezone), 2);
  while (!candidateSlots(d).length) d = addDays(d, 1);
  return d;
}

test("availability + booking + double-booking protection (demo mode)", async () => {
  const date = nextOpenDate();
  const r1 = await (await availability(new Request(`http://x/api/availability?date=${date}`))).json();
  assert.ok(r1.demo);
  assert.ok(r1.slots.length > 0);
  const time = r1.slots[0].time;

  const post = (body) => book(new Request("http://x/api/book", { method: "POST", body: JSON.stringify(body) }));
  const ok = await post({ date, time, name: "Test Person", email: "t@example.com", service: "Google Ads" });
  assert.equal(ok.status, 200);

  const again = await post({ date, time, name: "Other", email: "o@example.com" });
  assert.equal(again.status, 409);

  const r2 = await (await availability(new Request(`http://x/api/availability?date=${date}`))).json();
  assert.ok(!r2.slots.some((s) => s.time === time));

  const month = await (await availability(new Request(`http://x/api/availability?month=${date.slice(0, 7)}`))).json();
  assert.equal(month.days[date], r2.slots.length);

  const bad = await post({ date, time: r2.slots[0].time, name: "", email: "nope" });
  assert.equal(bad.status, 400);
});
