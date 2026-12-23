/* ============================================================================
   Static checks for the wedding invitation site.
   Run from the wedding-invitation folder:  npm test
   These checks do not call Google; they catch typos, broken links and
   mismatches between config.js and the Apps Script backend before deploying.
   ========================================================================== */

import { readFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
const warnings = [];
let passed = 0;

function check(name, condition, detail) {
  if (condition) {
    passed++;
  } else {
    failures.push(name + (detail ? ": " + detail : ""));
  }
}

function read(rel) {
  return readFileSync(path.join(root, rel), "utf8");
}

/* ---------------------------- files exist ---------------------------- */

for (const file of [
  "index.html",
  "styles.css",
  "config.js",
  "app.js",
  "assets/favicon.svg",
  "assets/share-preview.jpg",
  "WHATSAPP-MESSAGE.md",
  "google-apps-script/Code.gs",
  "tools/generate-qr.mjs",
  "tools/generate-share-preview.mjs",
]) {
  check("file exists: " + file, existsSync(path.join(root, file)));
}

const html = read("index.html");
const css = read("styles.css");
const configSrc = read("config.js");
const appSrc = read("app.js");
const gas = read("google-apps-script/Code.gs");

/* ------------------------- JavaScript syntax ------------------------- */

for (const [label, src] of [
  ["config.js", configSrc],
  ["app.js", appSrc],
  ["Code.gs", gas],
]) {
  try {
    new vm.Script(src, { filename: label });
    passed++;
  } catch (err) {
    failures.push("Syntax error in " + label + ": " + err.message);
  }
}

/* ----------------------------- config -------------------------------- */

const sandbox = { window: {} };
vm.runInNewContext(configSrc, sandbox, { filename: "config.js" });
const cfg = sandbox.window.WEDDING_CONFIG || {};
const couple = cfg.couple || {};
const wedding = cfg.wedding || {};
const rsvp = cfg.rsvp || {};
const copy = cfg.copy || {};

check("config.couple.groom is set", !!String(couple.groom || "").trim());
check("config.couple.bride is set", !!String(couple.bride || "").trim());
check("config.wedding.dateISO is a valid date", !isNaN(new Date(wedding.dateISO).getTime()));
check("config.wedding.venueName is set", !!String(wedding.venueName || "").trim());
check("config.wedding.venueAddress is set", !!String(wedding.venueAddress || "").trim());

const start = new Date(wedding.dateISO);
const end = new Date(wedding.endISO);
check("config.wedding.endISO is a valid date after start", !isNaN(end.getTime()) && end > start);

const maxPax = Number(rsvp.maxPax);
check("config.rsvp.maxPax is a whole number 1–20", Number.isInteger(maxPax) && maxPax >= 1 && maxPax <= 20);

const capacity = Number(rsvp.capacity);
check("config.rsvp.capacity is a whole number of at least 1", Number.isInteger(capacity) && capacity >= 1);

if (rsvp.deadlineISO) {
  const deadline = new Date(rsvp.deadlineISO);
  check("config.rsvp.deadlineISO is a valid date", !isNaN(deadline.getTime()));
  check("RSVP deadline is before the wedding date", deadline < start);
  check("RSVP deadline is 14 July 2027 (one month before the wedding)",
    rsvp.deadlineISO === "2027-07-14T23:59:59+08:00", rsvp.deadlineISO);
}

const endpoint = String(rsvp.endpoint || "").trim();
const endpointLooksReal = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint);
if (!endpointLooksReal) {
  warnings.push("rsvp.endpoint is still a placeholder — RSVPs will show \"RSVP isn't connected yet\" until you paste your Apps Script Web App URL.");
}

