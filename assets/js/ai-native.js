/* AI-Native Enterprise Transformation page:
   1. Continuous AI loop: highlights the five stages in turn (static when reduced motion is preferred, pausable).
   2. Capacity calculator: live estimate from the visitor's inputs. Nothing leaves the browser unless the visitor
      chooses to include the estimate in the inquiry form and submits it.
   3. Engagement model links pre-select the inquiry form's "interest" field.                                    */
(function () {
  "use strict";

  function track(name, params) {
    if (typeof window.gtag === "function") { window.gtag("event", name, params || {}); }
  }
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* 1. Loop --------------------------------------------------------------- */
  var loop = document.querySelector("[data-ai-loop]");
  if (loop) {
    var nodes = loop.querySelectorAll(".ai-loop-node");
    var steps = loop.querySelectorAll(".ai-loop-steps li");
    var pauseBtn = loop.querySelector(".ai-loop-pause");
    var spin = loop.querySelector(".ai-loop-spin");
    var current = 0, timer = null;
    var setStage = function (i) {
      current = i;
      Array.prototype.forEach.call(nodes, function (n) { n.classList.toggle("is-active", +n.getAttribute("data-stage") === i); });
      Array.prototype.forEach.call(steps, function (s) { s.classList.toggle("is-active", +s.getAttribute("data-stage") === i); });
    };
    var start = function () {
      if (timer) { return; }
      timer = setInterval(function () { setStage((current + 1) % nodes.length); }, 2000);
      if (spin) { spin.style.animationPlayState = "running"; }
    };
    var stop = function () {
      clearInterval(timer);
      timer = null;
      if (spin) { spin.style.animationPlayState = "paused"; }
    };
    setStage(0);
    // Hovering or focusing a stage in the list highlights it.
    Array.prototype.forEach.call(steps, function (s) {
      s.addEventListener("mouseenter", function () { setStage(+s.getAttribute("data-stage")); });
    });
    if (!reduced) {
      pauseBtn.hidden = false;
      // Run only while visible, to save battery and keep the stages in sync with what the visitor sees.
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (entries) {
          if (pauseBtn.getAttribute("aria-pressed") === "true") { return; }
          if (entries[0].isIntersecting) { start(); } else { stop(); }
        }).observe(loop);
      } else {
        start();
      }
      pauseBtn.addEventListener("click", function () {
        var paused = pauseBtn.getAttribute("aria-pressed") === "true";
        pauseBtn.setAttribute("aria-pressed", paused ? "false" : "true");
        pauseBtn.textContent = paused ? "Pause animation" : "Play animation";
        if (paused) { start(); } else { stop(); }
      });
    }
  }

  /* 2. Calculator ----------------------------------------------------------- */
  var calc = document.querySelector("[data-ai-calc]");
  var calcSummaryText = "";
  if (calc) {
    var money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
    var num = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
    var one = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    var LIMITS = { employees: [1, 500], hours: [1, 40], cost: [15, 200], rate: [0, 80] };
    var engaged = false;

    var input = function (name) { return calc.querySelector('input[name="' + name + '"]'); };
    var clamp = function (v, lo, hi) { return Math.min(hi, Math.max(lo, v)); };
    // Required inputs: fall back to the minimum while a field is being edited and is temporarily empty.
    var required = function (name) {
      var v = parseFloat(input(name).value);
      var lim = LIMITS[name];
      return isNaN(v) ? lim[0] : clamp(v, lim[0], lim[1]);
    };
    // Optional costs: null when not supplied, so net figures are never invented.
    var optional = function (name) {
      var raw = input(name).value.trim();
      if (raw === "") { return null; }
      var v = parseFloat(raw);
      return isNaN(v) || v < 0 ? null : v;
    };
    var out = function (key, text, placeholder) {
      var el = calc.querySelector('[data-out="' + key + '"]');
      el.textContent = text;
      el.classList.toggle("is-placeholder", !!placeholder);
    };

    var compute = function () {
      var employees = required("employees"), hours = required("hours"), cost = required("cost"), rate = required("rate") / 100;
      var monthly = optional("monthly"), impl = optional("impl");
      var eligible = employees * hours * 52;
      var recovered = eligible * rate;
      var fte = recovered / 2080;
      var gross = recovered * cost;
      var r = { employees: employees, hours: hours, cost: cost, rate: rate, monthly: monthly, impl: impl,
        eligible: eligible, recovered: recovered, fte: fte, gross: gross, net: null, first: null, payback: null };
      if (monthly !== null) { r.net = gross - monthly * 12; }
      if (r.net !== null && impl !== null) {
        r.first = r.net - impl;
        if (r.net > 0) { r.payback = impl / (r.net / 12); }
      }
      return r;
    };

    var render = function () {
      var r = compute();
      out("eligible", num.format(r.eligible));
      out("recovered", num.format(r.recovered));
      out("fte", one.format(r.fte) + " FTE");
      out("gross", money.format(r.gross));
      if (r.net === null) { out("net", "Add a monthly operating cost", true); }
      else { out("net", money.format(r.net)); }
      if (r.net === null || r.impl === null) {
        out("first", "Add both cost estimates", true);
        out("payback", "Add both cost estimates", true);
      } else {
        out("first", money.format(r.first));
        if (r.impl === 0) { out("payback", "No implementation cost entered", true); }
        else if (r.net <= 0) { out("payback", "Not reached: operating costs exceed the capacity value", true); }
        else { out("payback", one.format(r.payback) + " months"); }
      }
      var lines = [
        "Employees: " + num.format(r.employees),
        "Weekly eligible hours per employee: " + num.format(r.hours),
        "Loaded hourly labor cost: " + money.format(r.cost),
        "Effective automation rate: " + Math.round(r.rate * 100) + "%",
        "Monthly AI operating cost: " + (r.monthly === null ? "not provided" : money.format(r.monthly)),
        "One-time implementation cost: " + (r.impl === null ? "not provided" : money.format(r.impl)),
        "Annual eligible hours: " + num.format(r.eligible),
        "Annual hours potentially recovered: " + num.format(r.recovered),
        "Equivalent full-time capacity: " + one.format(r.fte) + " FTE",
        "Gross annual capacity value: " + money.format(r.gross)
      ];
      if (r.net !== null) { lines.push("Net annual capacity value: " + money.format(r.net)); }
      if (r.first !== null) { lines.push("First-year net capacity value: " + money.format(r.first)); }
      if (r.payback !== null) { lines.push("Illustrative payback: " + one.format(r.payback) + " months"); }
      calcSummaryText = lines.join("\n");
      return r;
    };

    // Screen readers get one short summary after the visitor pauses, not an announcement per slider step.
    var announceTimer = null;
    var announce = function (r) {
      clearTimeout(announceTimer);
      announceTimer = setTimeout(function () {
        calc.querySelector("[data-calc-summary]").textContent = "Estimate updated: " + num.format(r.recovered) +
          " hours a year potentially recovered, gross value " + money.format(r.gross) + ".";
      }, 900);
    };

    var onChange = function () {
      var r = render();
      announce(r);
      if (!engaged) { engaged = true; track("calculator_engagement", { page_path: window.location.pathname }); }
    };

    Array.prototype.forEach.call(calc.querySelectorAll('input[type="range"]'), function (range) {
      var box = document.getElementById(range.getAttribute("data-pair"));
      range.addEventListener("input", function () { box.value = range.value; onChange(); });
      box.addEventListener("input", function () {
        var v = parseFloat(box.value);
        if (!isNaN(v)) { range.value = clamp(v, +range.min, +range.max); }
        onChange();
      });
      // On leaving the field, show the value actually used.
      box.addEventListener("change", function () {
        var v = required(box.name);
        box.value = v;
        range.value = v;
        render();
      });
    });
    ["monthly", "impl"].forEach(function (n) { input(n).addEventListener("input", onChange); });
    calc.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); });
    render();

    // "Discuss Your Transformation Potential": attach the estimate to the inquiry form (not sent until submit).
    var discuss = calc.querySelector("[data-calc-discuss]");
    var inquiry = document.getElementById("ai-inquiry");
    if (discuss && inquiry) {
      var attach = inquiry.querySelector("[data-calc-attach]");
      var field = inquiry.querySelector("[data-calc-field]");
      var preview = inquiry.querySelector("[data-calc-preview]");
      var include = document.getElementById("ai-include-calc");
      var sync = function () { field.disabled = !include.checked; preview.hidden = !include.checked; };
      include.addEventListener("change", sync);
      discuss.addEventListener("click", function () {
        render();
        field.value = calcSummaryText;
        preview.textContent = calcSummaryText;
        attach.hidden = false;
        include.checked = true;
        sync();
        inquiry.elements.lead_source.value = "ROI calculator";
        track("calculator_consultation_click", { page_path: window.location.pathname });
        document.getElementById("inquiry").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
        inquiry.elements.name.focus({ preventScroll: true });
      });
      // After a successful send the form resets: hide the attachment again.
      inquiry.addEventListener("reset", function () {
        setTimeout(function () { attach.hidden = true; field.value = ""; field.disabled = true; inquiry.elements.lead_source.value = "AI-native service page"; }, 0);
      });
    }
  }

  /* 3. Engagement model links pre-select the interest --------------------- */
  var form = document.getElementById("ai-inquiry");
  Array.prototype.forEach.call(document.querySelectorAll("[data-interest]"), function (link) {
    link.addEventListener("click", function () {
      if (!form) { return; }
      var interest = link.getAttribute("data-interest");
      form.elements.interest.value = interest;
      var src = { "AI Readiness Assessment": "AI readiness assessment", "Managed AI Operations": "Managed AI operations" }[interest];
      if (src && form.elements.lead_source.value !== "ROI calculator") { form.elements.lead_source.value = src; }
      setTimeout(function () { form.elements.name.focus({ preventScroll: true }); }, 400);
    });
  });
})();
