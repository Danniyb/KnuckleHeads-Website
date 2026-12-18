// Knuckleheads Marketing — site interactions + booking widget

const SERVICES = [
  { name: "Missed Call Text Back", price: "$75", per: "/mo",
    desc: "Miss a call, never miss the customer. Anyone who calls and doesn’t reach you gets an instant text so the conversation keeps going instead of going to a competitor." },
  { name: "Automated Review System", price: "$75", per: "/mo",
    desc: "Happy customers get a friendly, automatic nudge to leave a Google review. More stars, more trust, more calls." },
  { name: "Lead Follow Up", price: "$75", per: "/mo",
    desc: "Every new lead gets a fast, personal follow-up by text and email, then a sequence that keeps checking in until they book." },
  { name: "Trip Reminder System", price: "$75", per: "/mo",
    desc: "Automatic reminders before every appointment or trip so customers show up on time and no-shows drop." },
  { name: "Old Customer Reactivation", price: "$75", per: "/mo",
    desc: "Your past customers are your easiest sale. We reach back out with timely offers that bring them back through the door." },
  { name: "Google Ads", price: "$800", per: "/mo", extra: "+ $500 setup",
    desc: "Search campaigns built and managed by us, aimed at people actively looking for what you sell in your area." },
  { name: "Google Analytics", price: "Ask us", per: "",
    desc: "Know what’s working. We set up tracking and reporting so you can see where every call, form and sale comes from." },
];

const OTHER_OPTIONS = ["Value Ads Package", "Full Package", "Not sure yet"];

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* ---------- Nav ---------- */
const nav = $(".nav");
const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 40);
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });
$(".nav__toggle").addEventListener("click", (e) => {
  const open = nav.classList.toggle("is-open");
  e.currentTarget.setAttribute("aria-expanded", String(open));
});
$$(".nav__links a").forEach((a) => a.addEventListener("click", () => nav.classList.remove("is-open")));
$("#year").textContent = new Date().getFullYear();

/* ---------- Services list ---------- */
const svcList = $("#svc-list");
svcList.innerHTML = SERVICES.map((s, i) => `
  <li class="svc reveal" tabindex="0" role="button" aria-expanded="false">
    <span class="svc__n">${String(i + 1).padStart(2, "0")}</span>
    <span class="svc__name">${s.name}</span>
    <span class="svc__price"><b>${s.price}</b>${s.per}${s.extra ? `<br>${s.extra}` : ""}</span>
    <span class="svc__arrow" aria-hidden="true">→</span>
    <div class="svc__body"><div>
      <p>${s.desc}</p>
      <a href="#book" data-service="${s.name}">Book a call about this →</a>
    </div></div>
  </li>`).join("");
$$(".svc").forEach((li) => {
  const toggle = (e) => {
    if (e.target.closest("a")) return;
    const open = li.classList.toggle("is-open");
    li.setAttribute("aria-expanded", String(open));
  };
  li.addEventListener("click", toggle);
  li.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(e); } });
});

/* ---------- Reveal on scroll ---------- */
const io = new IntersectionObserver((entries) => {
  entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } });
}, { threshold: 0.12 });
$$(".reveal").forEach((el) => io.observe(el));

/* ---------- Booking ---------- */
const serviceSelect = $("#service-select");
serviceSelect.innerHTML = `<option value="">Choose one (optional)</option>` +
  [...SERVICES.map((s) => s.name), ...OTHER_OPTIONS].map((n) => `<option>${n}</option>`).join("");

// "Book this" buttons preselect the service.
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-service]");
  if (a) serviceSelect.value = a.dataset.service;
});

const state = { month: null, monthData: {}, date: null, time: null, start: null, tz: "America/New_York", minutes: 30, demo: false };
const visitorTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const grid = $("#cal-grid");
const title = $("#cal-title");
const timesList = $("#times-list");
const form = $("#book-form");
const submit = $("#book-submit");
const errorEl = $("#form-error");

