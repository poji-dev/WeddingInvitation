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

Current status: the wedding date is set to **Saturday, 14 August 2027**,
`maxPax` is **10**, the total attendee cap (`capacity`) is **500**, and the
Google Apps Script endpoint is already in `config.js`. The 11:00 AM–4:00 PM
times, venue, RSVP deadline and some wording are still sample placeholders —
replace them in `config.js` before sharing the link.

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
| Venue name | `wedding.venueName` | `Dewan Seri Perdana` |
| Full venue address | `wedding.venueAddress` | `Jalan ..., 50480 Kuala Lumpur` |
| RSVP closing date/time | `rsvp.deadlineISO` | `2027-07-31T23:59:59+08:00` |
| Max people per RSVP | `rsvp.maxPax` | `10` (already set; also update `MAX_PAX` in `Code.gs`, then redeploy) |
| Total attendee cap | `rsvp.capacity` | `500` (already set; form closes at 500; also update `CAPACITY` in `Code.gs`) |
| Contact line when RSVP is closed | `rsvp.contactLabel` | `WhatsApp us at 012-345 6789` |
| Google Apps Script Web App URL | `rsvp.endpoint` | `https://script.google.com/macros/s/.../exec` |
| Optional custom wording | `copy.*` | intro, closing, success message |

Keep the `+08:00` timezone suffix unless you are in another timezone. Dates are
displayed in `wedding.timeZone` (`Asia/Kuala_Lumpur`).

After editing `config.js`, commit and push; GitHub Pages updates in about a minute.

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
| **RSVPs** | Raw responses (one row per guest). Column F `Name Key` is hidden and used for updates — don't delete it. |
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
     > see section 6 for what that means.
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

> **Updating an older deployment for the 500-attendee cap:** replace the code
> with the latest `Code.gs`, **Save**, run **`setup`** again (adds Capacity and
> Seats remaining rows to **Summary**), then **Deploy → Manage deployments →
> edit → Version: New version → Deploy**. Old versions ignore the cap and the
> capacity check.

---

## 3. Test it locally

Requires Node.js (already installed on this machine).

```powershell
cd "C:\Users\Surface Laptop 4\Documents\Default Project\wedding-invitation"
npm install      # only needed once; installs the QR generator dependency
npm test         # static checks + backend logic tests with a mock Sheet
npm run preview  # local server at http://127.0.0.1:4173
```

Open <http://127.0.0.1:4173> in a browser, scroll to RSVP, and submit a test
response (e.g. name `TEST Guest`, 2 people). Check:

- The page shows "Thank you, TEST Guest!" and `We've saved 2 seats for you.`
- A new row appears in the Google Sheet's **RSVPs** tab.
- **Summary** updates `Total responses`, `Total attending`, and the buffer/suggested seats.
- If you submit again with the same name (any capitalization), the existing row
  is updated rather than duplicated — that's how guests change their RSVP.
- Set **Budget → B3** (catering cost per pax) to e.g. `35`; the
  `Guest meals` line becomes `Total attending × 35`.
- Delete the `TEST Guest` row afterwards so it doesn't inflate your real numbers.

`npm test` reports a warning while sample venue/wording placeholders remain in
`config.js`; that is expected until the final details are filled in. All checks
should pass (`Failed: 0`). The tests include the 500-attendee cap: reaching it
exactly is allowed, going over is rejected, and reductions/declines still work.

The page checks the backend (capacity status via JSONP) when it loads and again
just before sending any RSVP. When the total reaches 500, the form is replaced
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

The site is meant for this public repository:

**<https://github.com/poji-dev/WeddingInvitation>**

At the time of writing it contains only a starter `README.md`, and GitHub Pages
is not enabled yet. The final URL will be:

**<https://poji-dev.github.io/WeddingInvitation/>**

> **Access note:** the GitHub CLI on this machine is signed in as
> `FauzanXDeveloper`, which currently has **read-only** access to
> `poji-dev/WeddingInvitation`. To let this machine push, the `poji-dev` owner
> must add `FauzanXDeveloper` as a collaborator with **Write** access
> (repo → **Settings → Collaborators → Add people**), or run the push while
> signed in as `poji-dev`.

Initial publish from the `wedding-invitation` folder (only after write access
is available):

```powershell
git init -b main
git remote add origin https://github.com/poji-dev/WeddingInvitation.git
git fetch origin
git reset --soft origin/main        # build on top of the repo's starter commit
git add -A
# Only needed if Git says "Author identity unknown":
git config user.name "Your Name"
git config user.email "you@example.com"
git commit -m "Wedding invitation and RSVP"
git push -u origin main
```

Then turn on Pages for the `main` branch:

```powershell
'{"source":{"branch":"main","path":"/"}}' | gh api --method POST repos/poji-dev/WeddingInvitation/pages --input -
```

(Or use the website: repo → **Settings → Pages → Build and deployment →
Deploy from a branch → Branch: `main` / `(root)` → Save**.)

Wait about a minute, then the invitation is at
**<https://poji-dev.github.io/WeddingInvitation/>**.

The repo is public because GitHub Pages requires a public repo on the free plan.
Everything committed is visible to anyone — **never commit guest responses,
passwords, or private addresses**. Responses stay only in your Google Sheet.

