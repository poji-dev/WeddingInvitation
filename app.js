/* ============================================================================
   Wedding invitation — front-end logic
   Reads window.WEDDING_CONFIG (config.js), fills the page, runs the countdown
   and sends RSVPs to the Google Apps Script Web App endpoint.
   ========================================================================== */
(function () {
  "use strict";

  var CFG = window.WEDDING_CONFIG;
  if (!CFG) {
    console.error("config.js is missing or failed to load.");
    return;
  }

  var couple = CFG.couple || {};
  var wedding = CFG.wedding || {};
  var rsvp = CFG.rsvp || {};
  var copy = CFG.copy || {};

  var tz = wedding.timeZone || "Asia/Kuala_Lumpur";
  var groom = String(couple.groom || "").trim();
  var bride = String(couple.bride || "").trim();

  function $(id) {
    return document.getElementById(id);
  }

  function setText(id, value) {
    var el = $(id);
    if (el) el.textContent = value == null ? "" : String(value);
  }

  function parseDate(value) {
    if (!value) return null;
    var d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }

  function fmtDate(date, options) {
    try {
      var opts = Object.assign({ timeZone: tz }, options || {});
      return new Intl.DateTimeFormat("en-MY", opts).format(date);
    } catch (err) {
      return date.toLocaleDateString();
    }
  }

  function fmtTime(date) {
    return fmtDate(date, { hour: "numeric", minute: "2-digit", hour12: true })
      .replace(/\b(am|pm)\b/i, function (m) { return m.toUpperCase(); });
  }

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  /* ------------------------------------------------------------------ */
  /* 1. Fill the page from config                                        */
  /* ------------------------------------------------------------------ */

  var startDate = parseDate(wedding.dateISO);
  var endDate = parseDate(wedding.endISO);
  var venueName = String(wedding.venueName || "").trim();
  var venueAddress = String(wedding.venueAddress || "").trim();

  var fullNames = [groom, bride].filter(Boolean).join(" & ");
  var dateLine = startDate
    ? fmtDate(startDate, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    : "";

  // Page title + meta descriptions (also used when sharing the link)
  if (fullNames) {
    var title = fullNames + " — Wedding Invitation";
    document.title = title;
    var shareDesc = "Join us for the wedding of " + fullNames +
      (dateLine ? " on " + dateLine : "") +
      (venueName ? " at " + venueName : "") + ". RSVP inside.";
    var setMeta = function (selector, attr, value) {
      var el = document.querySelector(selector);
      if (el && value) el.setAttribute(attr, value);
    };
    setMeta('meta[property="og:title"]', "content", title);
    setMeta('meta[name="description"]', "content", shareDesc);
    setMeta('meta[property="og:description"]', "content", shareDesc);
  }

  setText("groomName", groom);
  setText("brideName", bride);
  setText("heroIntro", copy.intro || "");
  setText("heroDate", dateLine);
  setText("heroVenue", venueName);
  setText("heroCta", copy.heroCta || "RSVP");

  setText("detailDate", dateLine);
  if (startDate) {
    var startTime = fmtTime(startDate);
    setText("detailTime", endDate && endDate > startDate
      ? startTime + " – " + fmtTime(endDate)
      : startTime + " onwards");
  }

  setText("venueName", venueName);
  setText("venueAddress", venueAddress);

  // Map button
  var mapLink = $("mapLink");
  if (mapLink) {
    var mapUrl = String(wedding.mapUrl || "").trim();
    if (!mapUrl) {
      var mapQuery = String(wedding.mapQuery || "").trim() || [venueName, venueAddress].filter(Boolean).join(", ");
      mapUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(mapQuery);
    }
    mapLink.href = mapUrl;
  }

  // Add-to-calendar button (Google Calendar template link)
  var calendarLink = $("calendarLink");
  if (calendarLink) {
    if (startDate) {
      var calEnd = endDate && endDate > startDate ? endDate : new Date(startDate.getTime() + 4 * 3600000);
      var gcalDate = function (d) {
        return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
      };
      var calParams = new URLSearchParams({
        action: "TEMPLATE",
        text: "Wedding of " + fullNames,
        dates: gcalDate(startDate) + "/" + gcalDate(calEnd),
        details: copy.intro || "We would be honoured to celebrate with you.",
        location: [venueName, venueAddress].filter(Boolean).join(", "),
      });
      calendarLink.href = "https://calendar.google.com/calendar/render?" + calParams.toString();
    } else {
      calendarLink.hidden = true;
    }
  }

  // Footer
  setText("footerNames", fullNames);
  setText("footerClosing", copy.closing || "");
  var hashtag = String(couple.hashtag || "").trim();
  if (hashtag) {
    setText("footerHashtag", hashtag);
  } else {
    var hashtagEl = $("footerHashtag");
    if (hashtagEl) hashtagEl.hidden = true;
  }

  /* ------------------------------------------------------------------ */
  /* 2. Countdown                                                        */
  /* ------------------------------------------------------------------ */

  var countdownTimer = null;

  function updateCountdown() {
    if (!startDate) return;
    var diff = startDate.getTime() - Date.now();

    if (diff <= 0) {
      var cd = $("countdown");
      if (cd) cd.hidden = true;
      var done = $("countdownDone");
      if (done) {
        done.hidden = false;
        done.textContent = "Today is the day!";
      }
      if (countdownTimer) {
        clearInterval(countdownTimer);
        countdownTimer = null;
      }
      return;
    }

    var totalSeconds = Math.floor(diff / 1000);
    setText("cdDays", String(Math.floor(totalSeconds / 86400)));
    setText("cdHours", pad2(Math.floor(totalSeconds / 3600) % 24));
    setText("cdMinutes", pad2(Math.floor(totalSeconds / 60) % 60));
    setText("cdSeconds", pad2(totalSeconds % 60));
  }

  if (startDate) {
    updateCountdown();
    countdownTimer = setInterval(updateCountdown, 1000);
  }

  /* ------------------------------------------------------------------ */
  /* 3. Scroll reveal                                                    */
  /* ------------------------------------------------------------------ */

  var revealEls = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -30px 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ------------------------------------------------------------------ */
  /* 4. RSVP form                                                        */
  /* ------------------------------------------------------------------ */

  var form = $("rsvpForm");
  var successPanel = $("rsvpSuccess");
  var closedPanel = $("rsvpClosed");
  var submitBtn = $("rsvpSubmit");
  var statusEl = $("formStatus");
  var nameInput = $("guestName");
  var messageInput = $("guestMessage");
  var paxSelect = $("guestPax");
  var paxField = $("paxField");
  var declineOption = $("declineOption");
  var websiteInput = $("website");

  if (!form) return;

  var maxPax = parseInt(rsvp.maxPax, 10);
  if (!isFinite(maxPax) || maxPax < 1) maxPax = 5;
  if (maxPax > 20) maxPax = 20;

  // Fill the "number attending" dropdown
  for (var n = 1; n <= maxPax; n++) {
    var opt = document.createElement("option");
    opt.value = String(n);
    opt.textContent = n === 1 ? "Just me (1)" : n + " people";
    paxSelect.appendChild(opt);
  }

  var allowDecline = rsvp.allowDecline !== false;
  if (!allowDecline && declineOption) declineOption.hidden = true;

  function attendingValue() {
    var checked = form.querySelector('input[name="attending"]:checked');
    return checked ? checked.value : "Yes";
  }

  function syncPaxVisibility() {
    paxField.hidden = attendingValue() !== "Yes";
  }

  function setStatus(message, isSuccess) {
    if (!statusEl) return;
    statusEl.textContent = message || "";
    statusEl.classList.toggle("is-success", !!isSuccess);
  }

  function setFieldError(control, errorElId, message) {
    var errorEl = $(errorElId);
    if (errorEl) errorEl.textContent = message || "";
    var wrap = control ? control.closest(".field") : null;
    if (wrap) wrap.classList.toggle("has-error", !!message);
  }

  // Deadline handling
  var deadline = parseDate(rsvp.deadlineISO);
  var deadlineText = deadline
    ? "Kindly respond by " + fmtDate(deadline, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + "."
    : "Kindly let us know if you can join us.";
  setText("rsvpLead", deadlineText);

  function showClosed() {
    form.hidden = true;
    if (successPanel) successPanel.hidden = true;
    if (!closedPanel) return;
    closedPanel.hidden = false;
    if (rsvp.contactLabel) {
      setText("rsvpContact", rsvp.contactLabel);
    } else {
      var contactEl = $("rsvpContact");
      if (contactEl) contactEl.hidden = true;
    }
    try {
      closedPanel.focus({ preventScroll: true });
      closedPanel.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "center",
      });
    } catch (err) { /* older browsers */ }
  }

  if (deadline && Date.now() > deadline.getTime()) showClosed();

  form.querySelectorAll('input[name="attending"]').forEach(function (radio) {
    radio.addEventListener("change", function () {
      syncPaxVisibility();
      setStatus("");
      setFieldError(paxSelect, "paxError", "");
    });
  });
  syncPaxVisibility();

  nameInput.addEventListener("input", function () {
    setFieldError(nameInput, "nameError", "");
    setStatus("");
  });
  paxSelect.addEventListener("change", function () {
    setFieldError(paxSelect, "paxError", "");
  });
  messageInput.addEventListener("input", function () {
    setStatus("");
  });

  var submitLabel = "Send RSVP";
  var ENDPOINT_PATTERN = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;

  function showSuccess(name, attending, pax) {
    form.hidden = true;
    if (successPanel) {
      successPanel.hidden = false;
      if (attending === "Yes") {
        setText("successTitle", "Thank you, " + name + "!");
        setText("successText",
          "We've saved " + (pax === 1 ? "1 seat" : pax + " seats") + " for you. " +
          (copy.successMessage || "We can't wait to celebrate with you!"));
      } else {
        setText("successTitle", "Thank you, " + name + ".");
        setText("successText", "We're sorry you can't make it, but thank you for letting us know. You'll be missed.");
      }
      setStatus("");
      try {
        successPanel.focus({ preventScroll: true });
        successPanel.scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth",
          block: "center",
        });
      } catch (err) { /* older browsers */ }
    }
    submitLabel = "Update RSVP";
    submitBtn.textContent = submitLabel;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (submitBtn.disabled) return;
    setStatus("");

    // Catch a deadline that passed while this page was already open.
    if (deadline && Date.now() > deadline.getTime()) {
      showClosed();
      return;
    }

    // Honeypot: a real guest never fills this hidden field.
    if (websiteInput && websiteInput.value.trim() !== "") return;

    var name = nameInput.value.replace(/\s+/g, " ").trim();
    var attending = attendingValue();
    var pax = attending === "Yes" ? parseInt(paxSelect.value, 10) : 0;
    var message = messageInput.value.trim();

    var valid = true;
    if (!name) {
      setFieldError(nameInput, "nameError", "Please enter your name.");
      valid = false;
    }
    if (attending === "Yes" && (!isFinite(pax) || pax < 1 || pax > maxPax)) {
      setFieldError(paxSelect, "paxError", "Please choose how many of you are coming.");
      valid = false;
    }
    if (!valid) {
      var firstInvalid = form.querySelector(".field.has-error input, .field.has-error select");
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    var endpoint = String(rsvp.endpoint || "").trim();
    if (!ENDPOINT_PATTERN.test(endpoint)) {
      setStatus("RSVP isn't connected yet. Please contact us directly to respond.");
      return;
    }

    var params = new URLSearchParams();
    params.set("name", name);
    params.set("attending", attending);
    params.set("pax", attending === "Yes" ? String(pax) : "0");
    params.set("message", message);
    params.set("website", "");

    submitBtn.disabled = true;
    submitBtn.textContent = "Sending...";

    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timeoutId = controller ? setTimeout(function () { controller.abort(); }, 25000) : null;

    // mode "no-cors": Apps Script Web Apps do not return CORS headers, so the
    // browser sends the form and gives us an opaque (unreadable) response.
    fetch(endpoint, {
      method: "POST",
      mode: "no-cors",
      body: params,
      signal: controller ? controller.signal : undefined,
    }).then(function () {
      showSuccess(name, attending, pax);
    }).catch(function () {
      setStatus("We couldn't send your RSVP. Please check your connection and try again.");
    }).then(function () {
      if (timeoutId) clearTimeout(timeoutId);
      submitBtn.disabled = false;
      submitBtn.textContent = submitLabel;
    });
  });

  var editBtn = $("editRsvpBtn");
  if (editBtn) {
    editBtn.addEventListener("click", function () {
      if (successPanel) successPanel.hidden = true;
      form.hidden = false;
      setStatus("Change anything you like, then press Update RSVP.", true);
      nameInput.focus();
    });
  }
})();
