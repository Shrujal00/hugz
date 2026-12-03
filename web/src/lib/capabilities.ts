export type Plan = { can: string[]; better: { app: string; name: string; why: string }[]; later: string[] };

const has = (re: RegExp, t: string) => re.test(t);

export function planFor(job: string, schedule: string | null): Plan {
  const t = job.toLowerCase();
  const can: string[] = [];
  const better: Plan["better"] = [];
  const later: string[] = [];

  if (schedule) can.push(`Works on its own: ${schedule.charAt(0).toLowerCase()}${schedule.slice(1)}`);
  if (has(/find|search|price|opening|internship|research|news|look up|compare|candidates|companies|leads/, t)) can.push("Searches and reads the web for you, free");
  if (has(/book|form|apply|application|product page|site|website|portal/, t)) can.push("Uses its own browser and calls you for logins or payments");
  if (has(/notes|slides|cv|résumé|resume|receipt|syllabus|invoice|document|report|scorecard|sheet/, t)) can.push("Reads files you drop into the chat and writes documents");
  if (has(/draft|reply|replies|message|post|email|write/, t)) can.push("Drafts in your voice and shows you before anything is sent");
  can.push("Remembers what matters to you");

  if (has(/notes|track|list|calendar|plan|sheet|pipeline|case study|flashcard|deadline|timetable|meal|shopping/, t)) better.push({ app: "notion", name: "Notion", why: "keep the lists and notes it makes" });
  if (has(/team|standup|hiring manager|slack|channel|status report|updates/, t)) better.push({ app: "slack", name: "Slack", why: "post updates where your team is" });
  if (has(/progress|risks|team's work|issue|bug|roadmap/, t)) better.push({ app: "linear", name: "Linear", why: "read and update your team's issues" });
  if (has(/portfolio|code|repo|github|project/, t)) better.push({ app: "github", name: "GitHub", why: "see your projects and releases" });
  if (has(/visual|image|video|creative/, t)) better.push({ app: "higgsfield", name: "Higgsfield", why: "make the images and videos" });

  if (has(/email|inbox|mail/, t)) later.push("Gmail is coming. For now, paste or forward an email into the chat");
  if (has(/calendar|meeting time|book .*interview|appointments/, t)) later.push("Google Calendar is coming. For now it sends you times to add");

  return { can: can.slice(0, 5), better: better.slice(0, 3), later };
}
