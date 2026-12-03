# Hugz offline evals

Run 2026-12-03T09:14:39.999Z · **148/148 passed (100.0%)**

| Suite | Passed | Success rate |
|---|---|---|
| Hugz Auto: picks the tier | 25/25 | 100.0% |
| Hugz Auto: model tiers | 13/13 | 100.0% |
| Fallback and keys | 12/12 | 100.0% |
| Schedules in plain words | 20/20 | 100.0% |
| Asks before acting | 6/6 | 100.0% |
| Browser safety | 14/14 | 100.0% |
| Browser: spots when a person is needed | 8/8 | 100.0% |
| Olostep: client follows the documented API | 11/11 | 100.0% |
| Web tools: Hugz works without any sponsor | 18/18 | 100.0% |
| Free models first | 11/11 | 100.0% |
| Generated media shows in the chat | 3/3 | 100.0% |
| Local folders (desktop) | 3/3 | 100.0% |
| hugz.yaml setup file | 4/4 | 100.0% |

## All cases

| Suite | Case | Result | Time |
|---|---|---|---|
| Hugz Auto: picks the tier | light ← "hi" | ✅ | 1 ms |
| Hugz Auto: picks the tier | light ← "thanks!" | ✅ | 0 ms |
| Hugz Auto: picks the tier | light ← "ok" | ✅ | 1 ms |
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
| Hugz Auto: picks the tier | a failed try escalates to Smart | ✅ | 0 ms |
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
| Fallback and keys | uses the first model when it answers | ✅ | 11 ms |
| Fallback and keys | moves on after HTTP 429 | ✅ | 2 ms |
| Fallback and keys | moves on after HTTP 401 | ✅ | 1 ms |
| Fallback and keys | moves on after HTTP 402 | ✅ | 1 ms |
| Fallback and keys | moves on after HTTP 403 | ✅ | 1 ms |
| Fallback and keys | moves on after HTTP 404 | ✅ | 0 ms |
| Fallback and keys | moves on after HTTP 500 | ✅ | 1 ms |
| Fallback and keys | moves on after HTTP 503 | ✅ | 1 ms |
| Fallback and keys | tries every model before giving up | ✅ | 1 ms |
| Fallback and keys | a second key of the same model takes over | ✅ | 1 ms |
| Fallback and keys | stays on the model that worked for later steps | ✅ | 5 ms |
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
| Schedules in plain words | Monday 9:00 in India is due at 03:30 UTC | ✅ | 9 ms |
| Schedules in plain words | doesn't run twice in the same minute | ✅ | 0 ms |
| Schedules in plain words | catches up a run missed by a few minutes | ✅ | 0 ms |
| Schedules in plain words | next run is the coming Monday | ✅ | 36 ms |
| Asks before acting | sendEmail waits for a yes and doesn't run | ✅ | 15 ms |
| Asks before acting | callUser waits for a yes and doesn't run | ✅ | 1 ms |
| Asks before acting | browserSubmit waits for a yes and doesn't run | ✅ | 1 ms |
| Asks before acting | an app tool that writes waits for a yes | ✅ | 1 ms |
| Asks before acting | an app tool that only reads runs on its own | ✅ | 5 ms |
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
| Browser: spots when a person is needed | /plain → nothing | ✅ | 803 ms |
| Browser: spots when a person is needed | /login → login | ✅ | 639 ms |
| Browser: spots when a person is needed | /captcha → captcha | ✅ | 625 ms |
| Browser: spots when a person is needed | /turnstile → captcha | ✅ | 626 ms |
| Browser: spots when a person is needed | /pay → payment | ✅ | 650 ms |
| Browser: spots when a person is needed | won't type a password | ✅ | 672 ms |
| Browser: spots when a person is needed | won't type card details | ✅ | 661 ms |
| Browser: spots when a person is needed | types into a normal search box | ✅ | 665 ms |
| Olostep: client follows the documented API | scrape sends url_to_scrape + markdown with Bearer key | ✅ | 13 ms |
| Olostep: client follows the documented API | size_exceeded → reads the hosted file | ✅ | 3 ms |
| Olostep: client follows the documented API | search returns result.links | ✅ | 1 ms |
| Olostep: client follows the documented API | search caps limit at 25 | ✅ | 1 ms |
| Olostep: client follows the documented API | answer parses json_content | ✅ | 1 ms |
| Olostep: client follows the documented API | answer treats NOT_FOUND as a real outcome | ✅ | 1 ms |
| Olostep: client follows the documented API | map returns urls and notices the cursor | ✅ | 1 ms |
| Olostep: client follows the documented API | batch: create → poll → items (2 pages of cursor) → retrieve, in order | ✅ | 2506 ms |
| Olostep: client follows the documented API | crawl: create → poll → pages with integer cursor → retrieve | ✅ | 3 ms |
| Olostep: client follows the documented API | retrieve with size_exceeded uses the hosted URL | ✅ | 1 ms |
| Olostep: client follows the documented API | a refused key gives a plain message | ✅ | 1 ms |
| Web tools: Hugz works without any sponsor | web tools exist even with no Olostep key | ✅ | 1 ms |
| Web tools: Hugz works without any sponsor | out of Olostep credits → own crawler takes over | ✅ | 5 ms |
| Web tools: Hugz works without any sponsor | own crawler respects robots.txt | ✅ | 2 ms |
| Web tools: Hugz works without any sponsor | own crawler keeps to include patterns | ✅ | 2 ms |
| Web tools: Hugz works without any sponsor | site map reads robots.txt → sitemap.xml and ranks by topic | ✅ | 1 ms |
| Web tools: Hugz works without any sponsor | reads a plain page without a browser | ✅ | 0 ms |
| Web tools: Hugz works without any sponsor | search results parser: decodes links, skips ads | ✅ | 1 ms |
| Web tools: Hugz works without any sponsor | robots.txt: / → allowed | ✅ | 0 ms |
| Web tools: Hugz works without any sponsor | robots.txt: /private/x → blocked | ✅ | 0 ms |
| Web tools: Hugz works without any sponsor | robots.txt: /private → allowed | ✅ | 0 ms |
| Web tools: Hugz works without any sponsor | robots.txt: /public/private/x → allowed | ✅ | 0 ms |
| Web tools: Hugz works without any sponsor | robots.txt: /tmp/a.pdf → blocked | ✅ | 0 ms |
| Web tools: Hugz works without any sponsor | robots.txt: /tmp/a.pdf?x=1 → allowed | ✅ | 0 ms |
| Web tools: Hugz works without any sponsor | glob /blog/** vs /blog/2026/post | ✅ | 0 ms |
| Web tools: Hugz works without any sponsor | glob /blog/* vs /blog/2026/post | ✅ | 0 ms |
| Web tools: Hugz works without any sponsor | glob /blog/* vs /blog/post | ✅ | 0 ms |
| Web tools: Hugz works without any sponsor | glob /jobs/** vs /about | ✅ | 0 ms |
| Web tools: Hugz works without any sponsor | html to text drops scripts and keeps lines | ✅ | 0 ms |
| Free models first | Free only never picks a paid model | ✅ | 1 ms |
| Free models first | Free first puts every free model before paid ones | ✅ | 0 ms |
| Free models first | Any model can use paid models | ✅ | 0 ms |
| Free models first | Favourites come first | ✅ | 0 ms |
| Free models first | Only paid keys and Free only explains what to do | ✅ | 0 ms |
| Free models first | pasted key gsk_ab… is groq | ✅ | 0 ms |
| Free models first | pasted key AIzaSy… is google | ✅ | 0 ms |
| Free models first | pasted key sk-or-… is openrouter | ✅ | 0 ms |
| Free models first | pasted key csk-ab… is cerebras | ✅ | 0 ms |
| Free models first | pasted key nvapi-… is nvidia | ✅ | 0 ms |
| Free models first | pasted key sk-ant… is anthropic | ✅ | 0 ms |
| Generated media shows in the chat | finds image, audio and video links in app results | ✅ | 0 ms |
| Generated media shows in the chat | turns base64 image content into a picture | ✅ | 0 ms |
| Generated media shows in the chat | ignores plain web pages | ✅ | 0 ms |
| Local folders (desktop) | file tools wait for the desktop app and return its answer | ✅ | 6 ms |
| Local folders (desktop) | an answer for another user or chat is ignored | ✅ | 5 ms |
| Local folders (desktop) | no folders, no file tools in the prompt | ✅ | 0 ms |
| hugz.yaml setup file | writes and reads back the same setup | ✅ | 9 ms |
| hugz.yaml setup file | fills in missing colours and shapes | ✅ | 0 ms |
| hugz.yaml setup file | rejects a bad file with a clear reason | ✅ | 1 ms |
| hugz.yaml setup file | never carries keys | ✅ | 0 ms |
