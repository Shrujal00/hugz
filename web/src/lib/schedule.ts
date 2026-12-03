export type Rule = {
  minutes: number[];
  hours: number[];
  days: number[];
  everyMinutes?: number;
  monthDays?: number[];
};

const DAY_NAMES: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const WEEKDAYS = [1, 2, 3, 4, 5];
const WEEKEND = [0, 6];

const PARTS: Record<string, [number, number]> = {
  morning: [9, 0],
  noon: [12, 0],
  midday: [12, 0],
  lunchtime: [12, 30],
  afternoon: [14, 0],
  evening: [18, 0],
  night: [21, 0],
  tonight: [21, 0],
  midnight: [0, 0],
};

function times(text: string): [number, number][] {
  const out: [number, number][] = [];
  const re = /\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?(?=\b|\s|$)/gi;
  for (const m of text.matchAll(re)) {
    const before = text.slice(0, m.index).trimEnd();
    if (!m[2] && !m[3] && !/\b(at|@|by|around)$/i.test(before)) continue;
    let h = Number(m[1]);
    const min = m[2] ? Number(m[2]) : 0;
    const ampm = m[3]?.toLowerCase().replace(/\./g, "");
    if (ampm === "pm" && h < 12) h += 12;
    if (ampm === "am" && h === 12) h = 0;
    if (h > 23 || min > 59) continue;
    out.push([h, min]);
  }
  for (const [word, hm] of Object.entries(PARTS)) {
    if (new RegExp(`\\b${word}\\b`, "i").test(text) && !out.length) out.push(hm);
  }
  return out;
}

function days(text: string): number[] | null {
  const t = text.toLowerCase();
  if (/\b(weekdays?|workdays?|work days?|monday (to|through|-) friday|mon-fri)\b/.test(t)) return WEEKDAYS;
  if (/\bweekends?\b/.test(t)) return WEEKEND;
  const found = new Set<number>();
  for (const [name, n] of Object.entries(DAY_NAMES)) {
    if (new RegExp(`\\b${name}s?\\b`).test(t)) found.add(n);
  }
  return found.size ? [...found].sort() : null;
}

export function parseSchedule(input: string | null | undefined): Rule | null {
  if (!input) return null;
  const t = input.toLowerCase().trim();
  if (!t || /\b(only )?(on request|when (i|you) ask|manually|never)\b/.test(t)) return null;

  const every = t.match(/\bevery\s+(\d{1,3})\s*(minutes?|mins?|hours?|hrs?)\b/);
  if (every) {
    const n = Number(every[1]);
    const mins = every[2].startsWith("h") ? n * 60 : n;
    if (mins < 5 || mins > 24 * 60) return null;
    return { minutes: [], hours: [], days: days(t) ?? ALL_DAYS, everyMinutes: mins };
  }
  if (/\b(every|each)\s+hour\b|\bhourly\b/.test(t)) return { minutes: [0], hours: [...Array(24).keys()], days: days(t) ?? ALL_DAYS };

  const at = times(t);
  const monthDay = t.match(/\b(?:on the\s+)?(\d{1,2})(?:st|nd|rd|th)\b(?:\s+of)?\s+(?:each|every)\s+month\b|\b(?:every|each)\s+month\s+on\s+the\s+(\d{1,2})(?:st|nd|rd|th)?\b/);
  const [h, m] = at[0] ?? [9, 0];

  if (monthDay || /\bmonthly\b|\b(every|each) month\b/.test(t)) {
    const d = Number(monthDay?.[1] ?? monthDay?.[2] ?? 1);
    if (d < 1 || d > 31) return null;
    return { minutes: [m], hours: [h], days: ALL_DAYS, monthDays: [d] };
  }

  const ds = days(t);
  const daily = /\b(every ?day|daily|each day|every (morning|evening|night|afternoon)|each (morning|evening|night))\b/.test(t);
  const weekly = /\b(weekly|every week|each week)\b/.test(t);
  if (!ds && !daily && !weekly && !at.length) return null;
  const hours = [...new Set(at.length ? at.map((x) => x[0]) : [h])];
  const minutes = [...new Set(at.length ? at.map((x) => x[1]) : [m])];
  return { minutes, hours, days: ds ?? (weekly ? [1] : ALL_DAYS) };
}

export function localParts(date: Date, timeZone: string) {
  let tz = timeZone;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
  } catch {
    tz = "UTC";
  }
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    weekday: "short",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  });
  const parts = Object.fromEntries(f.formatToParts(date).map((p) => [p.type, p.value]));
  return {
    weekday: DAY_NAMES[String(parts.weekday).toLowerCase()],
    day: Number(parts.day),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
  };
}

export function isDue(rule: Rule, now: Date, timeZone: string, lastRun: Date | null) {
  const p = localParts(now, timeZone);
  if (!rule.days.includes(p.weekday)) return false;
  if (rule.everyMinutes) {
    if (!lastRun) return true;
    return now.getTime() - lastRun.getTime() >= rule.everyMinutes * 60_000 - 30_000;
  }
  if (rule.monthDays && !rule.monthDays.includes(p.day)) return false;
  if (!rule.hours.includes(p.hour) || !rule.minutes.includes(p.minute)) {
    return catchUp(rule, now, timeZone, lastRun);
  }
  return !lastRun || now.getTime() - lastRun.getTime() > 90_000;
}

function catchUp(rule: Rule, now: Date, timeZone: string, lastRun: Date | null) {
  for (let back = 1; back <= 10; back++) {
    const t = new Date(now.getTime() - back * 60_000);
    const p = localParts(t, timeZone);
    if (!rule.days.includes(p.weekday)) continue;
    if (rule.monthDays && !rule.monthDays.includes(p.day)) continue;
    if (rule.hours.includes(p.hour) && rule.minutes.includes(p.minute)) {
      return !lastRun || lastRun.getTime() < t.getTime() - 30_000;
    }
  }
  return false;
}

export function nextRun(rule: Rule, from: Date, timeZone: string, lastRun: Date | null = null): Date | null {
  if (rule.everyMinutes) return new Date((lastRun ?? from).getTime() + rule.everyMinutes * 60_000);
  const start = Math.ceil(from.getTime() / 60_000) * 60_000;
  for (let i = 0; i < 60 * 24 * 32; i++) {
    const t = new Date(start + i * 60_000);
    const p = localParts(t, timeZone);
    if (!rule.days.includes(p.weekday)) {
      i += 59 - p.minute;
      continue;
    }
    if (rule.monthDays && !rule.monthDays.includes(p.day)) {
      i += 59 - p.minute;
      continue;
    }
    if (rule.hours.includes(p.hour) && rule.minutes.includes(p.minute)) return t;
  }
  return null;
}
