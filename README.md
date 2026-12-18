# FinPlay

Learning games for Mutual Fund Distributors, organised by The Excelist. Four online games on mutual fund distribution, sharing one login and one admin portal:

- **Financial Crossword:** 10 Across + 10 Down clues.
- **Financial Word Search:** a 12 x 12 letter grid hiding 15 words, written across or down only, with 15 clues below the grid. The player reads a clue, works out the word and drags over it in the grid (or taps its first and last letter).
- **Word Scramble:** 10 jumbled words of five letters or more, each with a clue. One letter is given in its right place; the other letters are jumbled so that none starts in its own place. A skipped word can be solved later.
- **Spot the Violation:** 8 sample advertisements, social media posts, client conversations and office practices of a distributor, drawn from a bank of 247. The player taps the part that breaks the rules, or chooses "Something required is missing" or "Nothing wrong here". The first answer is final; the right answer, the reason and the rule (AMFI Code of Conduct, AMFI FAQs, SEBI circular) are then shown.

How it works:

- The distributor types the ARN number and the email ID registered with it. Both are checked against AMFI data (fetched live from the AMFI API). If they match, Continue opens the distributor's dashboard; no verification code is used.
- The dashboard shows the details from AMFI, the best score in each game, the distributor's own game history for both games (game, date, score, time, with a View button for each past game) and a Play button for each game.
- Every game is a brand-new puzzle, built on the spot from the 200-word directory (or, for Spot the Violation, from the bank of posts). Words used in the player's last two games are kept for last, so consecutive games look different.
- No puzzle is ever given twice, to the same distributor or to anyone else: the database refuses a repeat and a new one is made. The possible puzzles run far beyond 10,000 (a test run of 10,000 word searches produced 10,000 different ones).
- Answers never reach the player's phone while a game is open. Checking and timing happen on the server. After submitting, the right answer is shown under every clue, along with what was typed for wrong ones.
- Admin portal: today's numbers for each game, a leaderboard per game (best score per ARN, then fastest time), all games with a Game filter, every answer typed or word found, distributors onboarded with their best in both games, "Rewarded" tick, and Excel (CSV) download.
- After submitting (or when reopening a past game), "Share my result" opens a square score picture (score ring, time, distributor name and ARN, Excelist logo). Only the picture is shared - no message text. On a phone, "Share picture" opens the phone's own share list (WhatsApp, Facebook, Instagram and others); "Save picture" and "Copy picture" cover every other device.
- Mobile responsive, English only.

| Address | What it is |
|---|---|
| `/` | Player portal |
| `/admin` | Admin portal (password protected) |

## Where it runs

