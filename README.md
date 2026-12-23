# Wedding Invitation & RSVP

A mobile-friendly, single-page wedding invitation with a custom RSVP form, a
private Google Sheet backend, automatic attendance totals, a simple budget
tracker, and a QR-code generator — all on free services.

```
QR code / link
   │
   ▼
GitHub Pages (index.html, styles.css, app.js, config.js)
   │  guest enters name + number attending
   ▼
Google Apps Script Web App  ──►  private Google Sheet
                                 ├─ RSVPs    (one row per guest, updates by name)
                                 ├─ Summary  (total attending, declines, buffer seats)
                                 └─ Budget   (estimated vs paid, guest-meal formula)
```

- The page never stores guest data. Nothing about your guests is committed to GitHub.
- Guests do **not** need a Google account to RSVP.
- Only you can open the Google Sheet (it lives in your Google account).

Current status: the wedding date and times are confirmed — **Saturday, 14 August 2027,
11:00 AM – 4:00 PM**; names **Fauzan & Afiqah** and hashtag **#FauzanAndAfiqah** are
final; RSVP closes **1 month before the wedding (14 July 2027)**; `maxPax` is **10**;
the total attendee cap (`capacity`) is **500**; currency stays **RM**; the Google
Apps Script endpoint is live in `config.js`; and GitHub Pages is live at
**<https://poji-dev.github.io/WeddingInvitation/>**. The WhatsApp link-preview
image (`assets/share-preview.jpg`), pinned Google Map + Google Maps / Waze /
Apple Maps buttons, and required email with duplicate-email protection are built in.
Still pending: the real venue name/address (used for the map pin only — the
address is not shown as text; the page currently shows “Venue map coming soon”)
and any optional wording. Fill them in `config.js`, run `npm run share`, then
commit and push. The updated `Code.gs` must also be pasted into Apps Script and
redeployed (then run `setup` once) for the email column and duplicate check.

> Endpoint note: the Web App URL in `config.js` only works after the Apps Script
> is deployed with **Execute as: Me** and **Who has access: Anyone**, using the
> latest `Code.gs`. An unauthorised URL returns Google's "Access denied" page.

---

## 1. What you need to send for the final version

Edit `config.js` directly (it is commented) or send these to have them filled in:

| Item | Where in `config.js` | Example |
|---|---|---|
| Groom's name, bride's name | `couple.groom`, `couple.bride` | `Aiman`, `Sofia` |
| Hashtag (optional) | `couple.hashtag` | `#AimanAndSofia` |
| Wedding date & start time | `wedding.dateISO` | `2027-08-14T11:00:00+08:00` |
| Ceremony end time | `wedding.endISO` | `2027-08-14T16:00:00+08:00` |
| Venue name | `wedding.venueName` | `Dewan Seri Perdana` (shown on the page) |
| Full venue address | `wedding.venueAddress` | `Jalan ..., 50480 Kuala Lumpur` (used only to build the map pin and calendar entry — not displayed as text on the page) |
| Short place label for the WhatsApp image (optional) | `wedding.locationShort` | `Putrajaya, Malaysia` (empty = venue name, or `Malaysia` while the venue is a placeholder) |
| Map pin / search text (optional) | `wedding.mapQuery` | `Dewan Seri Perdana, Presint 10, Putrajaya` or exact coordinates `2.9337,101.6858` (empty = `venueName` + `venueAddress`) |
| Custom Google Maps link (optional) | `wedding.mapUrl` | paste a Google Maps share link |
| Custom Google Maps embed URL (optional) | `wedding.mapEmbedUrl` | paste the `src` from Google Maps → Share → Embed a map (usually not needed; auto embed works) |
| RSVP closing date/time | `rsvp.deadlineISO` | `2027-07-14T23:59:59+08:00` (1 month before the wedding; already set) |
| Max people per RSVP | `rsvp.maxPax` | `10` (already set; also update `MAX_PAX` in `Code.gs`, then redeploy) |
| Total attendee cap | `rsvp.capacity` | `500` (already set; form closes at 500; also update `CAPACITY` in `Code.gs`) |
| Contact line when RSVP is closed | `rsvp.contactLabel` | `WhatsApp us at 012-345 6789` |
| Google Apps Script Web App URL | `rsvp.endpoint` | `https://script.google.com/macros/s/.../exec` |
| Optional custom wording | `copy.*` | intro, closing, success message |

