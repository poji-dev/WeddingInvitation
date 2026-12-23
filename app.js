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
  var placeholderPattern = /\[[^\]]*\]|TODO|sample placeholder/i;
  var venueIsPlaceholder = !venueName || placeholderPattern.test(venueName);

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
  setText("heroVenue", venueIsPlaceholder ? "" : venueName);
  setText("heroCta", copy.heroCta || "RSVP");

  setText("detailDate", dateLine);
  if (startDate) {
    var startTime = fmtTime(startDate);
    setText("detailTime", endDate && endDate > startDate
      ? startTime + " – " + fmtTime(endDate)
      : startTime + " onwards");
  }

  // The address is intentionally not shown as text; only the map is displayed.
  setText("venueName", venueIsPlaceholder ? "Venue details coming soon" : venueName);

  // Map section: pinned Google Map embed + Google Maps / Waze / Apple Maps links.
  var mapQuery = String(wedding.mapQuery || "").trim() ||
    [venueName, venueAddress].filter(Boolean).join(", ");
  var mapIsPlaceholder = !mapQuery || placeholderPattern.test(mapQuery);
  var mapZoom = parseInt(wedding.mapZoom, 10);
  if (!isFinite(mapZoom) || mapZoom < 1) mapZoom = 16;
  if (mapZoom > 21) mapZoom = 21;

  var customMapUrl = String(wedding.mapUrl || "").trim();
  var customMapEmbedUrl = String(wedding.mapEmbedUrl || "").trim();
  var encodedMapQuery = encodeURIComponent(mapQuery);
  var mapSearchUrl = "https://www.google.com/maps/search/?api=1&query=" + encodedMapQuery;
  var mapEmbedUrl = customMapEmbedUrl ||
    (!mapIsPlaceholder
      ? "https://www.google.com/maps?q=" + encodedMapQuery + "&z=" + mapZoom + "&output=embed"
      : "");

  var mapCard = $("mapCard");
  var mapEmbed = $("mapEmbed");
  if (mapCard && mapEmbed) {
    if (mapEmbedUrl) {
      // Unhide before setting src so the iframe lays out at its real size
      // before Google Maps initialises on mobile.
      mapCard.hidden = false;
      mapEmbed.src = mapEmbedUrl;
    } else {
      mapEmbed.removeAttribute("src");
      mapCard.hidden = true;
    }
  }

  var mapLink = $("mapLink");
  if (mapLink) {
    if (customMapUrl) {
      mapLink.href = customMapUrl;
    } else if (!mapIsPlaceholder) {
      mapLink.href = mapSearchUrl;
    } else {
      mapLink.hidden = true;
    }
  }

  var wazeLink = $("wazeLink");
  if (wazeLink) {
    if (!mapIsPlaceholder) {
      wazeLink.href = "https://www.waze.com/ul?q=" + encodedMapQuery + "&navigate=yes";
    } else {
      wazeLink.hidden = true;
    }
  }

  var appleMapLink = $("appleMapLink");
  if (appleMapLink) {
    if (!mapIsPlaceholder) {
      appleMapLink.href = "https://maps.apple.com/?q=" + encodedMapQuery;
    } else {
      appleMapLink.hidden = true;
    }
  }

  var hasMap = !!mapEmbedUrl || !!customMapUrl || !mapIsPlaceholder;
  var mapActions = $("mapActions");
  if (mapActions) mapActions.hidden = !hasMap;
  var mapPending = $("mapPending");
  if (mapPending) mapPending.hidden = hasMap;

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
        location: venueIsPlaceholder ? "" : [venueName, venueAddress].filter(Boolean).join(", "),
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
  var emailInput = $("guestEmail");
  var messageInput = $("guestMessage");
  var paxSelect = $("guestPax");
  var paxField = $("paxField");
  var declineOption = $("declineOption");
  var websiteInput = $("website");

  if (!form) return;

  var maxPax = parseInt(rsvp.maxPax, 10);
  if (!isFinite(maxPax) || maxPax < 1) maxPax = 5;
  if (maxPax > 20) maxPax = 20;

  var capacity = parseInt(rsvp.capacity, 10);
  if (!isFinite(capacity) || capacity < 1) capacity = 500;

  var ENDPOINT_PATTERN = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;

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

  function showClosed(reason, options) {
    var opts = options || {};
    var title = "RSVP is closed";
    var text = "Thank you to everyone who responded. If you still need to reach us, please contact us directly.";
    if (reason === "capacity") {
      title = "RSVP is full — " + capacity + " pax reached";
      text = "We've reached our maximum of " + capacity + " attendees (" + capacity +
        " pax), so the RSVP form is now closed. Thank you for your understanding.";
    }

    form.hidden = true;
    if (successPanel) successPanel.hidden = true;
    if (!closedPanel) return;
    setText("closedTitle", title);
    setText("closedText", text);
    closedPanel.hidden = false;
    if (rsvp.contactLabel) {
      setText("rsvpContact", rsvp.contactLabel);
    } else {
      var contactEl = $("rsvpContact");
      if (contactEl) contactEl.hidden = true;
    }
    if (opts.focus === false && opts.scroll === false) return;
    try {
      if (opts.focus !== false) closedPanel.focus({ preventScroll: true });
      if (opts.scroll !== false) {
        closedPanel.scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth",
          block: "center",
        });
      }
    } catch (err) { /* older browsers */ }
  }

  // Ask the Apps Script backend using JSONP (a script tag can read cross-origin
  // replies that fetch() cannot). Used for capacity and duplicate-email checks.
  var jsonpCount = 0;
  function requestJsonp(action, params, callback, timeoutMs) {
    var endpoint = String(rsvp.endpoint || "").trim();
    if (!ENDPOINT_PATTERN.test(endpoint)) {
      if (typeof callback === "function") callback(new Error("no_endpoint"), null);
      return;
    }

    var callbackName = "__weddingRsvp" + Date.now() + "_" + (++jsonpCount);
    var script = document.createElement("script");
    var timer = null;
    var finished = false;

    function finish(err, data) {
      if (finished) return;
      finished = true;
      if (timer) clearTimeout(timer);
      try { delete window[callbackName]; } catch (err1) { window[callbackName] = undefined; }
      if (script.parentNode) script.parentNode.removeChild(script);
      if (typeof callback === "function") callback(err, data);
    }

    window[callbackName] = function (data) { finish(null, data || null); };
    script.onerror = function () { finish(new Error(action + "_check_failed"), null); };
    var url = endpoint + "?action=" + encodeURIComponent(action);
    if (params) {
      Object.keys(params).forEach(function (key) {
        url += "&" + encodeURIComponent(key) + "=" + encodeURIComponent(params[key]);
      });
    }
    script.src = url + "&callback=" + encodeURIComponent(callbackName) + "&_=" + Date.now();
    timer = setTimeout(function () { finish(new Error(action + "_check_timeout"), null); },
      timeoutMs || 6000);
    (document.body || document.head || document.documentElement).appendChild(script);
  }

  function requestCapacityStatus(callback, timeoutMs) {
    requestJsonp("capacity", null, callback, timeoutMs);
  }

  function requestEmailStatus(email, callback, timeoutMs) {
    requestJsonp("checkEmail", { email: email }, callback, timeoutMs);
  }

  function normalizeEmail(value) {
    return String(value || "").trim().toLowerCase();
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
  }

  var deadlinePassedAtLoad = !!(deadline && Date.now() > deadline.getTime());
  if (deadlinePassedAtLoad) {
    showClosed("deadline", { focus: false, scroll: false });
  } else {
    // Close the form before guests start if the attendee limit is already reached.
    requestCapacityStatus(function (err, data) {
      if (err || !data) {
        setStatus("We couldn't reach the RSVP service. Please check your connection and try again shortly.");
        return;
      }
      if (data.full) {
        showClosed("capacity", { focus: false, scroll: false });
      }
    }, 6000);
  }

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
  if (emailInput) {
    emailInput.addEventListener("input", function () {
      setFieldError(emailInput, "emailError", "");
      setStatus("");
    });
  }
  paxSelect.addEventListener("change", function () {
    setFieldError(paxSelect, "paxError", "");
  });
  messageInput.addEventListener("input", function () {
    setStatus("");
  });

  var submitLabel = "Send RSVP";
  var isEditing = false;
  var lastSubmitted = null;

  function showSuccess(name, email, attending, pax) {
    lastSubmitted = { name: name, email: email };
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
    isEditing = false;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (submitBtn.disabled) return;
    setStatus("");

    // Catch a deadline that passed while this page was already open.
    if (deadline && Date.now() > deadline.getTime()) {
      showClosed("deadline");
      return;
    }

    // Honeypot: a real guest never fills this hidden field.
    if (websiteInput && websiteInput.value.trim() !== "") return;

    var name = nameInput.value.replace(/\s+/g, " ").trim();
    var email = emailInput ? normalizeEmail(emailInput.value) : "";
    var attending = attendingValue();
    var pax = attending === "Yes" ? parseInt(paxSelect.value, 10) : 0;
    var message = messageInput.value.trim();

    var valid = true;
    if (!name) {
      setFieldError(nameInput, "nameError", "Please enter your name.");
      valid = false;
    }
    if (!email) {
      setFieldError(emailInput, "emailError", "Please enter your email address.");
      valid = false;
    } else if (!isValidEmail(email)) {
      setFieldError(emailInput, "emailError", "Please enter a valid email address.");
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

    var editingSubmission = isEditing;
    var sameAsLast = !!(editingSubmission && lastSubmitted &&
      lastSubmitted.name === name && lastSubmitted.email === email);

    var params = new URLSearchParams();
    params.set("name", name);
    params.set("email", email);
    params.set("attending", attending);
    params.set("pax", attending === "Yes" ? String(pax) : "0");
    params.set("message", message);
    params.set("edit", editingSubmission ? "1" : "0");
    params.set("website", "");

    function resetSubmitButton() {
      submitBtn.disabled = false;
      submitBtn.textContent = submitLabel;
    }

    function sendRsvp() {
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
        showSuccess(name, email, attending, pax);
      }).catch(function () {
        setStatus("We couldn't send your RSVP. Please check your connection and try again.");
      }).then(function () {
        if (timeoutId) clearTimeout(timeoutId);
        resetSubmitButton();
      });
    }

    // Reject an email that already has an RSVP in the Sheet. The same guest
    // changing their own response (same name + email) is allowed through.
    function checkDuplicateEmail(next) {
      if (sameAsLast) {
        next();
        return;
      }
      submitBtn.disabled = true;
      submitBtn.textContent = "Checking...";
      requestEmailStatus(email, function (err, data) {
        if (err || !data || data.ok === false) {
          resetSubmitButton();
          setStatus("We couldn't check your email. Please check your connection and try again.");
          return;
        }
        if (data.exists) {
          resetSubmitButton();
          setFieldError(emailInput, "emailError", "This email has already reserved.");
          setStatus("You've already reserved with this email. Each email can only be used for one RSVP.");
          try { emailInput.focus(); } catch (err1) { /* older browsers */ }
          return;
        }
        next();
      }, 6000);
    }

    // Always check the backend first. Besides enforcing the capacity, this
    // confirms the service is reachable before we send (fetch uses no-cors, so
    // it cannot see an HTTP error like 403/500 on its own).
    submitBtn.disabled = true;
    submitBtn.textContent = "Checking...";
    requestCapacityStatus(function (err, data) {
      if (err || !data) {
        resetSubmitButton();
        setStatus("We couldn't reach the RSVP service. Please check your connection and try again.");
        return;
      }
      if (data.full) {
        if (attending === "Yes") {
          showClosed("capacity");
          return;
        }
        // Declines are still welcome once full (email must still be unique).
        checkDuplicateEmail(sendRsvp);
        return;
      }
      if (attending === "Yes") {
        var remaining = parseInt(data.remaining, 10);
        if (isFinite(remaining) && remaining >= 0 && pax > remaining) {
          resetSubmitButton();
          setStatus("Sorry, only " + remaining + " seat" + (remaining === 1 ? "" : "s") +
            " remaining. Please choose " + remaining + " or fewer.");
          return;
        }
      }
      checkDuplicateEmail(sendRsvp);
    }, 6000);
  });

  var editBtn = $("editRsvpBtn");
  if (editBtn) {
    editBtn.addEventListener("click", function () {
      isEditing = true;
      if (successPanel) successPanel.hidden = true;
      form.hidden = false;
      setStatus("Change anything you like, then press Update RSVP.", true);
      nameInput.focus();
    });
  }
})();
