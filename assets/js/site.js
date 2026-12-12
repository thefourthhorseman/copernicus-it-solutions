/* Copernicus IT Solutions — minimal vanilla JS
   0. Video play buttons (homepage hero, case studies)
   1. Mobile navigation toggle and "Solutions" submenu, homepage mission cards
      Shared form helpers and GA4 events (data-track CTA clicks, generate_lead on a delivered inquiry)
   2. Short inquiry forms on service pages (form[data-inquiry-form]); optional data-success message, an
      "inquiry:success" DOM event once the form service confirms delivery, and campaign (UTM) fields
   3. Contact page: two ways to start (call / inquiry), topic carried over from ?topic=, meeting details per topic,
      optional Calendly scheduling, time-zone detection, validation, then POST to the form service, or fall back
      to a pre-filled mailto: link when the endpoint is still the placeholder (or the POST fails).        */
(function () {
  "use strict";

  /* Holiday string lights under the header, Dec 1 to Jan 6 (local time). ?lights=on previews, ?lights=off hides. */
  (function () {
    var q = /[?&]lights=(on|off)/.exec(location.search);
    var d = new Date(), m = d.getMonth(), day = d.getDate();
    var inSeason = m === 11 || (m === 0 && day <= 6);
    if (q ? q[1] === "on" : inSeason) {
      var s = document.createElement("script");
      s.src = "/assets/js/festive-lights.js?v=20261206-lights";
      s.defer = true;
      document.head.appendChild(s);
    }
  })();

  /* 0. Videos (homepage hero, case studies): show a clean poster with one play button; native controls
        appear once it plays. Without JS each <video> keeps its native controls. */
  Array.prototype.forEach.call(document.querySelectorAll(".hero-video, .video-player"), function (fig) {
    var video = fig.querySelector("video");
    var play = fig.querySelector(".hero-video-play, .video-play");
    if (!video || !play) { return; }
    video.controls = false;
    play.hidden = false;
    play.addEventListener("click", function () {
      play.hidden = true;
      video.controls = true;
      var started = video.play();
      if (started && started.catch) { started.catch(function () {}); }
      video.focus();
    });
  });

  /* 1. Mobile navigation ------------------------------------------------- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("nav-main");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", open ? "false" : "true");
      nav.classList.toggle("is-open", !open);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  // Desktop submenu: disclosure button next to the "Solutions" link.
  Array.prototype.forEach.call(document.querySelectorAll(".has-sub"), function (item) {
    var btn = item.querySelector(".sub-toggle");
    if (!btn) { return; }
    function setOpen(open) {
      item.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    }
    btn.addEventListener("click", function () { setOpen(btn.getAttribute("aria-expanded") !== "true"); });
    item.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && item.classList.contains("is-open")) { e.stopPropagation(); setOpen(false); btn.focus(); }
    });
    document.addEventListener("click", function (e) { if (!item.contains(e.target)) { setOpen(false); } });
    item.addEventListener("focusout", function (e) { if (!item.contains(e.relatedTarget)) { setOpen(false); } });
  });

  /* Homepage mission cards: accessible tabs (arrow keys, Home/End). Without JS every panel stays visible. */
  var missions = document.querySelectorAll("[data-mission]");
  if (missions.length) {
    var selectMission = function (tab, focus) {
      Array.prototype.forEach.call(missions, function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
      if (focus) { tab.focus(); }
    };
    Array.prototype.forEach.call(missions, function (tab, i) {
      tab.addEventListener("click", function () {
        selectMission(tab, false);
        // On small screens the panel sits below the cards: bring it into view.
        var panelEl = document.getElementById(tab.getAttribute("aria-controls"));
        var r = panelEl.getBoundingClientRect();
        if (r.top > window.innerHeight - 120) { panelEl.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
      });
      tab.addEventListener("keydown", function (e) {
        var n = missions.length, next = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") { next = (i + 1) % n; }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { next = (i - 1 + n) % n; }
        else if (e.key === "Home") { next = 0; }
        else if (e.key === "End") { next = n - 1; }
        if (next !== null) { e.preventDefault(); selectMission(missions[next], true); }
      });
    });
    selectMission(missions[0], false);
  }

  /* Shared form helpers: analytics events, inline validation, mailto fallback ------------- */
  var MAILTO_ADDRESS = "info@copernicus-it.solutions";
  function each(selector, fn) { Array.prototype.forEach.call(document.querySelectorAll(selector), fn); }
  // GA4 events through the gtag snippet in each page head; silently skipped if analytics is blocked.
  function track(name, params) {
    if (typeof window.gtag === "function") { window.gtag("event", name, params || {}); }
  }
  // CTA links marked data-track="cta_id" send a cta_click event.
  each("[data-track]", function (el) {
    el.addEventListener("click", function () {
      track("cta_click", { cta_id: el.getAttribute("data-track"), cta_text: el.textContent.trim(), page_path: window.location.pathname });
    });
  });
  // Links marked data-event="event_name" (and data-cta-id) send that named event, e.g. ai_assessment_cta_click.
  each("[data-event]", function (el) {
    el.addEventListener("click", function () {
      track(el.getAttribute("data-event"), { cta_id: el.getAttribute("data-cta-id") || "", cta_text: el.textContent.replace(/\s+/g, " ").trim(), page_path: window.location.pathname });
    });
  });

  // Campaign attribution: remember utm_* parameters for the visit (sessionStorage), so a visitor who lands from an
  // ad and browses before submitting still carries them. Forms opt in with hidden inputs named utm_source etc.
  var UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];
  var campaign = {};
  try {
    campaign = JSON.parse(window.sessionStorage.getItem("cits_campaign") || "{}") || {};
    var params = new URLSearchParams(window.location.search);
    var fresh = UTM_KEYS.some(function (k) { return params.get(k); });
    if (fresh) {
      campaign = {};
      UTM_KEYS.forEach(function (k) { if (params.get(k)) { campaign[k] = params.get(k).slice(0, 200); } });
    }
    if (fresh || !campaign.landing_page) {
      campaign.landing_page = window.location.pathname + window.location.search;
      campaign.referrer = document.referrer ? document.referrer.slice(0, 300) : "";
    }
    window.sessionStorage.setItem("cits_campaign", JSON.stringify(campaign));
  } catch (err) { /* storage or URLSearchParams unavailable: forms are sent without campaign fields */ }
  function fillCampaign(f) {
    Object.keys(campaign).forEach(function (k) {
      var el = f.elements[k];
      if (el && el.type === "hidden") { el.value = campaign[k]; }
    });
  }
  var tz = "";
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (err) { tz = ""; }

  function fieldError(el) {
    if (el.validity.valueMissing) { return el.tagName === "SELECT" ? "Please choose an option." : "Please fill in this field."; }
    if (el.validity.typeMismatch) { return "Please enter a valid email address."; }
    if (el.validity.tooShort) { return "Please add a little more detail (at least " + el.getAttribute("minlength") + " characters)."; }
    return "";
  }
  function setError(el, text) {
    var id = el.id + "-error";
    var msg = document.getElementById(id);
    if (text) {
      if (!msg) {
        msg = document.createElement("p");
        msg.id = id;
        msg.className = "field-error";
        el.parentNode.appendChild(msg);
      }
      msg.textContent = text;
      el.setAttribute("aria-invalid", "true");
      el.setAttribute("aria-describedby", id);
    } else {
      if (msg) { msg.parentNode.removeChild(msg); }
      el.removeAttribute("aria-invalid");
      el.removeAttribute("aria-describedby");
    }
  }
  // Inline messages next to each field, focus on the first problem.
  function validateFields(container) {
    var first = null;
    Array.prototype.forEach.call(container.querySelectorAll("input, select, textarea"), function (el) {
      if (el.type === "hidden" || el.name === "_gotcha") { return; }
      var text = el.willValidate ? fieldError(el) : "";
      // minlength is not enforced by browsers on untouched values, so check it here too.
      var min = parseInt(el.getAttribute("minlength") || "0", 10);
      if (!text && min && el.value.trim() && el.value.trim().length < min) { text = "Please add a little more detail (at least " + min + " characters)."; }
      setError(el, text);
      if (text && !first) { first = el; }
    });
    if (first) { first.focus(); }
    return !first;
  }
  function liveRevalidate(f) {
    f.addEventListener("input", function (e) { if (e.target.getAttribute("aria-invalid") === "true") { setError(e.target, fieldError(e.target)); } });
  }
  function endpointReady(f) {
    var action = f.getAttribute("action") || "";
    return action.indexOf("REPLACE_WITH_FORM_ID") === -1 && typeof window.fetch === "function";
  }
  var FALLBACK_TEXT = "Your message has not been sent yet. Send it from the email draft that opens, or email " +
    MAILTO_ADDRESS + " directly.";

  /* 2. Short inquiry forms on service pages (form[data-inquiry-form]): same delivery as the contact page.
        The service is carried in a hidden "topic" field so inquiries can be identified by page. */
  each("form[data-inquiry-form]", function (f) {
    var btn = f.querySelector('button[type="submit"]');
    var st = f.querySelector(".form-status");
    function val(n) { var el = f.elements[n]; return el ? String(el.value).trim() : ""; }
    function say(text, kind) {
      if (!st) { return; }
      st.textContent = text;
      st.className = "form-status is-" + kind;
      st.hidden = false;
      st.focus();
    }
    function fillTz() { if (tz && f.elements.timezone) { f.elements.timezone.value = tz; } }
    function meta() {
      var m = { form_id: f.id, topic: val("topic"), page_path: window.location.pathname };
      if (val("interest")) { m.interest = val("interest"); }
      if (val("lead_source")) { m.lead_source = val("lead_source"); }
      return m;
    }
    var SUCCESS = f.getAttribute("data-success") || "Thank you — we will reply within one business day.";
    function fallback() {
      var subject = "Inquiry" + (val("topic") ? " (" + val("topic") + ")" : "") + " from " + val("company");
      var lines = [val("name"), val("email"), val("company")];
      if (val("phone")) { lines.push("Phone: " + val("phone")); }
      if (val("employees")) { lines.push("Employees: " + val("employees")); }
      if (val("objective")) { lines.push("Primary objective: " + val("objective")); }
      if (val("timezone")) { lines.push("Time zone: " + val("timezone")); }
      if (val("source_page")) { lines.push("Page: " + val("source_page")); }
      if (val("interest")) { lines.push("Interested in: " + val("interest")); }
      var calcField = f.elements.calculator_estimate;
      var calcText = calcField && !calcField.disabled ? String(calcField.value).trim() : "";
      track("inquiry_email_fallback", meta());
      window.location.href = "mailto:" + MAILTO_ADDRESS + "?subject=" + encodeURIComponent(subject) +
        "&body=" + encodeURIComponent(lines.join("\n") + "\n\n" + val("message") + (calcText ? "\n\nCalculator estimate:\n" + calcText : ""));
      say(FALLBACK_TEXT, "error");
    }
    fillTz();
    fillCampaign(f);
    liveRevalidate(f);
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (val("_gotcha")) { say(SUCCESS, "success"); return; }
      if (!validateFields(f)) { return; }
      if (!endpointReady(f)) { fallback(); return; }
      if (btn) { btn.disabled = true; }
      fetch(f.getAttribute("action"), { method: "POST", body: new FormData(f), headers: { "Accept": "application/json" } })
        .then(function (res) {
          if (res.ok) {
            var sent = meta();
            f.reset();
            fillTz();
            fillCampaign(f);
            track("generate_lead", sent);
            // Page scripts listen for this to record conversions only after the form service accepted the data.
            var ev;
            try { ev = new CustomEvent("inquiry:success", { bubbles: true, detail: sent }); }
            catch (err) { ev = document.createEvent("CustomEvent"); ev.initCustomEvent("inquiry:success", true, false, sent); }
            f.dispatchEvent(ev);
            say(SUCCESS, "success");
          } else {
            fallback();
          }
        })
        .catch(function () { fallback(); })
        .then(function () { if (btn) { btn.disabled = false; } });
    });
  });

  /* 3. Contact page ----------------------------------------------------- */
  var form = document.getElementById("contact-form");
  if (!form) { return; }

  // Online scheduling. Paste your Calendly event link here (e.g. "https://calendly.com/your-name/30min")
  // to switch the first option to "Choose a meeting time". Leave empty to keep "Request a call".
  var CALENDLY_URL = "https://calendly.com/rarnouxp/copernicus-it-solutions-introduction-call";

  // One name, one duration and one next step per inquiry type. Keys match ?topic= links across the site.
  var DEFAULT_TOPIC = {
    name: "30-minute introductory call",
    outcome: "An initial discussion of your priorities and a recommended next step.",
    next: "A short written note within a few days: scope, approach, delivery milestones, and estimated budget range.",
    prompt: "What are you trying to deliver, and what is in the way?"
  };
  var TOPICS = {
    "ai-assessment": {
      name: "Free 30-minute AI consultation",
      outcome: "An initial conversation about your business, your priorities, and whether the AI Opportunity Assessment is the right first step.",
      next: "If it fits, the fixed-price AI Opportunity Assessment, with its fee credited toward a qualifying implementation project.",
      prompt: "Tell us briefly about your business and what you would like to improve. You don't need to know what to automate."
    },
    "ai-training": {
      name: "30-minute AI training consultation",
      outcome: "An initial discussion of your teams, their roles, and how they use AI today.",
      next: "A proposal for role-specific AI training, scoped and priced separately.",
      prompt: "Which teams would you like to train, roughly how many people, and how do they use AI today?"
    },
    "architecture-strategy": {
      name: "30-minute Architecture & Technology Strategy call",
      outcome: "A first view of your architecture constraints, business priorities, and the decisions needed next.",
      next: "A scoped architecture and technology strategy engagement, with clear outcomes and a practical delivery roadmap.",
      prompt: "Which business objectives, architecture decisions, or investment priorities need a clear technology direction?"
    },
    "legacy-modernization": {
      name: "30-minute Legacy System Risk Review",
      outcome: "An initial discussion of technology risks, business opportunities, and appropriate next steps.",
      next: "A fixed-price Legacy System Modernization Assessment: about 2 weeks, from $12,500, scope and price agreed before we start.",
      prompt: "Which system is holding you back, what does it run, and what is at stake if it fails or cannot change?"
    },
    "ai-transformation": {
      name: "30-minute AI Transformation Consultation",
      outcome: "An initial discussion of your business objectives, where AI could change how your operations run, and the controls you need.",
      next: "A recommended starting point, such as an AI Readiness Assessment, with scope and price agreed before we start.",
      prompt: "Which business outcomes matter most, and where do people spend the most time monitoring, coordinating, or reporting today?"
    },
    "process-automation": {
      name: "30-minute Automation Opportunity Review",
      outcome: "An initial discussion of automation opportunities and whether a detailed assessment is appropriate.",
      next: "A fixed-price AI Business Process Automation Assessment: from $7,500, including a scoped pilot plan; implementation is priced separately.",
      prompt: "Which process costs you the most time, which tools does it touch, and how many people work on it?"
    },
    "opportunity-review": {
      name: "30-minute Technology Opportunity Review",
      outcome: "A candid view of what is holding your technology or operations back, and which assessment, if any, fits.",
      next: "The fixed-price assessment that fits your situation, with scope and price agreed before we start.",
      prompt: "What is holding your technology or operations back, and what would you like to change?"
    },
    "leadership": {
      name: "30-minute introductory call",
      outcome: DEFAULT_TOPIC.outcome,
      next: "A short written proposal: an assessment, a monthly advisory retainer or interim program leadership.",
      prompt: "What is the program or decision in front of you, and what is getting in the way?"
    },
    "engineering": {
      name: "30-minute introductory call",
      outcome: DEFAULT_TOPIC.outcome,
      next: "A short written note within a few days: delivery scope, technical approach, milestones, and estimated budget range.",
      prompt: "What needs to be built, integrated, modernized, or migrated, and what must be true before it goes into production?"
    },
    "application-team": {
      name: "30-minute introductory call",
      outcome: "An initial discussion of the process or feature you want to improve, and the tools it touches.",
      next: "A recommended start: a $2,500 Technology Roadmap or a First Feature Pilot from $7,500, fixed after scoping.",
      prompt: "What's one process or feature you'd like to improve, and which tools does it touch today?"
    },
    "travel": {
      name: "30-minute introductory call",
      outcome: DEFAULT_TOPIC.outcome,
      next: DEFAULT_TOPIC.next,
      prompt: "Which airline or travel platform are you changing, and what business outcomes or operational risks are driving the project?"
    }
  };

  fillCampaign(form);
  var topicSelect = form.elements.topic;
  var modeInputs = form.querySelectorAll('input[name="request_type"]');
  var scheduler = document.getElementById("scheduler");
  var panel = document.getElementById("form-panel");
  var status = document.getElementById("form-status");
  var submitBtn = form.querySelector('button[type="submit"]');
  var currentTopic = DEFAULT_TOPIC;

  function value(name) { var el = form.elements[name]; return el ? String(el.value).trim() : ""; }
  function mode() { var m = form.querySelector('input[name="request_type"]:checked'); return m && m.value === "Inquiry" ? "inquiry" : "call"; }

  // Time zone: shown to the visitor and sent with the request so we propose times that suit them.
  if (tz) {
    form.elements.timezone.value = tz;
    var tzLabel = " (" + tz.replace(/_/g, " ") + ")";
    var tzName = document.getElementById("tz-name");
    if (tzName) { tzName.textContent = tzLabel; }
    each("[data-tz-hint]", function (el) { el.textContent = tzLabel; });
  }

  function keyFromSelect() {
    var opt = topicSelect && topicSelect.options[topicSelect.selectedIndex];
    return opt ? opt.getAttribute("data-key") : null;
  }

  function applyTopic(key, fromUrl) {
    currentTopic = key && TOPICS.hasOwnProperty(key) ? TOPICS[key] : DEFAULT_TOPIC;
    each('[data-topic="name"]', function (el) { el.textContent = currentTopic.name; });
    each('[data-topic="outcome"]', function (el) { el.textContent = currentTopic.outcome; });
    each('[data-topic="next"]', function (el) { el.textContent = currentTopic.next; });
    if (form.elements.message) { form.elements.message.placeholder = currentTopic.prompt; }
    var note = document.getElementById("topic-note");
    if (note && fromUrl) { note.hidden = false; }
    updateSubject();
  }

  function updateSubject() {
    var label = value("topic");
    var kind = mode() === "call" ? "Call request" : "Inquiry";
    form.elements._subject.value = kind + (label ? " (" + label + ")" : "") + " — copernicus-it.solutions";
  }

  // Where an AI-native inquiry came from (?source=homepage|service-page|insights), for lead attribution.
  var SOURCES = { "homepage": "Homepage AI transformation section", "service-page": "AI-native service page", "insights": "Knowledge center article", "assessment-page": "AI Opportunity Assessment page", "homepage-assessment": "Homepage AI assessment section" };
  var sourceKey = (window.location.search.match(/[?&]source=([a-z-]+)/) || [])[1];
  if (form.elements.lead_source && sourceKey && SOURCES.hasOwnProperty(sourceKey)) { form.elements.lead_source.value = SOURCES[sourceKey]; }

  // Carry the topic over from the page the visitor came from: /contact/?topic=legacy-modernization
  var topicKey = (window.location.search.match(/[?&]topic=([a-z-]+)/) || [])[1];
  if (topicKey && TOPICS.hasOwnProperty(topicKey) && topicSelect) {
    Array.prototype.forEach.call(topicSelect.options, function (opt) {
      if (opt.getAttribute("data-key") === topicKey) { opt.selected = true; }
    });
    applyTopic(topicKey, true);
  } else {
    applyTopic(null, false);
  }
  if (topicSelect) { topicSelect.addEventListener("change", function () { applyTopic(keyFromSelect(), false); }); }

  // Calendly: loaded only when the visitor picks "Choose a meeting time". Calendly detects the time zone itself.
  var calendlyLoaded = false;
  function loadCalendly() {
    if (calendlyLoaded) { return; }
    calendlyLoaded = true;
    var slot = document.getElementById("calendly-slot");
    var url = CALENDLY_URL + (CALENDLY_URL.indexOf("?") === -1 ? "?" : "&") + "hide_gdpr_banner=1";
    if (value("topic")) { url += "&a1=" + encodeURIComponent("Topic: " + value("topic")); }
    // Calendly records utm_* parameters on the booking, so ad attribution survives a scheduled call.
    UTM_KEYS.forEach(function (k) { if (campaign[k]) { url += "&" + k + "=" + encodeURIComponent(campaign[k]); } });
    var widget = document.createElement("div");
    widget.className = "calendly-inline-widget";
    widget.setAttribute("data-url", url);
    slot.appendChild(widget);
    var script = document.createElement("script");
    script.src = "https://assets.calendly.com/assets/external/widget.js";
    script.async = true;
    document.body.appendChild(script);
  }

  // Confirmation once a slot is booked inside the Calendly widget.
  window.addEventListener("message", function (e) {
    if (e.origin === "https://calendly.com" && e.data && e.data.event === "calendly.event_scheduled") {
      var done = document.getElementById("schedule-status");
      if (done) { done.hidden = false; done.focus(); }
    }
  });

  if (CALENDLY_URL) {
    each('[data-label="call"]', function (el) { el.textContent = "Choose a meeting time"; });
    each('[data-label="call-desc"]', function (el) { el.textContent = "30-minute Zoom call with Renaud Arnoux-Prost. Choose a meeting time in your time zone."; });
  }

  function applyMode() {
    var m = mode();
    var scheduling = m === "call" && !!CALENDLY_URL;
    if (scheduler) { scheduler.hidden = !scheduling; }
    if (panel) { panel.hidden = scheduling; }
    if (scheduling) { loadCalendly(); }
    each("[data-mode-only]", function (el) { el.hidden = el.getAttribute("data-mode-only") !== m; });
    // A call request only needs contact details; an inquiry needs the question itself.
    var msg = form.elements.message;
    msg.required = m === "inquiry";
    if (m === "inquiry") { msg.setAttribute("minlength", "20"); } else { msg.removeAttribute("minlength"); }
    each('[data-label="message"]', function (el) { el.textContent = m === "inquiry" ? "Your question" : "What would you like to discuss?"; });
    each('[data-label="message-flag"]', function (el) {
      el.textContent = m === "inquiry" ? "(required)" : "(optional)";
      el.className = m === "inquiry" ? "req" : "opt";
    });
    if (submitBtn) { submitBtn.textContent = m === "inquiry" ? "Send inquiry" : "Request a call"; }
    updateSubject();
  }
  Array.prototype.forEach.call(modeInputs, function (input) { input.addEventListener("change", applyMode); });
  applyMode();

  // Validation: inline messages next to each field, focus on the first problem.
  function validate() { return validateFields(panel); }
  liveRevalidate(form);

  function successText() {
    return mode() === "call"
      ? "Thank you — we will propose times in your time zone within one business day."
      : "Thank you — we will reply within one business day.";
  }

  function showStatus(text, kind) {
    if (!status) { return; }
    status.textContent = text;
    status.className = "form-status is-" + kind;
    status.hidden = false;
    status.focus();
  }

  function mailtoLink() {
    var subject = (mode() === "call" ? "Call request" : "Inquiry") + (value("topic") ? " (" + value("topic") + ")" : "") + " from " + value("company");
    var lines = [value("name"), value("email")];
    if (value("phone")) { lines.push(value("phone")); }
    if (value("timezone")) { lines.push("Time zone: " + value("timezone")); }
    if (mode() === "call" && value("preferred_times")) { lines.push("Preferred times: " + value("preferred_times")); }
    var body = lines.join("\n") + "\n\n" + value("message");
    return "mailto:" + MAILTO_ADDRESS +
      "?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(body);
  }

  function fallbackToMailto() {
    window.location.href = mailtoLink();
    showStatus(FALLBACK_TEXT, "error");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    // Honeypot: a filled hidden field means a bot; pretend success and stop.
    if (value("_gotcha")) { showStatus(successText(), "success"); return; }
    if (!validate()) { return; }
    updateSubject();

    var action = form.getAttribute("action") || "";
    if (!endpointReady(form)) {
      // No form endpoint configured yet: degrade to a pre-filled mailto: link.
      fallbackToMailto();
      return;
    }

    if (submitBtn) { submitBtn.disabled = true; }
    fetch(action, { method: "POST", body: new FormData(form), headers: { "Accept": "application/json" } })
      .then(function (res) {
        if (res.ok) {
          var kind = mode();
          track("generate_lead", { form_id: form.id, topic: value("topic") || "Not specified", request_type: kind, lead_source: value("lead_source") || "Contact page", page_path: window.location.pathname });
          form.reset();
          form.querySelector('input[name="request_type"][value="' + (kind === "call" ? "Call request" : "Inquiry") + '"]').checked = true;
          if (tz) { form.elements.timezone.value = tz; }
          fillCampaign(form);
          showStatus(kind === "call"
            ? "Thank you — we will propose times in your time zone within one business day."
            : "Thank you — we will reply within one business day.", "success");
        } else {
          fallbackToMailto();
        }
      })
      .catch(function () { fallbackToMailto(); })
      .then(function () { if (submitBtn) { submitBtn.disabled = false; } });
  });
})();
