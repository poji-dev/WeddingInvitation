/* ============================================================================
   WEDDING RSVP BACKEND — Google Apps Script
   ----------------------------------------------------------------------------
   HOW TO INSTALL (about 5 minutes, free Google account):
   1. Create a new Google Sheet (e.g. "Wedding RSVP").
   2. In the Sheet: Extensions > Apps Script.
   3. Delete the placeholder Code.gs content, paste THIS ENTIRE FILE, Save.
   4. Run the function `setup` once and approve the permissions it asks for.
      This creates the RSVPs, Summary and Budget tabs in your Sheet.
   5. Deploy > New deployment > gear icon > Web app:
        Description:  Wedding RSVP
        Execute as:   Me
        Who has access: Anyone
      Copy the Web app URL (ends with /exec) and paste it into config.js
      as rsvp.endpoint.
   6. Make a test RSVP on your page and confirm a new row appears in "RSVPs".

   IMPORTANT:
   - Keep MAX_PAX, CAPACITY and DEADLINE_ISO matching config.js.
   - After changing this file, deploy again: Deploy > Manage deployments >
     edit (pencil) > Version: New version > Deploy. The URL stays the same.
   - This script only writes to the Sheet you created; no data goes elsewhere.
   ========================================================================== */

var CONFIG = {
  // Leave empty if the script is opened from your Sheet's Extensions menu
  // (the normal, recommended way). Otherwise paste the Sheet ID.
  SPREADSHEET_ID: "",

  RSVP_SHEET: "RSVPs",
  SUMMARY_SHEET: "Summary",
  BUDGET_SHEET: "Budget",
  TIMEZONE: "Asia/Kuala_Lumpur",

  MAX_PAX: 10,                                // must match rsvp.maxPax in config.js
  CAPACITY: 500,                              // total attendees across ALL RSVPs (must match rsvp.capacity)
  DEADLINE_ISO: "2027-05-29T23:59:59+08:00",  // must match rsvp.deadlineISO in config.js
  MAX_NAME_LENGTH: 80,
  MAX_MESSAGE_LENGTH: 500,

  BUFFER_RATE: 0.10,               // 10% extra seats suggested for planning
  CURRENCY_FORMAT: '"RM" #,##0.00' // change to your currency if needed
};

var RSVP_HEADERS = [
  "Timestamp", "Name", "Attending", "Number Attending", "Message", "Name Key"
];

/* ----------------------------------------------------------------------------
   ONE-TIME SETUP
   ---------------------------------------------------------------------------- */

function setup() {
  var ss = getSpreadsheet_();
  ss.setSpreadsheetTimeZone(CONFIG.TIMEZONE);

  ensureRsvpSheet_(ss);
  buildSummarySheet_(ss);
  buildBudgetSheet_(ss);

  SpreadsheetApp.flush();
  console.log("Setup complete. Tabs ready: RSVPs, Summary, Budget.");
}

/* ----------------------------------------------------------------------------
   WEB APP ENTRY POINTS
   ---------------------------------------------------------------------------- */

