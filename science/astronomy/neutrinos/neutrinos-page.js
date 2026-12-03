/* Page wiring for the solar-neutrino desk. The arithmetic is in neutrinos.js. */
(function () {
  "use strict";
  var N = window.Neutrinos;
  var desk = document.querySelector(".subnav-desk");
  var phone = document.getElementById("phone-sections");
  if (desk && phone) phone.innerHTML = desk.innerHTML;
  if (!N) return;

  var state = N.opening();
  var last = N.model(state);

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

  function parseNum(raw) {
    if (typeof raw !== "string") return NaN;
    var s = raw.replace(/,/g, "").replace(/−/g, "-").trim();
    if (!s) return NaN;
    return Number(s);
  }

  function showErr(id, inputId, msg) {
    var el = document.getElementById(id);
    var input = document.getElementById(inputId);
    if (el) {
      el.hidden = false;
      el.textContent = msg;
    }
    if (input) input.setAttribute("aria-invalid", "true");
  }

  function clearErr(id, inputId) {
    var el = document.getElementById(id);
    var input = document.getElementById(inputId);
    if (el) el.hidden = true;
    if (input) input.setAttribute("aria-invalid", "false");
  }

  function setPressed(groupId, attr, value) {
    var buttons = document.querySelectorAll("#" + groupId + " button");
    var i;
    for (i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute(attr) === value;
      buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function syncRange(id, value, min, max, text) {
    var el = document.getElementById(id);
    if (!el) return;
    var v = value;
    if (v < min) v = min;
    if (v > max) v = max;
    el.value = String(v);
    el.setAttribute("aria-valuemin", String(min));
    el.setAttribute("aria-valuemax", String(max));
    el.setAttribute("aria-valuenow", String(Math.round(v)));
    el.setAttribute("aria-valuetext", text);
  }

  function syncNum(id, text) {
    var el = document.getElementById(id);
    if (!el || document.activeElement === el) return;
    el.value = text;
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function linToStep(value, min, max) {
    return ((value - min) / (max - min)) * 1000;
  }

  function stepToLin(step, min, max) {
    return min + (step / 1000) * (max - min);
  }

  function logToStep(value, min, max) {
    var t = (Math.log(value) - Math.log(min)) / (Math.log(max) - Math.log(min));
    return t * 1000;
  }

  function stepToLog(step, min, max) {
    var t = step / 1000;
    return Math.exp(Math.log(min) + t * (Math.log(max) - Math.log(min)));
  }

  function lossKey() {
    var pp = N.ppLossMeV();
    var w = N.b16LossMeV();
    if (Math.abs(state.lossMeV - pp) < 1e-12) return "pp";
    if (Math.abs(state.lossMeV - N.ROUND_LOSS_MEV) < 1e-12) return "round";
    if (Math.abs(state.lossMeV - w) < 1e-9) return "b16";
    return "";
  }

  function distKey() {
    if (Math.abs(state.au - 1) < 1e-15) return "iau";
    var i;
    for (i = 0; i < N.PLANETS.length; i++) {
      if (Math.abs(N.PLANETS[i].au - state.au) < 1e-12) return N.PLANETS[i].id;
    }
    return "";
  }

  function fitCanvas(canvas) {
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth || 640;
    if (w < 20) return null;
    var h = Math.max(220, Math.round(Math.min(w * 0.58, 380)));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.height = h + "px";
    var ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }

  function fluxLabel(m) {
    if (!m) return "Neutrino flux against distance.";
    return "Log-log plot of neutrino flux against distance. Inverse square is a straight line. At " + N.formatAu(m.au) + " the flux is " + N.formatSci(m.perCm2, 4) + " per square centimetre per second.";
  }

  function peeLabel(m) {
    if (!m) return "Electron-neutrino survival probability against energy.";
    return "Adiabatic daytime survival probability against energy. The low-energy limit is " + N.formatProb(m.peeVac) + ". The high-energy limit is " + N.formatProb(m.peeHigh) + ". Borexino points are measurements. The SNO line is the ratio of central values, not a single energy. Not a fit.";
  }

  function drawFlux(m) {
    var canvas = document.getElementById("flux-plot");
    if (!canvas || !canvas.getContext) return;
    var box = fitCanvas(canvas);
    if (!box) return;
    canvas.setAttribute("aria-label", fluxLabel(m));
    var ctx = box.ctx;
    var w = box.w;
    var h = box.h;
    var c = colors();
    ctx.clearRect(0, 0, w, h);
    var padL = 58;
    var padR = 16;
    var padT = 16;
    var padB = 36;
    var pw = w - padL - padR;
    var ph = h - padT - padB;
    var pts = N.distanceCurve(m.lossMeV, 97);
    var x0 = Math.log(N.AU_MIN);
    var x1 = Math.log(N.AU_MAX);
    var yMin = Infinity;
    var yMax = 0;
    var i;
    for (i = 0; i < pts.length; i++) {
      if (pts[i].phi > yMax) yMax = pts[i].phi;
      if (pts[i].phi < yMin) yMin = pts[i].phi;
    }
    yMin = yMin / 1.4;
    yMax = yMax * 1.4;
    var ly0 = Math.log(yMin);
    var ly1 = Math.log(yMax);

    function xOf(au) {
      return padL + (Math.log(au) - x0) / (x1 - x0) * pw;
    }
    function yOf(phi) {
      return padT + (1 - (Math.log(phi) - ly0) / (ly1 - ly0)) * ph;
    }

    ctx.fillStyle = c.base;
    ctx.fillRect(padL, padT, pw, ph);
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1;
    ctx.font = "11px 'IBM Plex Mono', ui-monospace, monospace";
    ctx.fillStyle = c.muted;
    var xticks = [0.3, 1, 5, 10, 30];
    for (i = 0; i < xticks.length; i++) {
      var xx = xOf(xticks[i]);
      ctx.beginPath();
      ctx.moveTo(xx, padT);
      ctx.lineTo(xx, padT + ph);
      ctx.stroke();
      ctx.fillText(String(xticks[i]), xx - 8, padT + ph + 16);
    }

    ctx.beginPath();
    for (i = 0; i < pts.length; i++) {
      var x = xOf(pts[i].au);
      var y = yOf(pts[i].phi);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    for (i = 0; i < N.PLANETS.length; i++) {
      var p = N.PLANETS[i];
      var phi = N.fluxPerCm2(m.lossMeV, p.au * N.AU_M);
      var px = xOf(p.au);
      var py = yOf(phi);
      ctx.fillStyle = c.soft;
      ctx.beginPath();
      ctx.arc(px, py, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    var mx = xOf(m.au);
    var my = yOf(m.perCm2);
    ctx.fillStyle = c.ink;
    ctx.beginPath();
    ctx.arc(mx, my, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = c.muted;
    ctx.save();
    ctx.translate(14, padT + ph / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.fillText("flux", 0, 0);
    ctx.restore();
    ctx.textAlign = "left";
    ctx.fillText("AU", padL + pw - 22, padT + ph + 16);
  }

  function drawPee(m) {
    var canvas = document.getElementById("pee-plot");
    if (!canvas || !canvas.getContext) return;
    var box = fitCanvas(canvas);
    if (!box) return;
    canvas.setAttribute("aria-label", peeLabel(m));
    var ctx = box.ctx;
    var w = box.w;
    var h = box.h;
    var c = colors();
    ctx.clearRect(0, 0, w, h);
    var padL = 46;
    var padR = 16;
    var padT = 16;
    var padB = 36;
    var pw = w - padL - padR;
    var ph = h - padT - padB;
    var e0 = Math.log(0.1);
    var e1 = Math.log(15);

    function xOf(energy) {
      return padL + (Math.log(energy) - e0) / (e1 - e0) * pw;
    }
    function yOf(pee) {
      var clamped = pee;
      if (clamped < 0) clamped = 0;
      if (clamped > 1) clamped = 1;
      return padT + (1 - clamped) * ph;
    }

    ctx.fillStyle = c.base;
    ctx.fillRect(padL, padT, pw, ph);
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1;
    ctx.font = "11px 'IBM Plex Mono', ui-monospace, monospace";
    ctx.fillStyle = c.muted;
    var xticks = [0.1, 0.3, 1, 3, 10];
    var i;
    for (i = 0; i < xticks.length; i++) {
      var xx = xOf(xticks[i]);
      ctx.beginPath();
      ctx.moveTo(xx, padT);
      ctx.lineTo(xx, padT + ph);
      ctx.stroke();
      ctx.fillText(String(xticks[i]), xx - 8, padT + ph + 16);
    }
    var yticks = [0, 0.25, 0.5, 0.75, 1];
    for (i = 0; i < yticks.length; i++) {
      var yy = yOf(yticks[i]);
      ctx.beginPath();
      ctx.moveTo(padL, yy);
      ctx.lineTo(padL + pw, yy);
      ctx.stroke();
      ctx.fillText(yticks[i].toFixed(2), 4, yy + 4);
    }

    function hLine(pee, label) {
      var y = yOf(pee);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = c.soft;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + pw, y);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = c.soft;
      ctx.fillText(label, padL + 8, y - 4);
    }
    hLine(m.peeVac, "low E");
    hLine(m.peeHigh, "high E");
    hLine(m.sno, "SNO");

    var curve = N.survivalCurve(121);
    ctx.beginPath();
    for (i = 0; i < curve.length; i++) {
      var x = xOf(curve[i].energyMeV);
      var y = yOf(curve[i].pee);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    for (i = 0; i < N.BOREXINO.length; i++) {
      var b = N.BOREXINO[i];
      var bx = xOf(b.energyMeV);
      var by = yOf(b.pee);
      var yTop = yOf(Math.min(1, b.pee + b.err));
      var yBot = yOf(Math.max(0, b.pee - b.err));
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(bx, yTop);
      ctx.lineTo(bx, yBot);
      ctx.stroke();
      ctx.fillStyle = c.ink;
      ctx.beginPath();
      ctx.arc(bx, by, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = c.muted;
    ctx.fillText("MeV", padL + pw - 28, padT + ph + 16);
  }

  function paint(m) {
    setText("d-tier", N.formatAu(m.au) + " · loss " + N.formatMeV(m.lossMeV));
    setText("d-flux", N.formatSci(m.perCm2, 4));
    setText("d-range", "Q_eff " + N.formatMeV(m.qEffMeV));
    setText("stat-qeff", N.formatMeV(m.qEffMeV));
    setText("stat-ssm", N.formatSci(m.ssmCm2, 4) + " cm⁻² s⁻¹");
    setText("stat-ratio", m.ratioToSsm.toFixed(4));
    setText("stat-q", N.formatMeV(m.qMeV));
    setText("d-why", N.explain(m));
    setText("d-loss", N.explainLoss(m));
    setText("p-tier", "Assumed slab · " + m.areaM2.toFixed(2) + " m² × " + m.thicknessM.toFixed(2) + " m");
    setText("p-cross", N.formatSci(m.crossing, 4));
    setText("p-why", N.explainPerson(m));
    setText("stat-cross", N.formatSci(m.crossing, 4) + " s⁻¹");
    setText("stat-sigma", N.formatSci(m.sigmaCm2, 4) + " cm²");
    setText("stat-mfp", N.formatLy(m.lambdaLy));
    setText("stat-rate", N.formatSci(m.interactions, 4) + " s⁻¹");
    setText("stat-year", N.formatSci(m.perYear, 4) + " / yr");
    setText("stat-water", N.formatLy(m.paths[0].lambdaLy));
    setText("stat-lead", N.formatLy(m.paths[1].lambdaLy));
    setText("stat-quartz", N.formatLy(m.paths[2].lambdaLy));
    setText("o-why", N.explainOsc());
    setText("stat-vac", N.formatProb(m.peeVac));
    setText("stat-high", N.formatProb(m.peeHigh));
    setText("stat-here", N.formatProb(m.peeHere));
    setText("stat-sno", N.formatProb(m.sno));
    setText("flux-note", "Schematic log-log plot. The line is φ ∝ 1/d² from the formula on the card. Dots are the fact-sheet semimajor axes. The filled mark is the distance on the slider. Not an orbit.");
    setText("pee-note", "Adiabatic daytime curve at the BS05(OP) innermost zone. One density, not a production profile. Borexino points use the published central values and the quoted uncertainties. The SNO line is 1.76 / 5.09. Not a fit.");

    syncRange("loss-slider", linToStep(state.lossMeV, 0, 5), 0, 1000, N.formatMeV(state.lossMeV));
    syncRange("au-slider", logToStep(state.au, N.AU_MIN, N.AU_MAX), 0, 1000, N.formatAu(state.au));
    syncRange("area-slider", linToStep(state.areaM2, N.AREA_MIN, N.AREA_MAX), 0, 1000, state.areaM2.toFixed(2) + " m²");
    syncRange("thick-slider", linToStep(state.thicknessM, N.THICK_MIN, N.THICK_MAX), 0, 1000, state.thicknessM.toFixed(2) + " m");
    syncRange("energy-slider", logToStep(state.energyMeV, N.E_MIN, N.E_MAX), 0, 1000, state.energyMeV + " MeV");
    syncRange("rho-slider", logToStep(state.density, N.RHO_MIN, N.RHO_MAX), 0, 1000, String(state.density) + " kg/m³");
    syncNum("loss-num", String(Number(state.lossMeV.toPrecision(6))));
    syncNum("au-num", String(Number(state.au.toPrecision(8))));
    syncNum("area-num", String(Number(state.areaM2.toPrecision(4))));
    syncNum("thick-num", String(Number(state.thicknessM.toPrecision(4))));
    syncNum("energy-num", String(Number(state.energyMeV.toPrecision(5))));
    syncNum("rho-num", String(state.density));

    var matNow = N.materialById(state.materialId);
    var matKey = matNow && matNow.density === state.density ? state.materialId : "";
    setPressed("loss-presets", "data-loss", lossKey());
    setPressed("dist-presets", "data-dist", distKey());
    setPressed("mat-presets", "data-mat", matKey);
    drawFlux(m);
    drawPee(m);
  }

  function render() {
    var m = N.model(state);
    if (!m) return;
    last = m;
    paint(m);
  }

  function bindLin(numId, sliderId, errId, key, min, max, msg) {
    var num = document.getElementById(numId);
    var slider = document.getElementById(sliderId);
    function apply(value) {
      if (!(value >= min) || value > max) {
        showErr(errId, numId, msg);
        return;
      }
      clearErr(errId, numId);
      state[key] = value;
      render();
    }
    if (num) {
      num.addEventListener("input", function () {
        apply(parseNum(num.value));
      });
      num.addEventListener("change", function () {
        apply(parseNum(num.value));
        if (num.getAttribute("aria-invalid") !== "true") num.value = String(state[key]);
      });
    }
    if (slider) {
      slider.addEventListener("input", function () {
        clearErr(errId, numId);
        state[key] = stepToLin(Number(slider.value), min, max);
        render();
      });
    }
  }

  function bindLog(numId, sliderId, errId, key, min, max, msg) {
    var num = document.getElementById(numId);
    var slider = document.getElementById(sliderId);
    function apply(value) {
      if (!(value >= min) || value > max) {
        showErr(errId, numId, msg);
        return;
      }
      clearErr(errId, numId);
      state[key] = value;
      render();
    }
    if (num) {
      num.addEventListener("input", function () {
        apply(parseNum(num.value));
      });
    }
    if (slider) {
      slider.addEventListener("input", function () {
        clearErr(errId, numId);
        state[key] = stepToLog(Number(slider.value), min, max);
        render();
      });
    }
  }

  bindLin("loss-num", "loss-slider", "loss-err", "lossMeV", 0, 5, "Neutrino loss from 0 to 5 MeV, and below Q.");
  bindLog("au-num", "au-slider", "au-err", "au", N.AU_MIN, N.AU_MAX, "Distance from 0.3 to 40 AU.");
  bindLin("area-num", "area-slider", "area-err", "areaM2", N.AREA_MIN, N.AREA_MAX, "Area from 0.01 to 2 m².");
  bindLin("thick-num", "thick-slider", "thick-err", "thicknessM", N.THICK_MIN, N.THICK_MAX, "Thickness from 0.01 to 2 m.");
  bindLog("energy-num", "energy-slider", "energy-err", "energyMeV", N.E_MIN, N.E_MAX, "Energy from 0.05 to 20 MeV.");
  bindLog("rho-num", "rho-slider", "rho-err", "density", N.RHO_MIN, N.RHO_MAX, "Density from 100 to 20,000 kg/m³.");

  var lossButtons = document.querySelectorAll("#loss-presets button");
  var li;
  for (li = 0; li < lossButtons.length; li++) {
    lossButtons[li].addEventListener("click", function (ev) {
      var key = ev.currentTarget.getAttribute("data-loss");
      if (key === "pp") state.lossMeV = N.ppLossMeV();
      else if (key === "round") state.lossMeV = N.ROUND_LOSS_MEV;
      else if (key === "b16") state.lossMeV = N.b16LossMeV();
      clearErr("loss-err", "loss-num");
      render();
    });
  }

  var distButtons = document.querySelectorAll("#dist-presets button");
  var di;
  for (di = 0; di < distButtons.length; di++) {
    distButtons[di].addEventListener("click", function (ev) {
      var key = ev.currentTarget.getAttribute("data-dist");
      if (key === "iau") state.au = 1;
      else {
        var i;
        for (i = 0; i < N.PLANETS.length; i++) {
          if (N.PLANETS[i].id === key) state.au = N.PLANETS[i].au;
        }
      }
      clearErr("au-err", "au-num");
      render();
    });
  }

  var matButtons = document.querySelectorAll("#mat-presets button");
  var mi;
  for (mi = 0; mi < matButtons.length; mi++) {
    matButtons[mi].addEventListener("click", function (ev) {
      var id = ev.currentTarget.getAttribute("data-mat");
      var mat = N.materialById(id);
      if (!mat) return;
      state.materialId = mat.id;
      state.density = mat.density;
      clearErr("rho-err", "rho-num");
      render();
    });
  }

  var fluxPlot = document.getElementById("flux-plot");
  if (fluxPlot) {
    fluxPlot.addEventListener("keydown", function (ev) {
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
      ev.preventDefault();
      var step = logToStep(state.au, N.AU_MIN, N.AU_MAX);
      step += ev.key === "ArrowRight" ? 20 : -20;
      if (step < 0) step = 0;
      if (step > 1000) step = 1000;
      state.au = stepToLog(step, N.AU_MIN, N.AU_MAX);
      clearErr("au-err", "au-num");
      render();
    });
  }

  var helpBtn = document.getElementById("nu-help");
  var helpDialog = document.getElementById("nu-help-dialog");
  var previously = null;
  var scrollLock = "";
  function focusables() {
    return [].slice.call(helpDialog.querySelectorAll("button, a[href], input, [tabindex]")).filter(function (el) {
      return !el.disabled && el.tabIndex !== -1;
    });
  }
  function openHelp() {
    if (!helpDialog || !helpDialog.hidden) return;
    previously = document.activeElement;
    helpDialog.hidden = false;
    helpBtn.setAttribute("aria-expanded", "true");
    scrollLock = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    var closer = helpDialog.querySelector("[data-help-close]");
    if (closer) closer.focus();
  }
  function closeHelp() {
    if (!helpDialog || helpDialog.hidden) return;
    helpDialog.hidden = true;
    helpBtn.setAttribute("aria-expanded", "false");
    document.body.style.overflow = scrollLock;
    var back = previously;
    previously = null;
    if (back && typeof back.focus === "function") back.focus();
    else if (helpBtn) helpBtn.focus();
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
    var ci;
    for (ci = 0; ci < closers.length; ci++) closers[ci].addEventListener("click", closeHelp);
    document.addEventListener("keydown", function (ev) {
      if (helpDialog.hidden) {
        if (ev.key === "?" && !ev.metaKey && !ev.ctrlKey && !ev.altKey && !(ev.target && (ev.target.tagName === "INPUT" || ev.target.tagName === "TEXTAREA"))) {
          ev.preventDefault();
          openHelp();
        }
        return;
      }
      if (ev.key === "Escape") {
        ev.preventDefault();
        closeHelp();
        return;
      }
      if (ev.key !== "Tab") return;
      var nodes = focusables();
      if (!nodes.length) {
        ev.preventDefault();
        return;
      }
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
  window.addEventListener("load", render);
  if (window.MutationObserver) {
    new MutationObserver(function () { render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-font"] });
  }
  window.requestAnimationFrame(render);
})();