Keep the `+08:00` timezone suffix unless you are in another timezone. Dates are
displayed in `wedding.timeZone` (`Asia/Kuala_Lumpur`). The RSVP form also asks
for a required **email address** so each email can only reserve one RSVP (a
duplicate email is rejected with a message that they already reserved); that
value lives in the Sheet, not in `config.js`.

After editing `config.js`, run `npm run share` (updates the WhatsApp preview
image and meta tags), commit and push; GitHub Pages updates in about a minute.
See section 5 for the share-preview command and `WHATSAPP-MESSAGE.md` for
ready-to-send WhatsApp text.

---

## 2. Set up the free backend (about 5 minutes, one time)

You do this once in your own Google account. No coding needed — copy and paste.

### 2.1 Create the Sheet and open the script editor

1. Go to <https://sheets.new> and create a blank spreadsheet.
2. Name it something private like **Wedding RSVP 2026**.
3. Click **Extensions → Apps Script**. A new tab opens with a file called `Code.gs`.

### 2.2 Paste the backend code

1. Delete everything in the editor.
2. Paste the entire contents of [`google-apps-script/Code.gs`](google-apps-script/Code.gs).
3. Click the **Save** icon (or press `Ctrl+S`).
4. Click **Project Settings** (gear icon, left side) and make sure the time zone
   is `Asia/Kuala_Lumpur` (or your timezone). The script also sets the Sheet's
   timezone when it runs.

### 2.3 Run `setup` once

1. At the top of the editor, choose the function **`setup`** from the dropdown
   next to **Run**.
2. Click **Run**.
3. Google asks for authorization because the script writes to your Sheet:
   - **Review permissions** → choose your Google account.
   - If you see "Google hasn't verified this app", click **Advanced → Go to
     Wedding RSVP (unsafe)**. This is normal for personal scripts you created
     yourself; it is not a warning about a third party. You can review the
     permissions it requests (only editing the spreadsheet it is attached to).
   - Click **Allow**.
4. Go back to the Google Sheet tab. You should now have three new tabs:

| Tab | What it is |
|---|---|
| **RSVPs** | Raw responses (one row per guest). Columns: `Timestamp | Name | Attending | Number Attending | Message | Name Key | Email | Email Key`. Columns F `Name Key` and H `Email Key` are hidden and used for change-response + duplicate-email matching — don't delete them. Older sheets get the Email columns added automatically when `setup` or the Web App runs. |
| **Summary** | Live totals: total responses, attending households, declined, **total attending**, buffer seats (10%), suggested seats to reserve, capacity (500) and **seats remaining**. |
| **Budget** | Budget tracker. `Guest meals` and `Reserve meals` pull the confirmed counts from **Summary** automatically. |

If `setup` shows an error about authorization, run it once more and complete the
permission prompts. You can safely run `setup` again at any time: it rebuilds
**Summary** and **Budget** from the current code but does not delete responses
in **RSVPs**.

### 2.4 Deploy the Web App

1. In the Apps Script editor, click **Deploy → New deployment**.
2. Click the gear icon next to **Select type** and choose **Web app**.
3. Fill in:
   - **Description:** `Wedding RSVP`
   - **Execute as:** `Me` (your account)
   - **Who has access:** `Anyone`
     > Choose **Anyone**, not "Anyone with Google account". Guests must be able
     > to RSVP without signing in. The `/exec` URL is public in the page code —
     > see section 7 for what that means.
4. Click **Deploy**. Authorize again if prompted.
5. Copy the **Web app URL** shown (it ends with `/exec`). It looks like:
   `https://script.google.com/macros/s/AKfycb.../exec`