function doGet(e) {
  var p = (e && e.parameter) || {};

  // Public capacity check used by the invitation page (JSONP) so the form can
  // close as soon as the total reaches CAPACITY. Also works as plain JSON.
  if (p.action === "capacity") {
    var attending = getTotalAttending_();
    var status = {
      ok: true,
      full: attending >= CONFIG.CAPACITY,
      capacity: CONFIG.CAPACITY,
      remaining: Math.max(0, CONFIG.CAPACITY - attending)
    };
    var callback = String(p.callback || "").trim();
    if (/^[A-Za-z_$][0-9A-Za-z_$]{0,63}$/.test(callback)) {
      return ContentService
        .createTextOutput(callback + "(" + JSON.stringify(status) + ");")
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
    return json_(status);
  }

  // Health check only — never exposes guest data.
  return json_({ ok: true, service: "wedding-rsvp" });
}

function doPost(e) {
  try {
    var p = (e && e.parameter) || {};

    // Honeypot: hidden field real guests never fill in. Pretend success.
    if (String(p.website || "").trim() !== "") {
      return json_({ ok: true });
    }

    // Server-side deadline check.
    var deadline = new Date(CONFIG.DEADLINE_ISO);
    if (!isNaN(deadline.getTime()) && new Date().getTime() > deadline.getTime()) {
      return json_({ ok: false, error: "closed" });
    }

    var name = cleanName_(p.name);
    if (!name) return json_({ ok: false, error: "invalid_name" });

    var attending = String(p.attending || "").trim();
    if (attending !== "Yes" && attending !== "No") {
      return json_({ ok: false, error: "invalid_attending" });
    }

    var pax = 0;
    if (attending === "Yes") {
      var rawPax = String(p.pax || "").trim();
      if (!/^[0-9]+$/.test(rawPax)) {
        return json_({ ok: false, error: "invalid_pax" });
      }
      pax = parseInt(rawPax, 10);
      if (pax < 1 || pax > CONFIG.MAX_PAX) {
        return json_({ ok: false, error: "invalid_pax" });
      }
    }

    var message = String(p.message || "").replace(/\s+/g, " ").trim();
    if (message.length > CONFIG.MAX_MESSAGE_LENGTH) {
      message = message.substring(0, CONFIG.MAX_MESSAGE_LENGTH);
    }

    var lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      var ss = getSpreadsheet_();
      var sheet = ensureRsvpSheet_(ss);
      var key = name.toLowerCase();
      var targetRow = 0;
      var otherAttending = 0;

      var lastRow = sheet.getLastRow();
      if (lastRow >= 2) {
        var rows = sheet.getRange(2, 1, lastRow - 1, 6).getValues();
        for (var i = 0; i < rows.length; i++) {
          var rowKey = String(rows[i][5]).trim().toLowerCase();
          if (rowKey === key) {
            targetRow = i + 2; // same guest updates this row; old pax is replaced
          } else {
            var rowPax = Number(rows[i][3]);
            if (isFinite(rowPax) && rowPax > 0) otherAttending += rowPax;
          }
        }
      }

      // Enforce the total-attendee limit. Declines (pax 0) and reductions that
      // keep the total at or under CAPACITY are still allowed once full.
      if (pax > 0 && otherAttending + pax > CONFIG.CAPACITY) {
        return json_({ ok: false, error: "full" });
      }

      var now = new Date();
      var rowValues = [now, name, attending, pax, message, key];
      var wasUpdate = targetRow > 0;

      if (wasUpdate) {
        // Same guest updated their RSVP: replace their existing row.
        sheet.getRange(targetRow, 1, 1, RSVP_HEADERS.length).setValues([rowValues]);
      } else {
        sheet.appendRow(rowValues);
        targetRow = sheet.getLastRow();
      }
      sheet.getRange(targetRow, 1).setNumberFormat("yyyy-mm-dd hh:mm:ss");
      sheet.getRange(targetRow, 4).setNumberFormat("0");

      return json_({ ok: true, updated: wasUpdate, pax: pax });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    console.error(err && err.stack ? err.stack : String(err));
    return json_({ ok: false, error: "server_error" });
  }
}

/* ----------------------------------------------------------------------------
   SHEET BUILDERS
   ---------------------------------------------------------------------------- */

function ensureRsvpSheet_(ss) {
  var sheet = ss.getSheetByName(CONFIG.RSVP_SHEET);
  if (!sheet) sheet = ss.insertSheet(CONFIG.RSVP_SHEET);

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, RSVP_HEADERS.length).setValues([RSVP_HEADERS]);
    sheet.getRange(1, 1, 1, RSVP_HEADERS.length)
      .setFontWeight("bold")
      .setFontColor("#ffffff")
      .setBackground("#1f3d2f")
      .setVerticalAlignment("middle");
    sheet.setRowHeight(1, 30);
    sheet.setFrozenRows(1);
    sheet.setColumnWidth(1, 175);
    sheet.setColumnWidth(2, 220);
    sheet.setColumnWidth(3, 95);
    sheet.setColumnWidth(4, 150);
    sheet.setColumnWidth(5, 360);
    sheet.setColumnWidth(6, 220);
    sheet.hideColumns(6); // internal "Name Key" column (used for updates)
  }
  return sheet;
}