if (/\[|TODO/i.test(JSON.stringify(cfg))) {
  warnings.push("config.js still contains sample placeholders (search for TODO / [brackets]) — replace with real wedding details before sharing the link.");
}

/* --------------------- HTML / CSS / JS consistency -------------------- */

const htmlIds = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
const duplicateIds = htmlIds.filter((id, i) => htmlIds.indexOf(id) !== i);
check("no duplicate id attributes in index.html", duplicateIds.length === 0, duplicateIds.join(", "));

const jsIds = [...appSrc.matchAll(/\$\("([^"]+)"\)/g)].map((m) => m[1]);
const missingIds = [...new Set(jsIds)].filter((id) => !htmlIds.includes(id));
check("all element IDs used by app.js exist in index.html", missingIds.length === 0, missingIds.join(", "));

const assetRefs = [...html.matchAll(/\b(?:href|src)="([^"]+)"/g)]
  .map((m) => m[1])
  .filter((v) => !/^(https?:|#|mailto:|tel:|data:)/i.test(v));
for (const ref of assetRefs) {
  check("linked local file exists: " + ref, existsSync(path.join(root, ref)));
}

const openBraces = (css.match(/{/g) || []).length;
const closeBraces = (css.match(/}/g) || []).length;
check("styles.css has balanced braces", openBraces === closeBraces, `${openBraces} { vs ${closeBraces} }`);

check("page has viewport meta (mobile friendly)", /name="viewport"/.test(html));
check("page has a skip link", /class="skip-link"/.test(html));
check("page ships an inline SVG favicon", existsSync(path.join(root, "assets/favicon.svg")));
check("no external JavaScript dependencies on the page", !/<script[^>]+src="https?:/.test(html));

/* ------------------- share preview / link cards (WhatsApp) -------------- */

const LIVE_URL = "https://poji-dev.github.io/WeddingInvitation/";

function metaContent(attr, key) {
  const m = html.match(new RegExp(`<meta\\s+${attr}="${key}"\\s+content="([^"]*)"`));
  return m ? m[1] : "";
}

const ogTitle = metaContent("property", "og:title");
const ogImage = metaContent("property", "og:image");
const ogImageSecure = metaContent("property", "og:image:secure_url");
const twitterImage = metaContent("name", "twitter:image");

check("og:title contains both names", ogTitle.includes(String(couple.groom)) && ogTitle.includes(String(couple.bride)), ogTitle);
check("og:url points to the live invitation", metaContent("property", "og:url") === LIVE_URL);
check("canonical link points to the live invitation", new RegExp(`<link\\s+rel="canonical"\\s+href="${LIVE_URL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`).test(html));
check("og:image is the absolute live share-preview URL",
  ogImage.startsWith(LIVE_URL + "assets/share-preview.jpg"), ogImage);
check("og:image:secure_url and twitter:image use the same preview image", ogImageSecure === ogImage && twitterImage === ogImage);
check("og:image declares type, width and height",
  metaContent("property", "og:image:type") === "image/jpeg" &&
  metaContent("property", "og:image:width") === "1200" &&
  metaContent("property", "og:image:height") === "630");
check("twitter card uses the large image layout", metaContent("name", "twitter:card") === "summary_large_image");
check("og:image cache-buster version is present", /[?&]v=[a-f0-9]{8}/.test(ogImage), ogImage);

const previewPath = path.join(root, "assets/share-preview.jpg");
if (existsSync(previewPath)) {
  const previewStat = statSync(previewPath);
  check("share-preview.jpg is a reasonable size (5 KB – 300 KB WhatsApp guideline)",
    previewStat.size >= 5 * 1024 && previewStat.size <= 300 * 1024, `${previewStat.size} bytes`);
  const previewHex = readFileSync(previewPath).subarray(0, 3).toString("hex");
  check("share-preview.jpg is a real JPEG", previewHex === "ffd8ff", previewHex);
}

/* --------------------------- map section ------------------------------- */

check("page has a pinned Google Map iframe (id=mapEmbed)", /<iframe[^>]+id="mapEmbed"/.test(html));
check("page has Google Maps, Waze and Apple Maps buttons",
  /id="mapLink"/.test(html) && /id="wazeLink"/.test(html) && /id="appleMapLink"/.test(html));
check("app.js builds a keyless Google Maps embed URL",
  /https:\/\/www\.google\.com\/maps\?q=/.test(appSrc) && /output=embed/.test(appSrc));
check("app.js builds Google Maps search, Waze and Apple Maps links",
  /https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/.test(appSrc) &&
  /https:\/\/www\.waze\.com\/ul\?q=/.test(appSrc) &&
  /https:\/\/maps\.apple\.com\/\?q=/.test(appSrc));
check("styles.css styles the embedded map and pending placeholder",
  /\.map-card__frame\s*\{/.test(css) && /\.map-pending\s*\{/.test(css));
check("the venue address is not displayed as page text (map only)",
  !/id="venueAddress"/.test(html) && !/setText\("venueAddress"/.test(appSrc) &&
  !/map-card__caption/.test(html));
check("page also has a map pending placeholder when the venue is not set",
  /id="mapPending"/.test(html) && /Venue map coming soon/.test(html));

/* ----------------------------- RSVP email -------------------------------- */

check("RSVP form has a required email field",
  /<input[^>]+id="guestEmail"[^>]+type="email"[^>]+required/.test(html) &&
  /<label[^>]+for="guestEmail"/.test(html));
check("app.js validates and sends the email, and checks duplicates via JSONP",
  /id="guestEmail"/.test(html) && /requestEmailStatus/.test(appSrc) &&
  /action=" \+ encodeURIComponent\(action\)/.test(appSrc) &&
  /params\.set\("email", email\)/.test(appSrc) &&
  /already reserved/.test(appSrc));
check("app.js includes the change-response edit flag",
  /params\.set\("edit", editingSubmission \? "1" : "0"\)/.test(appSrc));
check("Code.gs defines email helpers and duplicate check",
  /action === "checkEmail"/.test(gas) && /email_exists/.test(gas) &&
  /invalid_email/.test(gas) && /COL_EMAIL_KEY/.test(gas));

/* ------------------ config.js <-> Code.gs consistency ----------------- */

const gasMaxPax = gas.match(/MAX_PAX:\s*(\d+)/);
check("Code.gs MAX_PAX matches config.js rsvp.maxPax",
  !!gasMaxPax && Number(gasMaxPax[1]) === maxPax,
  gasMaxPax ? `Code.gs=${gasMaxPax[1]}, config.js=${maxPax}` : "MAX_PAX not found in Code.gs");

const gasDeadline = gas.match(/DEADLINE_ISO:\s*"([^"]*)"/);
check("Code.gs DEADLINE_ISO matches config.js rsvp.deadlineISO",
  !!gasDeadline && gasDeadline[1] === String(rsvp.deadlineISO || ""),
  gasDeadline ? `Code.gs=${gasDeadline[1]}, config.js=${rsvp.deadlineISO}` : "DEADLINE_ISO not found in Code.gs");

const gasCapacity = gas.match(/CAPACITY:\s*(\d+)/);
check("Code.gs CAPACITY matches config.js rsvp.capacity",
  !!gasCapacity && Number(gasCapacity[1]) === capacity,
  gasCapacity ? `Code.gs=${gasCapacity[1]}, config.js=${capacity}` : "CAPACITY not found in Code.gs");

for (const fn of ["setup", "doGet", "doPost", "ensureRsvpSheet_", "styleHeaderRow_", "buildSummarySheet_", "buildBudgetSheet_", "cleanEmail_", "isValidEmail_", "emailExists_", "jsonOrJsonp_", "json_"]) {
  check("Code.gs defines " + fn, new RegExp("function\\s+" + fn + "\\s*\\(").test(gas));
}
check("Code.gs has the hidden honeypot check", /website/.test(gas) && /Honeypot/.test(gas));
check("Code.gs has the duplicate-name update path", /targetRow/.test(gas) && /Name Key/.test(gas));
check("Code.gs never exposes guest data from doGet", !/getRange|getValues/.test(gas.slice(gas.indexOf("function doGet"), gas.indexOf("function doPost"))));

/* --------------------------- Code.gs logic --------------------------- */
/* Exercise validation and sheet writes with small in-memory mocks.        */

function makeGasSandbox() {
  const sheetState = {
    headers: [],
    rows: [],
    hiddenColumns: [],
    formats: [],
    lastRow: 0,
    existingSheet: null,
    createdSheets: [],
    props: {},
  };

  class Range {
    constructor(sheet, row, col, numRows = 1, numCols = 1) {
      Object.assign(this, { sheet, row, col, numRows, numCols });
    }
    setValues(values) {
      for (let r = 0; r < values.length; r++) {
        const rowIdx = this.row + r;
        while (this.sheet.data.length < rowIdx) this.sheet.data.push([]);
        for (let c = 0; c < values[r].length; c++) {
          this.sheet.data[rowIdx - 1][this.col - 1 + c] = values[r][c];
        }
      }
      return this;
    }
    getValues() {
      const out = [];
      for (let r = 0; r < this.numRows; r++) {
        const row = this.sheet.data[this.row - 1 + r] || [];
        const slice = [];
        for (let c = 0; c < this.numCols; c++) slice.push(row[this.col - 1 + c]);
        out.push(slice);
      }
      return out;
    }
    setValue(v) { return this.setValues([[v]]); }
    setFormula(f) { return this.setValues([[f]]); }
    setFontWeight() { return this; }
    setFontColor() { return this; }
    setFontSize() { return this; }
    setFontFamily() { return this; }
    setFontStyle() { return this; }
    setBackground() { return this; }
    setNumberFormat(f) { this.sheet.formats.push(f); return this; }
    setVerticalAlignment() { return this; }
    setHorizontalAlignment() { return this; }
    setWrap() { return this; }
    merge() { return this; }
  }

  class Sheet {
    constructor(name) {
      this.name = name;
      this.data = [];
      this.formats = [];
    }
    getLastRow() {
      let last = 0;
      this.data.forEach((row, i) => {
        if (row && row.some((v) => v !== undefined && v !== null && v !== "")) last = i + 1;
      });
      return last;
    }
    getRange(...args) {
      if (typeof args[0] === "string") {
        const parsed = parseA1(args[0]);
        if (parsed) return new Range(this, parsed.row, parsed.col, parsed.rows, parsed.cols);
        return new Range(this, 1, 1, 1, 1);
      }
      return new Range(this, args[0], args[1] || 1, args[2] || 1, args[3] || 1);
    }
    appendRow(row) { this.data.push(row.slice()); }
    clear() { this.data = []; }
    setColumnWidth() { return this; }
    setRowHeight() { return this; }
    setFrozenRows() { return this; }
    hideColumns() { return this; }
    setActiveSheet() { return this; }
  }

  function parseA1(a1) {
    const m = a1.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/);
    if (!m) return null;
    const col = (letters) => [...letters].reduce((acc, ch) => acc * 26 + ch.charCodeAt(0) - 64, 0);
    const c1 = col(m[1]);
    const r1 = Number(m[2]);
    const c2 = m[3] ? col(m[3]) : c1;
    const r2 = m[4] ? Number(m[4]) : r1;
    return { row: Math.min(r1, r2), col: Math.min(c1, c2), rows: Math.abs(r2 - r1) + 1, cols: Math.abs(c2 - c1) + 1 };
  }

  const sheets = [];

  function makeSpreadsheet() {
    return {
      setSpreadsheetTimeZone() { return this; },
      getSheetByName(name) { return sheets.find((s) => s.name === name) || null; },
      insertSheet(name) {
        const s = new Sheet(name);
        sheets.push(s);
        sheetState.createdSheets.push(name);
        return s;
      },
      getSheets() { return sheets; },
      setActiveSheet() { return this; },
    };
  }

  const ss = makeSpreadsheet();
  const script = gas.replace(/^function\s+/gm, "globalThis.__x = 1; function ");

  const context = {
    console: { log() {}, error() {} },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss,
      openById: () => ss,
      flush() {},
    },
    ContentService: {
      MimeType: { JSON: "application/json", JAVASCRIPT: "application/javascript" },
      createTextOutput(text) {
        return { text, mime: "", setMimeType(m) { this.mime = m; return this; } };
      },
    },
    LockService: {
      getScriptLock() {
        return { waitLock() {}, releaseLock() {} };
      },
    },
    __state: sheetState,
  };
  context.globalThis = context;
  vm.runInNewContext(gas, context, { filename: "Code.gs" });
  // Keep logic tests independent of today's date; deadline is tested separately.
  context.CONFIG.DEADLINE_ISO = "2099-12-31T23:59:59+08:00";
  return { gas: context, state: sheetState, ss, sheets };
}

const mock = makeGasSandbox();

try {
  mock.gas.setup();
  passed++;
  const rsvpSheet = mock.sheets.find((s) => s.name === "RSVPs");
  const summarySheet = mock.sheets.find((s) => s.name === "Summary");
  const budgetSheet = mock.sheets.find((s) => s.name === "Budget");
  check("setup creates RSVPs sheet with headers (including email columns)",
    !!rsvpSheet && rsvpSheet.data[0][0] === "Timestamp" && rsvpSheet.data[0][5] === "Name Key" &&
    rsvpSheet.data[0][6] === "Email" && rsvpSheet.data[0][7] === "Email Key");
  check("setup creates Summary and Budget sheets", !!summarySheet && !!budgetSheet);
  const summaryText = JSON.stringify(summarySheet ? summarySheet.data : []);
  const budgetText = JSON.stringify(budgetSheet ? budgetSheet.data : []);
  check("Summary formulas count responses and sum attendees",
    summaryText.includes("COUNTA('RSVPs'!B2:B)") && summaryText.includes("SUM('RSVPs'!D2:D)"));
  check("Summary has the 10% buffer seats formula at B8 and suggested seats at B9",
    summarySheet.data[7][1] === "=ROUNDUP(B7*0.1,0)" && summarySheet.data[8][1] === "=B7+B8");
  check("Summary shows capacity at B10 and remaining seats formula at B11",
    summarySheet.data[9][0] === "Capacity (max attendees)" && summarySheet.data[9][1] === capacity &&
    summarySheet.data[10][1] === "=MAX(0,B10-B7)");
  check("Budget guest meals formula references Summary total attending and per-pax cost",
    budgetText.includes("'Summary'!$B$7*$B$3"));
  check("Budget reserve meals formula references Summary buffer seats and per-pax cost",
    budgetText.includes("'Summary'!$B$8*$B$3"));
  check("Budget totals sum the item rows",
    budgetText.includes("SUM(D7:D18)") && budgetText.includes("SUM(E7:E18)"));
  check("Budget total row has estimated minus paid balance",
    budgetSheet.data[18][5] === "=D19-E19");

  const health = JSON.parse(mock.gas.doGet().text);
  check("doGet returns only a health check", health.ok === true && health.service === "wedding-rsvp" && !("rows" in health));

  const capJson = JSON.parse(mock.gas.doGet({ parameter: { action: "capacity" } }).text);
  check("doGet capacity reports full=false, capacity and remaining before any RSVPs",
    capJson.ok === true && capJson.full === false && capJson.capacity === capacity &&
    capJson.remaining === capacity && !("rows" in capJson));

  const jsonp = mock.gas.doGet({ parameter: { action: "capacity", callback: "myCallback" } });
  check("doGet capacity supports JSONP with a valid callback",
    /^myCallback\(\{.*\}\);$/.test(jsonp.text) && jsonp.mime === "application/javascript" && jsonp.text.includes('"full":false'));

  const badCb = mock.gas.doGet({ parameter: { action: "capacity", callback: "alert(1)//" } });
  check("invalid JSONP callback falls back to plain JSON (no injection)",
    badCb.text.startsWith("{") && !badCb.text.includes("alert"));

  const checkBefore = JSON.parse(mock.gas.doGet({ parameter: { action: "checkEmail", email: "nobody@example.com" } }).text);
  check("doGet checkEmail reports unreserved email as exists=false",
    checkBefore.ok === true && checkBefore.exists === false);
  const checkInvalid = JSON.parse(mock.gas.doGet({ parameter: { action: "checkEmail", email: "not-an-email" } }).text);
  check("doGet checkEmail rejects invalid emails without exposing data",
    checkInvalid.ok === false && checkInvalid.error === "invalid_email" && checkInvalid.exists === false);
  const checkJsonp = mock.gas.doGet({ parameter: { action: "checkEmail", email: "Nobody@Example.com", callback: "emailCb" } });
  check("doGet checkEmail supports JSONP with a valid callback",
    /^emailCb\(\{.*\}\);$/.test(checkJsonp.text) && checkJsonp.mime === "application/javascript" &&
    checkJsonp.text.includes('"exists":false'));

  function post(params) {
    return JSON.parse(mock.gas.doPost({ parameter: params }).text);
  }

  let res = post({ name: "  Siti   Aminah  ", email: "  Siti@Example.COM ", attending: "Yes", pax: "3", message: "Can't wait!", website: "" });
  check("valid RSVP is accepted", res.ok === true && res.pax === 3 && res.updated === false);
  const afterAdd = rsvpSheet.getLastRow();
  check("RSVP row is appended with normalised name, email and values",
    afterAdd >= 2 && rsvpSheet.data[1][1] === "Siti Aminah" && rsvpSheet.data[1][2] === "Yes" &&
    rsvpSheet.data[1][3] === 3 && rsvpSheet.data[1][5] === "siti aminah" &&
    rsvpSheet.data[1][6] === "siti@example.com" && rsvpSheet.data[1][7] === "siti@example.com");

  const checkAfter = mock.gas.doGet({ parameter: { action: "checkEmail", email: "SITI@example.com", callback: "cb2" } });
  check("doGet checkEmail finds an existing email (case-insensitive)",
    /^cb2\(\{.*"exists":true.*\}\);$/.test(checkAfter.text));

  res = post({ name: "Other Guest", email: "siti@example.com", attending: "Yes", pax: "2", message: "", website: "" });
  check("duplicate email with a different name is rejected",
    res.ok === false && res.error === "email_exists" && rsvpSheet.getLastRow() === 2);

  res = post({ name: "siti aminah", email: "siti@example.com", attending: "Yes", pax: "2", message: "Changed plans", website: "" });
  check("duplicate email without the change-response flag is rejected",
    res.ok === false && res.error === "email_exists" && rsvpSheet.data[1][3] === 3);

  res = post({ name: "siti aminah", email: "siti@example.com", attending: "Yes", pax: "2", message: "Changed plans", edit: "1", website: "" });
  check("same guest can update their own row via Change my response",
    res.ok === true && res.updated === true && rsvpSheet.data.length === 1 + 1 && rsvpSheet.data[1][3] === 2 &&
    rsvpSheet.data[1][6] === "siti@example.com");

  res = post({ name: "Budi", email: "budi@example.com", attending: "No", pax: "99", message: "", website: "" });
  check("decline is stored with 0 attending", res.ok === true && rsvpSheet.getLastRow() === 3 && rsvpSheet.data[2][2] === "No" && rsvpSheet.data[2][3] === 0);

  res = post({ name: "Bot", email: "bot@example.com", attending: "Yes", pax: "2", message: "", website: "http://spam.example" });
  check("honeypot submissions are silently dropped", res.ok === true && rsvpSheet.getLastRow() === 3);

  res = post({ name: "   ", email: "noname@example.com", attending: "Yes", pax: "2", message: "", website: "" });
  check("blank name is rejected", res.ok === false && res.error === "invalid_name");

  res = post({ name: "No Email", attending: "Yes", pax: "2", message: "", website: "" });
  check("missing email is rejected", res.ok === false && res.error === "invalid_email");

  res = post({ name: "Bad Email", email: "not-an-email", attending: "Yes", pax: "2", message: "", website: "" });
  check("invalid email is rejected", res.ok === false && res.error === "invalid_email");

  res = post({ name: "Ali", email: "ali@example.com", attending: "Yes", pax: "0", message: "", website: "" });
  check("pax below 1 is rejected", res.ok === false && res.error === "invalid_pax");

  res = post({ name: "Ali", email: "ali@example.com", attending: "Yes", pax: String(maxPax + 1), message: "", website: "" });
  check("pax above MAX_PAX is rejected", res.ok === false && res.error === "invalid_pax");

  res = post({ name: "Ali", email: "ali@example.com", attending: "Yes", pax: "2abc", message: "", website: "" });
  check("non-numeric pax is rejected", res.ok === false && res.error === "invalid_pax");

  res = post({ name: "Ali", email: "ali@example.com", attending: "Maybe", pax: "1", message: "", website: "" });
  check("invalid attending value is rejected", res.ok === false && res.error === "invalid_attending");

  res = post({ name: "Ali", email: "ali@example.com", attending: "Yes", pax: "2", message: "x".repeat(900), website: "" });
  check("over-long message is truncated to 500 chars", res.ok === true && rsvpSheet.data.at(-1)[4].length === 500);

  // Deadline must be enforced server-side too (not just hidden by the page).
  var savedDeadline = mock.gas.CONFIG.DEADLINE_ISO;
  mock.gas.CONFIG.DEADLINE_ISO = "2020-01-01T00:00:00+08:00";
  res = post({ name: "Late Guest", email: "late@example.com", attending: "Yes", pax: "1", message: "", website: "" });
  check("submissions after the deadline are rejected", res.ok === false && res.error === "closed");
  mock.gas.CONFIG.DEADLINE_ISO = savedDeadline;
} catch (err) {
  failures.push("Code.gs mock run failed: " + err.stack);
}

/* ------------------------ old sheet migration ------------------------ */

try {
  const oldMock = makeGasSandbox();
  const oldSheet = oldMock.ss.insertSheet("RSVPs");
  oldSheet.data.push(["Timestamp", "Name", "Attending", "Number Attending", "Message", "Name Key"]);
  oldSheet.data.push([new Date(), "Old Guest", "Yes", 2, "Existing response", "old guest"]);
  oldMock.gas.setup();
  const migratedHeaders = oldSheet.data[0];
  check("older 6-column RSVPs sheet gets Email/Email Key headers added",
    migratedHeaders[0] === "Timestamp" && migratedHeaders[5] === "Name Key" &&
    migratedHeaders[6] === "Email" && migratedHeaders[7] === "Email Key");
  check("older rows and existing Summary references are preserved",
    oldSheet.data[1][1] === "Old Guest" && oldSheet.data[1][3] === 2 &&
    JSON.stringify(oldMock.sheets.find((s) => s.name === "Summary").data).includes("'RSVPs'!C2:C"));
  const migratedPost = JSON.parse(oldMock.gas.doPost({
    parameter: { name: "New Guest", email: "new@example.com", attending: "Yes", pax: 1, message: "", website: "" },
  }).text);
  check("new email RSVP works on a migrated old sheet",
    migratedPost.ok === true && oldSheet.data[2][6] === "new@example.com" && oldSheet.data[2][7] === "new@example.com");
} catch (err) {
  failures.push("Migration mock run failed: " + err.stack);
}

/* --------------------------- capacity limit --------------------------- */

try {
  const capMock = makeGasSandbox();
  capMock.gas.setup();
  capMock.gas.CONFIG.CAPACITY = 5;
  capMock.gas.CONFIG.DEADLINE_ISO = "2099-12-31T23:59:59+08:00";
  const capSheet = capMock.sheets.find((s) => s.name === "RSVPs");
  const capPost = (params) => JSON.parse(capMock.gas.doPost({ parameter: params }).text);

  let cres = capPost({ name: "Guest A", email: "a@example.com", attending: "Yes", pax: "4", message: "", website: "" });
  check("capacity: first guest accepted", cres.ok === true);
  cres = capPost({ name: "Guest B", email: "b@example.com", attending: "Yes", pax: "1", message: "", website: "" });
  check("capacity: reaching the limit exactly is allowed", cres.ok === true);

  const fullInfo = JSON.parse(capMock.gas.doGet({ parameter: { action: "capacity" } }).text);
  check("capacity: status reports full=true and remaining=0 at the limit",
    fullInfo.full === true && fullInfo.capacity === 5 && fullInfo.remaining === 0);

  cres = capPost({ name: "Guest C", email: "c@example.com", attending: "Yes", pax: "1", message: "", website: "" });
  check("capacity: new attendee over the limit is rejected",
    cres.ok === false && cres.error === "full" && capSheet.getLastRow() === 3);

  cres = capPost({ name: "Guest A", email: "a@example.com", attending: "Yes", pax: "5", message: "", edit: "1", website: "" });
  check("capacity: increasing own pax beyond the limit is rejected",
    cres.ok === false && cres.error === "full" && capSheet.data[1][3] === 4);

  cres = capPost({ name: "Guest C", email: "c@example.com", attending: "No", pax: "1", message: "", website: "" });
  check("capacity: declines are still accepted when full",
    cres.ok === true && capSheet.getLastRow() === 4 && capSheet.data[3][3] === 0);

  cres = capPost({ name: "Guest A", email: "a@example.com", attending: "Yes", pax: "3", message: "", edit: "1", website: "" });
  check("capacity: reducing pax of an attending guest is allowed",
    cres.ok === true && cres.updated === true && capSheet.data[1][3] === 3);

  const afterFree = JSON.parse(capMock.gas.doGet({ parameter: { action: "capacity" } }).text);
  check("capacity: status is no longer full after seats are freed (remaining=1)",
    afterFree.full === false && afterFree.remaining === 1 && capSheet.getLastRow() === 4);

  cres = capPost({ name: "Guest D", email: "d@example.com", attending: "Yes", pax: "1", message: "", website: "" });
  check("capacity: freed seat can be taken by another guest", cres.ok === true);

  cres = capPost({ name: "Guest E", email: "e@example.com", attending: "Yes", pax: "1", message: "", website: "" });
  check("capacity: no further attendee is accepted after the seat is refilled",
    cres.ok === false && cres.error === "full");

  cres = capPost({ name: "Guest C", email: "c@example.com", attending: "Yes", pax: "1", message: "", edit: "1", website: "" });
  check("capacity: a declined guest cannot switch to Yes when full",
    cres.ok === false && cres.error === "full");

  cres = capPost({ name: "Guest D Again", email: "D@Example.com", attending: "Yes", pax: "1", message: "", website: "" });
  check("email uniqueness: existing email cannot be reused under another name",
    cres.ok === false && cres.error === "email_exists");
} catch (err) {
  failures.push("Capacity mock run failed: " + err.stack);
}

/* -------------------------------- report ------------------------------ */

console.log(`Passed: ${passed}   Failed: ${failures.length}   Warnings: ${warnings.length}`);
if (warnings.length) {
  console.log("\nWarnings (expected while still using sample details):");
  warnings.forEach((w) => console.log("  - " + w));
}
if (failures.length) {
  console.error("\nFAILURES:");
  failures.forEach((f) => console.error("  ✗ " + f));
  process.exit(1);
}
console.log("\nAll checks passed.");