6. Quick check (important): open that URL in a **private/incognito window**.
   You should see JSON like `{"ok":true,"service":"wedding-rsvp"}` — if you see
   Google's **"Access denied / You need access"** page, the deployment access is
   not public yet. Go back to **Deploy → Manage deployments → edit (pencil)** and
   confirm **Execute as: Me**, **Who has access: Anyone**, then **Deploy**.
   With the latest `Code.gs`, opening `<your-url>?action=capacity&callback=test`
   should show `test({"ok":true,"full":false,"capacity":500,"remaining":500});`.

### 2.5 Connect the page to the backend

Open `config.js` and paste that URL into `rsvp.endpoint`:

```js
endpoint: "https://script.google.com/macros/s/AKfycb.../exec",
```

Save the file. The "RSVP isn't connected yet" message will disappear once the
URL matches the Apps Script pattern (`https://script.google.com/macros/s/.../exec`).

### 2.6 If you ever change `Code.gs`

Saving in the editor is not enough for the live Web App. Go to
**Deploy → Manage deployments → (pencil icon) → Version: New version → Deploy**.
The URL stays the same. If you change `MAX_PAX`, `CAPACITY` or `DEADLINE_ISO`
in `Code.gs`, also update `rsvp.maxPax`, `rsvp.capacity` / `rsvp.deadlineISO` in
`config.js` so the page and backend agree (the test suite checks this).

> **Updating an older deployment (500-pax cap + email duplicate check):** replace
> the code with the latest `Code.gs`, **Save**, run **`setup`** again (adds
> Capacity / Seats remaining rows to **Summary** and the hidden Email columns to
> **RSVPs**), then **Deploy → Manage deployments → edit → Version: New version →
> Deploy**. Old versions ignore the cap and the email check. `setup` does not
> delete existing responses; old rows without an email simply won't match the new
> duplicate-email check.

---

## 3. Test it locally

Requires Node.js (already installed on this machine).

```powershell
cd "C:\Users\Surface Laptop 4\Documents\Default Project\wedding-invitation"
npm install      # only needed once; installs QR generator + Playwright for npm run share
npm test         # static checks + backend logic tests with a mock Sheet
npm run preview  # local server at http://127.0.0.1:4173
npm run share    # rebuild assets/share-preview.jpg + sync Open Graph tags
```

Open <http://127.0.0.1:4173> in a browser, scroll to RSVP, and submit a test
response (e.g. name `TEST Guest`, email `test@example.com`, 2 people). Check:

- The page shows "Thank you, TEST Guest!" and `We've saved 2 seats for you.`
- A new row appears in the Google Sheet's **RSVPs** tab with the email in column G.
- **Summary** updates `Total responses`, `Total attending`, and the buffer/suggested seats.
- If you submit again with the same email (any capitalization), the page rejects
  it and shows that this email has already reserved.
- After a successful RSVP, **Change my response** (same name + email) updates
  the existing row rather than creating a duplicate.
- Set **Budget → B3** (catering cost per pax) to e.g. `35`; the
  `Guest meals` line becomes `Total attending × 35`.
- Delete the `TEST Guest` row afterwards so it doesn't inflate your real numbers.

`npm test` reports a warning while sample venue/wording placeholders remain in
`config.js`; that is expected until the final venue details are filled in. All
checks should pass (`Passed: 123   Failed: 0   Warnings: 1`). The tests include
the 500-attendee cap (reaching it exactly is allowed, going over is rejected,
reductions/declines still work), required email validation, duplicate-email
rejection, and same-guest update via Change my response. They also check that
the WhatsApp preview image exists, is under WhatsApp's 300 KB guideline, is a
real JPEG, and that the `og:image` / `og:title` / canonical tags in `index.html`
point at the live URL and current names.

### Pinned map

The **When & Where** section embeds a keyless Google Map (`output=embed`) with
a pin, plus **Google Maps**, **Waze**, **Apple Maps** and **Add to calendar**
buttons:

- With real venue details in `config.js`, a keyless Google Map appears with a
  pin. It shows **only the map** — no address text is displayed on the page.
  Fill in `venueName` + `venueAddress` (or `mapQuery`) to switch it on; the
  address is used only to build the pin and calendar entry.
- If `venueName`/`venueAddress` still contain `[brackets]` placeholders, the
  page shows **“Venue map coming soon”** instead of pinning the wrong place,
  and the venue card shows “Venue details coming soon”.
- For an exact building pin, set `wedding.mapQuery` to coordinates like
  `"3.1578,101.7123"` or a Google Maps place name. `mapUrl` overrides only the
  Google Maps button; `mapEmbedUrl` overrides the iframe (from Google Maps →
  Share → Embed a map). `mapZoom` defaults to `16`.
- No Google Maps API key or billing is needed for the embed or buttons.

The page checks the backend (capacity status via JSONP) when it loads and again
just before sending any RSVP, and checks the email with a second JSONP call
(the endpoint only reports reserved / not reserved, never guest details). When
the total reaches 500, the form is replaced
by **"RSVP is full — 500 pax reached"** with a message that the 500 attendee
limit has been reached. If fewer than 500 seats remain and a guest selects more
people than are left, the page asks them to choose a smaller number before
sending. If the backend cannot be reached (for example Google returns
"Access denied"), the page shows an error instead of a thank-you. The backend
enforces the same limit even if an old page stays open.

> Note: the browser sends the RSVP in `no-cors` mode because Google Apps Script
> does not return CORS headers. That means the page cannot read backend error
> details after a POST: if you see the "Thank you" panel but no row appears in
> the Sheet, check that the deployment access is **Anyone**, that you deployed a
> **New version** after edits, and look at **Executions** in the Apps Script
> editor for errors. Prevent duplicate test rows by using the same name.

---

## 4. Publish on GitHub Pages

The site lives in this public repository:

**<https://github.com/poji-dev/WeddingInvitation>**

and is published at:

**<https://poji-dev.github.io/WeddingInvitation/>**

The site files are already pushed to `main`, and GitHub Pages is already enabled
for this repository (source `main`, folder `/ (root)`). Every push updates the
live site in about a minute:

**<https://poji-dev.github.io/WeddingInvitation/>**

If Pages ever needs to be re-enabled, the repository owner (`poji-dev`) must do
it while signed in as owner/admin: **repo → Settings → Pages → Build and
deployment → Source: Deploy from a branch → Branch: `main`, folder `/ (root)` →
Save**. A write collaborator can push code but cannot change Pages settings.

The repo is public because GitHub Pages requires a public repo on the free plan.
Everything committed is visible to anyone — **never commit guest responses,
passwords, or private addresses**. Responses stay only in your Google Sheet.

To update the page after editing `config.js`, styles, or map details:

```powershell
npm run share      # if names, date, venue or hashtag changed: refresh preview image + meta tags
git add .
git commit -m "Update invitation details"
git push
```

---

## 5. WhatsApp share preview & message

When you send the invitation link, WhatsApp reads the static Open Graph tags in
`index.html` and shows a preview card using `assets/share-preview.jpg`
(1200 × 630 JPEG, under 300 KB) — the couple's names, date, location and a QR
code to open the invitation. The card is generated from `config.js` and committed
with the site.

After changing names, date, venue, `locationShort` or hashtag:

```powershell
npm run share
```

This does three things:

1. Renders `assets/share-preview.jpg` in Chrome/Chromium.
2. Adds a content hash (`?v=...`) to the `og:image` / `twitter:image` URL so
   WhatsApp and other apps fetch the fresh image instead of a cached one.
3. Rewrites the static `<title>`, description, Open Graph, Twitter and canonical
   tags in `index.html` (link crawlers do not run JavaScript, so these must be
   static).

Then commit and push **both** files:

```powershell
git add assets/share-preview.jpg index.html
git commit -m "Update WhatsApp share preview"
git push
```

Wait for GitHub Pages to deploy, then open the image URL from the `og:image` tag
in a browser to confirm it loads the new picture.

