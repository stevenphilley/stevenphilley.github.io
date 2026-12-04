/* Page controller for the virial desk. The arithmetic lives in virial.js. */
(function () {
  "use strict";
  var V = window.Virial;
  var desk = document.querySelector(".subnav-desk");
  var phone = document.getElementById("phone-sections");
  if (desk && phone) phone.innerHTML = desk.innerHTML;
  if (!V) return;

  var preset0 = V.presetById("zwicky-coma");
  var state = {
    id: preset0.id,
    name: preset0.name,
    k: V.DEFAULT_K,
    sigmaKms: preset0.sigmaKms,
    radiusM: preset0.radiusM,
    unit: preset0.unit,
    luminosity: preset0.luminosity,
    hasLuminosity: true,
    upsilon: V.DEFAULT_UPSILON
  };
  var axis = null;
  var problems = {};
  var canvas = document.getElementById("virial-canvas");
  var helpBtn = document.getElementById("virial-help");
  var helpDialog = document.getElementById("virial-help-dialog");
  var previously = null;
  var scrollLock = "";

  function cssVar(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }
  function colors() {
    return {
      ink: cssVar("--ink", "#e8e6e1"),
      soft: cssVar("--ink-soft", "#9b9a96"),
      muted: cssVar("--muted", "#63666e"),
      accent: cssVar("--accent", "#c8b48a"),
      line: cssVar("--line", "#2c303a")
    };
  }
  function font(px) {
    return px + "px " + cssVar("--font-ui", "IBM Plex Mono, ui-monospace, monospace");
  }
  function log10(x) {
    return Math.log(x) / Math.LN10;
  }
  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }
  function setField(id, text) {
    var el = document.getElementById(id);
    if (!el || document.activeElement === el) return;
    if (el.getAttribute("aria-invalid") === "true") return;
    if (el.value !== text) el.value = text;
  }
  function setProblem(key, message) {
    if (message) problems[key] = message;
    else delete problems[key];
  }
  function problemText() {
    var keys = Object.keys(problems);
    return keys.length ? problems[keys[0]] : "";
  }
  function press(id) {
    var buttons = document.querySelectorAll("#preset-kind button");
    var i;
    for (i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute("data-preset") === id;
      buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }
  function markRow(id) {
    var rows = document.querySelectorAll("#preset-rows tr");
    var i;
    for (i = 0; i < rows.length; i++) {
      rows[i].className = rows[i].getAttribute("data-preset") === id ? "is-on" : "";
    }
  }
  function fillStats(sc) {
    var ul = document.getElementById("stats");
    if (!ul) return;
    var rows = [
      ["Prefactor k", sc.kText],
      ["Dispersion", sc.sigmaText],
      ["Radius", sc.radiusText],
      ["Mass", sc.massKgText],
      ["Mass", sc.massSolarText],
      ["Other k", sc.otherText],
      ["Luminosity", sc.luminosityText],
      ["Assumed stellar Υ", V.formatK(sc.upsilon)],
      ["Stellar mass Υ L", sc.stellarText],
      ["Mass-to-light", sc.ratioText],
      ["Missing fraction", sc.fractionText]
    ];
    ul.textContent = "";
    var i;
    for (i = 0; i < rows.length; i++) {
      var li = document.createElement("li");
      var k = document.createElement("span");
      k.className = "k";
      k.textContent = rows[i][0];
      var v = document.createElement("span");
      v.className = "v";
      v.textContent = rows[i][1];
      li.appendChild(k);
      li.appendChild(v);
      ul.appendChild(li);
    }
  }
  function showError(msg) {
    var el = document.getElementById("field-error");
    if (!el) return;
    if (msg) {
      el.hidden = false;
      el.textContent = msg;
    } else {
      el.hidden = true;
      el.textContent = "";
    }
  }
  function invalid(id, on) {
    var el = document.getElementById(id);
    if (el) el.setAttribute("aria-invalid", on ? "true" : "false");
  }
  function clearPreset() {
    state.id = "";
    state.name = "Typed";
  }
  function applyPreset(id) {
    var p = V.presetById(id);
    if (!p) return;
    var active = document.activeElement;
    if (active && active.blur && (active.tagName === "INPUT" || active.tagName === "SELECT")) active.blur();
    problems = {};
    invalid("sigma", false);
    invalid("radius", false);
    invalid("luminosity", false);
    invalid("upsilon", false);
    state.id = p.id;
    state.name = p.name;
    state.sigmaKms = p.sigmaKms;
    state.radiusM = p.radiusM;
    state.unit = p.unit;
    state.hasLuminosity = p.hasLuminosity;
    state.luminosity = p.hasLuminosity ? p.luminosity : null;
    render();
  }
  function readSigma() {
    var el = document.getElementById("sigma");
    var n = V.parsePositive(el ? el.value : "");
    var bad = !(n > 0);
    invalid("sigma", bad);
    setProblem("sigma", bad ? "The dispersion has to be a positive number." : "");
    if (bad) return false;
    clearPreset();
    state.sigmaKms = n;
    return true;
  }
  function readRadius() {
    var el = document.getElementById("radius");
    var n = V.parsePositive(el ? el.value : "");
    var bad = !(n > 0);
    invalid("radius", bad);
    setProblem("radius", bad ? "The radius has to be a positive number." : "");
    if (bad) return false;
    clearPreset();
    state.radiusM = n * V.unitMetres(state.unit);
    return true;
  }
  function readL() {
    var el = document.getElementById("luminosity");
    if (!el) return;
    var raw = el.value.trim();
    if (!raw) {
      invalid("luminosity", false);
      setProblem("luminosity", "");
      clearPreset();
      state.hasLuminosity = false;
      state.luminosity = null;
      return;
    }
    var n = V.parsePositive(raw);
    var bad = !(n > 0);
    invalid("luminosity", bad);
    setProblem("luminosity", bad ? "The luminosity has to be a positive number, or blank." : "");
    if (bad) return;
    clearPreset();
    state.hasLuminosity = true;
    state.luminosity = n;
  }
  function readUpsilon() {
    var el = document.getElementById("upsilon");
    var raw = el ? el.value.trim() : "";
    var n = raw === "" ? NaN : Number(raw);
    var bad = !(isFinite(n) && n >= 0);
    invalid("upsilon", bad);
    setProblem("upsilon", bad ? "The stellar mass-to-light ratio has to be zero or positive." : "");
    if (bad) return;
    state.upsilon = n;
  }
  function sizeCanvas() {
    if (!canvas) return null;
    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(280, Math.round(rect.width || canvas.clientWidth || 640));
    var h = Math.round(w * 0.62);
    if (h < 280) h = 280;
    if (h > 520) h = 520;
    canvas.style.height = h + "px";
    var pw = Math.round(w * dpr);
    var ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    var ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }
  function draw(sc) {
    var fit = sizeCanvas();
    if (!fit) return;
    var ctx = fit.ctx;
    var w = fit.w;
    var h = fit.h;
    var padL = 64;
    var padR = 14;
    var padT = 16;
    var padB = 32;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    ctx.clearRect(0, 0, w, h);
    if (!(plotW > 40) || !(plotH > 40) || !sc.ok) return;
    var sMin = 10;
    var sMax = 2000;
    var line = V.series(sc.k, sc.radiusM, sMin, sMax, 80);
    var marks = V.markers(sc.k);
    var masses = [];
    var i;
    for (i = 0; i < line.length; i++) {
      if (line[i].massSolar > 0) masses.push(line[i].massSolar);
    }
    for (i = 0; i < marks.length; i++) {
      if (marks[i].massSolar > 0) masses.push(marks[i].massSolar);
    }
    if (sc.massSolar > 0) masses.push(sc.massSolar);
    if (!masses.length) return;
    var mLo = masses[0];
    var mHi = masses[0];
    for (i = 1; i < masses.length; i++) {
      if (masses[i] < mLo) mLo = masses[i];
      if (masses[i] > mHi) mHi = masses[i];
    }
    var y0 = Math.pow(10, Math.floor(log10(mLo)));
    var y1 = Math.pow(10, Math.ceil(log10(mHi)));
    if (!(y1 > y0)) y1 = y0 * 10;
    axis = { padL: padL, plotW: plotW, sMin: sMin, sMax: sMax };
    function xOf(s) {
      var t = (log10(s) - log10(sMin)) / (log10(sMax) - log10(sMin));
      return padL + t * plotW;
    }
    function yOf(m) {
      var t = (log10(m) - log10(y0)) / (log10(y1) - log10(y0));
      return padT + plotH - t * plotH;
    }
    var col = colors();
    ctx.lineWidth = 1;
    ctx.strokeStyle = col.line;
    ctx.fillStyle = col.muted;
    ctx.font = font(10);
    ctx.textBaseline = "middle";
    var exp;
    for (exp = Math.round(log10(y0)); exp <= Math.round(log10(y1)) + 1e-9; exp++) {
      var y = yOf(Math.pow(10, exp));
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
      ctx.fillText("10^" + exp, 6, y);
    }
    var xt = [10, 100, 1000];
    ctx.textBaseline = "alphabetic";
    for (i = 0; i < xt.length; i++) {
      var x = xOf(xt[i]);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
      ctx.fillText(String(xt[i]), x - 10, h - 10);
    }
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (i = 0; i < line.length; i++) {
      var px = xOf(line[i].sigmaKms);
      var py = yOf(line[i].massSolar);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.font = font(10);
    ctx.textBaseline = "bottom";
    for (i = 0; i < marks.length; i++) {
      var mk = marks[i];
      if (!(mk.sigmaKms >= sMin && mk.sigmaKms <= sMax && mk.massSolar > 0)) continue;
      var mx = xOf(mk.sigmaKms);
      var my = yOf(mk.massSolar);
      ctx.beginPath();
      ctx.fillStyle = mk.id === sc.id ? col.accent : "#6ea4b8";
      ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.soft;
      ctx.fillText(mk.name, mx + 6, my - 4);
    }
    if (sc.sigmaKms >= sMin && sc.sigmaKms <= sMax && sc.massSolar > 0) {
      ctx.beginPath();
      ctx.fillStyle = col.ink;
      ctx.arc(xOf(sc.sigmaKms), yOf(sc.massSolar), 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function render() {
    var sc = V.scene(state);
    showError(problemText());
    setText("d-tier", sc.id ? "Preset · cited inputs" : "Typed");
    setText("d-title", sc.name);
    setText("d-range", sc.ok ? (sc.massSolarText + " · k = " + sc.kText) : "—");
    setText("d-why", sc.why);
    setText("orbit-hint", sc.ok ? ("log M versus log σ · this R · k = " + sc.kText) : "The plot waits on a positive σ and R");
    fillStats(sc);
    press(sc.id);
    markRow(sc.id);
    setField("sigma", sc.sigmaField);
    setField("radius", sc.radiusField);
    var unit = document.getElementById("unit");
    if (unit && document.activeElement !== unit) unit.value = state.unit;
    var factor = document.getElementById("factor");
    if (factor && document.activeElement !== factor && (String(state.k) === "3" || String(state.k) === "5")) factor.value = String(state.k);
    var lum = state.hasLuminosity && state.luminosity > 0 ? String(state.luminosity) : "";
    setField("luminosity", lum);
    setField("upsilon", String(state.upsilon));
    var sigmaRange = document.getElementById("sigma-range");
    if (sigmaRange && state.sigmaKms > 0) {
      var t = V.sliderT(state.sigmaKms, V.SIGMA_MIN, V.SIGMA_MAX);
      sigmaRange.value = String(Math.round(t * V.SLIDER_STEPS));
      sigmaRange.setAttribute("aria-valuetext", sc.sigmaText);
    }
    var radiusRange = document.getElementById("radius-range");
    if (radiusRange && state.radiusM > 0) {
      var lim = V.radiusLimits(state.unit);
      var shown = V.radiusInUnit(state.radiusM, state.unit);
      var rt = V.sliderT(shown, lim.min, lim.max);
      radiusRange.value = String(Math.round(rt * V.SLIDER_STEPS));
      radiusRange.setAttribute("aria-valuetext", sc.radiusText);
    }
    if (canvas) canvas.setAttribute("aria-label", sc.aria);
    draw(sc);
  }

  var presetButtons = document.querySelectorAll("#preset-kind button");
  var b;
  for (b = 0; b < presetButtons.length; b++) {
    presetButtons[b].addEventListener("click", function (ev) {
      applyPreset(ev.currentTarget.getAttribute("data-preset"));
    });
  }
  function bindInput(id, reader) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", function () {
      reader();
      render();
    });
    el.addEventListener("change", function () {
      reader();
      el.blur();
      render();
    });
  }
  bindInput("sigma", readSigma);
  bindInput("radius", readRadius);
  bindInput("luminosity", readL);
  bindInput("upsilon", readUpsilon);

  var factorEl = document.getElementById("factor");
  if (factorEl) {
    factorEl.addEventListener("change", function () {
      var n = Number(factorEl.value);
      if (n === 3 || n === 5) state.k = n;
      render();
    });
  }
  var unitEl = document.getElementById("unit");
  if (unitEl) {
    unitEl.addEventListener("change", function () {
      var next = unitEl.value === "kpc" ? "kpc" : "Mpc";
      state.unit = next;
      render();
    });
  }
  var sigmaRange = document.getElementById("sigma-range");
  if (sigmaRange) {
    sigmaRange.addEventListener("input", function () {
      clearPreset();
      setProblem("sigma", "");
      invalid("sigma", false);
      var t = Number(sigmaRange.value) / V.SLIDER_STEPS;
      state.sigmaKms = V.sliderValue(t, V.SIGMA_MIN, V.SIGMA_MAX);
      render();
    });
  }
  var radiusRange = document.getElementById("radius-range");
  if (radiusRange) {
    radiusRange.addEventListener("input", function () {
      clearPreset();
      setProblem("radius", "");
      invalid("radius", false);
      var lim = V.radiusLimits(state.unit);
      var t = Number(radiusRange.value) / V.SLIDER_STEPS;
      var shown = V.sliderValue(t, lim.min, lim.max);
      state.radiusM = shown * V.unitMetres(state.unit);
      render();
    });
  }
  if (canvas) {
    canvas.addEventListener("pointerup", function (ev) {
      if (helpDialog && !helpDialog.hidden) return;
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      if (!axis) return;
      var rect = canvas.getBoundingClientRect();
      var t = (ev.clientX - rect.left - axis.padL) / axis.plotW;
      if (t < 0) t = 0;
      if (t > 1) t = 1;
      clearPreset();
      state.sigmaKms = axis.sMin * Math.pow(axis.sMax / axis.sMin, t);
      render();
    });
    canvas.addEventListener("keydown", function (ev) {
      if (helpDialog && !helpDialog.hidden) return;
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
      ev.preventDefault();
      var factor = ev.shiftKey ? Math.pow(10, 0.1) : Math.pow(10, 0.02);
      clearPreset();
      state.sigmaKms = state.sigmaKms * (ev.key === "ArrowRight" ? factor : 1 / factor);
      if (state.sigmaKms < V.SIGMA_MIN) state.sigmaKms = V.SIGMA_MIN;
      if (state.sigmaKms > V.SIGMA_MAX) state.sigmaKms = V.SIGMA_MAX;
      render();
    });
  }

  function focusables() {
    if (!helpDialog) return [];
    return Array.prototype.slice.call(helpDialog.querySelectorAll("button, a, input, select, [tabindex='0']")).filter(function (el) {
      return !el.disabled && el.offsetParent !== null;
    });
  }
  function openHelp() {
    if (!helpDialog || !helpBtn) return;
    previously = document.activeElement;
    helpDialog.hidden = false;
    helpBtn.setAttribute("aria-expanded", "true");
    scrollLock = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    var close = helpDialog.querySelector("[data-help-close]");
    if (close) close.focus();
  }
  function closeHelp() {
    if (!helpDialog || !helpBtn) return;
    helpDialog.hidden = true;
    helpBtn.setAttribute("aria-expanded", "false");
    document.body.style.overflow = scrollLock;
    if (previously && previously.focus) previously.focus();
  }
  if (helpBtn && helpDialog) {
    helpBtn.addEventListener("click", function () {
      if (helpDialog.hidden) openHelp();
      else closeHelp();
    });
    helpDialog.addEventListener("click", function (ev) {
      if (ev.target === helpDialog) closeHelp();
    });
    var closers = helpDialog.querySelectorAll("[data-help-close]");
    var c;
    for (c = 0; c < closers.length; c++) closers[c].addEventListener("click", closeHelp);
    document.addEventListener("keydown", function (ev) {
      if (helpDialog.hidden) {
        var tag = ev.target && ev.target.tagName;
        if (ev.key === "?" && !ev.metaKey && !ev.ctrlKey && !ev.altKey && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
          ev.preventDefault();
          openHelp();
        }
        return;
      }
      if (ev.key === "Escape") { ev.preventDefault(); closeHelp(); return; }
      if (ev.key !== "Tab") return;
      var nodes = focusables();
      if (!nodes.length) { ev.preventDefault(); return; }
      var first = nodes[0];
      var lastNode = nodes[nodes.length - 1];
      var active = document.activeElement;
      if (ev.shiftKey && (active === first || !helpDialog.contains(active))) {
        ev.preventDefault();
        lastNode.focus();
      } else if (!ev.shiftKey && active === lastNode) {
        ev.preventDefault();
        first.focus();
      }
    });
  }

  window.addEventListener("resize", render);
  if (window.ResizeObserver && canvas && canvas.parentElement) new ResizeObserver(render).observe(canvas.parentElement);
  if (window.MutationObserver) {
    new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-font"] });
  }
  render();
})();