const ymd = (y, m, d) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const monthKey = (y, m) => `${y}-${String(m).padStart(2, "0")}`;
const parseDate = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const tzShort = (tz, date = new Date()) =>
  new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" }).formatToParts(date).find((p) => p.type === "timeZoneName")?.value || tz;
const fmtTime = (iso, tz) => new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(new Date(iso));
const fmtLong = (iso, tz) => new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(iso));

const now = new Date();
let viewY = now.getFullYear();
let viewM = now.getMonth() + 1;
const firstKey = monthKey(viewY, viewM);
const lastMonth = new Date(now.getFullYear(), now.getMonth() + 2, 1); // show up to 3 months
const lastKey = monthKey(lastMonth.getFullYear(), lastMonth.getMonth() + 1);

function setStep(n) {
  $$(".booker__steps span").forEach((s) => {
    const k = Number(s.dataset.step);
    s.classList.toggle("is-active", k === n);
    s.classList.toggle("is-done", k < n);
  });
}

async function api(path, opts) {
  const res = await fetch(path, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong"), { data, status: res.status });
  return data;
}

function renderMonth(loading = false) {
  const key = monthKey(viewY, viewM);
  title.textContent = new Date(viewY, viewM - 1, 1).toLocaleString("en-US", { month: "long", year: "numeric" });
  $("#cal-prev").disabled = key <= firstKey;
  $("#cal-next").disabled = key >= lastKey;
  const days = state.monthData[key] || {};
  const firstDow = new Date(viewY, viewM - 1, 1).getDay();
  const count = new Date(viewY, viewM, 0).getDate();
  const today = ymd(now.getFullYear(), now.getMonth() + 1, now.getDate());
  let html = "";
  for (let i = 0; i < firstDow; i++) html += `<span></span>`;
  for (let d = 1; d <= count; d++) {
    const ds = ymd(viewY, viewM, d);
    const open = (days[ds] || 0) > 0;
    const cls = ["cal__day", open && "is-open", ds === today && "is-today", ds === state.date && "is-selected", loading && "is-loading"].filter(Boolean).join(" ");
    const label = parseDate(ds).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) + (open ? `, ${days[ds]} times open` : ", unavailable");
    html += `<button type="button" class="${cls}" data-date="${ds}" ${open ? "" : "disabled"} aria-label="${label}">${d}</button>`;
  }
  grid.innerHTML = html;
}

async function loadMonth() {
  const key = monthKey(viewY, viewM);
  renderMonth(!state.monthData[key]);
  if (state.monthData[key]) return;
  try {
    const data = await api(`/api/availability?month=${key}`);
    state.monthData[key] = data.days;
    state.tz = data.timezone; state.minutes = data.meetingMinutes; state.demo = data.demo;
    $("#cal-tz").textContent = `${state.minutes}-minute call · times shown in ${tzShort(state.tz)}` +
      (visitorTz !== state.tz ? ` (your time in brackets)` : "") + (state.demo ? " · DEMO MODE" : "");
    // Jump forward if the current month has nothing left.
    if (key === firstKey && !Object.values(data.days).some((n) => n > 0) && key < lastKey) {
      viewM++; if (viewM > 12) { viewM = 1; viewY++; }
      return loadMonth();
    }
  } catch (e) {
    $("#cal-tz").textContent = "Couldn’t load availability. Please refresh, or email knuckleheadsmarketing@gmail.com.";
  }
  if (monthKey(viewY, viewM) === key) renderMonth();
}

$("#cal-prev").addEventListener("click", () => { viewM--; if (viewM < 1) { viewM = 12; viewY--; } loadMonth(); });
$("#cal-next").addEventListener("click", () => { viewM++; if (viewM > 12) { viewM = 1; viewY++; } loadMonth(); });

grid.addEventListener("click", (e) => {
  const btn = e.target.closest(".cal__day.is-open");
  if (!btn) return;
  selectDate(btn.dataset.date);
});