To update the page after editing `config.js` or styles:

```powershell
git add .
git commit -m "Update invitation details"
git push
```

---

## 5. Generate the QR code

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

## 6. Privacy and security — what to know

- **Public page, private data.** Anyone with the link can view the invitation and
  submit an RSVP. Guest names, headcounts and messages go only to your Google
  Sheet, which is not shared with anyone else by default.
- **The `/exec` URL is in public page code.** Someone who inspects the page could
  find it and submit a response. Safeguards included: a hidden honeypot field
  that drops simple bots, server-side validation (name required, attending
  Yes/No, pax 1–`MAX_PAX`), message length cap, and a server-side RSVP deadline.
  For a wedding with an unlisted link, that is usually enough. If spam happens,
  delete the bogus rows and deploy a new Web App version (new URL) or edit
  `Code.gs` to close RSVPs.
- **Same-name guests share a row.** Updates match on the lowercased, trimmed
  name. If two guests genuinely share an identical full name (e.g. two "Ahmad"
  cousins), ask one to include a surname or use a different spelling.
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

## 7. How attendance and budgeting work

### RSVPs tab

Columns: `Timestamp | Name | Attending | Number Attending | Message | Name Key`
(`Name Key` is hidden; keep it). When a guest submits with a name that already
exists (case-insensitive), their row is updated with the new response and
timestamp. Declines are stored with `Attending = No` and `Number Attending = 0`.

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

## 8. Project structure

```
wedding-invitation/
├─ index.html                 page structure
├─ styles.css                 emerald/cream/gold responsive styling
├─ config.js                  EDIT THIS: names, dates, venue, endpoint, wording
├─ app.js                     page logic: countdown, validation, RSVP submit
├─ assets/favicon.svg
├─ google-apps-script/
│  └─ Code.gs                 paste into Google Apps Script; creates Sheet tabs + API
├─ tools/generate-qr.mjs      PNG/SVG QR code generator
├─ tests/check.mjs            static + mock-backend checks (npm test)
├─ tests/serve.mjs            tiny local preview server (npm run preview)
├─ package.json               dev dependency: qrcode
└─ README.md
```

Cloudflare/GitHub-hosted fonts are loaded from Google Fonts; if a guest's network
blocks them, the page falls back to Georgia / system sans-serif and still works.

---

## 9. Troubleshooting

| Symptom | Likely fix |
|---|---|
| "RSVP isn't connected yet" after pressing Send | `rsvp.endpoint` in `config.js` is empty or does not look like `https://script.google.com/macros/s/.../exec`. Paste the exact **Web app URL** from Apps Script and save. |
| "Thank you" appears, but no row in the Sheet | Re-check **Deploy → Manage deployments** access is **Anyone**; make sure you clicked **Deploy** on a **New version** after editing `Code.gs`; open **Executions** in Apps Script to see errors. Delete any duplicate test rows. |
| Guest sees "RSVP is closed" | Today's date is past `rsvp.deadlineISO` in `config.js`. Update the deadline and push; also update `DEADLINE_ISO` in `Code.gs` and redeploy. If you want no deadline, set both to `""` (empty). |
| Total attending doesn't change | Only rows in the **RSVPs** tab count. Check the guest's row exists and **Attending** is `Yes`, **Number Attending** is a number. Keep the Sheet tab names exactly `RSVPs`, `Summary`, and `Budget` (or update `RSVP_SHEET` etc. in `Code.gs` and redeploy). |
| Budget catering figures show `#REF!` or 0 | Keep tab names **Summary**, **Budget**, **RSVPs**. Set **B3** to your per-pax cost. Re-run `setup` if you accidentally deleted rows/columns in Summary or Budget. |
| A guest wants to change their RSVP | Ask them to submit again with the same name; the row updates. Or edit their row directly in the Sheet. Note the page does not let a guest *view* their previous response — it simply accepts an updated one. |
| GitHub Pages shows 404 | Wait 1–2 minutes after enabling Pages. Confirm **Settings → Pages** says branch `main`, folder `/ (root)`, and the repo is public. Visit `https://poji-dev.github.io/WeddingInvitation/` (capital `W` and `I`, trailing slash). |
| `git push` is rejected with 403 / permission denied | The signed-in GitHub account needs write access to `poji-dev/WeddingInvitation`. Sign in as `poji-dev` (or have the owner add `FauzanXDeveloper` under **Settings → Collaborators**). |
| QR code doesn't scan | Re-generate from the final live URL, print at a reasonable size (at least ~2.5 cm), keep the cream quiet zone around it, and test-scan with two phones. Use the SVG for print if possible. |
| Fonts look different for some guests | Fonts come from Google Fonts; fallback fonts are intentional. Nothing is broken. |

---

## 10. Optional extras you can ask for later

- Personalised invitation links with the guest's name pre-filled in the form
  (e.g. `?to=Ahmad`).
- RSVP export to Excel/CSV or a one-page printable guest list.
- Meal-choice dropdown, song request, or plus-one name fields.
- Email notification to you on each new RSVP (Apps Script can send via `MailApp`;
  free quota 100 recipients/day).
- A custom domain (optional, paid) — e.g. `example.com` — pointed at GitHub Pages.
