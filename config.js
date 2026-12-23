/* ============================================================================
   WEDDING INVITATION — EDIT THIS FILE
   ----------------------------------------------------------------------------
   All names, dates and wording shown on the page come from here.
   The values below are SAMPLES / PLACEHOLDERS — replace them with your real
   details, then commit + push (GitHub Pages updates in about a minute).

   Tips:
   - Keep the +08:00 timezone suffix on dates (Malaysia time).
   - Never put guest data or passwords in this file (it is public).
   - If you change rsvp.maxPax, also change MAX_PAX in Code.gs and redeploy.
   - If you change rsvp.capacity, also change CAPACITY in Code.gs and redeploy.
   ========================================================================== */

window.WEDDING_CONFIG = {
  couple: {
    groom: "Fauzan",
    bride: "Afiqah",
    hashtag: "#FauzanAndAfiqah", // optional; set to "" to hide
  },

  wedding: {
    // Confirmed: Saturday, 14 August 2027, 11:00 AM – 4:00 PM (Malaysia time)
    dateISO: "2027-08-14T11:00:00+08:00",
    // Used only for the "Add to calendar" link
    endISO: "2027-08-14T16:00:00+08:00",
    timeZone: "Asia/Kuala_Lumpur",

    venueName: "Dewan Perkahwinan [Nama Dewan]",          // TODO: venue still to be confirmed
    // Used only to build the map pin/search link and calendar entry; it is not
    // shown as text on the page (the page shows just the map).
    venueAddress: "[Alamat penuh dewan], [Poskod] [Bandar], [Negeri]", // TODO: venue still to be confirmed
    // Short place name shown on the WhatsApp/QR share image, e.g. "Shah Alam, Selangor".
    // Empty = use the venue name when it is real, otherwise "Malaysia".
    locationShort: "",

    // Google Map + "open in map" buttons. Leave mapQuery empty to use
    // venueName + venueAddress. For an exact pin you can also paste
    // coordinates (e.g. "3.0738,101.5183") or a Google Maps place name.
    mapQuery: "",      // optional custom search text; "" = venueName + venueAddress
    mapUrl: "",        // optional direct Google Maps URL; "" = auto search link
    mapEmbedUrl: "",   // optional Google Maps "Embed a map" iframe src; "" = auto embed
    mapZoom: 16,       // 1-21; 16-17 is street/building level
  },

  rsvp: {
    // Google Apps Script Web App URL (ends with /exec)
    endpoint: "https://script.google.com/macros/s/AKfycbwJi2NSw4NAcNnaj6FouZl1q27Z0sBzoYcFmYhoxauB8PuznAQbv87hBi2uzfSHbUA8oA/exec",

    // RSVP closes 1 month before the wedding: Wednesday, 14 July 2027.
    // Set to "" for no deadline (and update DEADLINE_ISO in Code.gs too).
    deadlineISO: "2027-07-14T23:59:59+08:00",

    maxPax: 10,         // maximum guests in ONE RSVP (including the guest)
    capacity: 500,      // TOTAL attendees allowed across all RSVPs; when reached the form closes
    allowDecline: true, // show the "Sorry, I can't make it" option

    // Shown only if the RSVP deadline has passed and guests still need help.
    contactLabel: "",   // e.g. "WhatsApp Fauzan at 012-345 6789"
  },

  copy: {
    intro: "Together with our families, we joyfully invite you to celebrate our wedding",
    heroCta: "RSVP",
    closing: "We can't wait to celebrate this special day with you.",
    successMessage: "We can't wait to celebrate with you!", // shown after a guest says Yes
  },
};