**Testing the preview:** paste the link into a WhatsApp chat with yourself (or a
trusted friend), keep the link on its own line, wait 2–5 seconds for the card to
appear, then send. WhatsApp caches previews aggressively — if an old generic
card still shows, send the link once with `?v=2` at the end
(`https://poji-dev.github.io/WeddingInvitation/?v=2`) to force a fresh fetch.
The page ignores `?v=2` and still opens the invitation.

**Message text:** copy one of the templates from
[`WHATSAPP-MESSAGE.md`](WHATSAPP-MESSAGE.md) (English, Bahasa Melayu, casual and
reminder versions). The preview image also works well for WhatsApp Status or
Instagram Story.

**Location on the preview image:** while the venue is a placeholder the image
shows `MALAYSIA`. Once you fill in the real venue (or set `wedding.locationShort`,
e.g. `Shah Alam, Selangor`) run `npm run share` again so the image shows the real
place name.

---

## 6. Generate the QR code

Use the final published URL (or a custom domain if you set one up later):

```powershell
cd "C:\Users\Surface Laptop 4\Documents\Default Project\wedding-invitation"
npm run qr -- "https://poji-dev.github.io/WeddingInvitation/"
# → output\wedding-qr.png  (1600 px PNG, emerald on cream, high error correction)

npm run qr -- "https://poji-dev.github.io/WeddingInvitation/" output/wedding-qr.svg
# → vector SVG, best for printing cards/posters
```

- Always **scan the final QR with a phone camera** before printing or posting it.
- The `output/` folder is excluded from Git, so QR files are not published on the site.
- If you later use a custom domain, re-run the generator with the new URL.

---

## 7. Privacy and security — what to know

- **Public page, private data.** Anyone with the link can view the invitation and
  submit an RSVP. Guest names, emails, headcounts and messages go only to your
  Google Sheet, which is not shared with anyone else by default.
- **Email is collected for duplicate protection.** The form requires an email
  and the backend rejects any new RSVP whose email already appears in **RSVPs**
  (case-insensitive), showing *“You've already reserved with this email.”* The
  public `checkEmail` endpoint only returns whether a given email exists; it
  never returns names, headcounts or messages. Same-guest updates use the
  **Change my response** button (same name + email) and backend `edit=1`.
- **The `/exec` URL is in public page code.** Someone who inspects the page could
  find it and submit a response. Safeguards included: a hidden honeypot field
  that drops simple bots, server-side validation (name required, valid email
  required, attending Yes/No, pax 1–`MAX_PAX`), one RSVP per email, message
  length cap, and a server-side RSVP deadline.
  For a wedding with an unlisted link, that is usually enough. If spam happens,
  delete the bogus rows and deploy a new Web App version (new URL) or edit
  `Code.gs` to close RSVPs.
- **One email = one RSVP.** Family members sharing one email should use
  different emails if they need separate responses, or submit one combined
  household RSVP with the total number attending.
- **Do not delete hidden key columns.** `Name Key` (F) and `Email Key` (H) are
  used for change-response and duplicate-email matching.
- **Don't add sensitive fields** (NRIC, home address, phone numbers) to the form
  unless you really need them; keep guest data minimal.
- **Never put real guest data in this GitHub repo.** The `.gitignore` excludes
  `node_modules/` and `output/`.
- **Apps Script quotas** (free consumer Gmail): roughly 90 minutes/day of total
  trigger runtime and 6 minutes per execution. A wedding RSVP takes a second or
  two per submission — nowhere near the limits.
- **Google Sheets access:** if you later share the Sheet with a partner or
  planner, use the Share button; the Web App continues to run as you and writes
  to the same Sheet.

---

## 8. How attendance and budgeting work

### RSVPs tab

Columns: `Timestamp | Name | Attending | Number Attending | Message | Name Key | Email | Email Key`
(`Name Key` and `Email Key` are hidden; keep them). Each email is stored
lowercased in `Email` / `Email Key`. A new RSVP whose email already exists is
rejected. When the same guest clicks **Change my response** while still on the
success panel (same name + email), their existing row is updated with the new
response and timestamp. Declines also require an email and are stored with
`Attending = No` and `Number Attending = 0`. Old rows created before this update
have blank email columns and will not trigger duplicate-email matching.

