# Tonic Backlog

How this file works:
- **Feature**: a big thing the app can do.
- **User story**: one piece of it, from a user's point of view, with a checklist of what "done" means.
- **Task**: a small step to build it. Check it off when it's done and committed.

Work top to bottom unless decided otherwise.

## The goal

Tonic is a **personal macro-tracking recipe app**, mainly for lifters who cook.
- Users create their own **ingredients** with their own macros.
- They combine ingredients into **recipes**, and the app calculates the totals.
- A **diary** logs what they actually ate each day, with adjustable amounts.
- Social features (following friends) are optional and come last. The app must be fully useful without them.
- **Phone first:** every page is designed for a phone screen first, then made to look good on a computer. Long-term goal: a real phone app (React Native with Expo) that uses the same server as the website, so both stay in sync. Before that: the website goes online and becomes installable (PWA).
- **Simple for beginners:** only calories are required. Everything else is optional.

### How the math works

Each ingredient stores **one serving**, described in as many units as the user wants, plus the macros for that serving:

> Whey: **1 scoop = 30 g** → 120 kcal, 24 g protein
> Potatoes: **100 g** → 77 kcal, 2 g protein
> Egg: **1 piece = 50 g** → 72 kcal, 6 g protein

All the units in a serving mean the same amount of food. So the user can enter whichever unit is easiest, and one formula works for all of them:

> macros used = macros × (amount used ÷ serving amount in that unit)
> 2 scoops → 120 × (2 ÷ 1) = 240 kcal
> 45 g whey → 120 × (45 ÷ 30) = 180 kcal

Totals are always **calculated**, never typed in by hand.

---

## 1. Reliable database connection

**Story:** As a user, I want pages to load without random "Internal server error" messages, so the app feels dependable.

Done when:
- [x] Two requests at the same time never break each other
- [x] The server connects to MongoDB once, when it starts
- [x] If the database can't be reached at startup, the server says so clearly

Tasks (plan approved in chat, 2026-11-19):
- [x] `db.js`: add `connectToDb()` (connect once + ping) and export a shared `db`
- [x] `server.js`: connect first, then `listen`; if it fails, print a clear message and exit
- [x] All 13 handlers: import `db`, remove `client.connect()` / `client.close()` / `finally` and the `'in'` / `'out'` logs (`getIngredients.js` never connected at all)
- [x] Close the connection politely on Ctrl+C
- [x] Leave `batchimport.js` alone (one-off script; removed in Feature 2)
- [x] Test: fire ~10 requests at once, none should fail

**Decided:** keep using the `tonic` database on this branch (it only has test data).

---

## 2. Real login (security)

Moved before Ingredients (2026-11-19) so every new route is built with real login from day one, instead of being redone later.

**Story:** As a user, I want only me to be able to see my diary and change my ingredients and recipes.

Done when:
- [x] The server can tell who is making a request from a signed token, without trusting a user ID sent by the browser
- [x] Creating, editing and deleting require a valid login (each new route in Features 3+ uses `requireAuth`)
- [x] Trying to change someone else's things is refused (each new route checks `ownerId === req.userId`)
- [x] When my login expires, I'm logged out with a clear message

