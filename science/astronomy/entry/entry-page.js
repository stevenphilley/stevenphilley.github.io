/* Page controller for the atmospheric-entry desk. The arithmetic is entry.js. */
(function () {
  "use strict";
  var E = window.Entry;
  var desk = document.querySelector(".subnav-desk");
  var phone = document.getElementById("phone-sections");
  if (desk && phone && !phone.innerHTML) phone.innerHTML = desk.innerHTML;
  if (!E) return;

  var open = E.opening();
  var state = {
    mode: open.mode,
    m: open.m,
    cd: open.cd,
    d: open.d,
    beta: open.beta,
    v: open.v,
    gamma: open.gamma,
    planetId: open.planetId,
    rn: open.rn
  };
  var markerH = null;
  var chartGeom = null;
  var latest = null;
  var STEPS = 1000;
  var err = document.getElementById("field-err");
  var chart = document.getElementById("chart");

  function cssVar(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }
  function setText(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value;
  }
  function parseNum(el) {
    if (!el) return null;
    var raw = String(el.value).trim().replace(",", ".");
    if (raw === "" || raw === "-" || raw === "." || raw === "-.") return null;
    var n = Number(raw);
    return isFinite(n) ? n : null;
  }
  function showNum(n) {
    if (!isFinite(n)) return "";
    if (Math.abs(n - Math.round(n)) < 1e-9) return String(Math.round(n));
    return n.toFixed(8).replace(/0+$/, "").replace(/\.$/, "");
  }
  function logPos(val, lo, hi) {
    var v = Math.min(hi, Math.max(lo, val));
    var t = Math.log(v / lo) / Math.log(hi / lo);
    return Math.round(Math.min(1, Math.max(0, t)) * STEPS);
  }
  function logVal(pos, lo, hi) {
    var t = Number(pos) / STEPS;
    return lo * Math.pow(hi / lo, t);
  }
  function linPos(val, lo, hi) {
    var t = (val - lo) / (hi - lo);
    return Math.round(Math.min(1, Math.max(0, t)) * STEPS);
  }
  function linVal(pos, lo, hi) {
    return lo + (Number(pos) / STEPS) * (hi - lo);
  }
  function writeField(id, value) {
    var el = document.getElementById(id);
    if (!el || document.activeElement === el) return;
    var next = showNum(value);
    if (el.value !== next) el.value = next;
  }
  function colors() {
    return {
      ink: cssVar("--ink", "#e8e6e1"),
      soft: cssVar("--ink-soft", "#9b9a96"),
      muted: cssVar("--muted", "#63666e"),
      accent: cssVar("--accent", "#c8b48a"),
      accent2: cssVar("--accent-2", "#7eb6e8"),
      line: cssVar("--line", "#2c303a")
    };
  }
  function paint(ctx, str, x, y, opt) {
    opt = opt || {};
    ctx.font = (opt.size || 11) + "px IBM Plex Mono, ui-monospace, monospace";
    ctx.fillStyle = opt.color || "#9b9a96";
    ctx.textAlign = opt.align || "left";
    ctx.textBaseline = opt.base || "alphabetic";
    ctx.fillText(str, x, y);
  }
  function sizeCanvas(canvas, ratio) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cssW = canvas.clientWidth || 640;
    var cssH = Math.max(240, Math.round(cssW * ratio));
    canvas.style.height = cssH + "px";
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    return { ctx: ctx, w: cssW, h: cssH };
  }
  function stat(k, v) {
    return "<li><span class=\"k\">" + k + "</span><span class=\"v\">" + v + "</span></li>";
  }
  function presetNote(p) {
    if (!p || !p.cited) return "Typed example. Not a spacecraft. The 1 m nose radius is typed too.";
    if (p.id === "apollo4") return "Apollo 4, relative pair from the guide: 10.73 km/s and −7.19°. The inertial pair, 11.14 km/s and −6.93°, is not substituted. β is the guide’s ~340 kg/m². Nose radius is 4.66 m. The guide’s 3 m effective radius is not substituted. The guide’s peak deceleration is 8.79 g, with lift. This zero-lift number is not that figure.";
    if (p.id === "stardust") return "Stardust. The guide prints one angle, −8.23° at 134.4 km, and does not say inertial or relative. This button loads the relative speed, 12.45 km/s, with that angle. 12.8 km/s is not substituted. β is 60.0 kg/m². The ablated 60.4 kg/m² is not substituted. The guide’s peak deceleration is 32.89 g. This model is not that figure. L/D on the card is 0.";
    if (p.id === "pathfinder") return "Mars Pathfinder, the inertial pair: 7.26 km/s and −14.06° at 130.86 km. The relative speed 7.48 km/s is not substituted. β is the guide’s ~61.5 kg/m² at peak dynamic pressure. Nose radius is 0.66 m. Dec and Braun’s 0.6625 m and 63 kg/m² are not substituted. The guide’s peak deceleration is 16 g. This model is not that figure. The card says ballistic, 0° average.";
    if (p.id === "msl") return "MSL. The guide prints one angle, −16°, and does not say inertial or relative. This button loads the relative speed, 5.8 km/s, with that angle. 6.08 km/s is not substituted. β is the bracketed [146 kg/m²]. The brackets stay a caveat; 146 is the printed digits. Nose radius is 1.125 m. Trim L/D is 0.24, so the zero-lift model is not the flight. The guide’s peak deceleration is ~9.7 g. This model is not that figure.";
    return "";
  }
  function whyText(row, preset) {
    var bits = [];
    bits.push("Peak deceleration is " + E.formatAccel(row.aMax) + ", " + E.formatG(row.aMaxG) + ", at " + E.formatKm(row.hA) + ", where the density is " + E.formatDensity(row.rhoA) + ". The speed there is " + E.formatKms(row.vA) + ", which is the entry speed divided by √e.");
    if (row.below) {
      bits.push("That altitude is below the surface reference, so the closed-form peak is not reached. At h = 0 the model deceleration is " + E.formatG(row.surface.g) + ".");
    }
    bits.push("The peak deceleration does not contain β. The same speed and angle on this planet give the same " + E.formatG(row.aMaxG) + " at a different height.");
    if (row.heat) {
      bits.push("Peak convective heat flux is " + E.formatWm2(row.heat.q) + ", " + E.formatWcm2(row.heat.q) + ", at " + E.formatKm(row.heat.h) + ". The speed there is " + E.formatKms(row.heat.v) + ", entry speed times e^(−1/6). The heat peak is one scale height times ln 3 above the deceleration peak when both sit in the air.");
      if (row.heat.below) bits.push("The heat-flux peak is also below the surface reference.");
    } else {
      bits.push("Dec and Braun print a Sutton–Graves k for Earth and for Mars. They do not print one for " + row.planet.name + ". This page does not borrow the Mars constant. The heat-flux curve stays off.");
    }
    if (row.band) {
      bits.push("The Mars sheet prints surface density as ~0.016 ± 0.006 kg/m³. At 0.010 the deceleration peak would sit at " + E.formatKm(row.band.hLo) + ". At 0.022 it would sit at " + E.formatKm(row.band.hHi) + ". The button uses 0.016. The ends are not averaged.");
    }
    if (row.surface.v < 1) {
      bits.push("At the surface reference the model speed is " + E.formatKms(row.surface.v) + ". The closed form starts the slowing where the density vanishes, so a shallow path can be finished high up. A flight states its speed at a finite interface. That interface altitude is not this curve’s top.");
    }
    if (preset && preset.cited) bits.push(presetNote(preset));
    else bits.push(presetNote({ cited: false }));
    if (preset && preset.lift) bits.push("Lift is left out of a_max. A lifting entry does not follow this deceleration.");
    return bits.join(" ");
  }
  function syncModes(row) {
    var partsMode = state.mode === "parts";
    document.getElementById("mode-beta").setAttribute("aria-pressed", partsMode ? "false" : "true");
    document.getElementById("mode-parts").setAttribute("aria-pressed", partsMode ? "true" : "false");
    document.getElementById("b-slider").disabled = partsMode;
    document.getElementById("b-num").disabled = partsMode;
    document.getElementById("m-slider").disabled = !partsMode;
    document.getElementById("m-num").disabled = !partsMode;
    document.getElementById("cd-slider").disabled = !partsMode;
    document.getElementById("cd-num").disabled = !partsMode;
    document.getElementById("d-slider").disabled = !partsMode;
    document.getElementById("d-num").disabled = !partsMode;
    var match = row ? E.matchedPreset(row.v, row.gamma, row.beta, row.planet.id, row.rn) : null;
    var buttons = document.querySelectorAll("[data-preset]");
    var i;
    for (i = 0; i < buttons.length; i++) {
      var id = buttons[i].getAttribute("data-preset");
      buttons[i].setAttribute("aria-pressed", match && match.id === id ? "true" : "false");
    }
    return match;
  }
  function partsSentence() {
    var parts = E.ballisticCoefficient(state.m, state.cd, state.d);
    var driving = state.mode === "parts" ? "Driving β. " : "Not driving. ";
    return driving + E.formatMass(state.m) + ", Cd " + E.formatCd(state.cd) + ", diameter " + E.formatMeters(state.d) + ", area " + E.formatArea(parts.area) + ", β = " + E.formatBeta(parts.beta) + ". Typed parts, not a capsule.";
  }
  function draw(row) {
    if (!chart) return;
    var box = sizeCanvas(chart, 0.62);
    var ctx = box.ctx;
    var c = colors();
    var padL = 52;
    var padR = 16;
    var padT = 16;
    var padB = 36;
    var plotW = Math.max(10, box.w - padL - padR);
    var plotH = Math.max(10, box.h - padT - padB);
    var top = E.chartTop(row);
    chartGeom = { padL: padL, padT: padT, plotW: plotW, plotH: plotH, top: top };
    if (markerH === null || markerH > top) markerH = row.below ? top * 0.5 : Math.min(top, Math.max(0, row.hA));
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(padL + plotW, padT + plotH);
    ctx.stroke();
    var ticks = [0, 0.5, 1];
    var t;
    for (t = 0; t < ticks.length; t++) {
      var x = padL + ticks[t] * plotW;
      ctx.strokeStyle = c.line;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
      paint(ctx, ticks[t].toFixed(1), x, padT + plotH + 16, { size: 10, color: c.muted, align: "center" });
    }
    var marks = [0, top / 2, top];
    for (t = 0; t < marks.length; t++) {
      var y = padT + (1 - marks[t] / top) * plotH;
      paint(ctx, E.formatKm(marks[t]).replace(" km", ""), padL - 8, y + 3, { size: 10, color: c.muted, align: "right" });
    }
    paint(ctx, "fraction of peak", padL + plotW, box.h - 6, { size: 10, color: c.muted, align: "right" });
    paint(ctx, "km", 8, padT + 10, { size: 10, color: c.muted });

    function yOf(h) { return padT + (1 - h / top) * plotH; }
    function xOf(f) {
      var u = f;
      if (u < 0) u = 0;
      if (u > 1) u = 1;
      return padL + u * plotW;
    }
    var pts = E.samples(row, 241);
    function stroke(pick, color, dash) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.75;
      if (dash) ctx.setLineDash(dash);
      ctx.beginPath();
      var i;
      var started = false;
      for (i = 0; i < pts.length; i++) {
        var val = pick(pts[i]);
        if (val === null || !isFinite(val)) continue;
        var x = xOf(val);
        var y = yOf(pts[i].h);
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }
    stroke(function (p) { return p.v / row.v; }, c.ink, null);
    stroke(function (p) { return p.a / row.aMax; }, c.accent, null);
    if (row.heat) stroke(function (p) { return p.q === null ? null : p.q / row.heat.q; }, c.accent2, [5, 4]);

    function dot(h, color) {
      if (!(h >= 0) || h > top) return;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(xOf(1), yOf(h), 4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!row.below) dot(row.hA, c.accent);
    if (row.heat && !row.heat.below) dot(row.heat.h, c.accent2);

    var my = yOf(markerH);
    ctx.strokeStyle = c.soft;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(padL, my);
    ctx.lineTo(padL + plotW, my);
    ctx.stroke();
    ctx.setLineDash([]);

    var here = E.stateAt(markerH, row.v, row.gamma, row.beta, row.planet, row.rn);
    var heatHere = here.q === null ? "no cited k" : E.formatWcm2(here.q);
    setText("scale-note", "Marker " + E.formatKm(markerH) + ". Speed " + E.formatKms(here.v) + ". Deceleration " + E.formatG(here.g) + ". Heat flux " + heatHere + ". Each curve is divided by its own closed-form peak, so the dot sits at fraction 1. Click, or press Up and Down, to move the marker.");
    var aria = row.planet.name + " entry. Peak deceleration " + E.formatG(row.aMaxG) + " at " + E.formatKm(row.hA) + ".";
    if (row.heat) aria += " Peak heat flux " + E.formatWcm2(row.heat.q) + " at " + E.formatKm(row.heat.h) + ".";
    else aria += " No cited heat-flux constant for this atmosphere.";
    chart.setAttribute("aria-label", aria);
  }
  function render() {
    var row = E.solve(state);
    if (!row) {
      if (err) {
        err.hidden = false;
        err.textContent = "That combination is outside the desk. Speed 0.5 to 20 km/s. Flight-path angle −90° to −0.05°. β 1 to 20,000 kg/m². Nose radius 0.05 to 20 m. Mass 1 to 20,000 kg, Cd 0.1 to 3, diameter 0.1 to 20 m, and the β those three make must stay inside 1 to 20,000.";
      }
      syncModes(null);
      return;
    }
    latest = row;
    if (err) err.hidden = true;
    var preset = syncModes(row);
    writeField("v-num", state.v / 1000);
    writeField("fpa-num", state.gamma);
    writeField("b-num", row.beta);
    writeField("m-num", state.m);
    writeField("cd-num", state.cd);
    writeField("d-num", state.d);
    writeField("rn-num", state.rn);
    var vSlider = document.getElementById("v-slider");
    var fSlider = document.getElementById("fpa-slider");
    var bSlider = document.getElementById("b-slider");
    var mSlider = document.getElementById("m-slider");
    var cSlider = document.getElementById("cd-slider");
    var dSlider = document.getElementById("d-slider");
    var rSlider = document.getElementById("rn-slider");
    if (document.activeElement !== vSlider) vSlider.value = String(logPos(state.v, E.V_MIN, E.V_MAX));
    if (document.activeElement !== fSlider) fSlider.value = String(linPos(state.gamma, E.G_MIN, E.G_MAX));
    if (document.activeElement !== bSlider) bSlider.value = String(logPos(row.beta, E.BETA_MIN, E.BETA_MAX));
    if (document.activeElement !== mSlider) mSlider.value = String(logPos(state.m, E.M_MIN, E.M_MAX));
    if (document.activeElement !== cSlider) cSlider.value = String(linPos(state.cd, E.CD_MIN, E.CD_MAX));
    if (document.activeElement !== dSlider) dSlider.value = String(logPos(state.d, E.D_MIN, E.D_MAX));
    if (document.activeElement !== rSlider) rSlider.value = String(logPos(state.rn, E.RN_MIN, E.RN_MAX));
    document.getElementById("planet").value = state.planetId;

    setText("d-tier", row.planet.name + " · " + row.planet.hPrinted + " km · ρ0 " + row.planet.rhoPrinted + " kg/m³");
    setText("d-title", E.formatG(row.aMaxG));
    setText("d-range", row.below ? "Closed-form peak " + E.formatKm(row.hA) + ", below the surface reference" : "Peak deceleration at " + E.formatKm(row.hA));
    var html = "";
    html += stat("Peak deceleration", E.formatAccel(row.aMax) + " · " + E.formatG(row.aMaxG));
    html += stat("Altitude of peak deceleration", E.formatKm(row.hA));
    html += stat("Density there", E.formatDensity(row.rhoA));
    html += stat("Speed there", E.formatKms(row.vA));
    html += stat("Ballistic coefficient", E.formatBeta(row.beta));
    if (row.heat) {
      html += stat("Peak heat flux", E.formatWm2(row.heat.q) + " · " + E.formatWcm2(row.heat.q));
      html += stat("Altitude of peak heat", E.formatKm(row.heat.h));
      html += stat("Speed there", E.formatKms(row.heat.v));
    } else {
      html += stat("Peak heat flux", "No cited k for " + row.planet.name);
    }
    html += stat("Nose radius", E.formatMeters(row.rn));
    html += stat("Entry speed", E.formatKms(row.v));
    html += stat("Flight-path angle", E.formatDeg(row.gamma));
    document.getElementById("d-stats").innerHTML = html;
    setText("d-why", whyText(row, preset));
    setText("parts-note", partsSentence());
    setText("chart-hint", row.planet.name + " · altitude upward · curves divided by their peaks");
    draw(row);
  }

  function applyPreset(id) {
    var p = E.presetById(id);
    if (!p) return;
    state.mode = "beta";
    state.planetId = p.planet;
    state.v = p.v;
    state.gamma = p.gamma;
    state.beta = p.beta;
    state.rn = p.rn;
    markerH = null;
    render();
  }

  document.getElementById("mode-beta").addEventListener("click", function () {
    state.mode = "beta";
    render();
  });
  document.getElementById("mode-parts").addEventListener("click", function () {
    state.mode = "parts";
    render();
  });
  var presetButtons = document.querySelectorAll("[data-preset]");
  var pi;
  for (pi = 0; pi < presetButtons.length; pi++) {
    presetButtons[pi].addEventListener("click", function (ev) {
      applyPreset(ev.currentTarget.getAttribute("data-preset"));
    });
  }
  document.getElementById("planet").addEventListener("change", function (ev) {
    state.planetId = ev.target.value;
    markerH = null;
    render();
  });
  document.getElementById("v-slider").addEventListener("input", function (ev) {
    state.v = logVal(ev.target.value, E.V_MIN, E.V_MAX);
    render();
  });
  document.getElementById("v-num").addEventListener("input", function (ev) {
    var n = parseNum(ev.target);
    if (n === null) return;
    state.v = n * 1000;
    render();
  });
  document.getElementById("fpa-slider").addEventListener("input", function (ev) {
    state.gamma = linVal(ev.target.value, E.G_MIN, E.G_MAX);
    render();
  });
  document.getElementById("fpa-num").addEventListener("input", function (ev) {
    var n = parseNum(ev.target);
    if (n === null) return;
    state.gamma = n;
    render();
  });
  document.getElementById("b-slider").addEventListener("input", function (ev) {
    state.mode = "beta";
    state.beta = logVal(ev.target.value, E.BETA_MIN, E.BETA_MAX);
    render();
  });
  document.getElementById("b-num").addEventListener("input", function (ev) {
    var n = parseNum(ev.target);
    if (n === null) return;
    state.mode = "beta";
    state.beta = n;
    render();
  });
  function bindParts(sliderId, numId, key, log, lo, hi) {
    document.getElementById(sliderId).addEventListener("input", function (ev) {
      state.mode = "parts";
      state[key] = log ? logVal(ev.target.value, lo, hi) : linVal(ev.target.value, lo, hi);
      render();
    });
    document.getElementById(numId).addEventListener("input", function (ev) {
      var n = parseNum(ev.target);
      if (n === null) return;
      state.mode = "parts";
      state[key] = n;
      render();
    });
  }
  bindParts("m-slider", "m-num", "m", true, E.M_MIN, E.M_MAX);
  bindParts("cd-slider", "cd-num", "cd", false, E.CD_MIN, E.CD_MAX);
  bindParts("d-slider", "d-num", "d", true, E.D_MIN, E.D_MAX);
  document.getElementById("rn-slider").addEventListener("input", function (ev) {
    state.rn = logVal(ev.target.value, E.RN_MIN, E.RN_MAX);
    render();
  });
  document.getElementById("rn-num").addEventListener("input", function (ev) {
    var n = parseNum(ev.target);
    if (n === null) return;
    state.rn = n;
    render();
  });

  if (chart) {
    chart.addEventListener("click", function (ev) {
      if (!chartGeom) return;
      var rect = chart.getBoundingClientRect();
      var y = ev.clientY - rect.top;
      var u = (y - chartGeom.padT) / chartGeom.plotH;
      if (u < 0 || u > 1) return;
      markerH = chartGeom.top * (1 - u);
      render();
    });
    chart.addEventListener("keydown", function (ev) {
      if (!latest) return;
      var step = E.chartTop(latest) / 40;
      if (ev.key === "ArrowUp") markerH = Math.min(E.chartTop(latest), (markerH || 0) + step);
      else if (ev.key === "ArrowDown") markerH = Math.max(0, (markerH || 0) - step);
      else return;
      ev.preventDefault();
      render();
    });
  }

  var helpBtn = document.getElementById("entry-help");
  var helpDialog = document.getElementById("entry-help-dialog");
  var previously = null;
  var scrollLock = "";
  function focusables() {
    return [].slice.call(helpDialog.querySelectorAll("button, a[href], input, select, [tabindex]")).filter(function (el) {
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
    helpDialog.querySelectorAll("[data-help-close]").forEach(function (btn) {
      btn.addEventListener("click", closeHelp);
    });
    document.addEventListener("keydown", function (ev) {
      if (helpDialog.hidden) {
        if (ev.key === "?" && document.activeElement && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA" && document.activeElement.tagName !== "SELECT") {
          ev.preventDefault();
          openHelp();
        }
        return;
      }
      if (ev.key === "Escape") { ev.preventDefault(); closeHelp(); return; }
      if (ev.key !== "Tab") return;
      var items = focusables();
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    });
  }

  window.addEventListener("resize", function () { render(); });
  render();
})();
