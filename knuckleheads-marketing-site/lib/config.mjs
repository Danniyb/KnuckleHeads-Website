// Edit these to change when meetings can be booked.
export const config = {
  // All availability is defined in this time zone.
  timezone: process.env.BUSINESS_TIMEZONE || "America/New_York",

  meetingMinutes: 30,     // length of a booked call
  slotStepMinutes: 30,    // how often a slot starts (every 30 min)
  bufferMinutes: 0,       // gap kept free before/after existing events
  minNoticeHours: 12,     // earliest a customer can book from now
  maxDaysAhead: 45,       // furthest ahead a customer can book

  // Weekly hours. 0 = Sunday ... 6 = Saturday. Empty array = closed.
  hours: {
    0: [],
    1: [["09:00", "17:00"]],
    2: [["09:00", "17:00"]],
    3: [["09:00", "17:00"]],
    4: [["09:00", "17:00"]],
    5: [["09:00", "15:00"]],
    6: [],
  },

  // Dates that are always closed (holidays, vacations), "YYYY-MM-DD".
  blockedDates: ["2026-12-24", "2026-12-25", "2026-12-31", "2027-01-01"],

  // Must match the service names shown on the site.
  services: [
    "Missed Call Text Back",
    "Automated Review System",
    "Lead Follow Up",
    "Trip Reminder System",
    "Old Customer Reactivation",
    "Google Ads",
    "Google Analytics",
    "Value Ads Package",
    "Full Package",
    "Not sure yet",
  ],
};