Tasks (built 2026-11-20):
- [x] Server: add `jsonwebtoken`; `JWT_SECRET` in `.env` (owner adds it; server refuses to start without it)
- [x] Server: login and signup return `{ user, token }` (token lasts 30 days)
- [x] Server: `requireAuth` middleware (`server/auth.js`): reads `Authorization: Bearer <token>`, sets `req.userId`, else `401`
- [x] Server: `GET /api/me` returns the logged-in user (used to check the token on app load)
- [x] Server: fix `cleanEmail` missing `const` in `logIn.js`
- [x] Client: AuthContext stores the token next to the user, with `login()` / `logout()`
- [x] Client: `authFetch()` (from `useAuth()`) adds the token to requests; on `401` it logs out with a toast
- [x] Client: Login/Signup use the new response; fix Login's `setLoading` before validation
- [x] Old drink routes stay as they are (they're replaced in Feature 4)

---

## 3. Ingredients

**Story 2.1:** As a user, I want to create my own ingredients with their macros, using whatever amount is on the label, so I never have to look them up again.

Done when:
- [x] I can create an ingredient: name, serving, calories, protein, carbs, fat
- [x] The serving has at least one `{ amount, unit }`, e.g. `1 scoop`
- [x] I can add more units for the same serving ("+ add unit"), e.g. `1 scoop` = `30 g` = `2 tbsp`
- [x] Units are typed by me (scoop, g, ml, cup, slice...) and can't repeat within one ingredient
- [x] Only calories are required; protein, carbs and fat are optional (so beginners can start with just calories)
- [x] A blank optional macro counts as 0 in totals (totals arrive with recipes, Feature 4)
- [x] Amounts must be more than 0; macros can't be negative (no upper limit)
- [x] Ingredient names are unique per user, ignoring capitals (different users can share names)

**Story 2.2:** As a user, I want to add an extra unit to an ingredient later (e.g. I bought a scale and now know a scoop is 30 g), so I'm not stuck with the first unit I picked.

Done when:
- [x] Editing an ingredient lets me add or remove units
- [x] I can't remove a unit that a recipe still uses (or I get a clear warning) (Feature 4)

**Story 2.3:** As a user, I want to choose what happens to my recipes when I delete an ingredient they use.

Done when:
- [x] If no recipe uses it: a simple "Delete Whey?" confirm
- [x] If recipes use it, I'm asked: "Whey is used in 2 recipes (Shake, Pancakes)." **[Delete from recipes too] [Keep it in recipes] [Cancel]** (Feature 4)
- [x] "Delete from recipes too" removes it everywhere (those recipes' totals change) (Feature 4)
- [x] "Keep it in recipes" hides it from my ingredient list, but recipes still show it and count its macros; it just can't be opened or edited (Feature 4)
- [x] "Keep" is done with a **soft delete** (`deleted: true`), not a real delete (Feature 4)
- [x] I can see a list of my ingredients
- [x] I can edit and delete my ingredients

Tasks (built 2026-11-20):
- [x] Server: `ingredients` collection with `ownerId` (the old cocktail collection was already empty)
- [x] Server: create / list / get / edit / delete routes, all behind `requireAuth`, with shared validation (`helpers/validateIngredient.js`) and owner check (`helpers/findOwnIngredient.js`)
- [x] Client: "My Ingredients" page + sidebar link
- [x] Client: create / edit ingredient form (`IngredientForm.js`), phone first; checks number boxes before sending
- [x] Remove the old ingredient routes, `batchimport.js` and the cocktail images

---

## 4. Recipes built from ingredients

**Decided (2026-11-20):**
- Recipes are **private** for now (like ingredients). The "All Recipes" page goes away and comes back as the friends feed in Feature 6.
- Old test drinks in the database get deleted in step 4e, when the drink code is removed.
- A recipe stores only `{ ingredientId, amount, unit }`; totals are always calculated from the ingredient's current macros.

Build steps (each tested and committed on its own):
- [x] **4a** Server: recipes API + one shared macro-math function (well tested): `client/src/utils/macros.js` + `macros.test.js` (run `yarn test` in `client/`)
- [x] **4b** Recipe form (pick ingredients, amount + unit, live totals) + My Recipes list, plus ingredient photos and "+ New ingredient" inside the picker
- [x] **4c** Recipe page: adjust amounts without saving, reset, portions (cards open it; Edit is a button on it)
- [x] **4d** Ingredient delete dialog (used in recipes → delete / keep / cancel), soft delete, block removing a used unit. A recipe left with no ingredients is kept (empty); kept ingredients show as "Whey (deleted)" (decided 2026-11-22)
- [x] **4e** Remove drinks: pages, likes, badge, old data; rename sidebar; update home page (moved up: done before 4c/4d). Checked on a narrow phone screen; fixed the footer being wider than the screen.

**Design decisions (grilling session, 2026-11-21):**

*What a recipe is*
- **Name** (required, unique per user ignoring capitals, like ingredients)
- **Ingredient lines** (at least 1): `{ ingredientId, amount, unit }`, in the order added (no reordering for now)
  - The same ingredient may appear twice (e.g. butter in the sauce and for the pan)
  - Unit is picked from a dropdown of **that ingredient's own units** only
  - Amount: a number above 0; "1,5" accepted; a clear message naming the line if it's not a number
- **Description**: one free-text box, like a blank notebook page (notes, steps, anything). Plain text, line breaks kept, max 5,000 characters, no formatting tools
- **Photo**: optional, one per recipe, can be replaced or removed (existing Cloudinary uploader)
- **Portions**: optional count (whole number, 2–50) + optional portion name (default "portion"), e.g. `6 × burrito`
- No tags or categories for now

*Building a recipe (form)*
- "Add ingredient" opens a **full-screen panel over the form** (same URL, so nothing typed is lost); ✕/Back closes it
- The panel lists all my ingredients with a **search box** on top; tap rows to select (✓), then **"Add 3 ingredients"**
- Ingredients already in the recipe show an "in recipe" tag but can still be picked
- A newly added line is pre-filled with the ingredient's **first unit and its amount** (Whey → `1 scoop`, Oats → `100 g`)
- Changing a line's unit does **not** convert the amount (`1 scoop` → `1 g`); the totals jump so the user notices (decided 2026-11-21)
- Totals update live while editing
- Missing ingredient: **"+ New ingredient"** in the picker opens the ingredient form as another layer on top, so the recipe isn't lost. After saving, it's back in the picker already ✓ selected (decided 2026-11-21)
- Ingredients can have an optional photo too (same uploader and rule as recipes). It shows on My Ingredients cards and as a small picture at the right of each picker row (decided 2026-11-21)

*Showing numbers*
- Calories as whole numbers (`412 kcal`), grams with 1 decimal (`31.5 g`); rounding is display-only, saved values stay exact
- My Recipes card: name, small photo if any, and totals (`kcal · protein`). If portions are set, show **per portion** instead (`412 kcal · 31 g protein per burrito`). To be reviewed once it's visible

*Recipe page (adjust for today)*
- Change any line's amount or unit, **and the portion count** ("made 5 instead of 6"), without saving; totals update instantly; **Reset** goes back to the saved recipe

*Deleted ingredients and deleting recipes*
- A "kept" (soft-deleted) ingredient shows greyed out with its name, e.g. "Whey (deleted)" (decided 2026-11-22): its amount/unit can still be changed or the line removed, but it can't be opened and isn't in the picker
- Deleting a recipe: a simple "Delete Chili? This can't be undone." confirm

**Story 4.1:** As a user, I want to build a recipe from my saved ingredients and amounts, so I can see its total calories and protein.

Done when:
- [x] I can create, edit and delete recipes as described above
- [x] Recipe page and card show totals (calories, protein, carbs, fat), calculated from the ingredients
- [x] A blank optional macro counts as 0 in totals

**Story 4.2:** As a user, I want to change amounts (and the portion count) on a recipe page and see new totals instantly, without editing the saved recipe.

**Story 4.3:** As a user, I want recipes for food and drinks alike, so a protein shake works the same way as a meal.

**Story 4.4:** As a meal prepper, I want to say a recipe makes several portions (e.g. 6 burritos), so I can see and log the macros for one portion.

Done when:
- [x] By default a recipe shows totals for the whole thing
- [x] With portions set, it also shows macros per portion (total ÷ 6)
- [x] In the diary I can log portions (e.g. "2 burritos") (Feature 5)

---

## 5. Diary

The diary is a **blank page per day**, like a simple journal app. Nothing is forced; the user adds whatever building blocks they want.

**Story 5.1:** As a user, I want a Diary tab that opens today, with a calendar that shows how consistent I've been.

Done when:
- [x] Diary is first in the sidebar, in a different color from the recipe-book links
- [x] The Diary tab opens today's page; ‹ › go to the day before/after; 📅 opens the calendar
- [x] The calendar shows a month (‹ › to change month); days with anything filled in are colored, today is outlined
- [x] Past and future days can be filled in
- [x] The page has a "+ Add" button: Meal / Quick food / Note

**Story 5.2:** As a user, I want to add meals to a day, with the amounts I actually used, so a counter adds up my calories.

Done when:
- [x] I can add a recipe (adjusting it first if needed, then saying how much I ate) as **one** block
- [x] I can add a single ingredient (amount + one of its units)
- [x] I can add a **quick food** that isn't saved anywhere else (name optional, calories required, macros optional)
- [x] The day has a counter that always shows calories
- [x] Settings lets me also show protein, carbs and/or fat in the counter and on meal blocks

**Story 5.3:** As a user, I want to write notes and record my body weight on a day.

Done when:
- [x] Every day has a weight box and a note box at the top, under the counter, that save on their own
- [x] Weight is in lbs by default; Settings can switch to kg any time
- [x] I can add more note blocks further down (e.g. "Lunch")

**Story 5.4:** As a user, I want to add photos to a day (very optional, low priority maybe in the future), using the image uploader that already exists.

**Story 5.5:** As a user, I want my past days to stay correct even if I edit a recipe or ingredient later.

Done when:
- [x] A meal entry saves a **copy** of the names, amounts and macros at the time it's logged

**Story 5.6:** As a user, I want to edit or delete any block on a day if I made a mistake.

Done when:
- [x] Tapping a block opens it to edit (meals: how much was eaten and the adjusted amounts; quick food and notes: everything)
- [x] Delete has no "Are you sure?"; a "Burrito deleted · Undo" message shows for a few seconds

**Story 5.7:** As a user, I want my diary to work with no signal (gym basement, grocery store, a sleeping server), and still be backed up so I can't lose it.

Done when:
- [x] Diary changes save on the phone first, with or without a connection
- [x] Changes are backed up to the server when online, and other devices can load the diary
- [x] The diary page shows a backup note ("✓ Backed up" / "2 changes waiting" / "Log in again to back up")
- [x] I can view my recipes and ingredients offline, and pick them when logging a meal

**Story 5.8:** As a user, I want Log out to warn me before it throws away diary changes that aren't backed up yet.

Done when:
- [x] Log out tries a last backup, then warns if anything still isn't backed up
- [x] A login that runs out keeps the diary working ("Log in again to back up")
- [x] Logging in as a different account on the same device warns first if the old diary has changes that aren't backed up

**Build steps (2026-11-23):**
- [x] **5a** Diary page (today, ‹ ›), weight and note boxes, Settings page, Diary first in the sidebar. Phone database (Dexie).
- [x] **5b** + Add: meals (recipe or ingredient), quick food, notes; the counter
- [x] **5c** Edit and delete blocks, with Undo
- [x] **5d** Calendar with colored days
- [x] **5e** Offline copy of recipes and ingredients, "Offline" bar, create/edit buttons say they need a connection
- [x] **5f** Server backup (`POST /api/diary/push`, `GET /api/diary/changes`), backup note, login rules
- Story 5.4 (photos on a day) is still for later

**Offline design decisions (grilling session, 2026-11-22):**

*Why phone first*
- The diary is written on the go, so it must work with no signal. Recipes and ingredients are set up at home, so viewing them offline is enough.
- Same pattern as Paprika (recipes) and Day One (journal): data on the device, a server for backup and other devices.
- The big calorie trackers are mostly online because their food database is huge. Tonic's data is the user's own and small, so offline is much easier here.

*Diary (phone first, server as backup)*
- Every diary change saves on the phone first; no spinner, no "network error"
- The phone keeps **every** diary day (text is tiny). A new device downloads the whole diary once.
- Backup is sent: right after a change (if online), when the connection comes back, and when the app opens. Tapping the backup note retries.
- Backup note on the diary page: on trial, remove it if it's annoying
- Two devices changed the same thing: **the newest change wins, block by block** (no merging)
- The diary needs a login
- Only pressing **Log out** wipes the phone's copy. It warns first if anything isn't backed up yet.
- A login that runs out (30 days) does **not** wipe anything: the diary keeps working, and the note says "Log in again to back up"
- A **different** account logging in on the phone wipes the old diary (same warning first)
- Stored in the browser's IndexedDB with **Dexie** (installed inside `client/`). In a future real phone app this moves to the phone's own storage (e.g. SQLite); the rules above stay the same.

*Recipes and ingredients (server first, view-only offline)*
- The phone keeps a copy, so they can be viewed and picked offline
- Lists show the saved copy instantly, then refresh. With no connection: a bar saying "Offline: showing saved data."
- Create / edit / delete need a connection; their buttons say so
- Photos show the grey placeholder offline. Diary photo blocks (5.4) need a connection to upload.

*Order*
1. Diary saved **only on the phone**, plus the offline copy of recipes and ingredients
2. Backup to the server, and loading the diary on other devices
3. After the app goes online: installable + opens with no connection (see Ideas)

Testing tip: stopping `yarn dev` makes the website act exactly as if the server were down.

**Diary design decisions (grilling session, 2026-11-23):**

*Getting around*
- The Diary tab opens **today's page**: ‹ › for the day before/after, 📅 for the calendar
- Calendar: one month at a time, ‹ › to change month. A day is colored if **anything** is filled in (meal, note or weight). Today is outlined. One color only (shades for "hit my goal" could come with daily goals).
- A day is the phone's date. Past **and future** days can be filled in (it's a diary, people do what they want).
- Sidebar: Diary first, in a different color, because it's a different part of the app from the recipe book. In a future phone app: a round button in the middle of the bottom bar.

*A day's page, top to bottom*
1. **Counter:** calories always, plus protein / carbs / fat if turned on in Settings. A blank macro counts as 0 (same as recipe totals).
2. **Weight box** (always there): saves on its own when you tap out of it; empty = no weight that day. One per day.
3. **Note box** (always there): saves on its own when you tap out of it.
4. **Blocks**, in the order added. **No times** on blocks: a block simply belongs to a day (times can go in a note).
5. **+ Add** → Meal / Quick food / Note

Empty weight and note boxes don't count as "something" for the calendar color.

*Block types*
- **Recipe meal:** pick the recipe → adjust it for today if needed (same boxes as the recipe page) → "I ate [1] portion" (or "I ate [1] × the whole recipe" if it has no portions; decimals OK) → Add to diary. **One block**, saving a copy of: the recipe name, the lines as adjusted, how much was eaten, and the macros for that.
- **Ingredient meal:** pick it → amount + one of its units (e.g. "1 banana" or "118 g").
- **Quick food:** name optional (shows "Quick food" if blank), calories required, protein / carbs / fat optional. No amount or unit. Diary only: not saved as an ingredient.
- **Extra note:** plain text like the recipe description (line breaks kept, max 5,000 characters).
- **Photo:** later (Story 5.4).
- "Meal" opens one picker with two tabs, **Recipes | Ingredients**, and a search box (like the recipe form's ingredient picker).
- Each meal block shows its calories plus the macros turned on in Settings, e.g. "Chicken burrito · 2 portions · 840 kcal · 62 g protein".

*Changing things*
- Tap a meal block to change how much was eaten (and a recipe's adjusted amounts). The food itself can't be swapped: delete it and add the other one. Quick foods: every field can be edited.
- Changes only touch the block's saved copy. Editing a recipe or ingredient later never changes past days.
- Delete has no "Are you sure?": the block disappears and a "Burrito deleted · Undo" message shows for a few seconds.

*Limits* (to catch typos)
- Weight: above 0, up to 1,500 (either unit), decimals OK
- How much was eaten: above 0, up to 100
- Quick food: the same limits as ingredients (e.g. name up to 100 characters)

*Settings page* (new sidebar link)
- Counter: show protein / carbs / fat (on/off each)
- Weight unit: lbs (default) / kg. Each weight saves the number and unit as typed; all weights are **shown** in the current unit, converted and rounded to 0.1.
- Saved on the phone only (it's how things look, not worth syncing)

---

## 6. Put Tonic online

Right now Tonic only works while my PC runs `yarn dev` and `yarn start`. Putting it online lets me use it every day on my phone, anywhere, and tells me what's missing before the React Native app is built. The future phone app will use the same online server, so the website and the app stay in sync (like YouTube's website and app).

**Story 6.1:** As a user, I want to open Tonic from anywhere, on any device, at a real web address.

Done when:
- [x] The website is online (Netlify) and opens instantly, even while the server is asleep
- [x] The server (API) is online (Render) and the website talks to it
- [x] Refreshing any page (e.g. `/diary/2026-12-12`) works, not just the home page
- [x] Pushing to `tonic-supercharged1` updates the website and the server by themselves
- [x] The online app uses its own database, separate from the one my PC and tests use

**Story 6.2:** As a user, I want my account and data to be safe now that anyone on the internet can reach the app.

Done when:
- [x] Too many login or signup attempts in a short time get "Try again later"
- [x] Nobody can flood the server with saves or giant requests
- [x] One account can't grow forever (caps no real person would reach)
- [x] Photos must be images under the size limit, with a friendly message in the website
- [x] The online server has its own secrets (database user and `JWT_SECRET`), different from my PC's

**Story 6.3:** As a user, I want to install Tonic on my Samsung like an app, and open it with no signal.

Done when:
- [x] Chrome on Android offers "Install app"; Tonic gets a home-screen icon and opens full screen
- [x] Once installed, the app opens with no connection (the diary works; recipes and ingredients show the saved copy)

**Build steps (planned 2026-12-12):**
- [x] **6a** Get the code ready for hosting: the server reads its port, database name and website address from settings; the website reads the server's address from a setting; refresh rule for Netlify. Still works the same on my PC.
- [x] **6b** Security: limits on login/signup attempts and on saves, safety headers (`helmet`), request size limit, per-user caps, photo size check in the website
- [x] **6c** Dashboards, together, step by step (I create the accounts and type the secrets; Claude explains each screen): Atlas (new database user, network access), Render (server), Netlify (website), Cloudinary (upload preset limits). First deploy, then test on my phone.
  - Render settings: `MONGO_URI` (new database user), `JWT_SECRET` (new), `DB_NAME` (the new online database), `CLIENT_URL` (the Netlify address), `TRUST_PROXY` = **3** (found 2026-12-13 from the logs: visitor → Cloudflare → Render's internal proxy → server; 1 showed `10.x` addresses, 2 showed Cloudflare's `104.23.x`, 3 shows the real visitor; a faked `X-Forwarded-For` is ignored). If Render changes its setup, the logs will show `10.x` or `104.x` addresses again. **Never** `RATE_LIMITS=off` (test scripts only).
  - Netlify settings: `REACT_APP_API_URL` (the Render address)
  - Cloudinary preset `tonic_unsigned`: incoming transformation `c_limit,w_1600,h_1600` (shrinks big photos, never crops), allowed formats `jpg, png, webp, gif, heic, heif, avif` (images only), overwrite off, unguessable public IDs. Done 2026-12-13.
- [x] **6d** Installable app (PWA): placeholder icon, app info file (manifest), offline start (service worker). Test the install on my Samsung.
  - Found while testing (2026-12-13): with Tonic open in Chrome AND as the installed app, the diary could hang on "Opening your diary..." for ~30 s after coming back online (Android pauses the background copy, sometimes mid-save, and the diary database waits for it). Fix: only the copy on screen backs up, and a message explains a slow open. Tip: use only the installed app.

**Hosting decisions (grilling session, 2026-12-12):**

*Where things live*
- **Website:** ~~Netlify~~ **Cloudflare since 2026-12-18** (Netlify's free plan added a badge, see "Found while using Tonic"). Originally Netlify (free). It only hosts the finished website files and copies them around the world (a CDN), so it loads fast and never sleeps. Chosen over Vercel because its free plan also allows a commercial app one day.
- **Server (API):** Render, free plan. It falls asleep after ~15 min without visits and takes ~30–60 s to wake up. The diary and the saved recipe/ingredient lists still work instantly while it wakes; only logging in and creating/editing foods wait. If that gets annoying: a free "keep-awake" service or a paid plan (no code changes).
- Website and server are **separate** (not one server doing both), so the website still opens instantly while the free server sleeps or if it crashes.
- The Render server goes in the **same region as the Atlas database** (they talk the most).
- **Database:** the same Atlas account, two databases. The current `tonic` database becomes the **testing** one (my PC, test scripts). The online app gets a **new, empty** database. I sign up fresh there; nothing is copied.
- **Addresses:** the free ones from Cloudflare (was Netlify) and Render for now. Buy a domain (~$10–20/year) closer to the app store; no code changes needed.
- **Auto-deploy** from `tonic-supercharged1`. A push means "ready to go live" (we only commit working steps, and Claude asks before pushing). If a build fails, the old version stays online.

*Security* (a public website gets bot visits within days; they scan every site, nobody targets Tonic personally)
- Login and signup: limited attempts per visitor (stops password guessing and spam accounts)
- Saves: limited per minute; request size limit
- Per-user caps (e.g. 2,000 ingredients, 1,000 recipes): one account can't fill the free 512 MB database
- `helmet` safety headers; HTTPS comes free from both hosts
- The online server gets **its own secrets**: a separate Atlas database user (long random password, only Tonic's databases) and a new `JWT_SECRET`. I type them into Render myself. Secrets never go in code or in the website.
- Atlas must accept connections from anywhere (a free Render server has no fixed address), so the database password is the main lock. The connection is encrypted (TLS), and the password itself is never sent.
- Cloudinary upload preset (dashboard): images only, shrink on upload (~1600 px wide). The website's size check is only for a friendly message; the dashboard limit is the real protection.
- Tip, not a build step: turn on 2FA, most importantly for GitHub (it controls the live site through auto-deploy) and Atlas (all the data).

*Installable app (PWA)*
- The last step, because it only works on the online site
- Placeholder icon: a white "T" on Tonic's teal, replaceable any time

*After this feature*
- Use Tonic for real for a while, then build the **React Native app (Expo)**, one feature at a time, using the same server. Stop adding new screens to the web version until then (they would be rebuilt).

---

## 7. Social (optional)

**After React Native, and only if still missed (2026-12-29):** sharing by link (see "Found while using Tonic") covers most of it.

**Story:** As a user, I want to follow friends and see what they eat, just for fun, without it being required.

Done when:
- [ ] Recipes (and maybe diary days) can be private or public
- [ ] I can follow / unfollow a user
- [ ] A feed shows public recipes from people I follow
- [ ] The app works fully if I follow nobody

---

## Found while using Tonic (Dec 2026)

Things noticed while using the live app every day, before starting React Native. Small ones get fixed in the web app right away; bigger ones wait for the phone app.

- [x] Search box on My Ingredients and My Recipes (2026-12-14)
- [x] Sort My Ingredients and My Recipes: A to Z, newest first, oldest first; the choice is remembered on the device (2026-12-14)
- [x] Favourite ingredients (★): pinned to the top of My Ingredients and of the "add food" lists (recipes and diary). Saved on the server, so every device sees them (2026-12-14)
- [x] Favourite recipes (★) too: pinned to the top of My Recipes and of the diary's Recipes tab (2026-12-17)
- [x] Rename "ingredients" to "foods": many are foods on their own (a pizza slice, a fruit, a snack), not parts of a recipe (2026-12-17)
  - Decided: renamed **on screen only** ("My Foods", `/foods` addresses, old `/ingredients` ones forward). Code, database and server routes keep `ingredient` (see CLAUDE.md, Words). Inside a recipe its parts are still "ingredients".
- [x] Diary: add several foods at once, for a one-off meal that isn't worth saving as a recipe, or a few menu items from a place I go to often (2026-12-17)
  - Decided: tick several foods, set how much of each on one screen, optional name ("Lunch", "Taco place"), saved as **one block** in the day. Also on a logged recipe: ✕ to remove a line, "+ Add food" to add more. Short plan before building (the server needs a new kind of diary entry).
- [x] Allow 0 as an amount: a yogurt snack recipe with a rice cake AND a Biscoff, where I set whichever I didn't have to 0 (2026-12-17)
  - Decided: 0 allowed in recipe lines and when logging a recipe; lines at 0 are left out of the diary copy; an empty box is still refused, and its message suggests 0. A single food logged on its own still needs more than 0.
- [x] Variable recipes: burgers with a different bun or fillings each time. Find a balance between quick and flexible (2026-12-17)
  - Decided: the recipe is the usual version (a starting point); the diary keeps what was actually eaten. Few known options (2 buns): put both in the recipe, set the unused one to 0. Anything else: swap lines when logging (✕ / + Add food). A regular variant becomes its own recipe. No "choose one of" option groups (too complex).
- [x] Account page: see my details (username, email, joined), change username, email and password. Found while switching between my live and testing accounts (2026-12-17)
  - Decided: three separate forms. Email and password changes ask for the current password. A password change logs out other devices ("login version"). Usernames ignore capitals when checking if taken. No email confirmation yet (no email service), so the success message names the new email clearly.
- [x] Delete my account (needed before React Native: app stores require it) (2026-12-18)
  - Decided (2026-12-18): red section at the bottom of the Account page. Needs the current password, an "I understand" tick box and typing DELETE (the server checks the password and the word). Deleted right away and for good, no waiting period. Other devices get a special "account deleted" answer and remove the diary they kept. Everything an account owns is listed in one place (`server/helpers/userData.js`), so "Download my data" can reuse it later.
  - Photos are deleted from Cloudinary too, and so are old photos when a food or recipe is deleted or its photo changed. Only Tonic's own photos, and only if no other food or recipe uses the address. If Cloudinary fails, the deletion still happens and the server logs the leftover photo.
  - Setup (owner): `CLOUDINARY_URL` in `server/.env` and in Render's settings. Until then, photos are skipped and the server log says so.
- [ ] Photos uploaded and then cancelled (the form was never saved) stay on Cloudinary: the server never hears about them. Small; maybe a cleanup of photos nothing uses
- [x] Move the website from Netlify to Cloudflare (2026-12-18): Netlify's free plan now shows a "Powered by Netlify" badge that can't be turned off. Cloudflare: free, no badge, and widely used (good to learn). The server stays on Render
  - Done as a **Worker with static assets** (Cloudflare's current way), not Pages (now called "legacy"). Settings in `client/wrangler.jsonc`; address `https://tonic-supercharged.bryancruz420420.workers.dev`
  - Learned on the way: Cloudflare's build machine has Yarn 4, so `client/package.json` pins Yarn 1 (`packageManager`). Netlify's `_redirects` file was removed (Cloudflare refuses its rule as an endless loop); `"single-page-application"` in `wrangler.jsonc` does the same job. A first build only starts from a push (empty commit), not from the dashboard
  - Netlify **disabled** (not deleted yet). After about a week: delete it, and remove its address from `CLIENT_URL` on Render
- [x] Theme system + light and dark mode (web) (2026-12-17, done 2026-12-19)
  - Decided (2026-12-19, after looking at how Monkeytype and Discord do it): **two layers**
    - `client/src/themes.js`: a theme is **9 main colours** (background, surface, text, subtext, accent, diary, error, warning, success) plus optional extras (food, recipe, protein, carbs, fat) that copy another colour when left out. Plain JavaScript, so the phone app can read the same file
    - `client/src/styles/colors.css`: the one list of colour **jobs** (`--card-bg`, `--button-main-bg`...), worked out from the theme colours (greys = a bit of text colour mixed into the background). Style files only use job names, never colour codes
  - Two themes for now: **Tonic Dark** (default; light blue accent instead of the gloomy teal) and **Tonic Light** (off-white, teal accent, deeper gold). Settings: Tonic Dark / Tonic Light, saved on this device ("Match my phone" was built, then dropped: the owner doesn't need it). New colour themes (Monkeytype-style colour combinations) go in `themes.js` and appear on both the website and the phone app
  - The phone's top bar, the browser's own controls and the pop-up messages follow the theme. The splash screen stays dark (fixed when the app is installed)
  - `themes.test.js` checks every theme has all main colours and readable text (contrast 4.5+)
  - Ready but not used yet: colours per macro (protein, carbs, fat). Macro text is plain text today, so colouring it means small changes where macros are shown
- [x] Home page greeting and today's Diary card (2026-12-19, done 2026-12-19)
  - Decided: "Good morning" 5am–11am, "Good evening" 5pm–10pm, "Hello" the rest of the time (`utils/greeting.js`, tested). The Diary card shows today's date and the calories so far ("Fri, Dec 19 · 1240 kcal"), read from the diary on the phone, so it's instant and works offline
- [x] New app icon (2026-12-19, done 2026-12-19): lowercase "t" in the title's font (Chivo Mono, bold), underlined. Tonic Dark's blue t, the diary's gold underline, on the dark top-bar colour (a teal-on-cream version looked too much like Tumblr's)
  - Made by `client/tools/make-icons.html`: colours at the top, "Download all 5 icons", replace `client/public/icons/`. The splash screen stays dark
- [x] Fiber (optional, part of carbs) for people who track it (2026-12-20, done 2026-12-21)
  - Decided: a "Track fiber" switch in Settings, off by default. On: a Fiber box in the food and quick food forms, fiber small under Carbs in recipe totals, and in the diary counter and meal lines. Off: Tonic looks like before
  - Old foods and diary entries have no fiber and count as 0 (`fiber ?? 0` everywhere, no database script). Edit a food to add its fiber; past diary entries keep 0
  - Fiber isn't checked against carbs: any number of 0 or more is accepted
- [x] Food folders: organize My Foods in folders of your choice (2026-12-25, done 2026-12-26)
  - Decided: every food is always in "All foods". Folders can hold folders, up to 3 levels (Meat / Chicken / Frozen). A food is in ONE folder at most: adding it to another moves it. No starter folders. Foods only, not recipes
  - Deleting a folder never deletes a food: its foods and subfolders move up one level. Searching inside a folder includes its subfolders. Moving a folder into another: skipped for now
  - Saved as a `folders` collection (`name`, `parentId`), and a `folderId` on each food (missing = "Not in a folder", so no database script)
  - [x] Step 1: server routes (list, create, rename, delete, move many foods)
  - [x] Step 2: My Foods gets "All foods | Folders", new folder, and a settings button to rename or delete
  - [x] Step 3: "+ Add foods" with checkboxes, and a Folder dropdown in the food form
  - [x] Step 4: browse by folder when picking a food for a recipe or the Diary
- [x] Our own icons instead of emojis (2026-12-26, done 2026-12-26)
  - Decided: line icons with sharp corners, one colour, taking the colour of the text around them. The side menu uses them too (`react-icons` removed). Sliders for settings, a kettlebell for weight. Folder dropdowns: text only (phones don't allow icons there)
  - The drawings are plain text in `client/src/icons.js`, so the React Native app can use the same file. A test fails if an emoji comes back
- [x] Home page circle design (logged in): two halves that complete each other, like a yin-yang or two tomoe commas. Recipes top-left (fades in downward), Foods bottom-right (fades in upward), a closed book in the middle for the Diary showing today's date and calories. Animation every visit (~0.7s), off when the phone asks for "reduce motion"
  - Drawn by the owner in Figma (2026-12-26): not a yin-yang after all, but two bent arrows chasing each other clockwise around the book. Made exactly symmetrical in code (`components/HomeWheel.js`)
  - Decided (2026-12-26): both arrows grow from base to tip, their words fade in once they're in place. At the same time the book closes: pages flick over, then the cover. Sharp corners, like the icons. 0.7 seconds, on every home page open
  - Then (2026-12-26): as big as the screen allows, with the old cards' descriptions curved along the arrows, and the three names underlined and in small letters like the "tonic" title. Foods on top (you save foods first, then build recipes), Recipes at the bottom
  - Solid colours were too bright in the dark theme, so (2026-12-26): the page's colour inside, with colour only in the outlines, names and underlines. A light tint fades in on hover
- [x] A colour for recipes (2026-12-26): mint green, next to Tonic's blue (foods and shared things) and the diary's gold. On the home page, the side menu link and all recipe pages
  - Picked from a preview: purple was too close to the blue, coral to the gold
  - It's `recipe` in `themes.js` (one per theme). `.recipe-colors` in `colors.css` recolours the recipe pages
  - Side menu: My Foods (blue) above My Recipes (green), like the home page
- [ ] Use the free space on computers (idea from 2026-12-26, not planned yet; the phone layout stays the same)
  - Home: the circle on the left, today's meals and this week's calories on the right. My Foods and My Recipes: cards in 2 or 3 columns. Later: Diary in two columns, bigger Progress graphs, side menu open by default
  - Make a preview first
- [x] Progress tab with graphs (web, done 2026-12-26): body weight, calories and protein over days or weeks. Moved before React Native (2026-12-17): the web app will be used for a while. Keep the math (averages, trends) in plain JavaScript files apart from the drawing, so the phone app can reuse it
  - Decided (2026-12-26): tabs Calories | Protein | Weight | Mix. Mix = calories and weight with the same days lined up (under each other on phones, side by side on computers). Bars for food, a line for weight. Calories gold, protein and weight blue
  - Week (default, 7 days) / Month (30 days) / 6 months (26 weeks) / Year (12 months), with arrows to go back. A week or month bar is the average per logged day
  - Empty days are gaps and never count in averages (no switch to hide them). Today is faded and not in the average
  - Tap a bar: its number, and "Open day" for single days. Weight shows the latest and the change. Drawn by us, no chart library. Reads the diary on the phone, so it works offline
  - Not now: goal line, carbs and fat graphs
  - [x] Step 1: the math, with tests (`utils/progress.js`)
  - [x] Step 2: the page, the graphs with their animation, "Progress" under Diary in the side menu (gold, no icon)
- [x] Share foods and recipes with a link (done 2026-12-29). So people who don't want to search every macro (parents, friends) can get them from someone who did. Does most of what the social part was wanted for
  - Links only, no files: a link is tap, look, add. A file is only better as a personal backup (maybe later)
  - The other person gets their own copy: changes on one side never reach the other
  - One link can hold one recipe, several picked foods and recipes, or a whole food folder. A recipe brings its foods along
  - Same name already there: identical = theirs is used. Different = they choose: keep theirs, or add the new one as "Oats (2)"
  - Anyone with the link can look, adding needs an account. The link can't be guessed, stops after 30 days, and can be turned off sooner. Never shows diary, weight or email
  - No photos in the first version (two people sharing one photo makes deleting it tricky)
  - For the code: shares are a new collection that belongs to a user, so add it to `helpers/userData.js`. Give it a limit in `helpers/userLimits.js`
  - Decided (2026-12-29): the link shows your username. It's a snapshot: later edits don't change it. A whole folder arrives as a folder (or in theirs, if they have one with that name); other foods arrive without one
  - [x] Preview of the screens
  - [x] Step 1: server: make, list, open and turn off links (`helpers/shareRules.js`). At most 50 links per person, 20 recipes and 200 foods per link
  - [x] Step 2: Share buttons, picking several, the list of links on the Account page
  - Same name and numbers = theirs is used, so adding a link twice makes no doubles. Same rules for recipes (`helpers/planShareAdd.js`)
  - [x] Step 3: the page they open, adding everything, same names. Push only when all three work together
- [ ] Get Tonic ready for real users (planned 2026-12-31; three people use it now). In this order:
  - [x] **Backups** (first: people's foods and recipes exist only in the database, and the free Atlas plan keeps no copies)
    - [x] `yarn backup` (in `server/`): copies the live database to `TonicBackups` in my user folder, outside the project. About once a week, and before big updates. Uses a database user that can only read
    - [x] `yarn test-backup`: puts the newest backup in a practice database, compares everything, cleans up. No "restore live" command, on purpose
    - [x] The database itself refuses two accounts with the same email
    - [x] Read-only user in Atlas, `server/.env.backup` filled in, first real backup made and tested (2027-01-02). In PowerShell, type `yarn.cmd` instead of `yarn`
  - [ ] **A domain name**, used for the website and the emails. Before more people join: phones treat a new address as a new app, so everyone backs up their diary, logs in again and reinstalls. The old address keeps working
    - [x] Bought `tonicmacros.com` on Cloudflare (2027-01-02, about $10 a year, auto-renew). If it ever lapses: the emails and the new address stop, the old address and everyone's data don't
    - [x] Connected in `client/wrangler.jsonc`; the old `workers.dev` address stays on and shows a "Tonic has moved" notice (`MovedNotice.js`). Not an automatic forward: diary entries not backed up yet would be left behind
    - [ ] `www.tonicmacros.com` forwards to `tonicmacros.com` (Cloudflare redirect rule)
    - [ ] Everyone has switched. Later: remove the notice, and the old address from Render's `CLIENT_URL`
  - [ ] **Emails** with Resend (free: 100 a day; use its web API, Render's free plan blocks normal email ports)
    - "Forgot password?": a link that works once, for one hour. Resetting logs out the other devices
    - Confirm your email after signing up or changing it. People can use Tonic before confirming, with a small reminder
    - Before starting: change my account's email from the fake one to a real one; ask my friends to check theirs
    - Ready for it: every email change goes through `changeEmail.js` (later: save as `pendingEmail`, send a link), users have `emailVerified`, and the password rules live in `helpers/accountRules.js`
  - [ ] **Trust**: a short privacy page, a "Report a problem" link (to an address on the new domain), and a friendly "waking up" message while the free server starts
  - Staying on Render's free plan for now; upgrade if people complain about the wait

---

## Small fixes and cleanup

- [x] Rename `Error` component imports to `ErrorMessage` in every file (only drink pages used it; removed in 4e)
- [x] Remove unused imports (e.g. `bcrypt` in `editDrink.js`) (drink files removed in 4e)
- [x] On phones, the side menu closes itself when you go to another page; Diary card on the home page; the diary color is set in one place (`--diary-color` in `global.css`)
- [ ] Check that every `useEffect` lists what it uses
- [ ] Decide whether to keep blocking "tonic" in usernames

---

## Ideas (not planned yet)

- Reorder ingredient lines in a recipe (drag and drop)
- Formatting (bold, lists) in the recipe description
- Several photos per recipe
- Bottom tab bar instead of the sidebar on phones (Diary / Recipes / Ingredients), once the diary exists. Diary is a round button in the middle of the bar, styled differently from the recipe-book tabs.
- "Save as ingredient" button on a quick food in the diary
- "Add to diary" button on a recipe's page (logs what was adjusted to today)
- Home page becomes "Today" (the diary page) once the diary exists
- Real phone app with React Native (Expo), using the same server, so it stays in sync with the website. **Next big step after Feature 6.** Store the diary in the phone's own storage (e.g. SQLite); the offline rules from Feature 5 stay the same. Plan it with a grilling session (web version kept? Android first? same repo?).
- Daily goals (e.g. 180 g protein) with a progress bar
- Meal prep batches: weigh the whole cooked pot, then log just the portion you eat
- Copy yesterday's meals into today
- Charts of calories / protein over time
- Free food databases (USDA, Open Food Facts), barcode scanning
- Profile page
- "Download my data": a file with my foods, recipes and diary. Reuses the list in `server/helpers/userData.js` (the same one "Delete my account" uses)
- **More themes**: a collection of our own colour themes (like Monkeytype's), on both the website and the phone app. Each is 9 colours in `themes.js`; Settings lists them by itself. Effects beyond colours (gradients, animations, app icon) would be phone-app ideas for later.
