# FinPlay

Financial Crossword and Word Search for Mutual Fund Distributors, organised by The Excelist. Two online games on mutual fund distribution, sharing one login, one word directory and one admin portal:

- **Financial Crossword:** 10 Across + 10 Down clues.
- **Financial Word Search:** a 12 x 12 letter grid hiding 15 words, written across or down only, with 15 clues below the grid. The player reads a clue, works out the word and drags over it in the grid (or taps its first and last letter).

How it works:

- The distributor types the ARN number and the email ID registered with it. Both are checked against AMFI data (fetched live from the AMFI API). If they match, Continue opens the distributor's dashboard; no verification code is used.
- The dashboard shows the details from AMFI, the best score in each game, the distributor's own game history for both games (game, date, score, time, with a View button for each past game) and a Play button for each game.
- Every game is a brand-new puzzle, built on the spot from the 100-word directory. Words used in the player's last two games are kept for last, so consecutive games look different.
- No puzzle is ever given twice, to the same distributor or to anyone else: the database refuses a repeat and a new one is made. The possible puzzles run far beyond 10,000 (a test run of 10,000 word searches produced 10,000 different ones).
- Answers never reach the player's phone while a game is open. Checking and timing happen on the server. After submitting, the right answer is shown under every clue, along with what was typed for wrong ones.
- Admin portal: today's numbers for each game, a leaderboard per game (best score per ARN, then fastest time), all games with a Game filter, every answer typed or word found, distributors onboarded with their best in both games, "Rewarded" tick, and Excel (CSV) download.
- After submitting (or when reopening a past game), "Share my result" opens a share panel: a ready message ("I solved all 20 words..." or "I solved 17 of 20 words..."), a square result picture with the Excelist logo, and buttons for WhatsApp, Facebook, Instagram, X, Telegram and LinkedIn. On a phone, "Share picture from this phone" opens the phone's own share list (Instagram, WhatsApp Status and others).
- Mobile responsive, English only.

| Address | What it is |
|---|---|
| `/` | Player portal |
| `/admin` | Admin portal (password protected) |

## Why it runs on Cloudflare

The Excelist website is HTML-only, and this game needs a server for three things: the database, the admin portal, and the AMFI lookup (AMFI's API does not allow a web page to call it directly from the browser). With up to 5,000 distributors playing at once, a Google Sheet or ordinary shared hosting would not cope. Cloudflare Workers + the D1 database handles that load, has a free plan, and needs no change to your present hosting. Your website only needs a link or button pointing to the game.

## Files in this package

| File | Purpose |
|---|---|
| `dist/worker.js` | The complete, ready-to-use program (server + both portals + logo + words). This one file is what you upload. |
| `schema.sql` | Creates the two database tables. Run once. |
| `data/words.json` | The 100 words and clues. Edit this to change the directory. |
| `src/` | Source code (server, crossword engine, word search engine, player page, admin page). |
| `tools/generate.mjs`, `build.mjs` | Rebuild `dist/worker.js` after you change words or pages. |
| `wrangler.toml`, `package.json` | For developers who prefer the command line. |

## Setup without any coding (about 15 minutes)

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

### If this repository is connected to Vercel

Vercel can show only the demo (`demo/index.html`, made-up sample data). `vercel.json` tells Vercel to serve that folder, which is why a Vercel deployment opens the demo. The real game cannot run on Vercel as it is written: the ARN check against AMFI, the database, the history and the admin portal all live in the Cloudflare program (`src/worker.js` with the D1 database). Publish the real game on Cloudflare using the steps above.

### Optional settings (Settings > Variables and Secrets, type "Text")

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

- The shared message invites people to the address the game is opened from. To share a different address (for example a page on the Excelist website), add `<script>window.FX_SHARE_URL = "https://your-address";</script>` just before the last `<script>` in `src/player.html` and rebuild.
- WhatsApp, X and Telegram open with the message filled in. Facebook, Instagram and LinkedIn do not accept a ready-made message, so the message is copied for the player to paste. Instagram has no share link for websites: the player shares or saves the result picture and posts it.
- The result picture carries the distributor's name and ARN. The message itself carries no personal details.

## Changing the 100 words

1. Edit `data/words.json`. Both games use this one list. Each line is `["WORD", "Clue"]`. Words: capital letters A-Z only, no spaces, 3 to 13 letters (the word search uses words of up to 12 letters). Keep a mix of short and long words; at least about 60 words are needed for good variety.
2. On a computer with Node.js: `npm install`, then `npm run build`.
3. Paste the new `dist/worker.js` into the Worker (step 3 above) and deploy.

The number of letters, e.g. "(7)", is added to each clue automatically.

## Capacity and cost

Cloudflare free plan limits (as published by Cloudflare, December 2026): 100,000 requests per day, 10 ms of processing per request, and for D1 5 million rows read and 100,000 rows written per day. One complete game (either type) uses about 4 requests and roughly 10 database row-writes, so the free plan covers about 10,000 games a day in total. For an event with 5,000 distributors who may each play several times, switch to the Workers Paid plan (US$5 per month) for that month; it removes the daily caps.

## Before the event: please check

- **Word Search on a phone:** the grid does not scroll the page while a finger is on it (so that dragging selects letters). Players scroll by touching the clue area.
- **Word Search ticks:** a found word is ticked on the phone instantly using a fingerprint of its position, and verified by the server at submission. This keeps the game fast for thousands of players; a technically skilled person could work the positions out from those fingerprints, so treat Word Search scores like any open-book quiz.

- **AMFI from Cloudflare.** The ARN lookup was tested from the development machine. After deployment, try 3 or 4 real ARNs once to confirm AMFI also answers requests coming from Cloudflare. Every ARN already fetched is remembered for 30 days, so those distributors can still log in if AMFI is slow. A new ARN cannot log in while AMFI is unreachable unless you switch on `ALLOW_MANUAL`.
- **Trial run.** Do a small trial with 20 to 30 people before the main event.
- **Identity.** Login needs the ARN and the email ID exactly as in AMFI data. AMFI's public ARN search also shows that email ID, so this stops casual misuse but not a determined person. If rewards are valuable, verify the winner (for example ARN card or the registered mobile) before handing over the reward.
- **ARNs without an email ID in AMFI data** cannot log in; they see a message asking them to contact the organiser.
- **Right answers are shown after each game** and the same 100 words are reused, so scores will rise with repeated play. Time taken is the tie-breaker; consider rewarding on the first few games or on a fixed day's leaderboard.

## How scoring works

- Crossword score = number of fully correct words out of 20. Squares correct is also recorded.
- Word Search score = number of hidden words found out of 15. The server checks every found word again at submission.
- Time = from the moment the crossword opens to the moment of submission, measured on the server.
- Each game has its own leaderboard = each ARN's best game in that game: more correct words first; if equal, less time; if still equal, whoever achieved it earlier.
- All attempts are saved. A game that was opened but never submitted shows as "Not submitted".
- If the page is refreshed or the phone locks mid-game, the same crossword reopens with the answers typed so far.
- A login stays valid for 24 hours on that phone; after that the distributor logs in again.

## Demo

`demo/index.html` is a single page that shows both portals with made-up data (25 sample distributors). It needs no server and can be put on any HTML-only website.