function buildSummarySheet_(ss) {
  var rsvpRef = "'" + CONFIG.RSVP_SHEET + "'";
  var sheet = ss.getSheetByName(CONFIG.SUMMARY_SHEET);
  if (!sheet) sheet = ss.insertSheet(CONFIG.SUMMARY_SHEET);
  sheet.clear();

  sheet.setColumnWidth(1, 270);
  sheet.setColumnWidth(2, 150);
  sheet.setColumnWidth(3, 40);

  sheet.getRange("A1").setValue("Wedding RSVP Summary")
    .setFontFamily("Georgia").setFontSize(16).setFontWeight("bold").setFontColor("#1f3d2f");

  sheet.getRange("A3:B3").setValues([["Metric", "Value"]])
    .setFontWeight("bold").setFontColor("#ffffff").setBackground("#1f3d2f");
  sheet.getRange("A3").setHorizontalAlignment("left");
  sheet.getRange("B3").setHorizontalAlignment("center");

  var metrics = [
    ["Total responses", "=COUNTA(" + rsvpRef + "!B2:B)"],
    ["Attending households", '=COUNTIF(' + rsvpRef + '!C2:C,"Yes")'],
    ["Declined", '=COUNTIF(' + rsvpRef + '!C2:C,"No")'],
    ["Total attending", "=SUM(" + rsvpRef + "!D2:D)"],
    ["Buffer seats (" + Math.round(CONFIG.BUFFER_RATE * 100) + "%)",
      "=ROUNDUP(B7*" + CONFIG.BUFFER_RATE + ",0)"],
    ["Suggested seats to reserve", "=B7+B8"],
    ["Capacity (max attendees)", CONFIG.CAPACITY],
    ["Seats remaining", "=MAX(0,B10-B7)"]
  ];
  sheet.getRange(4, 1, metrics.length, 2).setValues(metrics);
  sheet.getRange(4, 1, metrics.length, 1).setFontWeight("bold");
  sheet.getRange(4, 2, metrics.length, 1).setHorizontalAlignment("center").setNumberFormat("0");

  // Emphasise the headline numbers and the capacity rows.
  sheet.getRange("A7:B7").setBackground("#f7f1e5").setFontWeight("bold");
  sheet.getRange("A9:B9").setBackground("#e8f0ea").setFontWeight("bold");
  sheet.getRange("A10:B11").setBackground("#f7f1e5").setFontWeight("bold");

  sheet.getRange("A13").setValue("Last refreshed").setFontStyle("italic").setFontColor("#625d51");
  sheet.getRange("B13").setFormula("=NOW()")
    .setNumberFormat("yyyy-mm-dd hh:mm:ss").setFontColor("#625d51");

  sheet.getRange("A15").setValue(
    "Updates automatically as RSVPs arrive. Only you can open this file. " +
    "The Budget tab uses \"Total attending\" (B7) and \"Buffer seats\" (B8) from here."
  ).setFontStyle("italic").setFontColor("#625d51").setWrap(true);
  sheet.getRange("A15:C17").merge();
  sheet.setRowHeight(15, 30);
}

