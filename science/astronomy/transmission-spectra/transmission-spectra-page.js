/* Page controller. The arithmetic lives in transmission-spectra.js. */
(function () {
  "use strict";
  var Ts = window.TransmissionSpectra;
  var desk = document.querySelector(".subnav-desk");
  var phone = document.getElementById("phone-sections");
  if (desk && phone) phone.innerHTML = desk.innerHTML;
  if (!Ts) return;

  var opening = Ts.presetById("wasp-39b");
  var state = {
    preset: opening.id,
    rStar: opening.rStar,
    rp: opening.rp,
    mp: opening.mp,
    unit: opening.unit,
    T: opening.T,
    mu: opening.mu,
    n: opening.n
  };
  var problems = {};
  var aspects = {};
  var helpBtn = document.getElementById("ts-help");
  var helpDialog = document.getElementById("ts-help-dialog");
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
      line: cssVar("--line", "#2c303a"),
      base: cssVar("--base-2", "#14161c")
    };
  }
  function font(px) {
    return px + "px " + cssVar("--font-ui", "IBM Plex Mono, ui-monospace, monospace");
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
  function invalid(id, on) {
    var el = document.getElementById(id);
    if (el) el.setAttribute("aria-invalid", on ? "true" : "false");
  }
  function showError(msg) {
    var el = document.getElementById("ts-err");
    if (!el) return;
    if (msg) {
      el.hidden = false;
      el.textContent = msg;
    } else {
      el.hidden = true;
      el.textContent = "";
    }
  }
  function press(selector, attr, id) {
    var buttons = document.querySelectorAll(selector);
    var i;
    for (i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute(attr) === id;
      buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }
  function trimNum(x, digits) {
    if (!isFinite(x)) return "";
    var s = x.toFixed(digits);
    if (s.indexOf(".") === -1) return s;
    return s.replace(/0+$/, "").replace(/\.$/, "");
  }
  function fieldText(key) {
    if (key === "rStar") return trimNum(state.rStar, 4);
    if (key === "rp") return trimNum(state.rp, 4);
    if (key === "mp") return trimNum(state.mp, 4);
    if (key === "T") {
      var preset = state.preset ? Ts.presetById(state.preset) : null;
      if (preset && preset.tLabel && preset.T === state.T) return preset.tLabel;
      return Ts.formatT(state.T);
    }
    if (key === "mu") return Ts.formatMu(state.mu);
    if (key === "n") return Ts.formatT(state.n);
    return "";
  }
  function rpRange() { return Ts.radiusRange(state.unit); }
  function mpRange() { return Ts.massRange(state.unit); }

  function fit(canvas) {
    if (!aspects[canvas.id]) aspects[canvas.id] = canvas.height / canvas.width;
    var cssW = canvas.clientWidth || 640;
    /* Lock the layout height. The bitmap attributes must not change the
       CSS box, or a scrollbar can bounce the ResizeObserver forever. */
    var cssH = Math.max(1, Math.round(cssW * aspects[canvas.id]));
    if (canvas.style.height !== cssH + "px") canvas.style.height = cssH + "px";
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var bw = Math.max(1, Math.round(cssW * dpr));
    var bh = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    var ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: cssW, h: cssH };
  }

  function frame(ctx, w, h, pad) {
    ctx.strokeStyle = colors().line;
    ctx.lineWidth = 1;
    ctx.strokeRect(pad.l + 0.5, pad.t + 0.5, w - pad.l - pad.r, h - pad.t - pad.b);
  }

  /* Bump widths are a drawing so the marks can be seen. They are not line profiles. */
  function bumpWidth(id) {
    if (id === "h2o") return 0.16;
    if (id === "co2") return 0.10;
    return 0.05;
  }
  function envelope(lam) {
    var m = 0;
    var i;
    for (i = 0; i < Ts.FEATURES.length; i++) {
      var f = Ts.FEATURES[i];
      var z = (lam - f.micron) / bumpWidth(f.id);
      var g = Math.exp(-0.5 * z * z);
      if (g > m) m = g;
    }
    return m;
  }

  function drawSpectrum(sc) {
    var canvas = document.getElementById("spec-canvas");
    if (!canvas) return;
    var box = fit(canvas);
    if (!box) return;
    var ctx = box.ctx;
    var w = box.w;
    var h = box.h;
    var col = colors();
    ctx.clearRect(0, 0, w, h);
    var pad = { l: 62, r: 14, t: 18, b: 34 };
    var plotW = w - pad.l - pad.r;
    var plotH = h - pad.t - pad.b;
    var yMax = sc.depth + sc.signal * 1.55;
    var yMin = sc.depth - sc.signal * 0.35;
    if (!(yMax > yMin)) {
      yMax = sc.depth * 1.002;
      yMin = sc.depth * 0.998;
    }
    function xOf(lam) {
      return pad.l + (lam - Ts.LAMBDA_MIN) / (Ts.LAMBDA_MAX - Ts.LAMBDA_MIN) * plotW;
    }
    function yOf(v) {
      return pad.t + (yMax - v) / (yMax - yMin) * plotH;
    }
    frame(ctx, w, h, pad);
    ctx.strokeStyle = col.line;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pad.l, yOf(sc.depth));
    ctx.lineTo(w - pad.r, yOf(sc.depth));
    ctx.moveTo(pad.l, yOf(sc.depth + sc.signal));
    ctx.lineTo(w - pad.r, yOf(sc.depth + sc.signal));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    var steps = 240;
    var s;
    for (s = 0; s <= steps; s++) {
      var lam = Ts.LAMBDA_MIN + (Ts.LAMBDA_MAX - Ts.LAMBDA_MIN) * s / steps;
      var y = yOf(sc.depth + sc.signal * envelope(lam));
      if (s === 0) ctx.moveTo(xOf(lam), y);
      else ctx.lineTo(xOf(lam), y);
    }
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.fillStyle = col.muted;
    ctx.font = font(10);
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    var fi;
    for (fi = 0; fi < Ts.FEATURES.length; fi++) {
      var f = Ts.FEATURES[fi];
      var x = xOf(f.micron);
      ctx.strokeStyle = col.line;
      ctx.beginPath();
      ctx.moveTo(x, yOf(sc.depth));
      ctx.lineTo(x, yOf(sc.depth + sc.signal * 0.15));
      ctx.stroke();
      ctx.fillStyle = col.soft;
      ctx.fillText(f.label, x, yOf(sc.depth + sc.signal) - 6);
    }
    ctx.fillStyle = col.muted;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("wavelength, μm · schematic", pad.l + plotW / 2, h - pad.b + 8);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("depth", pad.l - 8, yOf(sc.depth));
    ctx.fillText("+ΔD", pad.l - 8, yOf(sc.depth + sc.signal));
    canvas.setAttribute("aria-label", sc.aria);
  }

  function drawLimb(sc) {
    var canvas = document.getElementById("limb-canvas");
    if (!canvas) return;
    var box = fit(canvas);
    if (!box) return;
    var ctx = box.ctx;
    var w = box.w;
    var h = box.h;
    var col = colors();
    ctx.clearRect(0, 0, w, h);
    var rsDraw = Math.min(h * 0.72, w * 0.46);
    var starX = w * 0.34;
    var starY = h * 0.52;
    var rpTrue = rsDraw * (sc.rPlanetM / sc.rStarM);
    var rpDraw = rpTrue;
    var planetExaggerated = false;
    if (rpDraw < 28) {
      rpDraw = 28;
      planetExaggerated = true;
    }
    var ring = rpDraw * sc.nhOverRp;
    var ringExaggerated = false;
    if (ring < 5) {
      ring = 5;
      ringExaggerated = true;
    }
    var planetX = starX + rsDraw - rpDraw * 0.35;
    var planetY = starY;
    ctx.beginPath();
    ctx.arc(starX, starY, rsDraw, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(200,180,138,0.10)";
    ctx.fill();
    ctx.strokeStyle = col.soft;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(planetX, planetY, rpDraw + ring, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(200,180,138,0.28)";
    ctx.fill();
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(planetX, planetY, rpDraw, 0, Math.PI * 2);
    ctx.fillStyle = col.base;
    ctx.fill();
    ctx.strokeStyle = col.ink;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.fillStyle = col.muted;
    ctx.font = font(10);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("star", starX, starY);
    ctx.fillStyle = col.soft;
    ctx.fillText("Rp", planetX, planetY);
    ctx.fillStyle = col.accent;
    ctx.textAlign = "left";
    ctx.fillText("nH", planetX + rpDraw + ring + 6, planetY - rpDraw * 0.2);
    var note = "True nH/Rp = " + sc.nhText + ".";
    if (planetExaggerated) note += " Planet enlarged so the disk is visible.";
    if (ringExaggerated) note += " Ring thickened so the annulus is visible.";
    if (!planetExaggerated && !ringExaggerated) note += " Drawn in proportion to this Rp and this nH.";
    setText("limb-note", note + " Not an image.");
    canvas.setAttribute("aria-label", sc.limbAria + (planetExaggerated || ringExaggerated ? " Sizes exaggerated so the annulus can be seen." : " Drawn in proportion."));
  }

  function fillStats(sc) {
    var ul = document.getElementById("d-stats");
    if (!ul) return;
    ul.innerHTML = "";
    var i;
    for (i = 0; i < sc.stats.length; i++) {
      var li = document.createElement("li");
      var k = document.createElement("span");
      k.className = "k";
      k.textContent = sc.stats[i][0];
      var v = document.createElement("span");
      v.className = "v";
      v.textContent = sc.stats[i][1];
      li.appendChild(k);
      li.appendChild(v);
      ul.appendChild(li);
    }
  }

  function syncControls(sc) {
    setField("rs-num", fieldText("rStar"));
    setField("rp-num", fieldText("rp"));
    setField("mp-num", fieldText("mp"));
    setField("t-num", fieldText("T"));
    setField("mu-num", fieldText("mu"));
    setField("n-num", fieldText("n"));
    var rs = document.getElementById("rs-slider");
    var rp = document.getElementById("rp-slider");
    var mp = document.getElementById("mp-slider");
    var t = document.getElementById("t-slider");
    var mu = document.getElementById("mu-slider");
    var n = document.getElementById("n-slider");
    if (rs && document.activeElement !== rs) rs.value = String(Ts.logUnmap(state.rStar, Ts.R_STAR_MIN, Ts.R_STAR_MAX) * 1000);
    var rr = rpRange();
    var mr = mpRange();
    if (rp && document.activeElement !== rp) rp.value = String(Ts.logUnmap(state.rp, rr.min, rr.max) * 1000);
    if (mp && document.activeElement !== mp) mp.value = String(Ts.logUnmap(state.mp, mr.min, mr.max) * 1000);
    if (t && document.activeElement !== t) t.value = String((state.T - Ts.T_MIN) / (Ts.T_MAX - Ts.T_MIN) * 1000);
    if (mu && document.activeElement !== mu) mu.value = String((state.mu - Ts.MU_MIN) / (Ts.MU_MAX - Ts.MU_MIN) * 1000);
    if (n && document.activeElement !== n) n.value = String(state.n);
    var rpUnit = state.unit === "jupiter" ? "RJup" : "R⊕";
    var mpUnit = state.unit === "jupiter" ? "MJup" : "M⊕";
    setText("rp-unit", rpUnit);
    setText("mp-unit", mpUnit);
    if (rs) rs.setAttribute("aria-valuetext", fieldText("rStar") + " solar radii");
    if (rp) rp.setAttribute("aria-valuetext", fieldText("rp") + " " + rpUnit);
    if (mp) mp.setAttribute("aria-valuetext", fieldText("mp") + " " + mpUnit);
    if (t) t.setAttribute("aria-valuetext", fieldText("T") + " kelvin");
    if (mu) mu.setAttribute("aria-valuetext", "mean molecular weight " + fieldText("mu"));
    if (n) n.setAttribute("aria-valuetext", fieldText("n") + " scale heights");
    if (rp) {
      rp.setAttribute("aria-valuemin", String(rr.min));
      rp.setAttribute("aria-valuemax", String(rr.max));
    }
    if (mp) {
      mp.setAttribute("aria-valuemin", String(mr.min));
      mp.setAttribute("aria-valuemax", String(mr.max));
    }
    press("#preset-row button", "data-preset", state.preset || "");
    press("#gas-row button", "data-gas", sc && sc.gas ? sc.gas : "");
    press("#unit-row button", "data-unit", state.unit);
    var rows = document.querySelectorAll("#preset-table tbody tr");
    var r;
    for (r = 0; r < rows.length; r++) {
      var on = rows[r].getAttribute("data-preset") === state.preset;
      rows[r].classList.toggle("is-on", on);
      rows[r].setAttribute("aria-selected", on ? "true" : "false");
    }
    ["rs-num", "rp-num", "mp-num", "t-num", "mu-num", "n-num"].forEach(function (id) {
      if (!problems[id]) invalid(id, false);
    });
  }

  function render() {
    var sc = Ts.solve({
      preset: state.preset || undefined,
      rStar: state.rStar,
      rp: state.rp,
      mp: state.mp,
      unit: state.unit,
      T: state.T,
      mu: state.mu,
      n: state.n
    });
    if (!sc.ok) {
      showError("Check the ranges under the sliders.");
      return;
    }
    showError(Object.keys(problems).length ? problems[Object.keys(problems)[0]] : "");
    setText("d-tier", sc.tier);
    setText("d-name", sc.name);
    setText("d-range", sc.hText + " km · ΔD " + sc.signalPpm + " ppm");
    setText("d-why", sc.why);
    fillStats(sc);
    syncControls(sc);
    drawSpectrum(sc);
    drawLimb(sc);
  }

  function applyNumber(key, id, lo, hi, label) {
    var raw = document.getElementById(id);
    if (!raw) return;
    var text = raw.value.trim().replace(/,/g, "");
    var value = parseFloat(text);
    if (!isFinite(value) || text === "") {
      problems[id] = label + " needs a number.";
      invalid(id, true);
      showError(problems[id]);
      return;
    }
    if (value < lo || value > hi) {
      problems[id] = label + " stays between " + Ts.formatT(lo) + " and " + trimNum(hi, 6) + ".";
      invalid(id, true);
      showError(problems[id]);
      return;
    }
    delete problems[id];
    invalid(id, false);
    state[key] = value;
    if (key !== "n") state.preset = "";
    render();
  }

  function bindLog(sliderId, numId, key, min, max, label) {
    var slider = document.getElementById(sliderId);
    var num = document.getElementById(numId);
    if (slider) {
      slider.addEventListener("input", function () {
        var t = Number(slider.value) / 1000;
        state[key] = Ts.logMap(t, min(), max());
        if (key !== "n") state.preset = "";
        delete problems[numId];
        invalid(numId, false);
        render();
      });
    }
    if (num) {
      num.addEventListener("input", function () {
        applyNumber(key, numId, min(), max(), label);
      });
      num.addEventListener("change", function () {
        if (!problems[numId]) render();
      });
    }
  }
  function minRs() { return Ts.R_STAR_MIN; }
  function maxRs() { return Ts.R_STAR_MAX; }
  function minRp() { return rpRange().min; }
  function maxRp() { return rpRange().max; }
  function minMp() { return mpRange().min; }
  function maxMp() { return mpRange().max; }

  bindLog("rs-slider", "rs-num", "rStar", minRs, maxRs, "Star radius");
  bindLog("rp-slider", "rp-num", "rp", minRp, maxRp, "Planet radius");
  bindLog("mp-slider", "mp-num", "mp", minMp, maxMp, "Planet mass");

  var tSlider = document.getElementById("t-slider");
  if (tSlider) {
    tSlider.addEventListener("input", function () {
      state.T = Ts.T_MIN + (Number(tSlider.value) / 1000) * (Ts.T_MAX - Ts.T_MIN);
      state.preset = "";
      delete problems["t-num"];
      invalid("t-num", false);
      render();
    });
  }
  var tNum = document.getElementById("t-num");
  if (tNum) tNum.addEventListener("input", function () { applyNumber("T", "t-num", Ts.T_MIN, Ts.T_MAX, "Temperature"); });

  var muSlider = document.getElementById("mu-slider");
  if (muSlider) {
    muSlider.addEventListener("input", function () {
      state.mu = Ts.MU_MIN + (Number(muSlider.value) / 1000) * (Ts.MU_MAX - Ts.MU_MIN);
      state.preset = "";
      delete problems["mu-num"];
      invalid("mu-num", false);
      render();
    });
  }
  var muNum = document.getElementById("mu-num");
  if (muNum) muNum.addEventListener("input", function () { applyNumber("mu", "mu-num", Ts.MU_MIN, Ts.MU_MAX, "Mean molecular weight"); });

  var nSlider = document.getElementById("n-slider");
  if (nSlider) {
    nSlider.addEventListener("input", function () {
      state.n = Number(nSlider.value);
      delete problems["n-num"];
      invalid("n-num", false);
      render();
    });
  }
  var nNum = document.getElementById("n-num");
  if (nNum) nNum.addEventListener("input", function () { applyNumber("n", "n-num", Ts.N_MIN, Ts.N_MAX, "Scale heights"); });

  function loadPreset(id) {
    var p = Ts.presetById(id);
    if (!p) return;
    state.preset = p.id;
    state.rStar = p.rStar;
    state.rp = p.rp;
    state.mp = p.mp;
    state.unit = p.unit;
    state.T = p.T;
    state.mu = p.mu;
    state.n = p.n;
    problems = {};
    ["rs-num", "rp-num", "mp-num", "t-num", "mu-num", "n-num"].forEach(function (fid) { invalid(fid, false); });
    render();
  }

  var presetButtons = document.querySelectorAll("#preset-row button");
  var pb;
  for (pb = 0; pb < presetButtons.length; pb++) {
    presetButtons[pb].addEventListener("click", function (ev) {
      loadPreset(ev.currentTarget.getAttribute("data-preset"));
    });
  }
  var tableRows = document.querySelectorAll("#preset-table tbody tr");
  var tr;
  for (tr = 0; tr < tableRows.length; tr++) {
    tableRows[tr].addEventListener("click", function (ev) {
      loadPreset(ev.currentTarget.getAttribute("data-preset"));
    });
    tableRows[tr].addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        loadPreset(ev.currentTarget.getAttribute("data-preset"));
      }
    });
  }
  var gasButtons = document.querySelectorAll("#gas-row button");
  var gb;
  for (gb = 0; gb < gasButtons.length; gb++) {
    gasButtons[gb].addEventListener("click", function (ev) {
      var gas = Ts.gasById(ev.currentTarget.getAttribute("data-gas"));
      if (!gas) return;
      state.mu = gas.mu;
      state.preset = "";
      delete problems["mu-num"];
      invalid("mu-num", false);
      render();
    });
  }
  var unitButtons = document.querySelectorAll("#unit-row button");
  var ub;
  for (ub = 0; ub < unitButtons.length; ub++) {
    unitButtons[ub].addEventListener("click", function (ev) {
      var unit = ev.currentTarget.getAttribute("data-unit");
      if (unit !== "earth" && unit !== "jupiter") return;
      if (unit === state.unit) return;
      var rpM = Ts.radiusOf(state.rp, state.unit);
      var gm = Ts.gmOf(state.mp, state.unit);
      state.unit = unit;
      state.rp = rpM / (unit === "jupiter" ? Ts.R_JUPITER_M : Ts.R_EARTH_M);
      state.mp = gm / (unit === "jupiter" ? Ts.GM_JUPITER : Ts.GM_EARTH);
      state.preset = "";
      render();
    });
  }

  var spec = document.getElementById("spec-canvas");
  if (spec) {
    spec.addEventListener("keydown", function (ev) {
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
      ev.preventDefault();
      var step = ev.shiftKey ? 1 : 0.1;
      var dir = ev.key === "ArrowRight" ? 1 : -1;
      var n = Math.round((state.n + dir * step) * 10) / 10;
      if (n < Ts.N_MIN) n = Ts.N_MIN;
      if (n > Ts.N_MAX) n = Ts.N_MAX;
      state.n = n;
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
  if (window.ResizeObserver) {
    ["spec-canvas", "limb-canvas"].forEach(function (id) {
      var canvas = document.getElementById(id);
      if (canvas && canvas.parentElement) new ResizeObserver(render).observe(canvas.parentElement);
    });
  }
  if (window.MutationObserver) {
    new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-font"] });
  }
  render();
})();
