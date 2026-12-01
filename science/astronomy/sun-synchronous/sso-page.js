/* Page controller for the sun-synchronous desk. The arithmetic is sso.js. */
(function () {
  "use strict";
  var S = window.Sso;
  var desk = document.querySelector(".subnav-desk");
  var phone = document.getElementById("phone-sections");
  if (desk && phone && !phone.innerHTML) phone.innerHTML = desk.innerHTML;
  if (!S) return;

  var open = S.opening();
  var state = {
    mode: open.mode,
    altitudeKm: open.altitudeKm,
    smaKm: open.smaKm,
    e: open.e,
    i: open.i,
    day: 0
  };
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var playing = !reduced;
  var latest = null;
  var err = document.getElementById("field-err");
  var canvas = document.getElementById("orbit");
  var STEPS = 1000;
  var YEAR_SECONDS = 20;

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
    var abs = Math.abs(n);
    var digits = abs >= 1000 ? 4 : 6;
    var s = abs.toFixed(digits).replace(/0+$/, "").replace(/\.$/, "");
    return (n < 0 ? "-" : "") + s;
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
  function sizeCanvas(c, ratio) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cssW = c.clientWidth || 640;
    var cssH = Math.max(280, Math.round(cssW * ratio));
    c.style.height = cssH + "px";
    c.width = Math.round(cssW * dpr);
    c.height = Math.round(cssH * dpr);
    var ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    return { ctx: ctx, w: cssW, h: cssH };
  }
  function currentA() {
    return state.mode === "sma" ? state.smaKm : S.RE_KM + state.altitudeKm;
  }
  function syncModes() {
    var altMode = state.mode !== "sma";
    document.getElementById("mode-alt").setAttribute("aria-pressed", altMode ? "true" : "false");
    document.getElementById("mode-sma").setAttribute("aria-pressed", altMode ? "false" : "true");
    document.getElementById("alt-slider").disabled = !altMode;
    document.getElementById("alt-num").disabled = !altMode;
    document.getElementById("sma-slider").disabled = altMode;
    document.getElementById("sma-num").disabled = altMode;
    var match = S.matchedPreset(state);
    var buttons = document.querySelectorAll("[data-preset]");
    var i;
    for (i = 0; i < buttons.length; i++) {
      var id = buttons[i].getAttribute("data-preset");
      buttons[i].setAttribute("aria-pressed", match && match.id === id ? "true" : "false");
    }
    var play = document.getElementById("play");
    play.textContent = playing ? "Pause year" : "Play year";
    play.setAttribute("aria-pressed", playing ? "true" : "false");
    var ssoBtn = document.getElementById("set-sso");
    if (ssoBtn) ssoBtn.disabled = !(latest && latest.ssoI !== null);
  }
  function showError(kind) {
    if (!err) return;
    if (kind === "ok") {
      err.hidden = true;
      return;
    }
    err.hidden = false;
    if (kind === "intersects") {
      err.textContent = "Perigee is at or below the equatorial radius, so this ellipse meets the Earth. Raise the semi-major axis or lower the eccentricity.";
    } else {
      err.textContent = "Mean altitude is 100 to 60,000 km. Semi-major axis is that span plus the equatorial radius. Eccentricity is 0 to 0.95. Inclination is 0 to 180°. Day is 0 to 365.242.";
    }
  }
  function blank() {
    ["s-node", "s-sun", "s-ap", "s-p", "s-a", "s-hp", "s-ha", "s-sso", "s-walk"].forEach(function (id) {
      setText(id, "\u2014");
    });
    setText("d-name", "Out of range");
    setText("d-tier", "Check the fields");
    setText("d-range", "No rate");
    setText("d-why", "Mean altitude is 100 to 60,000 km. Eccentricity is 0 to 0.95. Inclination is 0 to 180°. Perigee has to clear the equatorial radius.");
  }
  function presetNote(row) {
    var match = S.matchedPreset(state);
    if (!match) return "";
    if (match.id === "landsat") {
      return " USGS states Landsat 8 and Landsat 9 at 705 km and 98.2°, one orbit every 99 minutes, and an equatorial crossing of 10:12 a.m. \u00b1 5 minutes. This period is " + S.formatPeriod(row.period) + ". The stated 98.2° and the 99 minutes are not substituted. The source does not give an eccentricity, so the button is circular.";
    }
    if (match.id === "sentinel") {
      return " ESA states a mean altitude of 786 km and a descending-node local time of 10:30. eoPortal states inclination 98.6° and a period of 101 minutes. This period is " + S.formatPeriod(row.period) + " and the sun-synchronous inclination is " + S.formatDeg(row.ssoI) + ". 98.6° and 101 minutes are not substituted. No eccentricity is printed, so the button is circular.";
    }
    if (match.id === "iss") {
      return " The 2023 NASA lithograph’s average altitude is about 420 km. ESA’s fact sheet and NASA’s Earth Science orbit tutorial state 51.6°. This button is that pair, as a circle, because neither sentence gives an eccentricity. The period is " + S.formatPeriod(row.period) + ", the same circle as the satellites desk. Earth Observatory’s 51.6397° is a different sentence and is not substituted.";
    }
    if (match.id === "molniya") {
      return " NASA Earth Observatory states inclination 63.4°, eccentricity 0.722, and a 12-hour period. The semi-major axis is the fact-sheet GM solved for those 12 hours. Perigee and apogee altitudes are that ellipse. The Observatory does not print them. The apsidal rate at the stated 63.4° is " + S.formatRate(row.apsidal) + ". Zero is at " + S.formatDeg(row.critI) + ", and 63.4° is not substituted for it.";
    }
    return "";
  }
  function clockText(row) {
    var sun = S.sunAngle(state.day);
    var node = S.nodeAngle(row.nodal, state.day);
    var ltdn = S.formatClock(S.localHours(node + 180, sun));
    var ltan = S.formatClock(S.localHours(node, sun));
    var extra = " No sun-synchronous node at this semi-latus rectum.";
    if (row.ssoI !== null) {
      var ssoNode = S.nodeAngle(row.target, state.day);
      extra = " The sun-synchronous descending node is " + S.formatClock(S.localHours(ssoNode + 180, sun));
    }
    return "Day " + state.day.toFixed(1) + " of " + S.TROPICAL_DAYS + ". This orbit: descending node " + ltdn + ", ascending node " + ltan + extra + " Day 0 places a sun-synchronous descending node at 10:12 a.m., the USGS Landsat crossing. That angle is chosen. It is not a measured right ascension.";
  }
  function render() {
    var spec = {
      mode: state.mode,
      altitudeKm: state.altitudeKm,
      smaKm: state.smaKm,
      e: state.e,
      i: state.i
    };
    var kind = S.diagnose(spec);
    var row = kind === "ok" ? S.solve(spec) : null;
    if (row) {
      state.altitudeKm = row.altitudeKm;
      state.smaKm = row.a;
    }
    latest = row;
    if (kind !== "ok") showError(kind);
    else if (state.day < 0 || state.day > S.TROPICAL_DAYS) showError("range");
    else showError("ok");
    syncModes();
    writeField("alt-num", state.altitudeKm);
    writeField("sma-num", state.smaKm);
    writeField("e-num", state.e);
    writeField("i-num", state.i);
    writeField("day-num", state.day);
    var altSlider = document.getElementById("alt-slider");
    var smaSlider = document.getElementById("sma-slider");
    var eSlider = document.getElementById("e-slider");
    var iSlider = document.getElementById("i-slider");
    var daySlider = document.getElementById("day-slider");
    if (document.activeElement !== altSlider) altSlider.value = String(logPos(state.altitudeKm, S.ALT_MIN_KM, S.ALT_MAX_KM));
    if (document.activeElement !== smaSlider) smaSlider.value = String(logPos(state.smaKm, S.smaMin(), S.smaMax()));
    if (document.activeElement !== eSlider) eSlider.value = String(state.e);
    if (document.activeElement !== iSlider) iSlider.value = String(state.i);
    if (document.activeElement !== daySlider) daySlider.value = String(state.day);
    if (!row) {
      blank();
      draw(null);
      setText("clock-note", "Set an orbit that clears the Earth.");
      return;
    }
    var tier = "Node holds";
    if (row.nodal > 1e-4) tier = "Node advances east";
    else if (row.nodal < -1e-4) tier = "Node regresses west";
    setText("d-tier", tier);
    setText("d-name", S.formatRate(row.nodal));
    setText("d-range", S.formatKm(row.altitudeKm) + " mean \u00b7 e " + S.formatEcc(row.e) + " \u00b7 " + S.formatInputDeg(row.i));
    setText("s-node", S.formatRate(row.nodal));
    setText("s-sun", S.formatRate(row.target));
    setText("s-ap", S.formatRate(row.apsidal));
    setText("s-p", S.formatPeriod(row.period));
    setText("s-a", S.formatKm(row.a));
    setText("s-hp", S.formatKm(row.perigeeAltitudeKm));
    setText("s-ha", S.formatKm(row.apogeeAltitudeKm));
    setText("s-sso", row.ssoI === null ? "none" : S.formatDeg(row.ssoI));
    var walk = S.yearWalk(row.nodal);
    var walkLabel = S.formatWalk(Math.abs(walk.minutes));
    if (Math.abs(walk.minutes) < 0.05) walkLabel = "holds";
    else if (walk.minutes < 0) walkLabel = walkLabel + " earlier";
    else walkLabel = walkLabel + " later";
    setText("s-walk", walkLabel);
    setText("d-why", S.whyText(row) + presetNote(row));
    setText("clock-note", clockText(row));
    if (canvas) {
      canvas.setAttribute("aria-label", "Earth from the north, day " + state.day.toFixed(1) + ". This orbit’s node moves " + S.formatRate(row.nodal) + ". The sun-synchronous node, when one exists, keeps pace with the mean Sun. A fixed plane does not. Inclination " + S.formatInputDeg(row.i) + ".");
    }
    draw(row);
  }
  function drawOrbit(ctx, R, iDeg, nodeDeg, color, dashed) {
    var cosI = Math.cos(iDeg * Math.PI / 180);
    var node = -nodeDeg * Math.PI / 180;
    ctx.save();
    ctx.rotate(node);
    ctx.beginPath();
    var k;
    for (k = 0; k <= 128; k++) {
      var th = (k / 128) * Math.PI * 2;
      var x = R * Math.cos(th);
      var y = R * cosI * Math.sin(th);
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.setLineDash(dashed ? [4, 4] : []);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(R, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function draw(row) {
    if (!canvas) return;
    var box = sizeCanvas(canvas, 0.7);
    var ctx = box.ctx;
    var c = colors();
    if (!row) {
      paint(ctx, "Set an orbit that clears the Earth", 16, 28, { color: c.muted });
      return;
    }
    var stacked = box.w < 700;
    var nodeW = stacked ? box.w : box.w * 0.6;
    var nodeH = stacked ? box.h * 0.58 : box.h;
    var tiltX = stacked ? 0 : nodeW;
    var tiltY = stacked ? nodeH : 0;
    var tiltW = stacked ? box.w : box.w - nodeW;
    var tiltH = stacked ? box.h - nodeH : box.h;
    var cx = nodeW * 0.5;
    var cy = nodeH * 0.5 + 4;
    var R = Math.min(nodeW, nodeH) * 0.26;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    paint(ctx, "Earth", 8, R * 0.34 + 12, { size: 10, color: c.muted });
    drawOrbit(ctx, R, row.i, S.NODE0_DEG, c.ink, true);
    if (row.ssoI !== null) drawOrbit(ctx, R, row.ssoI, S.nodeAngle(row.target, state.day), c.accent2, true);
    drawOrbit(ctx, R, row.i, S.nodeAngle(row.nodal, state.day), c.accent, false);
    var sun = -S.sunAngle(state.day) * Math.PI / 180;
    var sr = R * 1.32;
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(Math.cos(sun) * sr, Math.sin(sun) * sr, 7, 0, Math.PI * 2);
    ctx.fill();
    paint(ctx, "Sun", Math.cos(sun) * sr + 10, Math.sin(sun) * sr + 4, { size: 10, color: c.accent });
    ctx.restore();
    paint(ctx, "North pole \u00b7 the node through the year", 12, nodeH - 10, { size: 10, color: c.muted });

    var tx = tiltX + tiltW * 0.5;
    var ty = tiltY + tiltH * 0.52;
    var Rt = Math.min(tiltW, tiltH) * 0.28;
    ctx.strokeStyle = c.line;
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(tx, ty, Rt * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = c.soft;
    ctx.beginPath();
    ctx.moveTo(tx - Rt, ty);
    ctx.lineTo(tx + Rt, ty);
    ctx.stroke();
    paint(ctx, "equator", tx + 8, ty - 16, { size: 10, color: c.muted });
    function tiltLine(iDeg, color, dashed) {
      var ang = -iDeg * Math.PI / 180;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(ang);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.75;
      ctx.setLineDash(dashed ? [4, 4] : []);
      ctx.beginPath();
      ctx.moveTo(-Rt, 0);
      ctx.lineTo(Rt, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    tiltLine(row.i, c.accent, false);
    if (row.ssoI !== null) tiltLine(row.ssoI, c.accent2, true);
    paint(ctx, "Tilt \u00b7 i = " + S.formatInputDeg(row.i), tiltX + 12, tiltY + 16, { size: 10, color: c.muted });
    paint(ctx, row.i > 90 ? "Past 90\u00b0 \u00b7 retrograde" : "Prograde \u00b7 node regresses", tiltX + 12, tiltY + tiltH - 12, { size: 10, color: c.muted });
  }

  document.getElementById("mode-alt").addEventListener("click", function () {
    state.mode = "altitude";
    render();
  });
  document.getElementById("mode-sma").addEventListener("click", function () {
    state.mode = "sma";
    render();
  });
  document.querySelectorAll("[data-preset]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var preset = S.presetById(btn.getAttribute("data-preset"));
      if (!preset) return;
      var next = S.applyPreset(preset);
      state.mode = next.mode;
      state.altitudeKm = next.altitudeKm;
      state.smaKm = next.smaKm;
      state.e = next.e;
      state.i = next.i;
      render();
    });
  });
  document.getElementById("set-sso").addEventListener("click", function () {
    if (!latest || latest.ssoI === null) return;
    state.i = latest.ssoI;
    render();
  });
  document.getElementById("set-crit").addEventListener("click", function () {
    state.i = S.criticalInclinationDeg();
    render();
  });
  document.getElementById("play").addEventListener("click", function () {
    playing = !playing;
    render();
  });
  document.getElementById("alt-slider").addEventListener("input", function (ev) {
    state.mode = "altitude";
    state.altitudeKm = logVal(ev.target.value, S.ALT_MIN_KM, S.ALT_MAX_KM);
    render();
  });
  document.getElementById("alt-num").addEventListener("input", function (ev) {
    var n = parseNum(ev.target);
    if (n === null) return;
    state.mode = "altitude";
    state.altitudeKm = n;
    render();
  });
  document.getElementById("sma-slider").addEventListener("input", function (ev) {
    state.mode = "sma";
    state.smaKm = logVal(ev.target.value, S.smaMin(), S.smaMax());
    render();
  });
  document.getElementById("sma-num").addEventListener("input", function (ev) {
    var n = parseNum(ev.target);
    if (n === null) return;
    state.mode = "sma";
    state.smaKm = n;
    render();
  });
  document.getElementById("e-slider").addEventListener("input", function (ev) {
    state.e = Number(ev.target.value);
    render();
  });
  document.getElementById("e-num").addEventListener("input", function (ev) {
    var n = parseNum(ev.target);
    if (n === null) return;
    state.e = n;
    render();
  });
  document.getElementById("i-slider").addEventListener("input", function (ev) {
    state.i = Number(ev.target.value);
    render();
  });
  document.getElementById("i-num").addEventListener("input", function (ev) {
    var n = parseNum(ev.target);
    if (n === null) return;
    state.i = n;
    render();
  });
  document.getElementById("day-slider").addEventListener("input", function (ev) {
    state.day = Number(ev.target.value);
    render();
  });
  document.getElementById("day-num").addEventListener("input", function (ev) {
    var n = parseNum(ev.target);
    if (n === null) return;
    state.day = n;
    render();
  });
  if (canvas) {
    canvas.addEventListener("keydown", function (ev) {
      var step = ev.shiftKey ? 10 : 1;
      if (ev.key === "ArrowRight") state.day += step;
      else if (ev.key === "ArrowLeft") state.day -= step;
      else return;
      ev.preventDefault();
      if (state.day < 0) state.day = 0;
      if (state.day > S.TROPICAL_DAYS) state.day = S.TROPICAL_DAYS;
      render();
    });
  }

  var helpBtn = document.getElementById("sso-help");
  var helpDialog = document.getElementById("sso-help-dialog");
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
        if (ev.key === "?" && document.activeElement && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") {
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
  var lastT = 0;
  function tick(t) {
    var dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0;
    lastT = t;
    if (playing && latest) {
      state.day += dt * (S.TROPICAL_DAYS / YEAR_SECONDS);
      if (state.day > S.TROPICAL_DAYS) state.day -= S.TROPICAL_DAYS;
      var daySlider = document.getElementById("day-slider");
      var dayNum = document.getElementById("day-num");
      if (document.activeElement !== daySlider) daySlider.value = String(state.day);
      if (document.activeElement !== dayNum) dayNum.value = showNum(state.day);
      setText("clock-note", clockText(latest));
      if (canvas) {
        canvas.setAttribute("aria-label", "Earth from the north, day " + state.day.toFixed(1) + ". This orbit’s node moves " + S.formatRate(latest.nodal) + ". The sun-synchronous node keeps pace with the mean Sun when one exists. A fixed plane does not.");
      }
      draw(latest);
    }
    requestAnimationFrame(tick);
  }
  render();
  requestAnimationFrame(tick);
})();