The game needs a server for three things: the database, the admin portal, and the AMFI lookup (AMFI's API does not allow a web page to call it directly from the browser). GitHub stores the code but cannot run it. This repository is ready for two hosts, and both publish straight from GitHub:

- **Vercel with a Turso database** (option A below). Every push to this repository goes live by itself.
- **Cloudflare Workers with a D1 database** (option B below).

The same server code (`src/worker.js`) runs on both.

## Files in this package

| File | Purpose |
|---|---|
| `api/index.js`, `vercel.json` | Vercel entry point and settings (option A). |
| `src/db-libsql.js` | Connects the server to a Turso database on Vercel and creates the tables on first use. |
| `dist/worker.js` | The complete program as one file, for pasting into Cloudflare (option B). |
| `schema.sql` | The two database tables. On Vercel they are created automatically; on Cloudflare run it once. |
| `data/words.json` | The 200 words and clues, used by the Crossword, Word Search and Word Scramble. Edit this to change the directory. |
| `data/spot.json` | The bank of posts for Spot the Violation: the media, the rules (reference, reason, better way) and the posts. |
| `src/newgames.js` | Makes, stores and scores Word Scramble and Spot the Violation. |
| `src/` | Source code (server, crossword engine, word search engine, player page, admin page). |
| `tools/generate.mjs`, `build.mjs` | Rebuild after you change words or pages (Vercel does this by itself on every push). |
| `tools/local-server.mjs` | Runs the game on your own computer for testing: `npm install`, then `npm run local`. |
| `wrangler.toml`, `package.json` | Settings for Cloudflare and for the build. |

## Option A: Vercel (this repository is already connected)

Menu names on the Vercel dashboard change from time to time; look for the nearest match.

1. **Add the database.** In your Vercel project open Storage, choose Turso (from the Marketplace), create a database and connect it to this project. Pick the region closest to India if you are asked. Vercel then adds two settings by itself: `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. The tables are created automatically the first time the game is opened.
2. **Set the passwords.** Project Settings > Environment Variables, add:
   - `ADMIN_PASSWORD` : your admin portal password (make it long).
   - `SECRET` : any long random text (used to seal logins and game tokens; never shown to anyone).
3. **Redeploy** (Deployments > the latest one > Redeploy) so the new settings are picked up.
4. **Open the game** at your Vercel address. The admin portal is the same address followed by `/admin`.

**Before the database is added, the game runs in play-only mode.** The ARN and email ID are checked with AMFI and both games can be played, but nothing is saved: no history, no leaderboard and no admin data. The dashboard shows a notice saying so. Steps 1 to 3 switch saving on.

The two are different things:
- **AMFI's data** is where FinPlay looks up an ARN. It is read through AMFI's own link, `https://www.amfiindia.com/api/distributor-agent?strOpt=ALL&search=[ARN]&page=1&pageSize=10`, every time a new distributor logs in. Nothing has to be set up for it.
- **FinPlay's own database** (Turso on Vercel) is where FinPlay writes who played, their games, scores and history. AMFI's data cannot be written to, so this has to be added once.

Notes for Vercel:
- The optional settings listed further below are also added under Environment Variables.
- `vercel.json` runs the game from Vercel's Mumbai region (`bom1`) so that it is close to players and to AMFI.
- Vercel's free Hobby plan is for personal, non-commercial use. Check with Vercel which plan FinPlay needs.

## Option B: Cloudflare, without any coding (about 15 minutes)

Menu names on the Cloudflare dashboard change from time to time; look for the nearest match.

1. **Create a free Cloudflare account** at dash.cloudflare.com.
2. **Create the database.** Storage & Databases > D1 SQL Database > Create. Name it `finplay`. Open its Console, paste everything from `schema.sql`, and run it. (If the console accepts only one statement at a time, run each `CREATE ...;` block separately.)
3. **Create the Worker.** Workers & Pages > Create > start with "Hello World". Name it `finplay` and deploy. Then choose Edit code, delete what is there, paste the full contents of `dist/worker.js`, and Deploy.
4. **Connect the database.** In the Worker: Settings > Bindings > Add > D1 database. Variable name must be exactly `DB`. Select `finplay`.
5. **Set the passwords.** Settings > Variables and Secrets > Add, type "Secret":
   - `ADMIN_PASSWORD` : your admin portal password (make it long).
   - `SECRET` : any long random text (used to seal game tokens; never shown to anyone).
6. **Open the game** at the address Cloudflare shows (like `https://finplay.YOURNAME.workers.dev`). Admin portal is the same address followed by `/admin`.

### Deploying from GitHub instead of pasting (optional)

Once this repository is on GitHub, Cloudflare can build and publish it by itself every time the repository changes:

1. Do steps 1 and 2 above (account and database). Copy the database ID that Cloudflare shows and put it in `wrangler.toml` in place of `PASTE-YOUR-D1-DATABASE-ID-HERE`.
2. In Cloudflare: Workers & Pages > Create > Import a repository (connect to Git), and choose this repository.
3. Build command: `npm run build`. Deploy command: `npx wrangler deploy`.
4. Add the two secrets from step 5 above (`ADMIN_PASSWORD`, `SECRET`) in the Worker's settings.

Keep the repository private: `data/words.json` holds every answer. Passwords are never stored in the repository; `.gitignore` keeps local test passwords out.

### Optional settings (Vercel: Environment Variables. Cloudflare: Settings > Variables and Secrets, type "Text")

| Name | Default | Meaning |
|---|---|---|
| `MASK_CONTACT` | `1` | Player sees mobile and email partly hidden (XXXXXX1234, ab***@mail.com). Set `0` to show them in full. Admin always sees them in full. |
| `REVEAL_ANSWERS` | `1` | The player sees the correct answers after submitting and when reopening a past game. Set `0` to hide them (only right/wrong marks are shown). |
| `ALLOW_MANUAL` | `0` | Off, because login must be checked against AMFI data. Set `1` only if you want players to get in with typed details (marked "Not verified with AMFI" in admin) when AMFI cannot be reached. |
| `AMFI_CACHE_DAYS` | `30` | Days for which fetched AMFI details are reused before fetching again. |

## Putting it on the Excelist website

- Simplest: add a button on your site linking to the game address.
- Better for an event: use your own sub-domain (for example `crossword.yourdomain`). This needs your domain's DNS to be managed in Cloudflare; then add it under the Worker's Settings > Domains & Routes > Custom domain. `*.workers.dev` addresses have at times been unreachable on some Indian mobile networks, so test on Jio, Airtel and Vi data before the event, and use your own sub-domain if any of them fails.

## Sharing on social media

- Only the score picture is shared; no text or link goes with it. The picture's footer names the address the game is opened from. To print a different address, add `<script>window.FX_SHARE_URL = "https://your-address";</script>` just before the last `<script>` in `src/player.html` and rebuild.
- Websites cannot hand a picture straight to WhatsApp, Facebook or Instagram through a link, so the picture goes through the phone's share list, or is saved and posted by the player.
- The score picture carries the distributor's name and ARN.

## Changing the words

1. Edit `data/words.json`. The Crossword, Word Search and Word Scramble use this one list. **Add new words at the end and never delete or reorder existing lines**: saved games remember each word by its position in the list, so past games would show wrong answers otherwise (a clue can be reworded freely). Each line is `["WORD", "Clue"]`. Words: capital letters A-Z only, no spaces, 3 to 13 letters (the word search uses words of up to 12 letters). Keep a mix of short and long words; at least about 60 words are needed for good variety.
2. On a computer with Node.js: `npm install`, then `npm run build`.
3. On Vercel: commit the change to GitHub and it goes live by itself. On Cloudflare: paste the new `dist/worker.js` into the Worker and deploy.

The number of letters, e.g. "(7)", is added to each clue automatically.

## Changing the Spot the Violation posts

Edit `data/spot.json`, then build as above.

- `rules`: each rule has `ref` (where the rule is written), `why` (shown to the player) and `fix` (the better way).
- `items`: each post names its rule `r`, its medium `m`, its type `t` and its lines `segs`. Type `part` means one line is the violation (`v` is that line's number, counting from 0); `missing` means something required is absent (`miss` says what); `ok` means the post is compliant and uses a rule whose name starts with `ok_`.
- **Add new posts at the end and never delete or reorder existing ones**, for the same reason as the words: saved games remember each post by its position. A post's wording, or a rule's text, can be corrected freely.
- Every firm and scheme in the posts is made up. Please keep it that way.

## Capacity and cost

On Vercel, the limits are those of your Vercel plan and of the Turso database plan; check both before a large event. The Vercel route has been tested on a development machine with 150 simultaneous games, not on Vercel itself at 5,000 players.

Cloudflare free plan limits (as published by Cloudflare, December 2026): 100,000 requests per day, 10 ms of processing per request, and for D1 5 million rows read and 100,000 rows written per day. One complete game (either type) uses about 4 requests and roughly 10 database row-writes, so the free plan covers about 10,000 games a day in total. For an event with 5,000 distributors who may each play several times, switch to the Workers Paid plan (US$5 per month) for that month; it removes the daily caps.

## Before the event: please check

- **AMFI limits how fast it can be searched.** During testing AMFI started refusing searches ("429 Too Many Requests") after roughly 40 searches in 20 seconds from one address. FinPlay waits and tries once more, and with the database added every ARN is searched only once and then remembered. At a large event, many first-time logins in the same minute can still be refused for a short while; the player sees "AMFI records could not be reached right now" and can try again. Ask participants to log in once before the event day if possible.
- **Small ARN numbers.** Any ARN from ARN-1 upwards can be typed. AMFI writes small numbers in two ways ("10" and "0005"), and FinPlay searches both. An ARN that is not in AMFI's current list (for example ARN-1 at the time of testing) is reported as not found.
- **ARNs with no email ID in AMFI** (for example ARN-123 at the time of testing) cannot be verified and cannot log in.

- **Word Search on a phone:** the grid does not scroll the page while a finger is on it (so that dragging selects letters). Players scroll by touching the clue area.
- **Word Search ticks:** a found word is ticked on the phone instantly using a fingerprint of its position, and verified by the server at submission. This keeps the game fast for thousands of players; a technically skilled person could work the positions out from those fingerprints, so treat Word Search scores like any open-book quiz.

- **AMFI from the live host.** The ARN lookup was tested from the development machine. After deployment, try 3 or 4 real ARNs once to confirm AMFI also answers requests coming from Vercel or Cloudflare. Every ARN already fetched is remembered for 30 days, so those distributors can still log in if AMFI is slow. A new ARN cannot log in while AMFI is unreachable unless you switch on `ALLOW_MANUAL`.
- **Trial run.** Do a small trial with 20 to 30 people before the main event.
- **Identity.** Login needs the ARN and the email ID exactly as in AMFI data. AMFI's public ARN search also shows that email ID, so this stops casual misuse but not a determined person. If rewards are valuable, verify the winner (for example ARN card or the registered mobile) before handing over the reward.
- **ARNs without an email ID in AMFI data** cannot log in; they see a message asking them to contact the organiser.
- **Right answers are shown after each game** and the same 200 words are reused, so scores will rise with repeated play. Time taken is the tie-breaker; consider rewarding on the first few games or on a fixed day's leaderboard.

## How scoring works

- Crossword score = number of fully correct words out of 20. Squares correct is also recorded.
- Word Search score = number of hidden words found out of 15. The server checks every found word again at submission.
- Word Scramble score = number of words solved out of 10. The server checks every word again at submission.
- Spot the Violation score = number of right answers out of 8. Each answer is checked and stored by the server the moment it is given, and cannot be changed afterwards. A post left unanswered counts as wrong.
- Time = from the moment the crossword opens to the moment of submission, measured on the server.
- The admin leaderboard opens on "All games" and "All time": an overall leaderboard that adds each ARN's best score in each of the four games (20 + 15 + 10 + 8) into a total out of 53, ranked on that total and then on the combined time of those best games. Choosing one game in the Game filter shows that game's own leaderboard.
- Each game has its own leaderboard = each ARN's best game in that game: more correct words first; if equal, less time; if still equal, whoever achieved it earlier.
- All attempts are saved. A game that was opened but never submitted shows as "Not submitted".
- If the page is refreshed or the phone locks mid-game, the same crossword reopens with the answers typed so far.
- A login stays valid for 24 hours on that phone; after that the distributor logs in again.

## Android app

The `android/` folder holds a small Android app that opens this same live site full screen.
See [android/README.md](android/README.md). The site tells Android the app is genuine through
`public/.well-known/assetlinks.json`.
