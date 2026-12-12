/* AI Opportunity Assessment page (/solutions/ai-opportunity-assessment/)
   1. Analytics: ai_assessment_page_view on load, ai_assessment_form_start on the first interaction with the request
      form, ai_assessment_form_submit only after the form service has accepted the submission (site.js fires
      "inquiry:success" at that point). CTA and consultation clicks are sent by site.js from data-event attributes.
   2. Optional LinkedIn Ads conversion on the same successful submission, when a conversion ID is configured in
      config/ai-assessment.json (synced to the form's data-li-conversion attribute).
   3. Mobile sticky "Book" bar: shown while the hero buttons are off screen, hidden while the request form is on screen.               */
(function () {
  "use strict";

  function track(name, params) {
    if (typeof window.gtag === "function") { window.gtag("event", name, params || {}); }
  }
  var form = document.getElementById("ai-assessment-request");
  var price = form ? Number(form.getAttribute("data-offer-price")) || undefined : undefined;
  var base = { page_path: window.location.pathname, value: price, currency: "USD" };
  function withBase(extra) {
    var o = {};
    Object.keys(base).forEach(function (k) { if (base[k] !== undefined) { o[k] = base[k]; } });
    Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; });
    return o;
  }
  function campaign() {
    try { return JSON.parse(window.sessionStorage.getItem("cits_campaign") || "{}") || {}; } catch (err) { return {}; }
  }

  /* 1. Analytics -------------------------------------------------------------- */
  var c = campaign();
  track("ai_assessment_page_view", withBase({ utm_source: c.utm_source || "", utm_medium: c.utm_medium || "", utm_campaign: c.utm_campaign || "" }));

  if (form) {
    var started = false;
    var onStart = function (e) {
      if (started || !e.target || e.target.type === "hidden" || e.target.name === "_gotcha") { return; }
      started = true;
      track("ai_assessment_form_start", withBase({ form_id: form.id }));
    };
    form.addEventListener("focusin", onStart);
    form.addEventListener("input", onStart);

    // Remember the chosen objective and size at submit time: site.js resets the form before signaling success.
    var chosen = {};
    form.addEventListener("submit", function () {
      chosen = { objective: form.elements.objective.value, employees: form.elements.employees.value };
    });
    form.addEventListener("inquiry:success", function () {
      track("ai_assessment_form_submit", withBase({ form_id: form.id, objective: chosen.objective || "", employees: chosen.employees || "" }));
      /* 2. LinkedIn conversion (the Insight Tag is loaded on every page) */
      var conversionId = form.getAttribute("data-li-conversion");
      if (conversionId && typeof window.lintrk === "function") { window.lintrk("track", { conversion_id: Number(conversionId) }); }
    });
  }

  /* 3. Sticky mobile CTA ---------------------------------------------------- */
  var sticky = document.querySelector("[data-aoa-sticky]");
  // Watch the hero buttons, not the whole hero: on phones they start below the fold, and the bar covers that gap.
  var hero = document.querySelector(".aoa-hero .hero-actions");
  var request = document.getElementById("request");
  if (sticky && hero && request && "IntersectionObserver" in window) {
    var heroVisible = true, requestVisible = false;
    var update = function () { sticky.hidden = heroVisible || requestVisible; };
    new IntersectionObserver(function (entries) {
      heroVisible = entries[0].isIntersecting;
      update();
    }).observe(hero);
    new IntersectionObserver(function (entries) {
      requestVisible = entries[0].isIntersecting;
      update();
    }).observe(request);
  }
})();
