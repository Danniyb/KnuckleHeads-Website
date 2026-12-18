# Knuckleheads Marketing website

A fast, static marketing site with a real booking backend. Customers pick a date and time,
fill in a short form, and the meeting is created directly on the
**knuckleheadsmarketing@gmail.com** Google Calendar. Times already busy on that calendar
(any event you add yourself) are hidden automatically, so there is no double booking.

```
public/              the website (HTML, CSS, JS, logo files)
netlify/functions/   backend API (runs free on Netlify)
  availability.mjs   GET /api/availability  -> open days / open times
  book.mjs           POST /api/book         -> creates the Google Calendar event
lib/config.mjs       business hours, meeting length, holidays  <- edit this
lib/calendar.mjs     Google Calendar connection
scripts/dev-server.mjs  local preview, no installs needed
test/                automated tests (npm test)
```

## 1. Preview on your computer (2 minutes)

Needs Node.js 18+ (https://nodejs.org).

```bash
node scripts/dev-server.mjs
# open http://localhost:8888
```

Without Google keys it runs in **DEMO MODE**: bookings work but are only kept in memory.

## 2. Connect the Google Calendar (one time, ~10 minutes, free)

The site books through a Google "service account" (a robot user) that you give permission to
your calendar.

1. Sign in to https://console.cloud.google.com with knuckleheadsmarketing@gmail.com.
2. Create a project (e.g. "Knuckleheads Website").
3. Go to **APIs & Services > Library**, search **Google Calendar API**, click **Enable**.
4. Go to **IAM & Admin > Service Accounts > Create service account**. Name it `booking-bot`. Skip the optional role steps.
5. Open the new service account > **Keys > Add key > Create new key > JSON**. A `.json` file downloads. Keep it private.
6. Open https://calendar.google.com > **Settings** (gear) > under *Settings for my calendars* click your calendar >
   **Share with specific people > Add people** > paste the service account email
   (looks like `booking-bot@your-project.iam.gserviceaccount.com`) > permission
   **Make changes to events** > Send.

## 3. Deploy free on Netlify

Option A, from GitHub (recommended, auto-deploys on every change):
1. Put this folder in a GitHub repository.
2. https://app.netlify.com > **Add new site > Import an existing project** > pick the repo.
   Netlify reads `netlify.toml`, so leave the build settings as they are. Deploy.

Option B, from your computer:
```bash
npm install -g netlify-cli
netlify login
netlify deploy --prod
```
(Dragging the folder onto Netlify Drop does **not** deploy the booking backend; use A or B.)

Then add the keys: **Site configuration > Environment variables > Add a variable**:

| Key | Value |
|---|---|
| `GOOGLE_CALENDAR_ID` | `knuckleheadsmarketing@gmail.com` |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | `client_email` from the JSON file |
| `GOOGLE_PRIVATE_KEY` | `private_key` from the JSON file (the whole thing, from `-----BEGIN` to `END PRIVATE KEY-----\n`) |
| `BUSINESS_TIMEZONE` (optional) | defaults to `America/New_York` |

Redeploy (**Deploys > Trigger deploy**). The "DEMO MODE" note under the calendar disappears
when the keys are working. Make a test booking and check your Google Calendar.

Your site will live at `https://<name>.netlify.app`. When you buy a domain, add it under
**Domain management**; HTTPS is free and automatic.

## Changing hours, meeting length or holidays

Edit `lib/config.mjs`:
- `hours`: weekly open hours per day (0 = Sunday)
- `meetingMinutes`, `slotStepMinutes`, `bufferMinutes`
- `minNoticeHours`, `maxDaysAhead`
- `blockedDates`: days off

You can also just add events or all-day "busy" blocks in Google Calendar; those times
disappear from the site automatically.

## Changing services or prices

- Service list + descriptions: `SERVICES` at the top of `public/app.js`
- Packages: the `#packages` section of `public/index.html`
- If you rename a service, update `services` in `lib/config.mjs` too.

## Notes

- Customers get "Add to Google Calendar" and ".ics" buttons after booking. The event on your
  calendar includes their name, email, phone, business, interest and notes.
- A Google service account on a regular Gmail account can't send calendar invites to guests,
  so the customer isn't added as an attendee. Reply to them from the booking details.
- `npm test` runs the backend tests (no network needed).