function buildBudgetSheet_(ss) {
  var summaryRef = "'" + CONFIG.SUMMARY_SHEET + "'";
  var sheet = ss.getSheetByName(CONFIG.BUDGET_SHEET);
  if (!sheet) sheet = ss.insertSheet(CONFIG.BUDGET_SHEET);
  sheet.clear();

  sheet.setColumnWidth(1, 185);
  sheet.setColumnWidth(2, 255);
  sheet.setColumnWidth(3, 245);
  sheet.setColumnWidth(4, 135);
  sheet.setColumnWidth(5, 135);
  sheet.setColumnWidth(6, 130);
  sheet.setColumnWidth(7, 320);

  sheet.getRange("A1").setValue("Wedding Budget")
    .setFontFamily("Georgia").setFontSize(16).setFontWeight("bold").setFontColor("#1f3d2f");

  // Inputs (pale yellow = edit these)
  sheet.getRange("A3").setValue("Catering cost per pax (RM)").setFontWeight("bold");
  sheet.getRange("B3").setValue(0).setNumberFormat(CONFIG.CURRENCY_FORMAT)
    .setBackground("#fff6d6").setFontWeight("bold");
  sheet.getRange("C3").setValue("Edit the yellow cell with your real per-person meal cost.")
    .setFontStyle("italic").setFontColor("#625d51");

  sheet.getRange("A4").setValue("Reserve / buffer %").setFontWeight("bold");
  sheet.getRange("B4").setValue(CONFIG.BUFFER_RATE).setNumberFormat("0%")
    .setBackground("#fff6d6").setFontWeight("bold");
  sheet.getRange("C4").setValue("Extra seats suggested for catering minimums / no-shows.")
    .setFontStyle("italic").setFontColor("#625d51");

  var headerRow = 6;
  sheet.getRange(headerRow, 1, 1, 7)
    .setValues([["Category", "Item", "Basis", "Estimated (RM)", "Paid / actual (RM)", "Balance (RM)", "Notes"]])
    .setFontWeight("bold").setFontColor("#ffffff").setBackground("#1f3d2f");
  sheet.setRowHeight(headerRow, 28);

  var items = [
    ["Venue", "Venue rental", "Fixed", 0, 0, ""],
    ["Catering", "Guest meals", "Confirmed guests x cost per pax",
      "=" + summaryRef + "!$B$7*$B$3", 0, "Auto-updates from Summary total attending."],
    ["Catering", "Reserve meals", "Buffer seats x cost per pax",
      "=" + summaryRef + "!$B$8*$B$3", 0, "Auto-updates from Summary buffer seats."],
    ["Catering", "Minimum spend top-up", "Fixed", 0, 0, "Only if the caterer's minimum costs more."],
    ["Attire & beauty", "Attire, makeup, accessories", "Fixed", 0, 0, ""],
    ["Photography & video", "Photo + video package", "Fixed", 0, 0, ""],
    ["Decor & flowers", "Pelamin, flowers, lighting", "Fixed", 0, 0, ""],
    ["Ceremony & legal", "Registration / solemnisation", "Fixed", 0, 0, ""],
    ["Invitations & favours", "Cards, digital invite, door gifts", "Fixed", 0, 0, ""],
    ["Entertainment", "Band / sound system / MC", "Fixed", 0, 0, ""],
    ["Other", "Transport, misc", "Fixed", 0, 0, ""],
    ["Contingency", "Emergency reserve", "Fixed", 0, 0, ""]
  ];

  var firstItemRow = headerRow + 1;
  var lastItemRow = firstItemRow + items.length - 1;
  var totalRow = lastItemRow + 1;

  for (var r = 0; r < items.length; r++) {
    var row = firstItemRow + r;
    sheet.getRange(row, 1, 1, 7).setValues([[
      items[r][0], items[r][1], items[r][2], items[r][3], items[r][4],
      "=IF(D" + row + "=\"\",\"\",D" + row + "-E" + row + ")",
      items[r][5]
    ]]);
  }

  // Number formats, wrapping and alignment.
  sheet.getRange(firstItemRow, 4, items.length, 3).setNumberFormat(CONFIG.CURRENCY_FORMAT);
  sheet.getRange(firstItemRow, 1, items.length, 1).setFontWeight("bold");
  sheet.getRange(firstItemRow, 7, items.length, 1).setWrap(true).setFontColor("#625d51");
  sheet.getRange(firstItemRow, 4, items.length, 2).setBackground("#fffdf8");
  // Subtle highlight for the two auto-calculated catering lines.
  sheet.getRange(firstItemRow + 1, 4, 2, 1).setBackground("#e8f0ea");

  // Totals row.
  sheet.getRange(totalRow, 1).setValue("TOTAL");
  sheet.getRange(totalRow, 4).setFormula("=SUM(D" + firstItemRow + ":D" + lastItemRow + ")");
  sheet.getRange(totalRow, 5).setFormula("=SUM(E" + firstItemRow + ":E" + lastItemRow + ")");
  sheet.getRange(totalRow, 6).setFormula("=D" + totalRow + "-E" + totalRow);
  sheet.getRange(totalRow, 1, 1, 7)
    .setFontWeight("bold").setBackground("#f7f1e5").setFontColor("#1f3d2f");
  sheet.getRange(totalRow, 4, 1, 3).setNumberFormat(CONFIG.CURRENCY_FORMAT);
  sheet.setRowHeight(totalRow, 26);

  sheet.getRange(totalRow + 2, 1).setValue(
    "How to use: edit the yellow cells and fill in estimated + paid amounts. " +
    "Green cells update automatically from your confirmed RSVPs. " +
    "Balance = Estimated - Paid (negative means over budget on that line)."
  ).setFontStyle("italic").setFontColor("#625d51").setWrap(true);
  sheet.getRange(totalRow + 2, 1, 2, 7).merge();
  sheet.setRowHeight(totalRow + 2, 30);
  sheet.setFrozenRows(headerRow);
}

/* ----------------------------------------------------------------------------
   HELPERS
   ---------------------------------------------------------------------------- */

function getSpreadsheet_() {
  if (CONFIG.SPREADSHEET_ID) {
    return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error(
      "No bound spreadsheet. Open Extensions > Apps Script from inside your Google Sheet, " +
      "or set CONFIG.SPREADSHEET_ID."
    );
  }
  return ss;
}

function getTotalAttending_() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(CONFIG.RSVP_SHEET);
  if (!sheet) return 0;
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;
  var values = sheet.getRange(2, 4, lastRow - 1, 1).getValues(); // column D
  var total = 0;
  for (var i = 0; i < values.length; i++) {
    var n = Number(values[i][0]);
    if (isFinite(n) && n > 0) total += n;
  }
  return total;
}

function cleanName_(value) {
  var s = String(value == null ? "" : value)
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length > CONFIG.MAX_NAME_LENGTH) {
    s = s.substring(0, CONFIG.MAX_NAME_LENGTH).trim();
  }
  return s;
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
