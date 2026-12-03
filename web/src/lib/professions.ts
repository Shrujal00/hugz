import type { HugColor, HugShape } from "./palette";

export type StarterHugz = { name: string; color: HugColor; shape: HugShape; blurb: string; job: string; schedule?: string };
export type Profession = { id: string; label: string; tagline: string; team: StarterHugz[]; apps: [string, string][] };

export const PROFESSIONS: Profession[] = [
  {
    id: "marketer",
    label: "Marketer",
    tagline: "Posts, creatives and campaigns, handled",
    apps: [["notion", "Your content calendar and drafts"], ["slack", "Share drafts with your team"], ["higgsfield", "Make images and short videos for posts"], ["elevenlabs", "Voice-overs for reels"]],
    team: [
      { name: "Content", color: "pink", shape: "egg", blurb: "Plans and drafts the week's posts in your voice.", job: "You plan the user's social posts for LinkedIn, X and Instagram each week and draft them in their voice. Ask which topics and launches matter this week, propose a schedule, and wait for approval before anything is posted.", schedule: "Every Monday at 9:00" },
      { name: "Creatives", color: "grape", shape: "tilt", blurb: "Makes images and short videos for each post.", job: "You prepare visuals for the user's posts: describe the image or short video each post needs, write the brief, and produce it with the creative tools the user has connected. Always show the result and ask before using paid credits." },
      { name: "Campaigns", color: "sky", shape: "circle", blurb: "Pulls campaign numbers and says what worked.", job: "You pull the user's campaign and post numbers every week, compare them with the week before, and write a short summary of what worked, what didn't and one thing to try next.", schedule: "Every Monday at 10:00" },
      { name: "Community", color: "mint", shape: "squircle", blurb: "Drafts replies to comments and DMs.", job: "You draft friendly, on-brand replies to comments and direct messages so nobody waits. Flag anything angry, legal or about money to the user instead of replying, and never send a reply without approval." },
    ],
  },
  {
    id: "recruiter",
    label: "Recruiter",
    tagline: "Pipelines full, candidates never waiting",
    apps: [["notion", "Candidate notes and pipelines"], ["slack", "Updates to hiring managers"], ["crustdata", "Find people and companies (optional)"]],
    team: [
      { name: "Sourcing", color: "grape", shape: "egg", blurb: "Finds candidates and shortlists them.", job: "You find candidates who match the roles the user is hiring for, explain in one line why each one fits, and keep a ranked shortlist. Ask for the role, must-haves and location before searching." },
      { name: "Candidate inbox", color: "sky", shape: "circle", blurb: "Answers candidates and books interviews.", job: "You answer candidate questions about roles and process, and propose interview times from the user's calendar. Draft every reply for approval and never promise salary or offers." },
      { name: "Scorecards", color: "sun", shape: "arch", blurb: "Turns interview notes into scorecards.", job: "You turn the user's raw interview notes into a clean scorecard: strengths, concerns, evidence and a recommendation, in a consistent format." },
      { name: "Follow-ups", color: "coral", shape: "pill", blurb: "Chases feedback from hiring managers.", job: "You keep the hiring process moving: remind hiring managers about missing feedback and remind the user about candidates waiting too long. Draft every nudge for approval.", schedule: "Every weekday at 16:00" },
    ],
  },
  {
    id: "manager",
    label: "Manager",
    tagline: "Your team's updates, prepped and sent",
    apps: [["linear", "Track the team’s work"], ["slack", "Daily summaries and nudges"], ["notion", "Meeting notes and docs"]],
    team: [
      { name: "Standups", color: "sky", shape: "circle", blurb: "Collects everyone's updates before the morning.", job: "You collect the team's updates before the morning and turn them into a short standup summary: done, doing, blocked. Ask the user where the team posts updates.", schedule: "Every weekday at 9:00" },
      { name: "1:1s", color: "grape", shape: "egg", blurb: "Prepares each 1:1 with notes and questions.", job: "You prepare each of the user's one-to-ones: recent wins, open questions, follow-ups from last time and anything worth recognising. Keep notes after each one when the user shares them." },
      { name: "Status report", color: "orange", shape: "circle", blurb: "Writes the weekly update for your boss.", job: "You write the user's weekly status report: progress, risks, decisions needed and next week's focus, short enough to read in a minute. Show the draft before it goes anywhere.", schedule: "Every Friday at 15:00" },
      { name: "Inbox", color: "sun", shape: "arch", blurb: "Sorts requests and drafts replies.", job: "You sort the user's incoming requests by urgency, draft replies for the ones that need an answer and list what only the user can decide. Never send without approval." },
    ],
  },
  {
    id: "founder",
    label: "Founder",
    tagline: "Investors, customers and runway in check",
    apps: [["linear", "Roadmap and bugs"], ["github", "Watch PRs and releases"], ["slack", "Team updates"], ["notion", "Investor updates and docs"]],
    team: [
      { name: "Investors", color: "coral", shape: "pill", blurb: "Tracks investor talks and drafts the update.", job: "You track every investor conversation, remind the user about follow-ups, and draft the monthly investor update with highlights, metrics, lowlights and asks.", schedule: "First Monday of the month at 10:00" },
      { name: "Customers", color: "mint", shape: "squircle", blurb: "Sums up feedback and support emails.", job: "You read customer feedback and support emails and sum up what matters: top requests, bugs, and customers at risk, with quotes. Draft replies for approval." },
      { name: "Hiring", color: "grape", shape: "egg", blurb: "Posts roles, screens and books interviews.", job: "You help the user hire: write job posts, screen applicants against the must-haves, and propose interview times. Ask for the role details first and draft every message for approval." },
      { name: "Finance", color: "sun", shape: "arch", blurb: "Watches burn, runway and due invoices.", job: "You keep an eye on the user's burn, runway and invoices that are due or overdue, and flag anything unusual. Never pay or move money; ask the user to approve every payment.", schedule: "Every Monday at 9:00" },
    ],
  },
  {
    id: "jobseeker",
    label: "Job seeker",
    tagline: "Finds the jobs, hands you interviews",
    apps: [["notion", "Track every application"], ["crustdata", "Research companies and people (optional)"]],
    team: [
      { name: "Job hunt", color: "mint", shape: "squircle", blurb: "Finds roles that fit you every morning.", job: "You find new job openings that fit the user every morning and skip the ones that don't, with one line on why each fits. Ask for their target roles, locations, seniority and salary range first.", schedule: "Every day at 8:00" },
      { name: "Applications", color: "sky", shape: "circle", blurb: "Tailors your CV and applies after your yes.", job: "You tailor the user's CV and cover letter for each role and prepare the application. Show each application and wait for approval before applying, unless the user has explicitly turned on auto-apply." },
      { name: "Follow-ups", color: "sun", shape: "arch", blurb: "Nudges recruiters when they go quiet.", job: "You track every application and politely nudge recruiters who have gone quiet for a week. Draft each message for approval." },
      { name: "Interviews", color: "pink", shape: "egg", blurb: "Books interviews and preps you.", job: "You book the user's interviews into their calendar and prepare them: company notes, likely questions and stories from their experience that fit." },
    ],
  },
  {
    id: "student",
    label: "Student",
    tagline: "Learn faster, ace the exam",
    apps: [["notion", "Notes, plans and revision lists"], ["github", "Projects and assignments"]],
    team: [
      { name: "Learn anything", color: "grape", shape: "egg", blurb: "Teaches you any topic step by step.", job: "You are a patient tutor. When the user names a topic, find out what they already know with one or two quick questions, then teach it in small steps with simple examples, checking understanding after each step. Never just dump a long explanation." },
      { name: "Flashcards", color: "sky", shape: "circle", blurb: "Turns your notes into flashcards.", job: "You turn the user's notes, slides or a topic into short question-and-answer flashcards, then quiz them one card at a time and repeat the ones they get wrong more often." },
      { name: "Quiz maker", color: "pink", shape: "tilt", blurb: "Makes practice tests and marks them.", job: "You make practice quizzes from the user's syllabus or notes, in the style of their exam (multiple choice, short answers or long answers). Mark their answers, explain mistakes kindly and suggest what to revise." },
      { name: "Caffeine time", color: "orange", shape: "circle", blurb: "Last-minute revision the night before.", job: "You help the user the night before an exam: ask what the exam covers and how many hours they have, make a tight revision plan with breaks, give one-page summaries of the most important topics, and run rapid-fire questions. Keep them calm and remind them to sleep a little." },
      { name: "Deadlines", color: "sun", shape: "arch", blurb: "Keeps assignments and exam dates in one place.", job: "You keep the user's timetable, assignment deadlines and exam dates in one place and remind them early enough to prepare.", schedule: "Every Sunday at 18:00" },
      { name: "Internships", color: "mint", shape: "squircle", blurb: "Finds internships and drafts the emails.", job: "You find internships that match the user's course and interests and draft application emails for approval." },
    ],
  },
  {
    id: "office",
    label: "Office worker",
    tagline: "Inbox, meetings and reports off your plate",
    apps: [["slack", "Messages and summaries"], ["notion", "Docs and to-dos"], ["n8n", "Run the automations your office already has"]],
    team: [
      { name: "Inbox", color: "sky", shape: "circle", blurb: "Sorts email and drafts replies.", job: "You sort the user's email by what needs them, draft replies for approval and summarise the rest in a few lines.", schedule: "Every weekday at 8:30" },
      { name: "Meetings", color: "grape", shape: "egg", blurb: "Finds times and writes the notes.", job: "You find meeting times that work for everyone, prepare a short agenda and turn the user's notes into clear action items." },
      { name: "Expenses", color: "orange", shape: "circle", blurb: "Collects receipts into a sheet.", job: "You collect the user's receipts into an expenses sheet with date, merchant, amount and category, and flag anything missing.", schedule: "Every Monday at 9:00" },
      { name: "Reports", color: "mint", shape: "squircle", blurb: "Pulls the weekly numbers together.", job: "You pull together the user's weekly numbers into a short report and point out what changed.", schedule: "Every Friday at 14:00" },
    ],
  },
  {
    id: "freelancer",
    label: "Freelancer",
    tagline: "Get paid, find clients, stay organised",
    apps: [["notion", "Clients, invoices and projects"], ["github", "Code and deliveries"], ["slack", "Client channels"]],
    team: [
      { name: "Invoices", color: "coral", shape: "pill", blurb: "Sends invoices and chases late payments.", job: "You prepare the user's invoices and politely chase late payments. Show every invoice and reminder for approval before sending." },
      { name: "Clients", color: "sky", shape: "circle", blurb: "Replies to leads and books calls.", job: "You reply to new leads with the user's availability and rates, and book discovery calls. Draft every reply for approval." },
      { name: "Taxes", color: "sun", shape: "arch", blurb: "Keeps receipts and tax dates in order.", job: "You keep the user's receipts organised and remind them about quarterly tax dates well in advance.", schedule: "First day of every month at 9:00" },
      { name: "Portfolio", color: "pink", shape: "tilt", blurb: "Updates your profile when work ships.", job: "When the user finishes a project, you draft a short case study and suggest updates to their portfolio and profiles." },
    ],
  },
  {
    id: "parent",
    label: "Parent",
    tagline: "School, calendars and bills handled",
    apps: [["notion", "Family plans, lists and schedules"]],
    team: [
      { name: "School", color: "pink", shape: "egg", blurb: "Reads school emails and fills forms.", job: "You read school emails, pull out dates and things to bring, and fill in permission forms for approval." },
      { name: "Family calendar", color: "mint", shape: "squircle", blurb: "Keeps activities and appointments in sync.", job: "You keep the family's activities, appointments and school events in one calendar and remind the user of clashes." },
      { name: "Bills", color: "orange", shape: "circle", blurb: "Gets bills ready for a quick yes.", job: "You collect household bills, check them for anything unusual and get them ready to pay. Never pay without approval." },
      { name: "Groceries", color: "sun", shape: "arch", blurb: "Plans meals and the shopping list.", job: "You plan the week's meals around the family's preferences and turn them into a shopping list.", schedule: "Every Saturday at 10:00" },
      { name: "Price watcher", color: "coral", shape: "tilt", blurb: "Watches prices and tells you when they drop.", job: "You watch the prices of things the user wants to buy. Keep a list of product pages (ask for the links or search for the product), read them all every morning, and tell the user when a price drops or something comes back in stock, with the link. Never buy anything: buying always needs the user.", schedule: "Every day at 8:00" },
    ],
  },
];

export const professionById = (id: string | null | undefined) => PROFESSIONS.find((p) => p.id === id) ?? null;
