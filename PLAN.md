# Mind-Muscle Sync — Build Plan (Android first, Play Store launch at the lowest cost)

## Context
Mind-Muscle Sync blocks distracting apps (Instagram, YouTube, etc.) once you've used them past your daily limit. To get more time, you pay a "toll": a quick round of math (Brain) or exercises checked by the camera (Muscle). Tolls earn **Bamboo**, which you feed to a red-panda companion in exchange for browsing time; **Gems** (bought with real money) buy Bamboo and premium cosmetics in the shop.

The repo is empty apart from the Stitch reference export (unpacked to `stitch_ref/`). Decisions made with you:
- Android only at first, published on the Play Store, with the lowest possible running cost.
- No server to pay for: Supabase free tier handles login, sync and the AI calls (Edge Functions).
- Blocking uses Android's Accessibility feature. We'll go through Google's approval process for it.
- Brain Mode covers **5 interest areas**: Mental Math, Logic & Patterns, General Knowledge (global), Coding (language-neutral) and Words & Vocabulary. At setup a questionnaire asks which areas interest you, and block-screen questions come only from the areas you picked. You can change them later in Settings.
- Questions are AI-made. Offline, Brain Mode falls back to stored AI questions, then to the starter pack bundled with the app (and, for math and logic, problems built on the phone).
- Muscle Mode: squats, jumping jacks and one low-impact move, with the phone propped facing you.
- Each toll earns Bamboo, and each repeat that day gets harder. Bamboo buys time (Phase 5).
- ~~Skips + Time Passes with one shared daily cap~~ **Replaced 2026-11-14 by the Bamboo/Gems economy (Phase 5): no daily cap; extra time is bought with Bamboo, which is earned or bought with Gems.**
- New look: indigo #4F46E5, coral #FF6B57 (Muscle), teal #14B8A6 (Brain), gold #F5B700 (Sparks; Bamboo/Gem colors chosen in Phase 5), warm cream #FAF7F2. Red panda mascot.
- Keep Duolingo's simple, chunky, bouncy feel, but not its colors or mascot.

