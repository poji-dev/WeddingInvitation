#!/usr/bin/env node
/* ============================================================================
   Generate a print-ready QR code for your published invitation URL.

   Usage (from the wedding-invitation folder):
     npm install
     node tools/generate-qr.mjs "https://poji-dev.github.io/WeddingInvitation/"
     node tools/generate-qr.mjs "https://poji-dev.github.io/WeddingInvitation/" output/qr.svg

   The output defaults to output/wedding-qr.png (1600 px wide, high error
   correction, dark emerald on cream). Pass a .svg path for a vector version
   for printing. Always test-scan the final QR with a phone camera before
   sending it to print.
   ========================================================================== */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import QRCode from "qrcode";

const [url, outArg] = process.argv.slice(2);
const usage = 'Usage: node tools/generate-qr.mjs "<https://your-live-invitation-url>" [output-file.png|output-file.svg]';

if (!url || !/^https:\/\/\S+$/i.test(url)) {
  console.error(usage);
  console.error("\nPlease pass the full https:// link that guests will scan.");
  process.exit(1);
}

const outPath = path.resolve(process.cwd(), outArg || "output/wedding-qr.png");
const extension = path.extname(outPath).toLowerCase();
if (extension !== ".png" && extension !== ".svg") {
  console.error("Output file must end with .png or .svg");
  process.exit(1);
}

await mkdir(path.dirname(outPath), { recursive: true });

const options = {
  errorCorrectionLevel: "H",
  margin: 4,
  width: 1600,
  color: {
    dark: "#1f3d2f",
    light: "#fffdf8",
  },
};

if (extension === ".svg") {
  const svg = await QRCode.toString(url, { ...options, type: "svg" });
  await writeFile(outPath, svg, "utf8");
} else {
  await QRCode.toFile(outPath, url, { ...options, type: "png" });
}

console.log(`QR code created: ${path.relative(process.cwd(), outPath)}`);
console.log(`Points to:      ${url}`);
console.log("Tip: open the image and scan it with your phone camera to confirm it opens the right page.");
