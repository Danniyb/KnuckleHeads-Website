import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

test("Google mode: signs JWT, reads free/busy and creates the event", async () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = "bot@proj.iam.gserviceaccount.com";
  process.env.GOOGLE_PRIVATE_KEY = privateKey.export({ type: "pkcs8", format: "pem" }).replace(/\n/g, "\\n");
  process.env.GOOGLE_CALENDAR_ID = "knuckleheadsmarketing@gmail.com";

  const calls = [];
  const busy = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).startsWith("https://oauth2.googleapis.com/token")) {
      const jwt = new URLSearchParams(init.body).get("assertion");
      const [h, c, s] = jwt.split(".");
      assert.ok(crypto.createVerify("RSA-SHA256").update(`${h}.${c}`).verify(publicKey, Buffer.from(s, "base64url")));
      return Response.json({ access_token: "tok", expires_in: 3600 });
    }
    if (String(url).endsWith("/freeBusy")) {
      return Response.json({ calendars: { "knuckleheadsmarketing@gmail.com": { busy } } });
    }
    if (String(url).includes("/events")) {
      const ev = JSON.parse(init.body);
      busy.push({ start: ev.start.dateTime, end: ev.end.dateTime });
      return Response.json({ id: "ev1", htmlLink: "https://calendar.google.com/x" });
    }
    throw new Error("unexpected " + url);
  };

  const { candidateSlots } = await import("../lib/slots.mjs");
  const { addDays, todayInTz } = await import("../lib/time.mjs");
  const book = (await import("../netlify/functions/book.mjs")).default;
  let date = addDays(todayInTz("America/New_York"), 2);
  while (!candidateSlots(date).length) date = addDays(date, 1);
  const time = candidateSlots(date)[0].time;

  const post = () => book(new Request("http://x/api/book", { method: "POST", body: JSON.stringify({ date, time, name: "Jo", email: "jo@example.com", business: "Jo's Plumbing" }) }));
  const res = await post();
  assert.equal(res.status, 200, await res.clone().text());
  const evCall = calls.find((c) => c.url.includes("/calendars/knuckleheadsmarketing%40gmail.com/events"));
  assert.ok(evCall);
  assert.equal(evCall.init.headers.authorization, "Bearer tok");
  assert.match(JSON.parse(evCall.init.body).summary, /Strategy call: Jo/);

  // Busy in Google now -> second attempt refused
  assert.equal((await post()).status, 409);
});
