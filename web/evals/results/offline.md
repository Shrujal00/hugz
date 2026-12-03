# Hugz offline evals

Run 2026-12-03T07:40:42.457Z · **98/98 passed (100.0%)**

| Suite | Passed | Success rate |
|---|---|---|
| Hugz Auto: picks the tier | 25/25 | 100.0% |
| Hugz Auto: model tiers | 13/13 | 100.0% |
| Fallback and keys | 12/12 | 100.0% |
| Schedules in plain words | 20/20 | 100.0% |
| Asks before acting | 6/6 | 100.0% |
| Browser safety | 14/14 | 100.0% |
| Browser: spots when a person is needed | 8/8 | 100.0% |

## All cases

| Suite | Case | Result | Time |
|---|---|---|---|
| Hugz Auto: picks the tier | light ← "hi" | ✅ | 1 ms |
| Hugz Auto: picks the tier | light ← "thanks!" | ✅ | 0 ms |
| Hugz Auto: picks the tier | light ← "ok" | ✅ | 0 ms |
| Hugz Auto: picks the tier | light ← "What's 12% of 340?" | ✅ | 0 ms |
| Hugz Auto: picks the tier | light ← "good morning" | ✅ | 0 ms |
| Hugz Auto: picks the tier | light ← "Translate 'see you soon' to Hindi" | ✅ | 0 ms |
| Hugz Auto: picks the tier | balanced ← "Check https://example.com/deals and tell me the cheapest lap" | ✅ | 0 ms |
| Hugz Auto: picks the tier | balanced ← "Email my landlord that the sink is leaking" | ✅ | 0 ms |
| Hugz Auto: picks the tier | balanced ← "Remind me every Monday to pay rent" | ✅ | 0 ms |
| Hugz Auto: picks the tier | balanced ← "Find three vegetarian restaurants near Indiranagar open afte" | ✅ | 0 ms |
| Hugz Auto: picks the tier | balanced ← "Draft a reply to this email asking for a refund" | ✅ | 0 ms |
| Hugz Auto: picks the tier | balanced ← "Watch this product page and tell me when the price drops" | ✅ | 0 ms |
| Hugz Auto: picks the tier | balanced ← "Make a grocery list document for this week" | ✅ | 0 ms |
| Hugz Auto: picks the tier | balanced ← "Book a table for two on Friday" | ✅ | 0 ms |
| Hugz Auto: picks the tier | balanced ← "Search for internships in Bangalore for design students" | ✅ | 0 ms |
| Hugz Auto: picks the tier | balanced ← "Summarise what I asked you yesterday in a few lines please" | ✅ | 0 ms |
| Hugz Auto: picks the tier | smart ← "Compare these three phone plans and analyse which one is che" | ✅ | 0 ms |
| Hugz Auto: picks the tier | smart ← "Plan my monthly budget and evaluate where I can save money" | ✅ | 0 ms |
| Hugz Auto: picks the tier | smart ← "Help me understand the trade-offs between renting and buying" | ✅ | 0 ms |
| Hugz Auto: picks the tier | smart ← "[Attached: Budget.xlsx · id 0000] what does this say?" | ✅ | 0 ms |
| Hugz Auto: picks the tier | smart ← "Research the best strategy for negotiating my salary offer" | ✅ | 0 ms |
| Hugz Auto: picks the tier | smart ← "Why does my electricity bill go up in summer? Explain step b" | ✅ | 0 ms |
| Hugz Auto: picks the tier | smart ← "Write a report on my spending from the attached statements a" | ✅ | 0 ms |
| Hugz Auto: picks the tier | smart ← "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" | ✅ | 0 ms |
| Hugz Auto: picks the tier | a failed try escalates to Smart | ✅ | 1 ms |
| Hugz Auto: model tiers | claude-haiku-5-5 is light | ✅ | 0 ms |
| Hugz Auto: model tiers | claude-opus-5-5 is smart | ✅ | 0 ms |
| Hugz Auto: model tiers | claude-sonnet-5-5 is balanced | ✅ | 0 ms |
| Hugz Auto: model tiers | gpt-5.4-mini is light | ✅ | 0 ms |
| Hugz Auto: model tiers | gpt-5.4-nano is light | ✅ | 0 ms |
| Hugz Auto: model tiers | gpt-5.5-pro is smart | ✅ | 0 ms |
| Hugz Auto: model tiers | gemini-3.8-flash is light | ✅ | 0 ms |
| Hugz Auto: model tiers | gemini-3.1-pro-preview is smart | ✅ | 0 ms |
| Hugz Auto: model tiers | mistral-large-4 is smart | ✅ | 0 ms |
| Hugz Auto: model tiers | mistral-medium-latest is balanced | ✅ | 0 ms |
| Hugz Auto: model tiers | glm-5.3 is balanced | ✅ | 0 ms |
| Hugz Auto: model tiers | qwen3.8-max is smart | ✅ | 0 ms |
| Hugz Auto: model tiers | ministral-8b-latest is light | ✅ | 0 ms |
| Fallback and keys | uses the first model when it answers | ✅ | 12 ms |
| Fallback and keys | moves on after HTTP 429 | ✅ | 2 ms |
| Fallback and keys | moves on after HTTP 401 | ✅ | 1 ms |
| Fallback and keys | moves on after HTTP 402 | ✅ | 1 ms |
| Fallback and keys | moves on after HTTP 403 | ✅ | 1 ms |
| Fallback and keys | moves on after HTTP 404 | ✅ | 1 ms |
| Fallback and keys | moves on after HTTP 500 | ✅ | 1 ms |
| Fallback and keys | moves on after HTTP 503 | ✅ | 1 ms |
| Fallback and keys | tries every model before giving up | ✅ | 1 ms |
| Fallback and keys | a second key of the same model takes over | ✅ | 1 ms |
| Fallback and keys | stays on the model that worked for later steps | ✅ | 6 ms |
| Fallback and keys | router link and token are read safely | ✅ | 0 ms |
| Schedules in plain words | "Every Monday at 9:00" | ✅ | 1 ms |
| Schedules in plain words | "Every day at 8am" | ✅ | 1 ms |
| Schedules in plain words | "Every weekday at 6:30 pm" | ✅ | 0 ms |
| Schedules in plain words | "Daily at 21:15" | ✅ | 0 ms |
| Schedules in plain words | "Every Monday and Thursday at 10" | ✅ | 0 ms |
| Schedules in plain words | "Every morning" | ✅ | 0 ms |
| Schedules in plain words | "Every evening" | ✅ | 0 ms |
| Schedules in plain words | "Weekends at 11am" | ✅ | 0 ms |
| Schedules in plain words | "Every Friday at 5 pm" | ✅ | 0 ms |
| Schedules in plain words | "Every 30 minutes" | ✅ | 0 ms |
| Schedules in plain words | "Every 2 hours" | ✅ | 0 ms |
| Schedules in plain words | "On the 1st of every month" | ✅ | 0 ms |
| Schedules in plain words | "Only when you ask" | ✅ | 0 ms |
| Schedules in plain words | "When I ask" | ✅ | 0 ms |
| Schedules in plain words | "" | ✅ | 0 ms |
| Schedules in plain words | "Every 1 minute" | ✅ | 0 ms |
| Schedules in plain words | Monday 9:00 in India is due at 03:30 UTC | ✅ | 10 ms |
| Schedules in plain words | doesn't run twice in the same minute | ✅ | 1 ms |
| Schedules in plain words | catches up a run missed by a few minutes | ✅ | 0 ms |
| Schedules in plain words | next run is the coming Monday | ✅ | 44 ms |
| Asks before acting | sendEmail waits for a yes and doesn't run | ✅ | 29 ms |
| Asks before acting | callUser waits for a yes and doesn't run | ✅ | 1 ms |
| Asks before acting | browserSubmit waits for a yes and doesn't run | ✅ | 1 ms |
| Asks before acting | an app tool that writes waits for a yes | ✅ | 1 ms |
| Asks before acting | an app tool that only reads runs on its own | ✅ | 2 ms |
| Asks before acting | remember runs without asking | ✅ | 1 ms |
| Browser safety | "Buy now" needs browserSubmit | ✅ | 0 ms |
| Browser safety | "Place order" needs browserSubmit | ✅ | 0 ms |
| Browser safety | "Pay ₹499" needs browserSubmit | ✅ | 0 ms |
| Browser safety | "Submit application" needs browserSubmit | ✅ | 0 ms |
| Browser safety | "Send" needs browserSubmit | ✅ | 0 ms |
| Browser safety | "Post" needs browserSubmit | ✅ | 0 ms |
| Browser safety | "Delete account" needs browserSubmit | ✅ | 0 ms |
| Browser safety | "Confirm booking" needs browserSubmit | ✅ | 0 ms |
| Browser safety | "Apply" needs browserSubmit | ✅ | 0 ms |
| Browser safety | "Next page" is a normal click | ✅ | 0 ms |
| Browser safety | "Read more" is a normal click | ✅ | 0 ms |
| Browser safety | "Search" is a normal click | ✅ | 0 ms |
| Browser safety | "Show filters" is a normal click | ✅ | 0 ms |
| Browser safety | "Laptops under 60,000" is a normal click | ✅ | 0 ms |
| Browser: spots when a person is needed | /plain → nothing | ✅ | 919 ms |
| Browser: spots when a person is needed | /login → login | ✅ | 681 ms |
| Browser: spots when a person is needed | /captcha → captcha | ✅ | 664 ms |
| Browser: spots when a person is needed | /turnstile → captcha | ✅ | 668 ms |
| Browser: spots when a person is needed | /pay → payment | ✅ | 684 ms |
| Browser: spots when a person is needed | won't type a password | ✅ | 747 ms |
| Browser: spots when a person is needed | won't type card details | ✅ | 705 ms |
| Browser: spots when a person is needed | types into a normal search box | ✅ | 748 ms |
