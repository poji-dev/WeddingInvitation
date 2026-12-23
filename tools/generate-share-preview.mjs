#!/usr/bin/env node
/* ============================================================================
   Generate the WhatsApp / social link-preview image and sync the static
   Open Graph tags in index.html with config.js.

   Usage (from the wedding-invitation folder):
     npm run share
     npm run share -- "https://poji-dev.github.io/WeddingInvitation/"

   What it does:
   1. Reads the names, date, venue and hashtag from config.js.
   2. Builds assets/share-preview.jpg (1200 x 630, below 300 KB) with the
      couple's names, wedding date, location and a scannable QR code.
   3. Rewrites the static <title>, description, Open Graph and Twitter tags in
      index.html so WhatsApp / Telegram / Facebook show the right preview even
      before JavaScript runs.

   Requirements: Node.js and Google Chrome (or Chromium) installed. Run it
   again whenever you change the couple names, date, venue or hashtag.
   ========================================================================== */

import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";
import { chromium } from "playwright-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const siteUrl = (process.argv[2] || "https://poji-dev.github.io/WeddingInvitation/").replace(/\/?$/, "/");
const outRel = "assets/share-preview.jpg";
const outPath = path.join(root, outRel);

function read(file) {
  return readFileSync(path.join(root, file), "utf8");
}

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function clean(value) {
  return String(value == null ? "" : value).replace(/\s+/g, " ").trim();
}

function isPlaceholder(value) {
  return /\[[^\]]*\]|TODO|PASTE_YOUR|sample placeholder/i.test(String(value || ""));
}

// Load config.js in a tiny sandbox (it only assigns window.WEDDING_CONFIG).
const sandbox = { window: {} };
vm.runInNewContext(read("config.js"), sandbox, { filename: "config.js" });
const cfg = sandbox.window.WEDDING_CONFIG || {};
const couple = cfg.couple || {};
const wedding = cfg.wedding || {};
const copy = cfg.copy || {};

const groom = clean(couple.groom);
const bride = clean(couple.bride);
const fullNames = [groom, bride].filter(Boolean).join(" & ");
if (!fullNames) {
  console.error("config.js is missing couple.groom / couple.bride.");
  process.exit(1);
}

const tz = wedding.timeZone || "Asia/Kuala_Lumpur";
const start = wedding.dateISO ? new Date(wedding.dateISO) : null;
const dateLine = start && !isNaN(start.getTime())
  ? new Intl.DateTimeFormat("en-MY", {
      weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: tz,
    }).format(start)
  : "";

const venueName = clean(wedding.venueName);
const venueAddress = clean(wedding.venueAddress);
const venueIsReal = !!venueName && !isPlaceholder(venueName);
const addressIsReal = !!venueAddress && !isPlaceholder(venueAddress);
const locationLine = clean(wedding.locationShort) ||
  (venueIsReal ? venueName : "") ||
  (addressIsReal ? venueAddress : "") ||
  "Malaysia";

const hashtag = clean(couple.hashtag);
const nameLen = fullNames.length;
const nameSize = nameLen <= 15 ? 102 : nameLen <= 20 ? 88 : nameLen <= 26 ? 76 : 64;

const qrDataUrl = await QRCode.toDataURL(siteUrl, {
  errorCorrectionLevel: "H",
  margin: 1,
  width: 480,
  color: { dark: "#1f3d2f", light: "#fffdf8" },
});

const sprigSvg = `
<svg class="sprig SPRIG_POS" viewBox="0 0 160 240" fill="none" aria-hidden="true">
  <path d="M12 232 C 48 186, 70 128, 92 62 C 98 44, 108 28, 122 10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M53 172 C 30 168, 18 150, 16 128 C 38 132, 54 148, 53 172 Z" fill="currentColor" opacity=".5"/>
  <path d="M68 133 C 92 128, 108 112, 112 90 C 88 94, 70 110, 68 133 Z" fill="currentColor" opacity=".4"/>
  <path d="M76 106 C 56 100, 46 85, 44 66 C 64 71, 77 86, 76 106 Z" fill="currentColor" opacity=".45"/>
  <path d="M94 68 C 114 62, 126 48, 128 30 C 110 36, 96 49, 94 68 Z" fill="currentColor" opacity=".38"/>
  <path d="M90 52 C 72 47, 64 34, 63 18 C 80 23, 90 36, 90 52 Z" fill="currentColor" opacity=".4"/>
  <circle cx="122" cy="10" r="3" fill="currentColor"/>
</svg>`;

const cardHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,400;1,500&family=Jost:wght@400;500&display=swap" rel="stylesheet">
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
  body {
    position: relative;
    font-family: "Jost", "Segoe UI", Helvetica, Arial, sans-serif;
    color: #2c2a24;
    background:
      radial-gradient(circle at 50% 0%, rgba(214, 187, 132, 0.34), transparent 48%),
      radial-gradient(circle at 8% 92%, rgba(31, 61, 47, 0.08), transparent 42%),
      #f7f1e5;
  }
  .frame { position: absolute; inset: 24px; border: 1px solid rgba(182, 144, 79, 0.68); border-radius: 30px; }
  .frame::before { content: ""; position: absolute; inset: 8px; border: 1px solid rgba(182, 144, 79, 0.30); border-radius: 23px; }
  .sprig { position: absolute; width: 128px; height: auto; color: #b6904f; opacity: 0.42; }
  .sprig--tl { top: 40px; left: 42px; }
  .sprig--br { right: 42px; bottom: 40px; transform: rotate(180deg); }
  .card { position: relative; height: 100%; display: flex; align-items: center; justify-content: space-between; gap: 42px; padding: 64px 80px 62px 104px; }
  .left { flex: 1 1 auto; min-width: 0; }
  .eyebrow { margin: 0 0 18px; font-size: 17px; font-weight: 500; letter-spacing: 0.34em; text-transform: uppercase; color: #8a6a30; }
  .names { margin: 0 0 20px; font-family: "Cormorant Garamond", Georgia, "Times New Roman", serif; font-weight: 500; font-size: ${nameSize}px; line-height: 1; letter-spacing: 0.005em; color: #1f3d2f; white-space: nowrap; }
  .names .amp { padding: 0 0.06em; font-size: 0.72em; font-style: italic; font-weight: 400; color: #b6904f; }
  .divider { width: 270px; margin: 0 0 20px; color: #b6904f; }
  .divider svg { display: block; width: 100%; height: auto; }
  .date { margin: 0 0 16px; font-family: "Cormorant Garamond", Georgia, "Times New Roman", serif; font-weight: 600; font-size: 38px; line-height: 1.15; color: #1f3d2f; }
  .location { display: flex; align-items: center; gap: 10px; max-width: 670px; margin: 0 0 26px; font-size: 20px; font-weight: 500; letter-spacing: 0.08em; text-transform: uppercase; color: #625d51; }
  .location svg { flex: none; width: 22px; height: 22px; color: #b6904f; }
  .location span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hashtag { margin: 0; font-size: 15px; font-weight: 500; letter-spacing: 0.22em; text-transform: uppercase; color: #8a6a30; }
  .qr { flex: 0 0 272px; text-align: center; }
  .qr__card { padding: 14px; background: #fffdf8; border: 1px solid rgba(182, 144, 79, 0.65); border-radius: 26px; box-shadow: 0 26px 42px -30px rgba(31, 61, 47, 0.45); }
  .qr__card img { display: block; width: 236px; height: 236px; }
  .qr__label { margin: 18px 0 4px; font-size: 14px; font-weight: 500; letter-spacing: 0.17em; text-transform: uppercase; color: #1f3d2f; }
  .qr__url { margin: 0; font-size: 12px; letter-spacing: 0.04em; color: #625d51; }
</style>
</head>
<body>
  <div class="frame"></div>
  ${sprigSvg.replace("SPRIG_POS", "sprig--tl")}
  ${sprigSvg.replace("SPRIG_POS", "sprig--br")}
  <main class="card">
    <section class="left">
      <p class="eyebrow">We are getting married</p>
      <h1 class="names">${escapeHtml(groom)} <span class="amp">&amp;</span> ${escapeHtml(bride)}</h1>
      <div class="divider" aria-hidden="true">
        <svg viewBox="0 0 220 24" fill="none">
          <path d="M2 12 H88" stroke="currentColor" stroke-width="1"/>
          <path d="M132 12 H218" stroke="currentColor" stroke-width="1"/>
          <path d="M110 3 L119 12 L110 21 L101 12 Z" stroke="currentColor" stroke-width="1"/>
          <circle cx="110" cy="12" r="2.2" fill="currentColor"/>
        </svg>
      </div>
      ${dateLine ? `<p class="date">${escapeHtml(dateLine)}</p>` : ""}
      <p class="location">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Z" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="10" r="2.5" stroke="currentColor" stroke-width="1.6"/></svg>
        <span>${escapeHtml(locationLine)}</span>
      </p>
      ${hashtag ? `<p class="hashtag">${escapeHtml(hashtag)}</p>` : ""}
    </section>
    <aside class="qr">
      <div class="qr__card"><img src="${qrDataUrl}" alt="QR code to open the wedding invitation"></div>
      <p class="qr__label">Scan to open invitation</p>
      <p class="qr__url">${escapeHtml(siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</p>
    </aside>
  </main>
</body>
</html>`;

function findBrowserOptions() {
  const envPath = process.env.CHROME_PATH;
  const candidates = [
    envPath,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Google\\Chrome\\Application\\chrome.exe") : "",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  const found = candidates.find((p) => existsSync(p));
  return { channel: found ? undefined : "chrome", executablePath: found };
}

const launchOptions = findBrowserOptions();
const browser = await chromium.launch({ headless: true, ...launchOptions });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(cardHtml, { waitUntil: "load" });
  try {
    await page.evaluate(() => document.fonts.ready);
  } catch (err) { /* fall back to system fonts */ }
  await page.waitForTimeout(250);
  // Make sure the names never spill outside the frame if a name is very long.
  const overflow = await page.evaluate(() => {
    const el = document.querySelector(".names");
    const left = document.querySelector(".left");
    if (!el || !left) return false;
    return el.getBoundingClientRect().width > left.getBoundingClientRect().width + 1;
  });
  if (overflow) {
    await page.addStyleTag({ content: `.names { font-size: ${Math.round(nameSize * 0.85)}px !important; }` });
    await page.waitForTimeout(100);
  }
  mkdirSync(path.dirname(outPath), { recursive: true });
  await page.screenshot({ path: outPath, type: "jpeg", quality: 86 });
} finally {
  await browser.close();
}

const imageBytes = readFileSync(outPath);
const version = createHash("sha1").update(imageBytes).digest("hex").slice(0, 8);
const imageUrl = new URL(`${outRel}?v=${version}`, siteUrl).href;

/* ------------------------- sync static meta tags ------------------------- */

const shareTitle = `${fullNames} — Wedding Invitation`;
const shareDesc =
  `Join us for the wedding of ${fullNames}` +
  (dateLine ? ` on ${dateLine}` : "") +
  (venueIsReal ? ` at ${venueName}` : "") +
  `. Open our invitation for details, map and RSVP.`;

const escAttr = (v) => escapeHtml(v);
let htmlSrc = read("index.html");

htmlSrc = htmlSrc.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(shareTitle)}</title>`);

const metaUpdates = {
  description: shareDesc,
  "og:title": shareTitle,
  "og:description": shareDesc,
  "og:url": siteUrl,
  "og:image": imageUrl,
  "og:image:secure_url": imageUrl,
  "og:image:alt": `Wedding invitation of ${fullNames}${dateLine ? ` — ${dateLine}` : ""}`,
  "og:site_name": shareTitle,
  "twitter:title": shareTitle,
  "twitter:description": shareDesc,
  "twitter:image": imageUrl,
};

let metaCount = 0;
htmlSrc = htmlSrc.replace(/<meta\s+(name|property)="([^"]+)"\s+content="[^"]*"\s*\/?>/g, (tag, attr, key) => {
  if (!(key in metaUpdates)) return tag;
  metaCount++;
  return `<meta ${attr}="${key}" content="${escAttr(metaUpdates[key])}">`;
});
htmlSrc = htmlSrc.replace(
  /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/,
  `<link rel="canonical" href="${escAttr(siteUrl)}">`
);
writeFileSync(path.join(root, "index.html"), htmlSrc, "utf8");

const kb = (statSync(outPath).size / 1024).toFixed(1);
console.log(`Share preview created: ${outRel} (${kb} KB, 1200 x 630)`);
console.log(`Names:    ${fullNames}`);
console.log(`Date:     ${dateLine || "(no date)"}`);
console.log(`Location: ${locationLine}${isPlaceholder(venueName) ? "  [placeholder venue — send the real venue to pin it]" : ""}`);
console.log(`QR points to: ${siteUrl}`);
console.log(`Synced ${metaCount} meta tags in index.html (og:image version ${version}).`);
if (statSync(outPath).size > 300 * 1024) {
  console.warn("Warning: WhatsApp recommends keeping the preview image under 300 KB.");
}