**Why this order:** the blocking feature is the riskiest part (Android limits plus Google's approval), so it's built and tested first, before any polish.

---

## Tech stack
| Part | Choice | Why |
|---|---|---|
| App | Expo (React Native, TypeScript) with a development build | Uses your React/JS skills. A development build is needed because Expo Go can't run custom native code. |
| Navigation | Expo Router | Screens are organized as files, which is simple to follow |
| Styling & animation | React Native styles with a shared tokens file (`src/theme/tokens.ts`) + Reanimated | Design tokens in one place, plus the bouncy button presses. Chosen over NativeWind because it's less risky on Expo SDK 58. |
| Local storage | MMKV (settings and state) + expo-sqlite (history and problem cache) | Fast, and works offline |
| State | Zustand | Small and simple |
| Blocking | Custom Kotlin module (Expo Modules API) | I write it and explain it |
| Camera + pose tracking | react-native-vision-camera + a pose model running on the phone (MediaPipe or MoveNet via fast-tflite) | Free, private, no network needed |
| Charts | react-native-svg (radar chart, heatmap) | Lightweight |
| Backend | Supabase: Auth (anonymous first, link Google later), Postgres, Edge Functions | Free tier |
| AI problems | Supabase Edge Function → an inexpensive Claude model, generating problems **in batches and pooled by difficulty level** | Problems are shared across users at the same level, so there are very few AI calls |
| Payments | Google Play Billing via RevenueCat (free tier) | Simplest way to sell one-off Time Passes |
| Builds | Local Gradle builds (free); EAS free tier as backup | No build costs |

---

## How the blocking works (Android)
1. **Detect the app in use:** the Accessibility service is notified whenever the app on screen changes, and tracks time per target app. Running time is stored on the device so it survives restarts. Accessibility services restart automatically after a reboot, so no separate boot receiver or foreground service is needed, which means less to explain to Google.
2. **Block (updated 2026-11-08):** when an app passes its limit, the service draws a **popup right on top of that app** (an Accessibility overlay, so no extra permission). It shows time spent in the app today, the limit, and a rotating funny line, with two buttons: **Pay toll** (opens our Toll screen) and **Take a break** (goes to the home screen; Android doesn't allow closing another app). The popup blocks taps on the app behind, pauses its video via audio focus, and treats the back button as "Take a break". Reopening the app brings the popup back.
3. **Unlock:** finishing a toll grants N more minutes for that app (the toll level goes up each repeat that day). The grant is stored on the device, and the service lets the app through until it runs out.
4. **Daily totals for stats** come from Android's usage statistics (needs the "Usage access" permission), so Hours Reclaimed can be calculated.
5. **Permissions** (each gets its own setup screen with a clear explanation): Accessibility, Display over other apps, Usage access, Camera, Notifications.

**Google Play approval risk:** Google limits apps that use Accessibility for non-accessibility purposes. Plan: an in-app explanation shown before the permission is requested, the Play Console policy declaration, and a demo video. **Plan B** if we're rejected: detect the app in use from usage statistics checked every few seconds, plus a full-screen overlay. The blocking module is written so it can switch to Plan B without touching the rest of the app.

---

## Screens
**From Stitch (redesigned):** Block screen, Home, Brain Mode, Muscle Mode, Stats (Mind/Muscle tabs), Shop, Settings.
**New:** Welcome & how it works → **Interests questionnaire** → Permissions setup → Calibration (60-second mixed test across your picked areas + one squat to set your range of motion) → Persona title → Toll Complete (reward) → Time Pass sheet → Sunday Boss battle.

**Interests questionnaire:** five large tappable cards (icon + one-line description). Pick at least one, multiple allowed. Each card has a "Pick at least 1" style hint, and a mascot reaction appears when you select something.
| Area | Example questions | How you answer |
|---|---|---|
| Mental Math | 14 × 7, fractions, percentages, simple algebra | Number keypad |
| Logic & Patterns | Number sequences, odd one out, simple deductions | Multiple choice or keypad |
| General Knowledge | Global geography, science, history, culture | Multiple choice (4 options) |
| Coding (language-neutral) | Pseudocode output, spot the bug, which loop runs N times, Big-O, data structures | Multiple choice, with a code block shown in a monospace card |
| Words & Vocabulary | Synonyms, meanings, odd word out, spelling | Multiple choice |

Changes from Stitch: Home shows **Hours Reclaimed**, with no streak flame. Toll and Muscle screens hide the bottom navigation. Shield becomes a Time Pass. Settings gets a permissions status section.

### Home screen (decided 2026-11-08)
Rule: Home shows one clear next action and stays uncluttered. Top to bottom:
1. **HUD:** Hours Reclaimed (left) and Sparks (right).
2. **Reclaimed-time translator** under the HUD: turns time saved into real things ("3h ≈ 1 movie + a long walk"), rotating examples.
3. **Weekly recap card:** Mondays only, can be dismissed. Last week's time saved, best skill and total reps.
4. **Reactive mascot:** the red panda's mood and speech bubble follow your day ("Instagram's at 80%, careful!", celebrations after tolls, calm when you're well under your limits).
5. **Today's apps:** live time used vs limit for each blocked app (e.g. `Instagram 16/20 min`), with the bar turning coral near the limit.
6. **Practice:** Brain and Muscle buttons to do a toll anytime. Earns Sparks and **banks minutes** to spend later (capped per day, so the bank can't cover a whole day). **Sunday Boss** shows here as a third option on Sundays.

Removed: the "Today's tolls 0/5" goal card. A toll quota could push people to use blocked apps more just to hit it.

---

## Phases

### Phase 0 — Setup
- Create an Expo TypeScript project in the repo root. Set up the development build, Expo Router, NativeWind with the new color tokens, the font (Nunito), and the chunky button component.
- Add `CLAUDE.md` (design rules, architecture, how to work in this repo). Add `.gitignore` entries for `stitch_ref/` and the zip.
- **Done when:** the app runs on your Android phone through the development build.

### Phase 1 — Blocking prototype (riskiest, so first)
- Kotlin module `modules/app-blocker/`: Accessibility service, per-app timers, a grants store, launching the Toll screen, and JS functions for permissions, limits and grants.
- Basic Settings (pick apps, set limits) and a plain Toll screen with an "unlock" button.
- Home: the **Today's apps** card, reading live time used and limits from the blocker.
- **Done when:** Instagram is blocked after a 1-minute test limit, stays blocked after closing our app or restarting the phone, and unlocks for N minutes after the test toll.

### Phase 1.5 — Reels/Shorts-only tracking (decided 2026-11-08)
Goal: count and limit only short-video feeds, so the rest of the app (DMs, feed, normal videos) stays usable.
- **Apps in v1:** Instagram Reels, YouTube Shorts, Facebook Reels. (Snapchat Spotlight later.)
- **Two limits per supported app, both optional:** a *Reels/Shorts* limit and a *whole-app* limit (e.g. Reels 15 min, Instagram overall 60 min). Other apps keep whole-app limits only.
- **Detection:** the Accessibility service also reads window content, but **only layout IDs and accessibility labels** (never text, messages or images), only for the supported apps, at most every 2 s, using direct find-by-ID lookups. A **rules list** per app (`{ app, viewIds[], labelMatchers[] }`) is bundled with the app. Accessibility labels like "Reels"/"Shorts" are the fallback signal when internal IDs change.
- **Counting:** time in the short-video viewer, plus **number of reels/shorts watched** (each swipe fires a scroll event). The popup shows e.g. "47 reels · 23 min on Instagram Reels".
- **When a limit is hit:**
  - Reels/Shorts limit → popup appears when entering the viewer; **Take a break presses Back** (leaves Reels, keeps the app open).
  - Whole-app limit → popup anywhere in the app; Take a break goes to the home screen.
- **Data model:** usage, extra time and tolls tracked per *scope* (`app` and `app:short`).
- **Privacy & Play:** rewrite the disclosure ("checks which section of an app is open, like Reels; never reads messages or what you type"); update the Accessibility declaration text and demo video plan.
- **Safety net:** if a supported app hasn't matched any rule for a long time while open (likely an app update changed its layout), fall back to whole-app counting and flag it.
- **Needs:** real Instagram, YouTube and Facebook screens to find the IDs (Google sign-in on the emulator, or a real phone).
- **Later:** remote rule updates via Supabase (Phase 4); re-verify IDs against the latest app versions before launch (Phase 7).
- **Done when:** on a device with the real apps, Reels/Shorts time and count are tracked separately from the rest of the app, both limits trigger the right popup, and Take a break leaves Reels without closing the app.

### Phase 2 — Brain Mode (works offline, multi-topic)
**Toll rules (decided 2026-11-09):**
- 1st Brain toll of the day = **3 questions**, +1 for each repeat that day (cap 8). Difficulty also rises with repeats. Pass ≈ 80% correct; a failed set offers a fresh set right away (no lockout).
- A passed toll always unlocks **10 min**. After the minimum, the user can tap **"Keep going"** for extra questions; each extra correct answer adds bonus minutes (default +2 min, up to +10 per toll). Minutes go to the exact limit that was hit (whole app or Reels/Shorts scope).
- Home **Practice → Brain** banks minutes (max 20 per day, reset at midnight). When a limit is hit, the popup/Toll screen offers "Use banked minutes" before asking for a toll.
- Fast-answer 2× bonus is recorded now and becomes Sparks in Phase 5.

**Question sources (decided 2026-11-09):** questions will be **AI-generated** (Phase 4), but every toll must work offline, so Phase 2 ships:
- Mental Math and Logic & Patterns generated on the phone (infinite, answers computed in code).
- A **small hand-written starter pack** (~40 per area) for General Knowledge, Coding and Words: the offline safety net until Phase 4's AI pool takes over, then the last resort.

**Difficulty (decided 2026-11-09):** Phase 2 uses an Elo-style rating per area and subskill (speed + accuracy, favours weak spots). Phase 4 adds an ML model (item response theory) on Supabase that learns each question's real difficulty from all users' answers; the Phase 2 ratings feed into it.

**Added after review (2026-11-10, done):** aptitude templates to Mental Math (speed/distance/time, work & time, profit/loss/discount, simple & compound interest, ratios, averages, ages) and more Logic templates (coding-decoding, direction sense, letter series, analogies, blood relations, small seating arrangements), all generated on the phone with computed answers. Syllogisms and long word puzzles go to the Phase 4 AI pool.

**Build steps:**
1. Question format `{id, area, subskill, type: numeric | mcq, prompt, code?, options?, answer, difficulty, explanation}` + on-device storage (expo-sqlite: key-value for picks/ratings/bank, a table for answer history).
2. Math and logic generators (5 difficulty steps each), unit-tested.
3. Starter packs (GK, Coding, Words) + a validator script (format, answer in options, no duplicates, code length).
4. Elo ratings, adaptive selection from picked areas, recently-seen filter; toll rules (size, pass mark, 10 min + bonus, bank) as pure, unit-tested logic.
5. Screens: Interests quiz (first launch + Settings), Brain toll (keypad / multiple choice / code card, timer, explanations, "Keep going"), result screen, Toll screen with Brain (Muscle "coming in Phase 3") and banked minutes, 60-second calibration, Home Practice → Brain.
6. Phone test: a Brain toll in each of the 5 areas with Wi-Fi and mobile data off unlocks the blocked app.
- **Done when:** a Brain toll in each of the 5 areas works fully offline and unlocks the blocked app.

### Phase 3 — Muscle Mode (plan agreed 2026-11-10)
- **Camera + pose (native, `modules/pose-camera/`):** a Kotlin Expo module with a camera view. CameraX front camera → **MediaPipe Pose Landmarker (lite model, bundled in the app, ~5–6 MB)** in live-stream mode → 33 body points + confidence sent to JS ~15–20×/s. On-device and offline; no video is saved or uploaded. Camera permission asked on first use with an explanation. (Chosen over VisionCamera v5 + TFLite: fewer native packages to keep in step with Reanimated/worklets, and no model conversion or pre/post-processing to write. Android-only, so Google's detector is the simplest path.)
- **Rep counting (pure TS, `src/features/muscle/`, unit-tested):** joint angles, smoothing, a "whole body in frame" check, one state machine per exercise (gap between down/up thresholds + minimum rep time so one shaky rep isn't counted twice):
  - **Squat:** hip–knee–ankle angle (points 23–25–27 / 24–26–28), down below ~100°, up above ~160°.
  - **Jumping jack:** wrists above head + feet wider than shoulders, then back.
  - **Overhead arm raises** (the low-impact move): both arms raised fully overhead, then lowered.
  - **Lenient counting (user's choice):** anything close to a full rep counts; tips ("Go a bit lower") show for shallow reps. Each rep is still graded full/shallow for the form bonus.
- **Calibration:** one slow rep of each move adjusts the thresholds to the user's range of motion.
- **Toll rules (user's choice, "tiny"):** 1st toll of the day 5 squats / 10 jumping jacks / 8 arm raises; +1 / +2 / +2 per repeat, capped at 2× (10 / 20 / 16). The user picks the move. A pass unlocks **10 min + a form bonus** (≥80% full-form reps → +5 min, ≥50% → +2 min). Tolls are counted together with Brain tolls for the daily repeat count.
- **Screens:** `src/app/muscle.tsx` (`?mode=toll|practice|calibration`): setup ("prop your phone, step back"; a body outline turns green when fully in frame) → 3-2-1 → live camera with skeleton overlay, coral rep ring and form tips → result. Toll screen's Muscle option goes live; Home's Muscle practice card goes live and banks minutes like Brain.
- **Testing:** Jest on synthetic + recorded pose sequences (numbers only). Emulator for layout/flow. The real "counts at 2 m" check needs the user to do a few sets on the phone while Claude reads the logs (debug builds can record landmark sequences as test fixtures).
- **Done when:** reps are counted reliably by a phone propped about 2 m away, in normal room lighting, and a Muscle toll unlocks the blocked app fully offline.

### Phase 4 — Supabase + AI
**Split (decided 2026-11-12):** **4a** = accounts, sync and data controls (below, done). **4b** = cloud question bank, difficulty from real answers, mistake review, Report question, remote Reels rules (design agreed 2026-12-08, below; not built yet).

**4b (plan agreed 2026-12-08, the user's method):**
- **Cloud question bank for GK, Coding and Words only.** Math and Logic stay generated on the phone (endless, offline). The starter pack stays as the offline last resort.
- **Size:** start with about 10k questions (roughly 3–4k per area, spread across subskills × difficulty 1–5), then grow wherever real data shows a level running low.
- **How questions are made: by Claude Code in our sessions, no Anthropic API key.** I write batches as JSON files in the repo (e.g. `content/questions/<area>/<batch>.json`). A local script (`scripts/questions/`) then:
  1. validates the shape (reuse `validateQuestions`);
  2. removes duplicates (normalized prompt text, against the whole bank);
  3. runs a second, independent checking pass (I solve each question again without seeing the key; any disagreement is dropped);
  4. uploads to Supabase.

  Automatic top-ups (a scheduled cloud job) might come later, only once quality is proven.
- **Difficulty:** the AI guesses 1–5 when writing. Then each question gets its own **Elo score from real answers** (the `answers` rows already synced in 4a), recomputed by a scheduled SQL job. A question moves to the level its score says, so the "rank" of a question comes from users, not from the guess.
- **Database (new migration):**
  - `questions` (id, area, subskill, type, prompt, code, options, answer, explanation, ai_difficulty, elo, difficulty, times_shown, times_correct, reports, status = live/retired, batch, created_at). Signed-in users can read live rows; only the upload script (service key on the PC, which the user handles) writes.
  - `question_reports` (user, question, reason).
  - Ask before `db push`, as always.
- **Batches on the phone:**
  - one downloaded batch of **~300 questions per area**, picked around the user's level (rating band), stored in SQLite (about 100–150 KB per area);
  - the **next batch is fetched early** (on any connection, small) so a swap never needs internet at toll time;
  - **swap when every question in the batch has been shown 2×, or when the user's level moves out of the batch's band**;
  - no internet and the batch is used up → keep reusing it, then fall back to the starter pack. Tolls never wait for a download.
  - Selection order: cloud batch → starter pack. The download uses the existing `seen` ids to avoid questions the user has already had.
- **Repeats** give full toll credit.
- **Mistake review (spaced repetition):** a question answered wrong comes back after about 2 questions, then 10, then 30. Each correct answer pushes it further out. After 3 correct in a row it's done. Mistakes stay on the phone (and in the backup) even after their batch is swapped out.
- **Retiring questions:** a question is hidden automatically when it gets many reports (e.g. 3+ "wrong answer" reports) or odd stats (e.g. after 30+ answers, a wrong option is picked more often than the "right" one). Retired questions are listed for me to fix or drop in a session. When a level runs low for the most active users, the next session generates more for it.
- **Report question button** on every Brain question (wrong answer / unclear / offensive). Queued in the outbox like other events, so it works offline.
- **Remote Reels/Shorts rules:** `short_form_rules` table (JSON per app with a version number). The phone downloads it when online and hands it to native `ShortFormRules`; the rules built into the app stay as the fallback.
- **Coach tip:** moved to later (not in 4b).
- No personal data goes into question generation. Answers are used only as counts per question.

**4a (plan agreed 2026-11-12):**
- Anonymous Supabase account at first launch (never blocks the app; offline = retry later). Optional **Back up with Google** in Settings → Account & data (links Google to the same account). New phone / reinstall: Google sign-in finds the existing account, this phone's history merges in (one-time transfer token), and the user picks "Restore backup" or "Keep this phone's progress".
- **Full backup:** limits incl. app names, Brain topics/ratings, Muscle movement checks/totals (`user_state` snapshots), every toll result (`toll_events`) and every Brain answer (`answers`, linked to the account; feeds 4b). Daily usage is not synced.
- **Export my data** (JSON via share sheet) and **Delete my data** (deletes the account and all rows; resets Brain/Muscle progress on the phone; blocked-app limits stay).
- Never collected: camera images, screen text, anything typed, contacts, location.
- **EU setup (the user is based in Germany, 2026-11-12):** Supabase region **EU, Ireland (eu-west-1)** (project created there; any EU region works for GDPR); GDPR applies to all users because the developer is in the EU. Export = GDPR Art. 20, Delete = Art. 17 (both in 4a). Supabase's DPA is built into their Terms of Service for every organization (checked 2026-11-12, nothing to sign; keep a PDF copy); privacy policy names the controller (name + address); no personal data sent to the AI in 4b (numbers only); minimum age 16 in Germany (or parental consent) to decide by Phase 7.
- **TDDDG §25 / MediaPipe:** MediaPipe's usage metrics to Google aren't strictly necessary, so EU users must consent before the camera model first runs. **Done in 4a (user agreed 2026-11-12):** one-time consent sheet before the first Muscle session (`ConsentAsk` in `src/app/muscle.tsx`, `poseConsent` in the Muscle store, a per-phone setting that isn't backed up); withdraw in Settings → Account & data. "Not now" leaves Brain tolls available.
- MediaPipe sends Google its own usage metrics (app ID, device/OS, inference counts, general media characteristics; never the images) with no documented opt-out ([MediaPipe terms](https://developers.google.com/edge/mediapipe/legal/tos)). Disclose in the Phase 7 privacy policy and Data safety form, and add a consent line in Phase 6 onboarding.

**Original Phase 4 notes:**
- Tables: profiles, skill_ratings, toll_events, problem_pool, purchases, inventory. Row-level security so each user only sees their own data.
- Anonymous sign-in at first launch; optional Google sign-in to keep data across phones.
- **Brain questions become AI-generated here** (decided 2026-11-09): the phone downloads fresh AI batches for the user's areas whenever online, so the offline supply is AI-made; the Phase 2 starter pack becomes the last resort.
- **ML difficulty:** fit an item-response-theory model on all users' answers (Edge Function or scheduled job) to learn each question's real difficulty; combine with the Phase 2 Elo ratings for selection.
- Edge Function `generate-questions`: tops up `question_pool` for each **area × subskill × difficulty level**. Quality checks before saving:
  - Math and logic: the answer is recomputed in code.
  - GK, Coding and Words: a second AI pass checks the answer independently, and anything it disagrees with is thrown away. Duplicates are removed.
  - In the app: a "Report question" button. Questions reported a lot are hidden automatically.
- Questions are shared across users at the same level, so AI calls stay rare. The app downloads a batch for your picked areas ahead of time, so tolls work offline: stored AI questions → starter pack → templates.
- ~~Edge Function `coach-tip`: one short weekly tip based on your stats.~~ Moved to later (2026-12-08).
- **Remote Reels/Shorts detection rules:** the app downloads the latest rules list from Supabase, so detection can be fixed after Instagram/YouTube/Facebook updates without a new app release.
- The app syncs events when online and works fully offline.

### Phase 5 — Economy: Bamboo, Gems, shop (plan agreed 2026-11-14, build after 4b)
Replaces Sparks, Time Passes, the shared daily cap and banked minutes. All numbers below are **starting values to tune** while building.

**Decisions 2026-12-08 (these override the text below where they differ)**
- **Split:** **5a Bamboo** (earning, feeding, idle farming, midnight bonus, paid limit changes, ledger + sync; fully offline, no money) → review → **5b Gems + shop** (server Gem ledger, milestone + welcome Gems, Gems → Bamboo, shop).
- **Real-money Gem purchases (RevenueCat + Play Billing) move to Phase 7**, when the app goes onto a Play testing track anyway. Phase 5 builds everything else around Gems.
- **Shop in 5b:** the real shop with non-panda items (profile banners, avatar frames, toll-screen color themes); panda outfits slot in during Phase 6.
- **Free daily skips are dropped.** Feeding saved Bamboo is the way to skip a toll.
- **Colors:** Bamboo = bamboo green `#6BBF59` (darker edge ~`#4E9A40`), Gems = violet `#8B5CF6` (edge ~`#6D3FD9`). Keep the green clearly apart from teal Brain and from Duolingo's green; check contrast on cream.
- **Numbers:** idle farming **1 Bamboo per 10 min**, uncollected pile max **60**; midnight bonus **1 per 5 unused min, max 30**; paid limit changes **30 → 60 → 120** Bamboo per change in a week (per +15 min step or removed app), reset Monday; 7 free days after setup (for existing users: from the day 5a is installed).
- **Practice** earns **5 Bamboo + bonus** for a passed round (fixed size, no daily cap), half a toll, so tolls stay the best deal.
- **Feeding from the blocker** happens on the **Toll screen only** (the native popup is unchanged in 5a).

#### 5a build plan (agreed 2026-12-08)
**Rules** (new `src/features/economy/`, pure + unit-tested in `rules.ts`):
- Kinds: `brain`, `muscle`, `neutral`. Brain toll/practice → brain; Muscle → muscle; idle, midnight bonus, migration (and later Gems) → neutral.
- Earn: toll pass = 10 + the existing bonus (Brain "Keep going" +2 per extra right answer, max 10; Muscle form +2/+5). Practice pass = 5 + half bonus (Brain "Keep going" +1 per extra right, max 5; Muscle form +1/+3). Repeat tolls still grow in size as today.
- Feed: 1 Bamboo = 1 min for one scope today. A toll pass **auto-feeds 10 from the Bamboo that toll just earned** (so a Brain toll feeds Brain and the look follows the effort); every other feed takes from all three kinds **in proportion to what you hold** (largest-remainder rounding, never negative).
- Idle (changed 2026-12-10 after phone testing; the first version paid for screen-on time outside limited apps, ~10 h = 60 Bamboo on a heavy day): 1 per 10 min of **screen-off** time, only between **07:00 and 24:00** (sleep doesn't fill it), only stretches of **5+ min**, uncollected pile max 60; time past the cap is not counted.
- Midnight bonus: for each finished day, sum over every limit of `max(0, limit − used)` where the scope got no extra time that day; 1 per 5 min, max 30; claimed once per date (up to the last 7 days, so a day without opening the app isn't lost).
- Limit changes: lowering a limit or adding an app is free; raising (each +15 min step) or removing an app is one paid change; the n-th paid change in a week costs 30 → 60 → 120 (then stays 120); the count resets Monday 00:00 local. Everything free until `freeUntil` (setup + 7 days; existing users: 5a install + 7 days).
- Migration: today's banked practice minutes → neutral Bamboo 1:1, once.

**State:**
- ~~`economy/ledger.ts` local events DB~~ Simplified while building: every wallet change goes straight to the sync outbox (`bamboo_events` `{id uuid, ts, source, brain, muscle, neutral (signed), scope?, minutes?}`); the server keeps the history, the phone keeps the wallet.
- `economy/store.ts` (Zustand, kv-store): balances per kind, fed-per-day for the last 30 days (Brain/Muscle/neutral; input for the Phase 6 panda style/mood), `freeUntil`, this week's paid-change count, claimed bonus dates. Actions `earn`, `feed(scope, amount)`, `collectIdle`, `claimMidnight`, `payLimitChange`.
- Removed: the Brain store's minute bank (`bankAdd/bankUse/bankAvailable`, `practiceReward`, `BANK_*`), the toll event kind `bank` for new events (old rows stay).

**Native (`modules/app-blocker`, explained in plain terms when built):**
- `BlockerService`: screen off/on broadcast receiver; `BlockerStore.screenOff` saves `off_since`, `screenOn` credits the daytime part of a 5+ min stretch to `idle_ms`.
- `BlockerStore`: `idle_ms` (stops growing at 60 × 10 min), and at the midnight reset it saves a **day summary** (date, usage, extra, targets) into `days` (last 7) before clearing today.
- Module: `getEconomyJson()` → `{ idleMs, days }`, `takeIdle(bamboo)` (subtracts `bamboo × 10 min`, keeps the remainder).

**Supabase:** migration `phase5a.sql`: `bamboo_events` (uuid pk from the phone, `user_id default auth.uid()`, ts, source check list, brain/muscle/neutral int, scope, minutes), RLS insert/select own rows. Ask before pushing.

**Sync + backup:** outbox `bamboo_events`; the `user_state` snapshot gets an `economy` part (balances, fed days, freeUntil, week count, claimed dates), validated on restore like the Brain part; export includes it.

**Screens:**
- Tokens: `bamboo` `#6BBF59` + dark/soft; a `BambooAmount` piece (leaf icon + number) used everywhere.
- Toll screen: the "banked minutes" card becomes **"Feed 🎋 → +min"** when you hold 10+, with −/+ in steps of 10 up to your balance (max 60).
- Toll result (Brain/Muscle): "Earned 14 🎋 · fed 10 → +10 min", then **"Feed more: +10 min for 10 🎋"** while you hold 10+.
- Practice result: "+5 🎋 saved" (+ bonus).
- Home: Bamboo replaces "Banked minutes" in the stats bar; an **idle pile** card "Collect 12 🎋" (shows the cap when full); a one-time "Yesterday you stayed 40 min under your limits → +8 🎋" card for the midnight bonus.
- Limit sheet: before Save it shows "Free until 15 Dec" or "This change costs 30 🎋 (next: 60)", disables Save with "Need 18 more 🎋" when short, and asks for confirmation on paid changes. Removing an app on Blocked apps goes through the same check.

**Verification:** `npx tsc --noEmit`, `npx eslint src`, `npx jest` (new tests: earn/feed/proportional rounding, auto-feed kind, idle pile, midnight bonus incl. extra-time days and the 30 cap, limit pricing incl. Monday reset and free period, migration, snapshot validation), Kotlin compile. Phone (debug, then release): toll → auto-feed → feed more; feed from the Toll screen without a toll; idle pile grows only with the screen on and limited apps closed; midnight bonus next morning; paid limit raise / removal, free lowering; backup restore keeps the balance.

#### 5b build plan (agreed 2026-12-10; built 2026-12-10 on branch `phase-5b`, migrations pushed incl. the retry fix, security check 38/38 (rolled back), phone-tested on debug 2026-12-10: welcome Gems, 15→30 bundle, Bamboo frame bought + worn on Home/Settings/Profile, Lavender theme bought with Gems + shown on the Toll screen, server rows + backup checked; Toll screen made scrollable (was overlapping); release build tested 2026-12-10 (Shop art, Gem bundle, Lavender toll, no dev buttons); a temporary dev Gem grant was added for testing and removed again (`20261210030000_drop_dev_gem_grant.sql`); backup restore tested 2026-12-10 (sign out → Google log-in brought back Bamboo, worn/owned items, limits, Brain and Muscle unchanged); ✅ done, merged 2026-12-11)
**Decisions (quiz 2026-12-10):**
- Free Gems: **20 welcome Gems** (once per account) + **under-limit streaks 7 / 30 / 100 days → 5 / 20 / 50 Gems**, each paid **once per account** by the server (the phone reports the streak, so a faked streak gains at most 75 Gems; paying with money stays the only open-ended source). No toll milestones or weekly goals for now.
- Streak rule: a day counts only if the user had limits and **no limit got any extra time** (no toll passed, no Bamboo fed). A day without a summary (phone off all day) breaks the streak.
- **Gems → Bamboo at 1 : 2**, bundles **15 → 30, 30 → 60, 60 → 120**. Bought Bamboo is **neutral** and needs internet.
- Shop: **~24 items** drawn in code (colors, gradients, patterns): ~9 profile banners, ~9 avatar frames, ~6 Toll-screen themes. About half cost Bamboo (~50–150), half cost Gems (~20–60).
- Ownership **split by currency**: Bamboo items are bought offline on the phone (Bamboo store + backup); Gem items are bought through the server, which records ownership.
- Display: banner behind the Profile header and the Settings profile card; the framed initials avatar also shows small in **Home's top bar**; the equipped theme colors the Toll screen.
- Shop tab: balances on top, tabs **Banners / Frames / Themes / Gems → Bamboo**; tap an item → bottom sheet with a live preview, price, Buy / Equip, and "Spend N Gems?" confirmation.

**Supabase (migration `phase5b.sql`, ask before pushing):**
- `gem_ledger` (uuid pk sent by the phone for idempotent retries, user_id, ts, signed `delta`, `reason` check list: welcome / streak_7 / streak_30 / streak_100 / buy_bamboo / buy_item, later purchase; `ref`). RLS: select own; **no direct insert**, only through the RPCs. Unique index so each once-only reason exists once per user.
- `shop_gem_items` (id, kind, gem price): the server's price list for Gem items (seeded by the migration; the phone's catalog must match).
- `owned_items` (user_id, item_id, ts; pk both). RLS select own; written only by `buy_item`.
- RPCs (security definer, a per-user lock so two taps can't overspend): `gem_state()` → balance + owned Gem items; `claim_welcome(id)`; `claim_streak(id, days)` (7/30/100 only); `buy_bamboo(id, bundle)` → returns the Bamboo amount; `buy_item(id, item_id)`. All reject a balance going below 0 and return the existing result when the same id is sent again.
- `bamboo_events.source` gains `gems` and `shop` (Bamboo spent on items).

**Phone:**
- `src/features/gems/`: pure `rules.ts` (bundles, milestones, streak from day summaries; unit-tested), `api.ts` (RPC calls with phone-made ids; a pending claim is retried on the next foreground), `store.ts` (cached balance + owned Gem items for offline display; the server is the source of truth).
- Streak: the midnight check (same day summaries as the bonus) updates `streak {count, lastDay}` in the economy store and queues milestone claims.
- `src/features/shop/`: `catalog.ts` (ids, kind, currency, price, the colors/pattern for each item), Bamboo purchases through `economy/actions.ts` (`buyItemWithBamboo`, event source `shop`), equipped `{banner, frame, theme}` saved and included in the backup.
- Tokens: `gem #8B5CF6`, `gemDark #6D3FD9`, `gemSoft`; `GemChip` next to `BambooChip`. Toll-screen themes = token palettes in `tokens.ts`.
- Screens: Shop tab (replaces the placeholder), Home top bar adds Gems + the small framed avatar, a welcome-Gems card and a streak card ("4-day streak · 3 to go for 5 Gems"), Profile and Settings card show the banner + frame, the Toll screen uses the theme.
- EU rules kept: no random paid items, clear confirmations; real-money prices next to Gems arrive with purchases in Phase 7.

**Verification:** tsc, eslint, Jest (bundles, streak rules incl. gaps and extra-time days, catalog ids/prices match the migration); SQL check with two throwaway users (can't insert into the ledger, can't read others, welcome/streak only once, no overspending with parallel calls, retried ids don't charge twice, unknown item rejected); phone (debug + release): welcome Gems, Gems → Bamboo bundle then feed, buy + equip a Bamboo item offline and a Gem item online, theme on the Toll screen, backup restore keeps owned and equipped items.

**Two currencies**
- **Bamboo** 🎋 = the time currency. Earned by tolls, practice and idle farming; also bought with Gems. Lives **on the phone** (earned and spent offline, synced through the outbox like toll events). Cheating it only cheats yourself.
- **Gems** 💎 = the premium currency. Bought with real money (Play Billing via RevenueCat; ₹ and € price tables) or earned from rare milestones. Lives **on the server** (Supabase ledger, purchases verified by a RevenueCat webhook → Edge Function). Gems → Bamboo and Gem shop purchases need internet; earning and spending Bamboo never does.
- One Bamboo number in the UI, but **two kinds inside**: 🧠 Brain Bamboo (only from Brain tolls/practice) and 💪 Muscle Bamboo (only from Muscle tolls/practice). Bamboo bought with Gems or from idle farming is **neutral** (counts as time, never changes the panda's look).
- Simple rate for people to reason about: **1 Bamboo ≈ 1 minute**.

**Earning Bamboo**
- Blocker toll pass: 10 Bamboo (+ Brain speed bonus / Muscle form bonus, the rules that give extra minutes today). Repeats that day still get harder (bigger tolls), so time costs more effort as the day goes on.
- Practice tolls (Home → Brain / Muscle): earn the same way, **no daily cap** (user's choice).
- **Idle farming:**
  - *Live tick:* while the phone is awake and the blocked apps stay closed, a pile grows slowly (e.g. 1 Bamboo per 20 min). Screen-off time doesn't count, so sleeping isn't farming. Collect it by opening the app; the uncollected pile has a cap (e.g. 30), so you come back.
  - *End-of-day bonus (midnight):* unused minutes under your base limits become a Bamboo bonus (e.g. 1 per 5 unused minutes).
  - *Gem milestones:* under-limit day streaks, e.g. 7 / 30 / 100 days → 5 / 20 / 50 Gems, plus a few welcome Gems to try the shop. (The user plans more Gem sources for later updates.)

**Spending Bamboo on time ("feeding the panda")**
- **No daily cap** (user's decision): if you have the Bamboo, you can buy time. Effort or money is the limit.
- From the blocker: pass the toll → the earned Bamboo is **fed automatically** for the standard 10 min and the app reopens. The result screen offers "Feed more: +10 min for 10 🎋" if you have a pile. If you already have enough Bamboo, the popup/Toll screen offers "Feed 10 🎋 → +10 min" before asking for a toll (replaces "Use banked minutes").
- The math is done for you (e.g. "Use 25 🎋 for 25 min").
- Spending takes Brain and Muscle Bamboo **in proportion to what you hold**, so the look follows how you earn.

**Limits after setup**
- At setup the user picks apps and limits once, with a clear warning that changing them later costs Bamboo.
- **Free:** lowering a limit, adding an app, and any change in the first 7 days after setup (to fix a bad first guess).
- **Paid:** raising a limit (per +15 min step) or removing an app, with a price that **rises with each paid change in the same week** (e.g. 30 → 60 → 120 🎋), reset weekly.

**Shop**
- Panda clothes, accessories, profile banners and other cosmetics. **Basics cost Bamboo, premium items cost Gems.** Bamboo spent in the shop is not "fed", so it doesn't change the look.
- Gem packs (₹/€) and Gems → Bamboo bundles.
- Sunday Boss (combined squats + algebra, bonus only, never locks the weekend) drops rare cosmetics or Bamboo.
- **EU rules:** show the real-money price next to Gem prices, no paid random items (loot boxes), clear purchase confirmations. Check India/EU consumer rules again in Phase 7.

**Panda look (drawn with the mascot in Phase 6; data collected from Phase 5)**
- *Style* = share of Brain vs Muscle Bamboo **fed over the last 30 days**: mostly Brain → meditating sage; leaning Brain → bookish/brainy; even → balanced zen (yin-yang); leaning Muscle → sporty; mostly Muscle → muscular. *Level* = total Bamboo ever fed (visible growth tiers).
- *Mood* = **today's usage vs base limits**, fresh at midnight: under all limits → proud, themed pose; bought extra time today → full/sleepy; 3+ extra chunks bought today → grumpy, imbalanced pose (the themed look is hidden until tomorrow).

**Build notes**
- New `src/features/economy/`: pure, unit-tested rules (earn amounts, proportional spend, limit-change pricing, idle tick + midnight bonus, streaks, look/mood from the ledger) + a local ledger (events with phone-made uuids → outbox → Supabase).
- Native: the idle tick needs "blocked apps closed + screen on" time, which `BlockerService` already sees; store it in `BlockerStore` next to daily usage.
- Supabase: `bamboo_events` (mirror of the phone ledger), `gem_ledger` + `owned_items` (server is the source of truth), RPCs `buy_bamboo(gems)` / `buy_item(id)`; a RevenueCat webhook Edge Function credits Gems.
- Existing users: banked minutes → Bamboo 1:1.
- Toll Complete screen shows Bamboo earned (with the 🧠/💪 split) and what was fed.
- Home: Hours Reclaimed + Bamboo + Gems in the stats bar; Monday weekly recap card.
- ~~Open for when we build it: colors, exact numbers, free daily skips~~ Decided 2026-12-08 (see the top of this phase).

### Phase 6 — Mascot, onboarding, stats, polish
- Red panda: AI-generated 3D-style images in a fixed pose for each state, with outfits as aligned layers on top. Idle float and tap-bounce animations. States follow the Phase 5 economy: a style from the Brain/Muscle Bamboo mix (sage → brainy → zen → sporty → muscular), growth tiers from total Bamboo fed, and moods from today's usage (proud / full / grumpy-imbalanced).
- Stats: skill radar (one axis per area you picked, with subskills on tap), coach tip, form score, weekly volume, 30-day heatmap, Hours Reclaimed.
- Full onboarding and permission flow, sounds and vibration, empty states.
- Home: **reactive mascot** (moods + speech bubble driven by limits, tolls and time of day) and the **reclaimed-time translator**.
- **Blocker battery pass (decided 2026-11-09).** Today the blocker checks every 2 s; the cost is small but unmeasured. Measure first (reset battery stats, use the phone normally for a few hours, read the app's share in Settings → Battery / `adb shell dumpsys batterystats`), then:
  1. Slow down or pause the 2 s check when no limited app and no floating video window is on screen; wake it on the next app switch.
  2. Stop the check completely while the screen is off (it already skips counting then) and resume when it turns on.
  3. Keep today's minutes in memory and save them every 10–20 s (and on app switch / screen off) instead of every tick.
  4. Run the Facebook tab-label scan less often (e.g. every 4 s); ID lookups for Instagram/YouTube stay at 2 s.
  Measure again afterwards. Blocking behavior must not change; re-run the Phase 1.5 device checks.

**Split (agreed 2026-12-11, changed 2026-12-15):** 6a panda → 6b Stats tab → **6c new 2D panda drawn in code** → 6d polish (onboarding + permissions, sounds/vibration, empty states, battery pass). Each part ends with a phone test and the user's review. No growth tiers for now (keep "Bamboo fed" as a number); add later.

#### 6a build plan (agreed 2026-12-11; code built 2026-12-11 on branch `phase-6a` ; all Gemini art done (11 poses, 7 blinks, 12 outfits); outfit migration pushed 2026-12-11; phone test passed (breathing, pat squint + line, try-on, Bamboo purchase of the beanie, Home + Toll face badge); 2026-12-14: outfits are now fitted to the panda (ears, chin and hands in front, shadows; scripts/panda/wear.mjs) and checked on the phone with the release build; approved by the user and merged 2026-12-14. 2026-12-11: the user chose animated images over a 3D model: breathing, wiggle, blinks from eyes-closed copies; every pose has its own expression)
- **Art: AI 3D-style images made by the user in Gemini** (they have Gemini Pro; it's good at keeping one character consistent when given a reference image). I write the prompts in `docs/panda-prompts.md`: a master reference first, then every other image is made from it. Each image: flat chroma-green background (no green objects on the panda), same framing, square.
- **11 panda images:** proud × 5 styles (sage, brainy, zen, sporty, muscular) + full/sleepy × 5 styles + 1 grumpy (the plan hides the themed look when grumpy, so one image covers all styles). Style costumes stay on the body and props (robe, book, lotus pose, hoodie, tank top), never on the head, face or neck, so outfits never clash.
- **12 outfit pieces**, each its own AI image: 4 head, 4 face, 4 neck; half Bamboo, half Gems (new `shop_gem_items` rows by migration, ask before pushing). New Shop tab "Panda". Placed on each panda image at a head/face/neck point + scale + angle saved per image (`assets/panda/anchors.json`).
- **Processing:** a Node script (`scripts/panda/`, pngjs) keys out the green, trims, resizes and writes `assets/panda/*.png`. Raw images go in `assets/panda/raw/` with names from the prompt doc.
- **Rules (pure, unit-tested `features/panda/look.ts`):** style = Brain share of Brain+Muscle Bamboo fed in the last 30 days (≥80% sage, 60–80 brainy, 40–60 zen, 20–40 sporty, <20 muscular; nothing fed yet → zen). Mood = today: nothing fed → proud; fed 1–2 times → full; 3+ feeds → grumpy (tolls count, since a toll feeds 10). Adjust after the phone test if it feels wrong.
- **Voice:** cheeky but kind speech lines (`features/panda/lines.ts`) for: limits near/over, toll done, fed a lot, quiet day, morning/night, first open.
- **Where:** Home hero (full panda + outfits, idle float, tap bounce + light vibration), Toll screen ring badge (**face only**, head/face outfits on), Welcome + setup screens (interests, pick apps: panda reacts to picks). Not on the native blocker popup or as the profile picture.
- Outfits worn are part of `equipped` (already backed up).

#### 6b build plan: Stats tab (approved 2026-12-14; built on branch `phase-6b`; phone test 2026-12-15 with Usage access on (real before/after graphs, whole phone, share sheet, Home recap card); also fixed the 5a bug where a day with blocking off counted as perfect for the midnight bonus and streak; approved by the user and merged 2026-12-15. The Muscle tab keeps a "Show sample numbers" button (in-memory, `sample.ts`) by the user's choice)
**User's choices:** reclaimed time is measured against old usage; three tabs (Time, Brain, Muscle); the heatmap shows Bamboo earned per day; all four extras (Monday recap, time translator, panda coach line, share picture). Added 2026-12-14: web graphs for both Brain and Muscle to compare practice categories, and graphs that compare screen times.

**Step 1: data (nothing visible yet)**
- **First, test on the phone how far back Android's app-usage history goes** (its docs don't say). This decides how good the "before" number is for someone who already has limits.
- **Usage access:** `modules/app-blocker` gets `hasUsageAccess`, `openUsageAccessSettings` and `getUsageHistory(pkgs)` (Kotlin, `UsageStatsManager`). Asked for with a short explanation on the Time tab, never forced. The blocker doesn't depend on it.
- **Old usage (baseline):** per app, the average minutes per day before its first limit, saved once and never changed by later limit changes. An app limited later gets its own baseline then.
- **Reclaimed per day** = baseline − today's use, added up over the limited apps. Days above the old average subtract; a week's total never shows below 0. Both sides count the whole app (Android can't tell Reels apart). Without Usage access or enough history, it falls back to unused minutes under the limit and is labeled "estimate".
- **History on the phone:** new `stats.db` (features/stats): exercise sets with dates, Bamboo earned per day and source, usage per app per day (saved daily, so 30-day graphs keep working when Android drops old data). Filled once from the account (`toll_events`, `bamboo_events`, `answers`), by id so nothing counts twice. That also restores Stats on a new phone.
- **Privacy:** minutes per app per day stay on the phone. The backup only gets the baselines and one reclaimed total per day. No database migration.

**Step 2: Stats tab** (`(tabs)/stats.tsx`, charts drawn with react-native-svg)
- **Time:** reclaimed this week (big number + translator line), then the **screen-time graphs**: (1) this week against last week, day by day, with the old average as a dashed line; (2) apps compared, one pair of bars per app (before limits / now); (3) a 30-day trend line. A switch picks "Limited apps" or "Whole phone" (total + the 5 most used apps). Without Usage access only the limited apps show, from the blocker's own counts. Below: the 30-day Bamboo heatmap. Tap a day for its split: Brain, Muscle, screen-off, midnight bonus. Shades: 0, 1–14, 15–29, 30–59, 60+. Only earned Bamboo counts, not spending.
- **Brain web graph:** one corner per picked area (its subskills when fewer than 3 are picked). Switch: **Level** (skill rating) or **Practice** (questions answered, the most practiced area = full). Solid shape = last 30 days, dashed = the 30 days before. Tap a corner for that area's subskills. Below: accuracy and speed over 30 days, questions per week.
- **Muscle web graph:** same component, one corner per exercise (squats, jumping jacks, arm raises: a triangle that grows when exercises are added). Switch: **Form** (share of full-form reps) or **Practice** (reps, scaled to each exercise's toll size so 10 jacks count like 5 squats). Same solid/dashed comparison. Below: overall form score, reps per week, totals per exercise.
- **Panda coach line** on each tab, one per day, from rules (no AI): e.g. the weakest subskill with at least 10 answers + "Practice" button.
- Every chart has a friendly empty state and a text version for screen readers.

**Step 3: Home and sharing**
- Home's clock shows this week's reclaimed time (replaces the fixed 0h 0m) and opens the Time tab.
- **Monday recap card:** last week's reclaimed time, best topic, total reps; can be dismissed.
- **Share picture:** a card with the dressed-up panda and the week's numbers (no app names, no username), made on the phone and sent only through Android's share menu. New packages: `react-native-view-shot`, `expo-sharing` (need a new app build).

**Tests:** pure and unit-tested: baseline, reclaimed, day and week grouping (daylight saving, midnight), heatmap shades, web graph points (both modes), week-against-week grouping, coach rules, recap. Then a phone test (with and without Usage access, offline, backup restore), finishing with the release build installed.
**Not in 6b:** friends, AI coach tips, notifications, anything sold for Gems.
**Done when:** Home and Stats show real numbers from the user's own phone, and everything except the one-time history fill works offline.

#### 6c build plan: the panda, redrawn in 2D in code (approved 2026-12-17; building on branch `phase-6c`)
Why: the 6a panda was AI images with outfits pasted on, and Rive would need someone to draw it in Rive's editor. On 2026-12-15 the user chose a **flat 2D panda that Claude draws and animates in code**. Its look is based on the user's inspiration sheet (a cartoon red panda: standing, big shiny brown eyes, slanted cream eyebrow spots, cream muzzle with a "w" smile, fluffy cream cheeks, dark-brown limbs and belly, striped tail, thin dark-brown outlines). The **neutral look was approved on 2026-12-17** from the sketch on the phone (`src/app/panda-sketch.tsx`, temporary). Rive was tested on the phone and works, but it isn't used; its packages were removed again.

**What stays the same:** how the panda is chosen (`look.ts`: style from the last 30 days of Brain/Muscle Bamboo, mood from today's feeding), its lines (`lines.ts`), the 12 outfit ids, prices and owners (shop, server, backups: nothing changes there), and the component API every screen uses (`Panda`, `PandaFace`, `TappablePanda`, `usePanda`). So Home, Shop, try-on, Toll, Stats, Interests, Welcome, Setup and the share picture switch over without screen changes. **No native code changes, so no new app build is needed**: everything is checked live on the phone.

**How it's built**
- `features/panda/drawing/`: the panda as **pure data**: shapes (paths, circles, colors) per part: tail, body, head, face, and one set per mood, style costume and outfit. No React in it, so the same data drives the app and a computer preview, and Jest can check it.
- **A rig, like a puppet** (changed 2026-12-17: the user wants detailed animations with arms and legs moving, not the whole panda bouncing as one piece). Each part is its own `react-native-svg` drawing inside a Reanimated view, turning around a fixed joint:
  - **root**: the whole panda, pivot between the feet (jumps, squash and stretch)
  - **body**: pivot at the hips (breathing, leaning)
  - **head**: pivot at the neck (tilt, nod, turn), and inside it:
    - **ears**: each turns at its base (twitch, flop)
    - **eyes**: pupils that can look around, eyelids for blinks and sleepy eyes, and shape swaps such as `^ ^`, stars or closed
    - **brows**: raise or lower
    - **mouth**: a set of shapes: smile, open, "o", yawn, grin, pout, talk
  - **left and right arm**: each in two pieces, upper arm turning at the shoulder and forearm + paw at the elbow, so a wave, a fist pump or crossed arms bend naturally
  - **left and right leg**: turning at the hips, with feet that can kick, tuck and tap
  - **tail**: in 3 pieces from base to tip, so a swish ripples down it instead of swinging stiffly

  All movement runs on the UI thread, with no React re-render per frame. Outfits and props live in the part they belong to: hats and glasses in the head, neck items in the body, the book or dumbbell in a paw. That way they **always move with the panda** and can never look pasted on. Hats have a back piece behind the ears and a front piece in front.
- **Animations are data**: each one is a list of keyframes per part (`features/panda/motion/`), made of time, angle, position and squash, played by one small player. They're pure, so Jest checks them: every track fits the animation's length, every animation **ends in the rest pose** (so the panda can't get stuck mid-move), and only joints that exist are used.
- Every pose and expression looks right on its **first frame**: no animation is ever needed to make the panda visible (Samsung pauses animations in the background).
- `PandaFace` (round badges) draws only the head layer instead of cropping a full image.
- Shop tiles for outfits use the same vector drawings of each item on its own.
- **Preview tool** `npm run panda` (replaces the old image script): writes one picture sheet with every mood × style and every outfit, so the whole set can be checked on the computer in one look. A debug-only **gallery screen** on the phone shows the same with switches and animation buttons.

**Moods** (from today's feeding, same rules as now)
- **proud** (nothing bought today): the approved sketch. Upright, open smile, bright eyes.
- **full** (some extra time): sleepy. Half-closed curved eyelids, a small content smile, a rounder belly, slightly slouched; a yawn now and then.
- **grumpy** (3 tolls or more): arms crossed, puffed cheeks, a pout, lowered brows. **Keeps the style's clothes** (decided 2026-12-15).

**Styles** (body only, so head, face and neck stay free for outfits; first ideas, shown as sketches for approval before they're final)
- **sage**: a cream and indigo robe with a sash, holding a small scroll.
- **brainy**: an indigo cardigan, holding a book with a teal cover.
- **zen** (also the start look): the plain panda, a small bamboo leaf in one paw.
- **sporty**: a coral hoodie, white sneakers, a gold water bottle.
- **muscular**: a coral tank top, rounder arms, a small gold dumbbell.

**Outfits:** the 12 existing items redrawn as vectors in the same style (beanie, coral cap, wizard hat, crown; round glasses, monocle, star and heart shades with see-through lenses so blinks show; coral scarf, polka bow tie, gold bandana, gold medal). Props held in front of the chest (book, dumbbell, crossed arms) are drawn in front of neck items. Every outfit must look right with all 15 mood × style combinations.

**Animations** (detailed, changed 2026-12-17). Classic cartoon rules throughout:
- **Anticipation:** a small move the other way first.
- **Squash and stretch.**
- **Follow-through:** ears and tail arrive 60–120 ms after the head and body, then settle.
- **Arcs and ease in/out:** nothing moves linearly.
- **Overshoot and settle.**

Timings below are starting points, tuned on the phone.

*Idle, different per mood (always running):*
- **proud**:
  - breathing every 3.5 s: the body stretches slightly from the hips, the head bobs a little behind it, and the arms swing 2°
  - the tail sways gently, the ripple running from base to tip
  - a blink every 3–6 s, sometimes a double blink
  - every 6–10 s the eyes glance left or right and come back
- **full** (sleepy):
  - slow breathing (5 s), heavy half-closed eyelids, slouched
  - every 10–15 s it **dozes off**: the head sinks slowly, the eyes close, then it jerks awake with the ears popping up and a quick blink
  - sometimes a **big yawn**: the mouth opens wide, eyes squeeze shut, both arms stretch up, then it settles back with a belly pat
- **grumpy**:
  - arms crossed
  - a **foot tap** (one foot taps 3 times)
  - a **huff**: the cheeks puff and a small cloud puffs out
  - it looks away, then glances back sideways
  - sharp tail flicks

*Fidgets* (proud and full, every 8–14 s, one at random): an ear twitch (one ear flicks twice), a head tilt with a curious look, a paw scratching behind the ear, a tail swish, a little weight shift from foot to foot.

*Reactions:*
- **Pat** (tap on Home, about 0.8 s): squash on the tap, then a stretch up with arms lifting and happy `^ ^` eyes and a grin. The ears flop back and spring up again. It settles with a small overshoot. The existing vibration and speech line stay.
- **Talk:** while a speech bubble appears, the mouth flaps through 3–4 shapes and the head bobs gently.
- **Wave hello** (first Home open of the day, and Welcome; about 1.8 s):
  - it leans toward the wave, then the arm swings up past the head (shoulder about 140°)
  - the forearm waves 3 times at the elbow, while the head tilts toward the paw with an open smile and the tail wags
  - the arm drops back with a small overshoot

*Celebrations*, like the inspiration sheet:
- **Cheer jump** (a toll or practice set finished; about 1.5 s):
  1. **Crouch:** the knees bend, the body squashes, arms swing down and back, eyes squeeze.
  2. **Launch:** the body stretches and the panda rises; both arms swing up overhead with open paws, the legs tuck up with the feet kicking back, the eyes turn to `^ ^` and the mouth opens wide.
  3. **Hang:** about 120 ms at the top while sparkles burst around it.
  4. **Fall:** the legs reach down, the arms come down to shoulder height.
  5. **Land:** a squash with the ears and tail bouncing on.
  6. **Settle:** a tiny second hop, then a happy pose with a fist pump.
- **Star eyes** (Gem streak card):
  - the eyes swap to gold stars that spin in and grow (to 1.2×, then 1×), with sparkles twinkling
  - one arm does two fist pumps while the panda bounces on its toes
- **Mood changes** (a few seconds after coming back from a toll, instead of a hard cut):
  - **to full:** a big yawn and a stretch, then it slumps into sleepy
  - **to grumpy:** a huff, the arms snap into a cross, a stomp
  - **back to proud** (a new day): a shake from the head down to the tail, then a pop into the upright pose

*Later (6d, with sounds):* a trophy lift for a Brain level up, curling up asleep on a pillow for a rest day, a "you got this" thumbs-up on the Toll screen.

*Always:*
- The player **pauses when the screen isn't visible** or the app is in the background.
- Reduced motion keeps only blinking, and reactions become instant pose changes.
- `motion="none"` stays still (share picture).
- The gallery screen can play every animation at **¼ speed**, so we can review it frame by frame.

**Steps** (short look checks with the user on the phone between steps; the full review is at the end)
1. Drawing module, the rig (every joint), the animation player, preview tool and gallery screen, with the approved proud look standing still. Check: it looks identical to the sketch.
   - Status 2026-12-17: built (`features/panda/rig/`, `motion/`, `components/PandaRig.tsx`, dev route `panda-gallery`, `npm run panda:preview`). On the computer the rest pose matches the sketch pixel for pixel (3 of 262k pixels differ noticeably). Added during the build: the tail bends the sketch's own tapered outline (points weighted by how far along the tail they sit, stripes cut to its edges once, so nothing is clipped while it moves), and arms got a stretch channel (`armLlen`/`armRlen`), because a raised arm of the drawn length hides behind the big head. A first test clip (wave) is in. Phone look check passed 2026-12-17 (the user kept the stretchy wave).
2. **Idle and reactions:** breathing, blinks, glances, fidgets, pat, talk, wave. **Check on the phone**, including the processor use on Home (measured like the Rive test); the rig must stay light.
   - Status 2026-12-17: built (`motion/clips.ts`, `components/usePandaMotion.ts`). Proud idle, blinks (single/double; the eyes switch to a closed curve when nearly shut), glances, 5 fidgets (ear twitch, curious head tilt, paw scratch, tail swish, weight shift), pat, talk (`talkClip(ms)`), wave; eye/mouth shape swaps (`eyes`/`mouth` channels), brows; pauses when the screen isn't focused or the app is in the background; reduced motion = blinks only. Arms stay still in the idle (a moving arm is redrawn every frame).
   - Performance findings on the phone (debug build): drawing every part on a full 512 canvas overflowed Android's bitmap cache (13 pandas in the gallery: ~5 fps, drawing thread ~95%). Each part is now a picture only as big as its box (tail and arms get fixed boxes covering their angle ranges, checked by a test), and shape swaps show/hide separate pictures: drawing thread ~16%, smooth. The idle runs at 30 fps (reactions at full rate). Main thread: the new rig ≈ 35% in the debug build, about the same as the old image panda (~40%, which never pauses, so it costs that on every screen). Debug builds exaggerate this a lot; the real number gets measured on a release build at the end of 6c. Reanimated's `ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS` flag would make transforms cheaper but needs a native build and can make taps on moved views get lost (sheets, cards), so it stays off.
3. The full and grumpy moods with their own idles, and the 5 style costumes. **Look check.**
   - Status 2026-12-17: built (`rig/costume.ts`, mood faces in `parts.ts`, `MOOD_BASE`/`MOOD_MOTION` in `clips.ts`). Each mood has a resting pose added under every animation (full: head lower, ears out, rounder body; grumpy: ears back, head turned), its own face (full: heavy-lidded with blush; grumpy: slanted lids, pout, angled brows), idle loop and fidget set: proud glances and fidgets every 8–14 s; full dozes off, yawns with a big stretch and pats its belly every 10–15 s; grumpy taps a foot, huffs a little cloud, looks away or flicks its tail every 6–10 s, keeps its arms crossed and won't wave. Each mood has its own pat reaction. Styles: zen (bamboo sprig), sage (robe, sash, scroll), brainy (cardigan, book), sporty (hoodie, sneakers, bottle), muscular (tank top, thicker arms, dumbbell). Grumpy keeps the clothes but puts the item away. The yawn and huff planned for step 5 are done here as mood fidgets; step 5 now covers the changes between moods.
4. The 12 outfits, checked while animating. **Look check.**
   - Status 2026-12-17: built (`rig/outfits.ts`, `outfits` prop on `PandaRig`, `Look.outfits` for the preview). Hats and glasses are drawn in the head after the face, so they turn, nod and squash with it; the ears stay behind and poke out beside the hat. Glasses are not in the eye part, so blinks don't squash them, and the lenses are see-through (blinks and happy eyes show). Neck items sit on the body under the chin, behind the held item and grumpy's crossed arms (which cover most of the medal). The scarf got cream stripes so it reads on the coral hoodie and tank top. Every shop outfit has a drawing in its slot (test against `OUTFITS`); the preview draws all 12 on all 15 looks. Phone check: wizard hat + round glasses + scarf through a pat, crown + heart shades + bandana on grumpy through a look-away.
   - Zen meditates (user's request 2026-12-17, like the 6a zen image): it sits in a lotus pose on a round cream cushion with brown piping, knees out, soles up with toe beans; arms spread with plain brown paws resting on its knees (user's requests 2026-12-18: first version had the paws together in the lap; hand prints were tried and dropped so only the soles show toe beans). The cushion stays on the floor; the crossed legs are drawn on the body, so leg moves (foot tap) don't pull them apart. Its resting pose (`STYLE_BASE`, added to the mood's) reaches the arms out 2×. Moves written for a standing panda are converted for zen (`forStyle`): the arm leaves the knee, reaches where a standing panda's would, and comes back (wave, pat, scratch, yawn); a moved arm is converted as a whole, so a turning arm doesn't keep the long reach. A proud zen panda also stops to meditate now and then (`MEDITATE`: eyes closed, one slow deep breath). Arm length is capped at 2× when drawn.
5. Celebrations and mood changes: cheer jump, star eyes, yawn, huff, shake. **Check on the phone.**
   - Status 2026-12-19: built; phone check 2026-12-19 in the gallery (all five, zen and muscular, ¼ and full speed). `CHEER` (2 s) and `STAR_EYES` (2.6 s) in `motion/clips.ts`; the gold stars and the sparkles are one shape each, recomputed per frame (`rig/effects.ts`); sparkles are only drawn with `<PandaRig sparkles>`, so screens that never celebrate don't pay for them. Stars show in front of glasses. Zen hops off its cushion with its legs still crossed. Grumpy doesn't celebrate (crossed arms), so a celebration screen should show the proud look. Mood changes (`MOOD_CHANGE`): `usePandaMotion` notices a new `mood`, waits until the screen is visible plus `moodDelay` (1.5 s), plays the change and switches the drawing part way through, hidden by shut eyes and already folded arms; screens must draw the **returned** `mood`. Cut-off clips, idles and resting poses now blend instead of jumping, and glances and fidgets wait while something bigger plays. Reduced motion: a happy or star-eyed face only, and moods switch at once. Frame rate on the phone, debug build: cheer ≈ 26 fps against ≈ 30 for the wave from step 2, held back by the main thread (~80% busy), not by drawing; measure the cheer on the release build in step 6 before deciding whether to lighten it.
6. Swap in everywhere and remove the old art: `assets/panda/` images, `art.ts`, `art.generated.ts`, `scripts/panda/process.mjs` and `wear.mjs`, `docs/panda-prompts.md`, and `pngjs` if nothing else uses it. Rewrite `docs/rive-panda-spec.md` as `docs/panda-spec.md`. Update CLAUDE.md.
   - Status 2026-12-19: done, merged on the user's go-ahead (they kept the Gemini originals in the git-ignored `assets/panda/raw/`); phone check done for Home (pat, talking), Shop, try-on, Toll, Stats, Interests, the share picture, and the result cheer and Welcome hero (both in the gallery). `Panda`, `PandaFace` and `usePanda` run on the rig on every screen (Home, Welcome, Setup, Shop, try-on, Toll, Stats, Interests, share picture); shop tiles use the same drawings. Hooked up: wave (first time Home shows each day, Welcome), mouth moving for new speech lines, star eyes with the Gem streak card, cheer on the Brain and Muscle result screens when a toll is paid or practice earns Bamboo (`CheeringPanda`, always the proud look), mood changes on Home. Badges draw only the head. The old images, scripts, sketch route and `pngjs` are removed; the preview is now `npm run panda`. Release build on the phone (one measuring build, gallery switched on with `EXPO_PUBLIC_PANDA_GALLERY=1`): cheer ≈ 50 fps (debug: 26); Home idle uses ≈ 50% of one core on the main thread + ≈ 24% on the drawing thread, the whole time Home is open, also while the panda is scrolled out of view. Worth lowering in the 6d battery pass (fewer idle frames, pause when scrolled away). The app file is 74 MB (was 86).

**Tests:** Jest: every mood × style × outfit combination builds without errors, every catalog outfit id has a drawing (and nothing extra), the new grumpy rule (keeps its style) in `look.ts`, mirrored shapes stay symmetric, and every animation fits its length, uses only real joints and ends in the rest pose. Phone: the gallery (every animation at full and ¼ speed), then every screen that shows the panda, the pat and the share picture.
**Not in 6c:** onboarding, sounds and the battery pass (all 6d), growth tiers, new outfits, anything new for sale.
**Done when:** every place in the app shows the new 2D panda with the right mood, style and outfits, it animates smoothly on the phone, and the old images and scripts are gone.

### After launch (not in v1)
- **Strict Mode (optional, decided 2026-11-08):** uses Android Device Admin so the app's Force stop and Uninstall buttons are greyed out while it's on. Needs a Google Play policy check first. In v1, Force stop is handled by clearly showing "Blocking is off" on Home and in Settings.
- **Friends & leaderboard:** compare hours reclaimed with friends. Needs Supabase accounts, friend invites and moderation.
- **Coach tip** (moved out of 4b on 2026-12-08): a short weekly tip based on the user's weak subskills.
- **Automatic question top-ups:** a scheduled cloud job that generates questions when a level runs low, once the manual 4b process has proven the quality.

### Phase 7 — Launch on Google Play
- Privacy policy (free GitHub Pages site), Data safety form (the camera runs only on the phone, nothing is uploaded), Accessibility declaration + video, store listing.
- **New personal Play accounts must run a closed test with at least 12 testers for 14 days before going public.** Line up testers early, around Phase 5.
- During the closed test, check the blocker's battery use on a few testers' phones (different brands, especially Samsung and Xiaomi) and in Play Console's Android vitals.
- Before going public, reset the owner's test Gems (ledger rows with reason `dev_grant` from Phase 5b testing) or the whole test account.

---

## Running costs
| Item | Cost |
|---|---|
| Google Play Console | $25 once |
| Supabase | Free tier (note: free projects pause after 7 days with no activity) |
| AI problems | Small. Pooled batches mean a few calls per difficulty level, not one per user. I'll estimate it in Phase 4 with real numbers. |
| RevenueCat | Free under its revenue limit |
| Builds | Free (local) |

## What you'll need
- An Android phone for testing (the Accessibility feature and camera don't work properly in an emulator).
- A Google Play developer account ($25), by Phase 7.
- A Supabase account (free) and an Anthropic API key, by Phase 4.

## How each phase is verified
- Every phase ends with a hands-on check on your phone against its "Done when" line.
- Unit tests (Jest) for the pure logic: Elo, difficulty adjustment, problem builder, interest-based question selection, starter-pack format checks, joint angles and rep counting (with recorded sample pose data), and Spark/cap rules.
- After Phase 1 and before launch, I'll run through ways to get around the block: force-closing, restarting the phone, turning on battery saver, changing the clock, and turning off Accessibility. Turning off Accessibility can't be prevented, but it's detected and shown on Home.

**Review points:** I'll stop for your review after each phase before starting the next.

---

## Current status (2026-11-08)
**⏰ Reminder (2026-11-14): the user's economy plan (Bamboo / Gems / shop / panda look) is written into Phase 5. Build it after Phase 4b; remind the user when 4b is done.**

**Phase 4a.2 — Mandatory accounts, sign-up / log-in, Profile (2026-11-14): 🟡 built and phone-tested with Google; email sign-up waits for the Brevo + Supabase email setup.**
- No anonymous use any more: welcome (panda hero) → Google or email (6-digit code → password) → complete profile (name, unique username with a live check, date of birth) → app. "I already have an account" = email + password, forgot password by code. Signing up with an email that already has an account logs straight in.
- Under 16 → "parent mode is coming" screen; the account is deleted and sign-up locks for 24 h on that phone. 16+ is enforced by the database too.
- Signed out: blocking keeps working; "Pay toll" goes to welcome and opens the toll after login. First login on a phone restores the backup automatically.
- Settings: profile card → Profile screen (details, auto-sync status, change password for email users, camera consent, export, delete account, sign out). Sign-out and delete are pop-ups (`ConfirmDialog`; delete is red).
- Database: `supabase/migrations/20261114000000_profiles.sql` pushed (profiles + RLS + `username_available`; old transfer pieces dropped). Security check 20/20.
- Checks: tsc + eslint clean, 114 Jest tests.
- **Email setup done 2026-12-07** (in the browser with the user): Brevo SMTP (sender = the user's Gmail, rewritten by Brevo until a real domain is added before launch), anonymous sign-ins OFF, confirm email ON, min password 8 with letters + digits, email OTP length 6 (was 8), Confirm sign up / Magic link or OTP / Reset password templates show `{{ .Token }}`.
- **Phase 4b design agreed 2026-12-08** (see Phase 4 → 4b): cloud bank for GK/Coding/Words, written by Claude Code in our sessions (no API key), ~300-question batches per area, difficulty from real answers, mistake review, Report button, remote Reels rules. **Not started; the user will say when to start coding.**
- **Phase 4b done 2026-12-08 (✅ phone-tested, debug + release):** migration `20261208000000_phase4b.sql` pushed; `src/features/questions/`, mistake review, Report button, remote Reels rules (native `setRemoteRules`), question tool. First batches `*-b001`: 201 written, independent blind check by a helper agent kept 199 (2 ambiguous Words questions in `content/questions/rejected/`), uploaded. On the phone: batch download, cloud questions mid-session, mistakes back after 2, answers upload `rating`/`choice` and update question stats (SQL matches `stats.ts`), report reaches Supabase, YouTube Shorts detected with the downloaded rules. Not phone-tested: the offline batch swap (needs a used-up batch; covered by unit tests). Known: with fewer than ~300 questions in an area the "next" batch repeats the current one. Next: more batches toward ~10k over later sessions (avoid trick questions such as "closest star = the Sun").
- **Phase 5a built 2026-12-08, phone-tested 2026-12-09/10 (🟢 awaiting the user's review; branch `phase-5a`):** `src/features/economy/` (rules, store, actions), native idle time + day summaries in the blocker, Toll screen Feed card, toll/practice results pay Bamboo (toll auto-feeds 10, "Feed more"), Home Bamboo stat + idle pile + midnight bonus cards, limit prices in the Limit sheet / Stop blocking / app picker, Bamboo in backup + export, old banked minutes → Bamboo once. Migration `20261209000000_phase5a.sql` **pushed** 2026-12-08. tsc, eslint, 147 Jest tests pass.
  - **Verified on the phone (Galaxy S23):** Brain practice +5 each (3 rounds), idle Collect, Toll screen Feed card (10 Bamboo → +10 min Reels, taken in proportion), Brain toll with Bamboo ("You earned 10 Bamboo: 10 feeds 10 minutes", "Feed 10 more" correctly hidden under 10 saved, "Keep going · +2 each"; blocker extra +10 min, toll count 1), `bamboo_events` + `toll_events` + `economy` snapshot reach Supabase, midnight bonus correctly 0 for 2026-12-08, release build (starts without Metro, data kept).
  - **Fixed during testing:** (1) after `adb install` the blocker sat in "Crashed services" and its ticker kept adding idle time blind → idle only counted while it could see the front app (later replaced by screen-off farming); (2) feeds now upload at once (`queueBambooEvent` flushes on `feed`), since feeding opens the fed app and Android pauses JS timers in the background.
  - **Changed 2026-12-10 (user's call):** idle farming now pays for **screen-off** time only (07:00–24:00 local, stretches of 5+ min, 1 per 10 min, pile max 60). Reason: screen-on farming paid ~60 Bamboo for a heavy-use day (10.6 h unlocked per Android's usage stats, matching the app's 55). Release build with this installed 2026-12-10 02:48; the old 55-Bamboo pile was kept.
  - **Screen-off farming verified 2026-12-10 (release build):** from Android's screen on/off records since the 02:48 install, the rules predict ≈ 23 Bamboo (10 daytime stretches of 5+ min; the 03:35–06:51 night stretch only counts after 07:00; ~7 breaks under 5 min count nothing). Home showed **"23 Bamboo grew"**. Wallet 2 + 55 (old pile collected 03:01) − 10 − 10 (two feeds) = 37, matching Home and `bamboo_events`. The phone's log had rotated, so no per-stretch log lines were seen.
  - Still optional: the midnight bonus on a day with unused limit minutes; paid limit prices after the free week ends 2026-12-15.
  - **Next: the user's review of 5a** (committed and pushed on branch `phase-5a`, 38316a4; no PR yet).
- Found 2026-12-07: the free Supabase project had **paused** after a week without use (resumed in the dashboard). Before launch: a real domain for email, and keep the project active (free projects pause after 7 days idle; real users keep it awake, but check during the closed test).
- **Left to do (old list):** the user sets up Brevo SMTP and the Supabase settings (custom SMTP, anonymous sign-ins OFF, confirm email ON, 6-digit OTP, min password 8, email templates showing `{{ .Token }}`); then test email sign-up, log-in, forgot password and under-16 with a test address; release build test.

**Phase 4a — Accounts, sync and data controls (2026-11-12): 🟢 phone-tested (Galaxy S23); awaiting the user's review.**
- Setup done by the user: Supabase project `mind-muscle-sync` (EU Ireland, eu-west-1; anonymous sign-ins + manual linking + Google provider on), Google Cloud OAuth (Android client with the debug SHA-1, Web client). Keys in `.env.local`. Migration pushed with the CLI (`npx supabase db push --remote`); read-only checks with `npx supabase db query --remote --read-only`.
- Security check (scratch script, two throwaway anonymous users): 26/26 passed (no cross-user read/update/delete/insert, nothing for signed-out callers, fake/reused transfer tickets rejected, transfer moves rows and deletes the anonymous user).
- Phone tests, verified in the database: consent sheet → arm raises; offline Brain practice queued and uploaded later (5 answers); Back up with Google linked the same account; export JSON via share sheet; clear app data → Google sign-in → "Found your backup" → topics, 2 limits and Muscle checks restored, new answers merged, anonymous user removed; Delete my data removed the Google account and all rows, then a fresh anonymous account started. Release build (R8) starts and syncs.
- Dev pitfall found: launching with `am start -n` left two MainActivity roots and expo-router's imperative router unbound (see CLAUDE.md). Not reachable through normal launches.
- Code: `supabase/migrations/20261112000000_phase4a.sql` (tables + row-level security + `delete_my_account` / `issue_transfer_token` / `claim_transfer`), `src/features/sync/` (client, outbox queue in `sync.db`, snapshots, Google backup/restore, export, delete), `src/app/account.tsx`, Settings "Account & data" row; toll results recorded from Brain/Muscle/bank; answers queued from `history.saveAnswer`.
- Checks: tsc + eslint clean, 96 Jest tests (14 new: outbox batching/backoff, row builders, defensive backup reading).
- Next: user creates the Supabase project + Google OAuth clients → push migration → security check with two users → phone tests (offline toll, Google backup, restore after clearing data, export, delete) → release build → review.

**Phase 3 — Muscle Mode (2026-11-11): 🟢 phone-tested with the user (Galaxy S23); awaiting formal Phase 3 sign-off before Phase 4.**
- Phone test round (2026-11-10/11), all fixed and re-verified on the phone with debug logs:
  - Release builds couldn't load the pose model (R8 renamed Flogger, which MediaPipe needs). Fixed with a keep rule in `modules/pose-camera/android/proguard-rules.pro`; a model-load error is no longer hidden by the camera's "ready".
  - Squats: missed reps (ankles hidden at the bottom, "tallest standing ever" memory, odd movement checks). Now: **auto-switch** (legs when the feet were in view for most of the last 5 s, else hip drop in shoulder widths, so the phone can sit on a table; the user chose this), standing = top 20% of the last 5 s, bows never count (tip "Bend your knees, chest up"), and a movement check can only make a move easier than the defaults (all moves). Jumping jacks still need the full body (user's choice).
  - Setup waits until the user stands still; leaving during the 3-2-1 stops it; leaving during a set pauses (frames where the user isn't really there are never counted), then setup + a fresh 3-2-1, reps kept.
  - Measured on the phone: ~16 fps, 26–45 ms per frame; real squats drop the hips 1.0–1.8 shoulder widths (full rep = 0.9), so there's margin. Arm raises were fine as first built.
  - 82 tests total. Release build with all of this installed on the phone.
- Open with the user: the app's data on the phone looked cleared on 2026-11-10 (no blocked apps, 0 Sparks) and the blocker's accessibility service is off; ask before re-enabling. Possible tweak: pose throttle is 40 ms, so the 30 fps camera gives ~16 fps; lower it if fast jumping jacks get missed.
- Native `modules/pose-camera/`: CameraX + MediaPipe Pose Landmarker lite (`tasks-vision` 1.2.2, LLM runtime excluded), on-device and offline; back camera if there's no front one; keeps the screen on; camera permission with an explanation screen (and "Open settings" once Android stops asking).
- Rep counting (`src/features/muscle/`): squat (hip drop vs standing height, follows the user stepping closer/back), jumping jack (arms AND feet), arm raise (both hands up, straight elbows for full form); lenient counting at 60% of a full rep; full form at 92%; tips for shallow attempts; movement check (one slow rep per move, first time and from Settings). 22 new tests (69 total).
- Rules: 5 squats / 10 jacks / 8 arm raises, +1/+2/+2 per toll today, capped at 2×; 10 min + form bonus (≥80% full → +5, ≥50% → +2); practice banks +5 min (shared bank cap).
- Screens: move picker, permission ask, live camera with skeleton overlay (outlined so it shows on white walls), 3-2-1, movement check, rep ring in the top corner (middle stays clear for raised arms), tips, pause when the user leaves, result. Toll screen's Muscle card and Home's Muscle practice card are live; Settings has a "Muscle moves" row (movement check).
- Verified on the emulator (debug simulator `&sim=1`, plus the emulator's real camera feed): picker, permission prompt, real camera preview + pose model running (8–11 fps on the emulator CPU), framing → 3-2-1 → movement check saved → counting → result; practice set (bank full message); **jumping-jack toll for YouTube Shorts: 10/10 full form → "+15 min", prefs show 900000 ms extra and 1 toll, YouTube opened**.
- Next: Phase 3 sign-off from the user, then Phase 4 (Supabase + AI).

**UI redesign review round 1 (2026-11-10): ✅ fixed on the emulator; not yet on the phone.** The sheet slides with no bounce. Its bar shows time left. Edits are a draft with Save and a save/discard prompt. The order is frozen while the sheet is open, then tiles shuffle into place. Card lips blend with the border. The +/− buttons are coins. Details: `docs/UI-REDESIGN.md` → "Review round 1". Next: install the release build on the phone, take the user's next bug batch, then Phase 2 approval → Phase 3 (Muscle).

**UI redesign (2026-11-10): ✅ built, awaiting your review.** Details in `docs/UI-REDESIGN.md`. Settings became a compact hub; a new Blocked apps screen has tiles, usage rings and a bottom sheet with a Reels only / Whole app / Both switch; Reels (coral + film) vs whole app (indigo + phone) is color-coded everywhere; Home has stat tiles, a talking companion and practice cards; real app icons (new native function); level chips; a "2× if fast" chip; and a color-coded tab bar.

**Phase 2 review round (2026-11-10): ✅ done, awaiting your review.**
- UI fixes: Settings "Change topics"/"Redo level check" stacked full-width (labels were cut off); interests speech bubble fixed at 2 lines (cards jumped); pressed cards/answers/"Add limit" keep their height (the card below bounced). Verified on the emulator by measuring card positions.
- New templates: Mental Math aptitude (speed-distance, work-time, profit-loss, interest, ratios, averages, ages) and Logic puzzles (coding-decoding, directions, letter series, analogies, blood relations, seating). Long prompts get 40–45 s. 38 tests (10,500 aptitude answers re-solved; every puzzle has exactly one valid answer).
- Release build installed on the Galaxy S23 (data kept). The phone now shows no blocked apps and only General Knowledge picked (changed in the app since 2026-11-09; app was never reinstalled).
- PC: page file moved to T (16–32 GB); commit limit 19 → 33 GB, release builds no longer run out of memory.

**Phase 2 — Brain Mode: ✅ built and tested (emulator + Galaxy S23), awaiting your review (2026-11-09).**
- Phone check (release build, works without the PC): installed over the debug build (data kept); interests quiz on first launch; Instagram Reels limit 1 min → popup → Pay toll → Toll screen "8 questions" (6 tolls already today) → failed set shows "1/8 right, you need 6" + Try a new set → 8/8 → "10 minutes unlocked for Instagram Reels" → Instagram Reels plays with no popup, reels still counted. Restored afterwards: Reels limit 15 min, all 5 topics, phone animation/stay-awake settings.
- Release builds must be built with low memory settings on this PC until the page file move to T takes effect (needs a PC restart).
- Built (`src/features/brain/`): question format; Mental Math (7 subskills) and Logic (sequences, odd-one-out, ordering) generators with answers computed in code; hand-written starter packs (40 each: GK, Coding, Words) with a validator; Elo ratings per area/subskill; adaptive selection (picked areas, weak spots, recently-seen filter); toll rules (3 questions +1 per repeat up to 8, pass ≈75%, 10 min + "Keep going" +2 min each up to +10, repeat tolls harder); practice banking (4/5 right → +5 min, 20/day cap, resets at midnight); answer history in SQLite (`brain.db`); progress persisted with expo-sqlite kv-store.
- Screens: interests quiz (first launch + Settings), Brain session (keypad / multiple choice / code card, timer, explanations, Keep going), result, 60-second level check, Toll screen (banked minutes, Brain toll, Muscle "coming soon", dev-only skip), Home Practice → Brain with bank pill, Settings → Brain topics.
- Native: `grantMinutes(scope, minutes, countToll)` — banked minutes don't count as a toll.
- Tests: 34 Jest tests (generators re-solve every math question, logic answers checked against the clues, packs validated, toll rules, ratings, selection).
- Verified on the emulator: interests quiz → level check → Home; practice 5/5 → +5 min banked; popup → Pay toll → Toll screen shows bank + "3 questions"; toll 2/3 pass → Keep going → +12 min, Chrome reopens without popup; banked 5 min used (toll count unchanged); failed toll → "Try a new set"; **offline (Wi-Fi + data off): a toll in each of the 5 areas passed, only the picked area was asked, sizes 5/6/7/8/8, +10 min each**.
- Fixed during testing: number keypad lost the ✓ tap when tapped faster than the screen re-rendered (keypad now tracks typed digits itself).
- Dev notes: the debug-only LogBox banner can cover the Continue button; `uiautomator dump` hangs while the timer bar animates (turn off emulator animations for automated tests); debug builds log `[brain-q] … answer=` for automated tests (dev only).

**Phase 1.5 re-test (2026-11-09 evening, Galaxy S23, clean test data, user data restored afterwards): ✅ all checks pass after 6 fixes.**
- Instagram: Home feed adds no Reels time; 1 entry + 5 swipes counted exactly (by page change now); popup "7 reels today"; Leave Reels taps the Home tab.
- YouTube: 1 entry + 3 swipes counted exactly; Shorts popup + Leave Shorts; Pay toll opens the Toll screen on the first tap; +5 min on Shorts only; floating window counted on the home screen and reopened with the whole-app popup when over the limit; Take a break no longer loops.
- Facebook: Reels detected by tab label, 3 swipes counted, popup + Leave Reels via the Home tab, leaving no longer adds a reel; going Home stops the counting.
- Fixes found by the re-test: (1) window events from background windows (Samsung's Google Discover panel, Samsung Pay hints) briefly switched the "current app" (extra counts, could hide the popup) → only switch if that app owns the active window; (2) Instagram over/under-counted swipes → count by the visible reel container (`clips_media_component`), checked 0.8 s after a scroll, choosing the reel filling most of the screen; (3) the popup re-appeared over our Toll screen while it was opening → 10 s grace after Pay toll; (4) Take a break → YouTube auto-floats and kept playing → reopened in a loop → now the floating video is paused (audio focus) instead; (5) any app's sound made a paused floating window look like it was playing (pulled the user out of Facebook) → floating windows are only counted/reopened when the app in front isn't our app or another limited app; (6) Facebook's Home-tab tap counted as a reel → scrolls ignored while leaving.
- Known limit added: Android only tells us that *some* sound is playing, not which app; exact per-app playback would need the optional "Notification access" permission (later phase).

**Phase 1.5 — ✅ built and tested on a real phone (2026-11-09), approved.** Test phone: Galaxy S23 (SM-S911B, Android 16), with Instagram, YouTube and Facebook.
- Built: per-scope tracking (`pkg` / `pkg:short`), `ShortFormRules.kt` (IDs → tab labels, prefix match), reel counting (scroll bursts for Instagram/Facebook, page change for YouTube), Reels popup mode with **Leave Reels/Shorts**, floating-window (picture-in-picture) counting and blocking, safety net (3 h without a match → whole app counts against the Reels limit), two optional limits per app in Settings, Reels/Shorts bars + counts on Home, scope-aware Toll screen, new disclosure text, 6 new unit tests (12 total). The blocker's logic now runs on its own background thread.
- Verified on the phone:
  - Instagram: ✅ Reels detected by `clips_viewer_view_pager`, Home feed not counted; ✅ swipes counted; ✅ popup only inside Reels; ✅ Leave Reels taps `feed_tab` and stays in Instagram (also when Reels was the first screen).
  - YouTube: ✅ Shorts detected (`reel_recycler` etc.); ✅ 3 swipes → 3 counted (page change); ✅ popup + Leave Shorts (Back) → YouTube Home; ✅ Pay toll → Toll screen → +5 min on `youtube:short` only; ✅ whole-app limit popup → Take a break → phone home screen; ✅ floating window keeps counting while it plays (+8.2 s in 8 s); ✅ over the limit while floating → YouTube reopened full screen with the Shorts popup.
  - Facebook: ✅ Reels detected by the selected tab label "Reels, tab 2 of 6"; ✅ 3 swipes counted; ✅ popup "1 min on Facebook Reels · 6 reels today"; ✅ Leave Reels taps "Home, tab 1 of 6" and stays in Facebook.
  - ✅ Going Home stops the counting (Samsung doesn't always send a window event; the service now re-checks the active window every tick).
  - ✅ tsc, eslint, 12 Jest tests pass.
- Fixed during testing: stale accessibility tree (`refresh()`); already-open app after restart and missed Home switches (re-check the active window every tick); YouTube swipes send no scroll events (count by page container); Facebook labels carry extra text (prefix match); Leave Reels tapped before the app's window was active (250 ms settle, Home tab first); **invisible popup on Samsung** (it pauses animations for background apps, so the fade-in never ran: the popup now starts visible and a timer snaps the slide into place); first YouTube check froze our main thread ~1.4 s (all blocker work moved to a background thread); "ADD LIMIT" / "Turn off" labels clipped.
- Known limits:
  - Facebook Reels opened full-screen from the News Feed (not the Reels tab) isn't recognised: Facebook hides its IDs, so only the Reels tab is detectable. Revisit with remote rules (Phase 4).
  - A floating window only counts while sound is playing (so a paused one is free); a muted-but-playing video in a floating window isn't counted.
  - Dev only: re-toggle the service after each `adb install -r` (it's marked "crashed"); debug builds need Metro to show our screens.
- Testing notes: `uiautomator dump` pauses other Accessibility services (restarts the blocker). Old Metro processes hold ports 8081/8082; current Metro runs on 8083 (`adb reverse tcp:8081 tcp:8083`).

**Phase 1 — ✅ built and tested on the emulator (2026-11-08); approved (Phase 1.5 started).**
- Built: native blocker module (Accessibility watcher, per-app daily timers, toll grants, deep link to the Toll screen); Settings (permission explainer + status, blocked apps with limit stepper); app picker; plain Toll screen with a test toll (+5 min); live **Today's apps** card on Home; unit tests for limit logic.
- Tested (YouTube and Chrome as targets, 1-minute limits): ✅ blocked after ~62 s; ✅ reopening a blocked app brings the Toll screen straight back; ✅ paying the toll adds 5 min and the app stays open; ✅ survives swiping the app away from Recents; ✅ survives a phone reboot (usage carries over, still blocked).
- ⚠️ Found: **Force stop** (Settings → Apps → Force stop) makes Android switch the blocker off until the user turns it back on. This is standard Android behavior for all Accessibility apps. Decision: v1 shows "Blocking is off" clearly; an optional Device Admin "Strict Mode" comes after launch.
- Instagram wasn't testable on the emulator (needs a Google sign-in); the blocking logic is the same for any app.
- **Update: block popup over the app.** Replaced "jump to our app" with a native popup drawn on top of the blocked app (time spent today, limit, rotating funny line, **Pay toll** / **Take a break**). Tested: ✅ appears over Chrome when over limit; ✅ taps on the app behind are blocked; ✅ Take a break and the Back key go to the home screen (with a short cooldown so a late window event can't re-pop it; 3/3 passes); ✅ reopening brings it back; ✅ Pay toll opens our Toll screen; ✅ incremental native builds now take ~30 s–1 min.
- Known (debug only): Expo Router logs an unhandled `NAVIGATE … __root` warning when the toll link arrives while the app is already open. Navigation still works. Revisit when the Toll screen is rebuilt in Phase 2.

**Phase 0 — ✅ complete (2026-11-08).** The app builds and runs on the `MindMuscle_Pixel` emulator, showing the Home screen and working tabs. Windows long-path build failure fixed with `plugins/with-cmake-version.js` (CMake 4.1.2). Android uppercase-text wrapping fixed in `AppText`.

<details><summary>Earlier status notes</summary>

**Phase 0 — almost done; build paused by request.**
- Done: Node.js 26, JDK 17 and Android Studio installed; Expo SDK 58 project created (app name "Mind-Muscle Sync", Android package `com.mindmusclesync.app`); design tokens; text, button and card components; custom tab bar; placeholder Home, Stats, Shop and Settings screens; `CLAUDE.md`; `.gitignore` additions; type check and lint passing; native `android/` project generated.
- Android setup (all on drive T because C is nearly full): SDK at `T:\Android\Sdk`, Gradle cache at `T:\Android\gradle`, virtual phone `MindMuscle_Pixel` (Pixel 7, Android 16) at `T:\Android\avd`. User env vars set: `ANDROID_HOME`, `ANDROID_SDK_ROOT`, `ANDROID_AVD_HOME`, `GRADLE_USER_HOME`, `JAVA_HOME` (JDK 17). Windows Hypervisor Platform turned on (needs a PC restart).
- Left to do:
  1. Restart the PC (activates the hypervisor for the emulator).
  2. First build: `cd android && .\gradlew.bat assembleDebug` (it was stopped partway; downloaded files stay cached).
  3. Launch on the emulator and confirm the Home screen and tabs show up.
- Nothing has been committed to git yet.

</details>