### Summary tab

Updates automatically as rows arrive (Google Sheets recalculates formulas):

- **Total responses** — number of rows in RSVPs.
- **Attending households** — `Attending = Yes`.
- **Declined** — `Attending = No`.
- **Total attending** — sum of `Number Attending` (this is your confirmed pax).
- **Buffer seats (10%)** — `ROUNDUP(Total attending × 10%, 0)` (configurable by
  changing the script's `BUFFER_RATE` and re-running `setup`).
- **Suggested seats to reserve** — confirmed + buffer, handy for caterer
  minimums and no-shows.

### Budget tab

- **B3 — Catering cost per pax (RM):** the yellow input. Put your real per-person
  meal cost here.
- **B4 — Reserve / buffer %:** default 10% (yellow input).
- **Guest meals:** `Summary total attending × cost per pax` — updates itself.
- **Reserve meals:** `Summary buffer seats × cost per pax` — updates itself.
- All other lines are editable: put estimated amounts in **Estimated (RM)** and
  actual amounts paid in **Paid / actual (RM)**. **Balance** is Estimated − Paid
  (negative means over budget on that line).
- The **TOTAL** row sums the whole budget; the last line gives estimated vs paid
  and the remaining balance.
- Currency is formatted as `RM` in the script's `CURRENCY_FORMAT`. To use another
  currency, change that line in `Code.gs` and re-run `setup` (or use **Format →
  Number → Custom currency** in the Sheet after setup).

Typical workflow: RSVPs arrive → keep an eye on **Summary → Total attending** →
update paid amounts in **Budget** as deposits and final payments go out → use
**Suggested seats to reserve** as your catering planning number.

---

## 9. Project structure

```
wedding-invitation/
├─ index.html                 page structure + static WhatsApp/Facebook meta tags
├─ styles.css                 emerald/cream/gold responsive styling (incl. map card)
├─ config.js                  EDIT THIS: names, dates, venue, map, endpoint, wording
├─ app.js                     page logic: countdown, map embed, validation, RSVP submit
├─ WHATSAPP-MESSAGE.md        copy-paste WhatsApp invitation / reminder messages
├─ assets/
│  ├─ favicon.svg
│  └─ share-preview.jpg       1200×630 WhatsApp link-preview image (generated)
├─ google-apps-script/
│  └─ Code.gs                 paste into Google Apps Script; creates Sheet tabs + API
├─ tools/generate-qr.mjs      PNG/SVG QR code generator (npm run qr)
├─ tools/generate-share-preview.mjs  share image + meta tag sync (npm run share)
├─ tests/check.mjs            static + mock-backend checks (npm test)
├─ tests/serve.mjs            tiny local preview server (npm run preview)
├─ package.json               dev dependencies: qrcode, playwright-core
└─ README.md
```

Cloudflare/GitHub-hosted fonts are loaded from Google Fonts; if a guest's network
blocks them, the page falls back to Georgia / system sans-serif and still works.

---

## 10. Troubleshooting

| Symptom | Likely fix |
|---|---|
| "RSVP isn't connected yet" after pressing Send | `rsvp.endpoint` in `config.js` is empty or does not look like `https://script.google.com/macros/s/.../exec`. Paste the exact **Web app URL** from Apps Script and save. |
| "Thank you" appears, but no row in the Sheet | Re-check **Deploy → Manage deployments** access is **Anyone**; make sure you clicked **Deploy** on a **New version** after editing `Code.gs`; open **Executions** in Apps Script to see errors. Delete any duplicate test rows. |
| Guest sees "RSVP is closed" | Today's date is past `rsvp.deadlineISO` in `config.js`. Update the deadline and push; also update `DEADLINE_ISO` in `Code.gs` and redeploy. If you want no deadline, set both to `""` (empty). |
| Total attending doesn't change | Only rows in the **RSVPs** tab count. Check the guest's row exists and **Attending** is `Yes`, **Number Attending** is a number. Keep the Sheet tab names exactly `RSVPs`, `Summary`, and `Budget` (or update `RSVP_SHEET` etc. in `Code.gs` and redeploy). |
| Budget catering figures show `#REF!` or 0 | Keep tab names **Summary**, **Budget**, **RSVPs**. Set **B3** to your per-pax cost. Re-run `setup` if you accidentally deleted rows/columns in Summary or Budget. |
| Guest wants to change their RSVP | They can click **Change my response** right after submitting (same name + email) and press **Update RSVP**; the existing row updates. After closing the page, ask them to contact you — or edit their row directly in the Sheet. A fresh submission with an already-used email is rejected by design. |
| Guest sees "You've already reserved with this email." | That email is already in the **RSVPs** sheet. If they need to change their own response, edit their row in the Sheet or delete the row if it was a test. Ask other family members to use a different email (or submit one household RSVP). |
| Code.gs updated but email columns/duplicate check not working | Paste the latest `Code.gs`, run `setup` once, then **Deploy → Manage deployments → edit → Version: New version → Deploy**. The hidden `Email` / `Email Key` columns are added to **RSVPs** automatically; don't delete them. |
| GitHub Pages shows 404 | Pages is already enabled for this repo. Wait 1–2 minutes after a push; confirm **Settings → Pages** says branch `main`, folder `/ (root)`, and the repo is public. Visit `https://poji-dev.github.io/WeddingInvitation/` (capital `W` and `I`, trailing slash). |
| Venue map shows "Venue map coming soon" (no map, no map buttons) | `wedding.venueName` / `venueAddress` still contain `[...]` placeholders (or `mapQuery` is empty/bracketed). Fill in the real venue name and address, or set `wedding.mapQuery` to a real place name or `"lat,lng"`, then push. The address is used for the map pin only and is never shown as text on the page. |
| Map pin points to the wrong place | Set `wedding.mapQuery` to the exact Google Maps place name or coordinates (`"3.1578,101.7123"`) and push. For a full custom embed, paste the Google Maps **Share → Embed a map** iframe `src` into `wedding.mapEmbedUrl`. |
| WhatsApp link preview is plain / still shows an old card | Run `npm run share`, commit + push `assets/share-preview.jpg` and `index.html`, wait for Pages. In WhatsApp, paste the link on its own line and wait 2–5 seconds before sending; if cached, send the link once with `?v=2` at the end. Static OG tags do not need JS. |
| Share image says MALAYSIA instead of the venue | The venue is still a placeholder. Fill the real venue/address or set `wedding.locationShort` (e.g. `Shah Alam, Selangor`), then run `npm run share` and push. |
| `npm run share` cannot find Chrome | It looks for Chrome/Edge in common install paths. Set an env var `CHROME_PATH` to your browser executable, or run it from a machine with Google Chrome installed (`npm install` first). |
| `git push` is rejected with 403 / permission denied | The signed-in GitHub account needs write access to `poji-dev/WeddingInvitation`. Sign in as `poji-dev` (or have the owner add `FauzanXDeveloper` under **Settings → Collaborators**). |
| QR code doesn't scan | Re-generate from the final live URL, print at a reasonable size (at least ~2.5 cm), keep the cream quiet zone around it, and test-scan with two phones. Use the SVG for print if possible. |
| Fonts look different for some guests | Fonts come from Google Fonts; fallback fonts are intentional. Nothing is broken. |

---

## 11. Optional extras you can ask for later

- Personalised invitation links with the guest's name pre-filled in the form
  (e.g. `?to=Ahmad`).
- RSVP export to Excel/CSV or a one-page printable guest list.
- Meal-choice dropdown, song request, or plus-one name fields.
- Email notification to you on each new RSVP (Apps Script can send via `MailApp`;
  free quota 100 recipients/day).
- A custom domain (optional, paid) — e.g. `example.com` — pointed at GitHub Pages.