async function selectDate(ds) {
  state.date = ds; state.time = null; state.start = null;
  renderMonth(); updateForm(); setStep(2);
  $("#times-title").textContent = parseDate(ds).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  $("#times-sub").textContent = "Loading open times…";
  timesList.innerHTML = "";
  try {
    const data = await api(`/api/availability?date=${ds}`);
    if (state.date !== ds) return;
    $("#times-sub").textContent = data.slots.length ? "Pick a time." : "";
    timesList.innerHTML = data.slots.length
      ? data.slots.map((s) => {
          const local = visitorTz !== state.tz ? ` <small>(${fmtTime(s.start, visitorTz)})</small>` : "";
          return `<button type="button" class="time" role="option" aria-selected="false" data-time="${s.time}" data-start="${s.start}">${fmtTime(s.start, state.tz)}${local}</button>`;
        }).join("")
      : `<p class="times__empty">That day just filled up. Try another date.</p>`;
  } catch {
    $("#times-sub").textContent = "Couldn’t load times. Please try again.";
  }
}

timesList.addEventListener("click", (e) => {
  const b = e.target.closest(".time");
  if (!b) return;
  $$(".time", timesList).forEach((x) => x.setAttribute("aria-selected", "false"));
  b.setAttribute("aria-selected", "true");
  state.time = b.dataset.time; state.start = b.dataset.start;
  updateForm(); setStep(3);
  if (window.innerWidth < 1080) form.scrollIntoView({ behavior: "smooth", block: "start" });
  else form.querySelector("input[name=name]").focus({ preventScroll: true });
});

function updateForm() {
  const when = $("#form-when");
  if (state.start) {
    when.textContent = fmtLong(state.start, state.tz);
    when.classList.add("is-set");
  } else {
    when.textContent = state.date ? "Now pick a time." : "Pick a date and time first.";
    when.classList.remove("is-set");
  }
  submit.disabled = !state.start;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  errorEl.textContent = "";
  $$(".is-invalid", form).forEach((el) => el.classList.remove("is-invalid"));
  const fd = Object.fromEntries(new FormData(form));
  const missing = [];
  if (!fd.name.trim()) missing.push("name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fd.email.trim())) missing.push("email");
  if (missing.length) {
    missing.forEach((n) => form.elements[n].classList.add("is-invalid"));
    errorEl.textContent = "Please add your name and a valid email.";
    form.elements[missing[0]].focus();
    return;
  }
  submit.disabled = true;
  submit.textContent = "Booking…";
  try {
    const data = await api("/api/book", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...fd, date: state.date, time: state.time }),
    });
    showSuccess(data);
  } catch (err) {
    errorEl.textContent = err.message;
    if (err.data?.fields) Object.keys(err.data.fields).forEach((n) => form.elements[n]?.classList.add("is-invalid"));
    if (err.status === 409) { // slot taken: refresh
      delete state.monthData[monthKey(viewY, viewM)];
      await loadMonth();
      if (state.date) selectDate(state.date);
    }
    submit.disabled = !state.start;
  } finally {
    submit.textContent = "Confirm booking";
  }
});

function showSuccess({ start, end, demo }) {
  $(".booker__steps").hidden = true;
  $(".booker__grid").hidden = true;
  $("#success").hidden = false;
  $("#success-when").textContent = fmtLong(start, state.tz) + (demo ? " (demo booking, not saved to Google Calendar)" : "");
  const g = (iso) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const text = "Strategy call with Knuckleheads Marketing";
  const details = "Free 30-minute strategy call. Questions? knuckleheadsmarketing@gmail.com";
  $("#add-google").href = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(text)}&dates=${g(start)}/${g(end)}&details=${encodeURIComponent(details)}`;
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Knuckleheads Marketing//Booking//EN", "BEGIN:VEVENT",
    `UID:${Date.now()}@knuckleheadsmarketing`, `DTSTAMP:${g(new Date().toISOString())}`,
    `DTSTART:${g(start)}`, `DTEND:${g(end)}`, `SUMMARY:${text}`, `DESCRIPTION:${details}`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  $("#add-ics").href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  $("#booker").scrollIntoView({ behavior: "smooth", block: "center" });
}

updateForm();
loadMonth();
