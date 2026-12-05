/* Page controller. The arithmetic lives in cosmic-rays.js. */
(function () {
  "use strict";
  var C = window.CosmicRays;
  var desk = document.querySelector(".subnav-desk");
  var phone = document.getElementById("phone-sections");
  if (desk && phone) phone.innerHTML = desk.innerHTML;
  if (!C) return;

  var state = {
    preset: "ground",
    energyGeV: C.MEAN_GEV,
    distanceM: C.PROD_M,
    areaM2: 1e-4,
    zenithDeg: 0
  };
  var problems = {};
  var helpBtn = document.getElementById("cr-help");
  var helpDialog = document.getElementById("cr-help-dialog");
  var previously = null;
  var scrollLock = "";
  var aspects = {};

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
  function invalid(id, on) {
    var el = document.getElementById(id);
    if (el) el.setAttribute("aria-invalid", on ? "true" : "false");
  }
  function showError(id, msg) {
    var el = document.getElementById(id);
    if (!el) return;
    if (msg) {
      el.hidden = false;
      el.textContent = msg;
    } else {
      el.hidden = true;
      el.textContent = "";
    }
  }
  function press(group, id) {
    var buttons = document.querySelectorAll(group + " button");
    var i;
    for (i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute("data-preset") === id;
      buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }
  function logPos(x, lo, hi) {
    var a = Math.log(lo);
    var b = Math.log(hi);
    var t = (Math.log(x) - a) / (b - a);
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    return t;
  }
  function logVal(t, lo, hi) {
    return Math.exp(Math.log(lo) + t * (Math.log(hi) - Math.log(lo)));
  }

  function scene() {
    var errE = problems.energy || "";
    var errL = problems.distance || "";
    if (errE || errL) return null;
    var beta = C.betaFromGamma(C.gammaFromEnergy(state.energyGeV));
    return C.survivalModel(state.distanceM, beta);
  }

  function flux() {
    if (problems.area || problems.zenith) return null;
    return C.fluxModel(state.areaM2, state.zenithDeg);
  }

  function fillStats(sc) {
    var ul = document.getElementById("surv-stats");
    if (!ul) return;
    var rows = sc ? [
      ["Energy", C.formatGeV(sc.energyGeV)],
      ["Speed β", C.formatBeta(sc.beta)],
      ["Lorentz factor γ", C.formatGamma(sc.gamma)],
      ["Earth-frame path", C.formatKm(sc.distanceM)],
      ["Earth-frame time", C.formatUs(sc.tEarthS)],
      ["Survival, no relativity", C.formatSurvival(sc.survClassical)],
      ["Survival, time dilation", C.formatSurvival(sc.survRel)],
      ["Muon-frame path L/γ", C.formatKm(sc.lengthMuonM)],
      ["Proper time", C.formatUs(sc.tProperS)],
      ["Mean lab path γβcτ", C.formatKm(sc.decayLengthM)]
    ] : [];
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

  function fillFlux(fx) {
    var ul = document.getElementById("flux-stats");
    if (!ul) return;
    var rows = fx ? [
      ["I(θ)", C.formatRate(fx.intensity) + " m⁻² s⁻¹ sr⁻¹"],
      ["1 sr, horizontal, per minute", C.formatRate(fx.perSrPerMin)],
      ["Whole sky, per minute", C.formatRate(fx.hemiPerMin)],
      ["Whole sky, per second", C.formatRate(fx.hemiPerS)],
      ["1 cm², whole sky, per minute", C.formatRate(fx.cm2PerMin)],
      ["Assumed palm, per second", C.formatRate(fx.palmPerS)],
      ["Assumed body, per second", C.formatRate(fx.bodyPerS)]
    ] : [];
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

  function fit(canvas) {
    if (!aspects[canvas.id]) aspects[canvas.id] = canvas.height / canvas.width;
    var cssW = canvas.clientWidth || 640;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var bw = Math.max(1, Math.round(cssW * dpr));
    var bh = Math.max(1, Math.round(cssW * aspects[canvas.id] * dpr));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    var ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: bw / dpr, h: bh / dpr };
  }

  function drawSurvival(sc) {
    var canvas = document.getElementById("surv-canvas");
    if (!canvas) return;
    var box = fit(canvas);
    if (!box) return;
    var ctx = box.ctx;
    var col = colors();
    ctx.clearRect(0, 0, box.w, box.h);
    var padL = 52;
    var padR = 16;
    var padT = 16;
    var padB = 32;
    var plotW = box.w - padL - padR;
    var plotH = box.h - padT - padB;
    var loM = 100;
    var hiM = 40000;
    var loY = 1e-16;
    var hiY = 1;
    function xOf(m) { return padL + logPos(m, loM, hiM) * plotW; }
    function yOf(s) {
      var v = s < loY ? loY : s;
      return padT + (1 - logPos(v, loY, hiY)) * plotH;
    }
    ctx.strokeStyle = col.line;
    ctx.lineWidth = 1;
    ctx.strokeRect(padL, padT, plotW, plotH);
    ctx.fillStyle = col.muted;
    ctx.font = font(10);
    ctx.textAlign = "right";
    ctx.fillText("1", padL - 6, yOf(1) + 3);
    ctx.fillText("10⁻⁸", padL - 6, yOf(1e-8) + 3);
    ctx.fillText("10⁻¹⁶", padL - 6, yOf(1e-16) + 3);
    ctx.textAlign = "center";
    ctx.fillText("0.1 km", xOf(100), box.h - 10);
    ctx.fillText("15 km", xOf(15000), box.h - 10);
    ctx.fillText("40 km", xOf(40000), box.h - 10);

    function strokeLaw(useRel, style, dash) {
      ctx.beginPath();
      var steps = 80;
      var i;
      var started = false;
      for (i = 0; i <= steps; i++) {
        var m = logVal(i / steps, loM, hiM);
        var beta = sc ? sc.beta : C.betaFromGamma(C.gammaFromEnergy(state.energyGeV));
        var row = C.survivalModel(m, beta);
        if (!row) continue;
        var s = useRel ? row.survRel : row.survClassical;
        var x = xOf(m);
        var y = yOf(s);
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = style;
      ctx.lineWidth = 1.5;
      ctx.setLineDash(dash);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (!problems.energy) {
      strokeLaw(false, col.soft, [5, 4]);
      strokeLaw(true, col.accent, []);
    }
    if (sc) {
      ctx.fillStyle = col.ink;
      ctx.beginPath();
      ctx.arc(xOf(sc.distanceM), yOf(Math.max(sc.survRel, loY)), 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.soft;
      ctx.beginPath();
      ctx.arc(xOf(sc.distanceM), yOf(Math.max(sc.survClassical, loY)), 3, 0, Math.PI * 2);
      ctx.fill();
    }
    var label = sc
      ? "Survival against path. At " + C.formatKm(sc.distanceM) + " the dilated fraction is " + C.formatSurvival(sc.survRel) + " and the classical fraction is " + C.formatSurvival(sc.survClassical) + "."
      : "Survival plot. Enter a valid energy and distance.";
    canvas.setAttribute("aria-label", label);
  }

  function drawFlux(fx) {
    var canvas = document.getElementById("flux-canvas");
    if (!canvas) return;
    var box = fit(canvas);
    if (!box) return;
    var ctx = box.ctx;
    var col = colors();
    ctx.clearRect(0, 0, box.w, box.h);
    var padL = 44;
    var padR = 16;
    var padT = 16;
    var padB = 28;
    var plotW = box.w - padL - padR;
    var plotH = box.h - padT - padB;
    function xOf(deg) { return padL + (deg / C.ZENITH_MAX_DEG) * plotW; }
    function yOf(I) { return padT + (1 - I / C.I0) * plotH; }
    ctx.strokeStyle = col.line;
    ctx.strokeRect(padL, padT, plotW, plotH);
    ctx.fillStyle = col.muted;
    ctx.font = font(10);
    ctx.textAlign = "right";
    ctx.fillText("70", padL - 6, yOf(70) + 3);
    ctx.fillText("0", padL - 6, yOf(0) + 3);
    ctx.textAlign = "center";
    ctx.fillText("0°", xOf(0), box.h - 8);
    ctx.fillText("70°", xOf(70), box.h - 8);
    ctx.beginPath();
    var i;
    for (i = 0; i <= 70; i++) {
      var I = C.I0 * Math.pow(Math.cos(i * Math.PI / 180), 2);
      var x = xOf(i);
      var y = yOf(I);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (fx) {
      ctx.fillStyle = col.ink;
      ctx.beginPath();
      ctx.arc(xOf(fx.zenithDeg), yOf(fx.intensity), 4, 0, Math.PI * 2);
      ctx.fill();
    }
    canvas.setAttribute("aria-label", fx
      ? "Intensity against zenith angle. At " + C.formatFixed(fx.zenithDeg, 1) + " degrees, I is " + C.formatRate(fx.intensity) + " per square metre per second per steradian."
      : "Zenith plot. Enter a valid angle.");
  }

  function drawSpectrum() {
    var canvas = document.getElementById("spec-canvas");
    if (!canvas) return;
    var box = fit(canvas);
    if (!box) return;
    var ctx = box.ctx;
    var col = colors();
    ctx.clearRect(0, 0, box.w, box.h);
    var padL = 16;
    var padR = 12;
    var padT = 16;
    var padB = 28;
    var plotW = box.w - padL - padR;
    var plotH = box.h - padT - padB;
    var loE = 1e9;
    var hiE = 1e21;
    var loF = 1e-30;
    var hiF = 1e5;
    function xOf(ev) { return padL + logPos(ev, loE, hiE) * plotW; }
    function yOf(f) {
      var v = f < loF ? loF : f;
      if (v > hiF) v = hiF;
      return padT + (1 - logPos(v, loF, hiF)) * plotH;
    }
    ctx.strokeStyle = col.line;
    ctx.strokeRect(padL, padT, plotW, plotH);
    ctx.beginPath();
    var steps = 160;
    var i;
    for (i = 0; i <= steps; i++) {
      var ev = logVal(i / steps, loE, hiE);
      var f = C.spectrumAtEv(ev);
      var x = xOf(ev);
      var y = yOf(f);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    var marks = C.spectrumMarks();
    ctx.font = font(10);
    ctx.textAlign = "center";
    for (i = 0; i < marks.length; i++) {
      if (marks[i].id === "gev") continue;
      var x = xOf(marks[i].ev);
      ctx.strokeStyle = marks[i].id === "omg" || marks[i].id === "amaterasu" ? col.ink : col.soft;
      ctx.setLineDash(marks[i].id === "gzk" ? [3, 3] : []);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = col.muted;
    ctx.fillText("GeV", xOf(1e9), box.h - 8);
    ctx.fillText("PeV", xOf(1e15), box.h - 8);
    ctx.fillText("EeV", xOf(1e18), box.h - 8);
    canvas.setAttribute("aria-label", "Schematic log-log primary spectrum. Index 2.7 below a few PeV, then 3.0, 3.3, and 2.5. Oh-My-God at 3.2 times 10 to the 20 eV. Telescope Array 2021 at 2.44 times 10 to the 20 eV. Not a fit.");
  }

  function render() {
    invalid("energy", !!problems.energy);
    invalid("gamma", !!problems.energy);
    invalid("beta", !!problems.energy);
    invalid("distance", !!problems.distance);
    invalid("area", !!problems.area);
    invalid("zenith", !!problems.zenith);
    var sc = scene();
    var fx = flux();
    var preset = C.presetById(state.preset);
    press("#surv-presets", state.preset);
    setField("energy", C.finite(state.energyGeV) ? C.formatFixed(state.energyGeV, 6).replace(/0+$/, "").replace(/\.$/, "") : "");
    setField("distance", C.finite(state.distanceM) ? String(Math.round(state.distanceM) / 1000) : "");
    setField("gamma", sc ? C.formatGamma(sc.gamma) : "");
    setField("beta", sc ? C.formatBeta(sc.beta) : "");
    setField("area", C.finite(state.areaM2) ? String(state.areaM2) : "");
    setField("zenith", C.finite(state.zenithDeg) ? String(state.zenithDeg) : "");
    var eSlider = document.getElementById("energy-slider");
    if (eSlider && C.finite(state.energyGeV) && state.energyGeV > 0) {
      var t = Math.round(logPos(C.clamp(state.energyGeV, C.E_MIN, C.E_MAX), C.E_MIN, C.E_MAX) * 1000);
      eSlider.value = String(t);
      eSlider.setAttribute("aria-valuenow", String(t));
      eSlider.setAttribute("aria-valuetext", C.formatGeV(state.energyGeV));
    }
    var dSlider = document.getElementById("distance-slider");
    if (dSlider && C.finite(state.distanceM) && state.distanceM > 0) {
      var td = Math.round(logPos(C.clamp(state.distanceM, C.L_MIN_M || 50, 40000), 50, 40000) * 1000);
      dSlider.value = String(td);
      dSlider.setAttribute("aria-valuetext", C.formatKm(state.distanceM));
    }
    var zSlider = document.getElementById("zenith-slider");
    if (zSlider && C.finite(state.zenithDeg)) {
      zSlider.value = String(state.zenithDeg);
      zSlider.setAttribute("aria-valuetext", state.zenithDeg + " degrees");
    }
    showError("energy-err", problems.energy || "");
    showError("distance-err", problems.distance || "");
    showError("flux-err", problems.area || problems.zenith || "");
    fillStats(sc);
    fillFlux(fx);
    setText("d-tier", preset ? preset.label : "Custom");
    setText("d-surv", sc ? C.formatSurvival(sc.survRel) : "—");
    setText("d-range", sc ? "classical " + C.formatSurvival(sc.survClassical) : "—");
    setText("d-why", C.whySurvival(sc, preset));
    setText("f-tier", fx ? C.formatFixed(fx.zenithDeg, 1) + "° · " + C.formatRate(fx.areaM2) + " m²" : "Check the area and the angle");
    setText("f-rate", fx ? C.formatRate(fx.perSrPerMin) : "—");
    setText("f-why", C.whyFlux(fx));
    setText("spec-anchor", "At 1 GeV the nucleon formula is " + C.formatSpectrum(C.spectrumAtEv(1e9)) + " m⁻² s⁻¹ sr⁻¹ GeV⁻¹.");
    drawSurvival(sc);
    drawFlux(fx);
    drawSpectrum();
  }

  function applyPreset(id) {
    var p = C.presetById(id);
    if (!p) return;
    state.preset = id;
    state.distanceM = p.distanceM;
    if (C.finite(p.beta)) state.energyGeV = C.energyFromGamma(C.gammaFromBeta(p.beta));
    else state.energyGeV = p.energyGeV;
    setProblem("energy", "");
    setProblem("distance", "");
    invalid("energy", false);
    invalid("distance", false);
    invalid("gamma", false);
    invalid("beta", false);
    render();
  }

  var presetButtons = document.querySelectorAll("#surv-presets button");
  var pi;
  for (pi = 0; pi < presetButtons.length; pi++) {
    presetButtons[pi].addEventListener("click", function (ev) {
      applyPreset(ev.currentTarget.getAttribute("data-preset"));
    });
  }
  var areaButtons = document.querySelectorAll("#area-presets button");
  for (pi = 0; pi < areaButtons.length; pi++) {
    areaButtons[pi].addEventListener("click", function (ev) {
      var a = Number(ev.currentTarget.getAttribute("data-area"));
      state.areaM2 = a;
      setProblem("area", C.areaError(a));
      invalid("area", !!problems.area);
      var buttons = document.querySelectorAll("#area-presets button");
      var j;
      for (j = 0; j < buttons.length; j++) {
        buttons[j].setAttribute("aria-pressed", buttons[j] === ev.currentTarget ? "true" : "false");
      }
      render();
    });
  }

  function bindNumber(id, key, read, errorFn) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", function () {
      state.preset = "";
      var n = C.parseEnergy(el.value);
      var err = errorFn(n);
      setProblem(key, err);
      invalid(id, !!err);
      if (!err) read(n);
      render();
    });
  }
  bindNumber("energy", "energy", function (n) { state.energyGeV = n; }, C.energyError);
  bindNumber("distance", "distance", function (n) { state.distanceM = n * 1000; }, function (km) {
    return C.distanceError(km * 1000);
  });
  bindNumber("gamma", "energy", function (g) {
    state.energyGeV = C.energyFromGamma(g);
  }, function (g) {
    if (!C.finite(g) || g < 1) return "γ of at least 1.";
    return C.energyError(C.energyFromGamma(g));
  });
  bindNumber("beta", "energy", function (b) {
    state.energyGeV = C.energyFromGamma(C.gammaFromBeta(b));
  }, function (b) {
    if (!C.finite(b) || b <= 0 || b >= 1) return "β from just above 0 to just below 1.";
    return C.energyError(C.energyFromGamma(C.gammaFromBeta(b)));
  });
  bindNumber("area", "area", function (n) { state.areaM2 = n; }, C.areaError);
  bindNumber("zenith", "zenith", function (n) { state.zenithDeg = n; }, C.zenithError);

  var eSlider = document.getElementById("energy-slider");
  if (eSlider) {
    eSlider.addEventListener("input", function () {
      state.preset = "";
      state.energyGeV = logVal(Number(eSlider.value) / 1000, C.E_MIN, C.E_MAX);
      setProblem("energy", "");
      invalid("energy", false);
      invalid("gamma", false);
      invalid("beta", false);
      render();
    });
  }
  var dSlider = document.getElementById("distance-slider");
  if (dSlider) {
    dSlider.addEventListener("input", function () {
      state.preset = "";
      state.distanceM = logVal(Number(dSlider.value) / 1000, 50, 40000);
      setProblem("distance", "");
      invalid("distance", false);
      render();
    });
  }
  var zSlider = document.getElementById("zenith-slider");
  if (zSlider) {
    zSlider.addEventListener("input", function () {
      state.zenithDeg = Number(zSlider.value);
      setProblem("zenith", "");
      invalid("zenith", false);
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
    ["surv-canvas", "flux-canvas", "spec-canvas"].forEach(function (id) {
      var canvas = document.getElementById(id);
      if (canvas && canvas.parentElement) new ResizeObserver(render).observe(canvas.parentElement);
    });
  }
  if (window.MutationObserver) {
    new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-font"] });
  }
  render();
})();
