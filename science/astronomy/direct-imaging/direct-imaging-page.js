/* Page wiring for the direct-imaging desk. The arithmetic is in direct-imaging.js. */
(function () {
  "use strict";
  var D = window.DirectImaging;
  var desk = document.querySelector(".subnav-desk");
  var phone = document.getElementById("phone-sections");
  if (desk && phone) phone.innerHTML = desk.innerHTML;
  if (!D) return;

  var state = D.opening();
  var last = D.model(state);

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

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function syncNum(id, text) {
    var el = document.getElementById(id);
    if (!el || document.activeElement === el) return;
    el.value = text;
  }

  function syncSlider(id, value, min, max, text) {
    var el = document.getElementById(id);
    if (!el) return;
    el.value = String(value);
    el.setAttribute("aria-valuemin", String(min));
    el.setAttribute("aria-valuemax", String(max));
    el.setAttribute("aria-valuenow", String(Math.round(value)));
    el.setAttribute("aria-valuetext", text);
  }

  function cases() {
    return {
      "earth-twin": D.opening,
      "jupiter-twin": D.jupiterTwin,
      "hr8799e": D.hr8799e,
      "51eri": D.eri51
    };
  }

  function sameNum(a, b) {
    if (a === b) return true;
    if (typeof a !== "number" || typeof b !== "number") return false;
    return a === b;
  }

  function matches(preset) {
    var keys = ["mode", "au", "pc", "n", "diameterM", "lambdaNm"];
    var i;
    for (i = 0; i < keys.length; i++) {
      if (!sameNum(state[keys[i]], preset[keys[i]]) && state[keys[i]] !== preset[keys[i]]) return false;
    }
    if (preset.mode === "reflected") {
      if (state.ag !== preset.ag || state.radius !== preset.radius || state.unit !== preset.unit) return false;
      if (state.alphaDeg !== preset.alphaDeg) return false;
      if (!!state.thermalOn !== !!preset.thermalOn) return false;
      if (state.thermalOn) {
        if (state.tp !== preset.tp || state.ts !== preset.ts || state.rs !== preset.rs || state.thermalUm !== preset.thermalUm) return false;
      }
    }
    if (preset.mode === "measured" && state.measuredMag !== preset.measuredMag) return false;
    return state.mode === preset.mode;
  }

  function press() {
    var buttons = document.querySelectorAll("#case-presets button");
    var i;
    var found = "";
    var table = cases();
    var ids = Object.keys(table);
    for (i = 0; i < ids.length; i++) {
      if (matches(table[ids[i]]())) found = ids[i];
    }
    state.id = found;
    for (i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute("data-case") === found;
      buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function specFrom(s) {
    var reflected = s.mode === "reflected";
    return {
      id: s.id || "",
      mode: s.mode,
      ag: reflected ? s.ag : null,
      radius: reflected ? s.radius : null,
      unit: s.unit,
      au: s.au,
      alphaDeg: reflected ? s.alphaDeg : null,
      pc: s.pc,
      n: s.n,
      diameterM: s.diameterM,
      lambdaNm: s.lambdaNm,
      thermalOn: reflected && !!s.thermalOn,
      tp: s.tp,
      ts: s.ts,
      rs: s.rs,
      thermalUm: s.thermalUm,
      measuredMag: s.mode === "measured" ? s.measuredMag : null
    };
  }

  function titleFor(m) {
    if (!m) return "Check the inputs";
    if (m.id === "earth-twin") return "Earth-twin";
    if (m.id === "jupiter-twin") return "Jupiter-twin";
    if (m.id === "hr8799e") return "HR 8799 e";
    if (m.id === "51eri") return "51 Eri b";
    if (m.mode === "measured") return "Measured contrast";
    if (m.mode === "angle") return "Angular separation";
    return "Reflected light";
  }

  function contrastLine(m) {
    if (!m) return "—";
    if (m.mode === "measured") return D.formatContrast(m.measuredContrast);
    if (m.mode === "angle") return "—";
    return D.formatContrast(m.contrast);
  }

  function magLine(m) {
    if (!m) return "—";
    if (m.id === "hr8799e") return "10.67 mag";
    if (m.mode === "measured") return D.formatMag(m.measuredMag) + " mag";
    if (m.contrast) return D.formatMag(m.deltaMag) + " mag";
    return "—";
  }

  function plotLabel(m) {
    if (!m) return "Log-log plot of planet–star contrast against angular separation.";
    var bits = "Log-log plot of contrast against angular separation. ";
    bits += "Inner working angle " + D.formatMas(m.iwa) + ". ";
    if (m.mode === "reflected") bits += "This case is " + D.formatContrast(m.contrast) + " at " + D.formatArcsec(m.sep) + ". ";
    if (m.mode === "measured") bits += "The measured flux ratio is " + D.formatContrast(m.measuredContrast) + " at " + D.formatArcsec(m.sep) + ". ";
    if (m.mode === "angle") bits += "This preset has an angle of " + D.formatArcsec(m.sep) + " and no contrast point. ";
    bits += D.flagSentence(m);
    return bits;
  }

  function drawPlot(m) {
    var canvas = document.getElementById("contrast-plot");
    if (!canvas || !canvas.getContext) return;
    var c = colors();
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth || 640;
    if (w < 20) return;
    var h = Math.max(260, Math.round(Math.min(w * 0.62, 440)));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.height = h + "px";
    canvas.setAttribute("aria-label", plotLabel(m));
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var padL = 58;
    var padR = 14;
    var padT = 16;
    var padB = 36;
    var pw = w - padL - padR;
    var ph = h - padT - padB;

    var marks = [];
    var earth = D.model(D.opening());
    var jupiter = D.model(D.jupiterTwin());
    var hr = D.model(D.hr8799e());
    marks.push({ sep: earth.sep, contrast: earth.contrast, kind: "earth" });
    marks.push({ sep: jupiter.sep, contrast: jupiter.contrast, kind: "jupiter" });
    marks.push({ sep: hr.sep, contrast: hr.measuredContrast, kind: "measured" });
    if (m && m.mode === "reflected" && m.contrast) marks.push({ sep: m.sep, contrast: m.contrast, kind: "now" });
    if (m && m.mode === "measured") marks.push({ sep: m.sep, contrast: m.measuredContrast, kind: "now" });

    var x0 = Math.log(0.03);
    var x1 = Math.log(2);
    var y0 = Math.log(1e-12);
    var y1 = Math.log(1e-3);
    function widen(sep, contrast) {
      if (sep > 0) {
        x0 = Math.min(x0, Math.log(sep) - 0.2);
        x1 = Math.max(x1, Math.log(sep) + 0.2);
      }
      if (contrast > 0) {
        y0 = Math.min(y0, Math.log(contrast) - 0.45);
        y1 = Math.max(y1, Math.log(contrast) + 0.45);
      }
    }
    var i;
    for (i = 0; i < marks.length; i++) widen(marks[i].sep, marks[i].contrast);
    if (m && m.iwa) widen(m.iwa, 0);
    if (m && m.mode === "angle") widen(m.sep, 0);

    function xOf(sep) {
      return padL + (Math.log(sep) - x0) / (x1 - x0) * pw;
    }
    function yOf(contrast) {
      return padT + (1 - (Math.log(contrast) - y0) / (y1 - y0)) * ph;
    }

    ctx.fillStyle = c.base;
    ctx.fillRect(padL, padT, pw, ph);

    if (m && m.iwa > 0) {
      var ix = xOf(m.iwa);
      var left = Math.max(padL, Math.min(ix, padL + pw));
      if (left > padL) {
        ctx.fillStyle = "rgba(200, 180, 138, 0.14)";
        ctx.fillRect(padL, padT, left - padL, ph);
      }
      if (ix >= padL && ix <= padL + pw) {
        ctx.strokeStyle = c.soft;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(ix, padT);
        ctx.lineTo(ix, padT + ph);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1;
    ctx.font = "11px 'IBM Plex Mono', ui-monospace, monospace";
    ctx.fillStyle = c.muted;
    var exp;
    for (exp = -2; exp <= 2; exp++) {
      var sepTick = Math.pow(10, exp);
      if (sepTick <= Math.exp(x0) || sepTick >= Math.exp(x1)) continue;
      var xx = xOf(sepTick);
      ctx.beginPath();
      ctx.moveTo(xx, padT);
      ctx.lineTo(xx, padT + ph);
      ctx.stroke();
      ctx.fillText(sepTick >= 1 ? String(sepTick) : sepTick.toString(), xx - 10, padT + ph + 16);
    }
    for (exp = -14; exp <= 0; exp++) {
      var cTick = Math.pow(10, exp);
      if (cTick <= Math.exp(y0) || cTick >= Math.exp(y1)) continue;
      var yy = yOf(cTick);
      ctx.beginPath();
      ctx.moveTo(padL, yy);
      ctx.lineTo(padL + pw, yy);
      ctx.stroke();
      ctx.fillText("10" + (exp < 0 ? "⁻" : "") + String(Math.abs(exp)).split("").map(function (ch) {
        return "⁰¹²³⁴⁵⁶⁷⁸⁹"[ch] || ch;
      }).join(""), 4, yy + 4);
    }

    if (m && m.mode === "reflected") {
      var curveState = {
        mode: "reflected",
        ag: state.ag,
        radius: state.radius,
        unit: state.unit,
        au: state.au,
        alphaDeg: state.alphaDeg,
        pc: state.pc,
        n: state.n,
        diameterM: state.diameterM,
        lambdaNm: state.lambdaNm,
        thermalOn: false
      };
      var pts = D.curve(curveState, 160);
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      var started = false;
      for (i = 0; i < pts.length; i++) {
        if (!(pts[i].sep > 0) || !(pts[i].contrast > 0)) continue;
        var x = xOf(pts[i].sep);
        var y = yOf(pts[i].contrast);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    function dot(sep, contrast, fill, radius) {
      if (!(sep > 0) || !(contrast > 0)) return;
      ctx.beginPath();
      ctx.fillStyle = fill;
      ctx.arc(xOf(sep), yOf(contrast), radius, 0, Math.PI * 2);
      ctx.fill();
    }
    dot(earth.sep, earth.contrast, c.accent, 4);
    dot(jupiter.sep, jupiter.contrast, c.ink, 4);
    if (hr.measuredContrast) {
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.5;
      var hx = xOf(hr.sep);
      var hy = yOf(hr.measuredContrast);
      ctx.strokeRect(hx - 4, hy - 4, 8, 8);
    }
    if (m && m.mode === "angle" && m.sep > 0) {
      var ax = xOf(m.sep);
      if (ax >= padL && ax <= padL + pw) {
        ctx.strokeStyle = c.accent;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(ax, padT);
        ctx.lineTo(ax, padT + ph);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    if (m && ((m.mode === "reflected" && m.contrast) || (m.mode === "measured" && m.measuredContrast))) {
      var nowC = m.mode === "measured" ? m.measuredContrast : m.contrast;
      ctx.beginPath();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.5;
      ctx.arc(xOf(m.sep), yOf(nowC), 7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function render() {
    press();
    var m = D.model(specFrom(state));
    if (m) last = m;
    else m = last;
    var reflected = state.mode === "reflected";
    setText("d-tier", reflected ? "Reflected · Lambert" : (state.mode === "measured" ? "Measured · infrared" : "Angle only"));
    setText("d-name", titleFor(m));
    setText("d-contrast", contrastLine(m));
    setText("d-mag", magLine(m));
    setText("d-sep", m ? D.formatArcsec(m.sep) + " · " + D.formatMas(m.sep) : "—");
    setText("d-iwa", m ? D.formatArcsec(m.iwa) + " · " + D.formatMas(m.iwa) : "—");
    setText("d-flag", m ? D.flagSentence(m) : "");
    setText("d-why", m ? D.explain(m) : "");
    setText("d-thermal", m ? D.explainThermal(m) : "");
    setText("plot-hint", m && m.mode === "reflected"
      ? "Contrast against separation · log scales · shade is inside the IWA"
      : "Presets on log scales · shade is inside the IWA · no reflected curve for this preset");

    var box = document.getElementById("reflected-fields");
    if (box) box.style.opacity = reflected ? "1" : "0.55";
    var idle = document.getElementById("reflected-idle");
    if (idle) idle.hidden = reflected;

    syncNum("ag-num", String(state.ag));
    syncNum("radius-num", String(state.radius));
    syncNum("au-num", String(state.au));
    syncNum("alpha-num", state.alphaDeg === null || state.alphaDeg === undefined ? "" : String(state.alphaDeg));
    syncNum("pc-num", String(state.pc));
    syncNum("n-num", String(state.n));
    syncNum("diam-num", String(state.diameterM));
    syncNum("lam-num", String(state.lambdaNm));
    syncNum("tp-num", state.tp === null || state.tp === undefined ? "" : String(state.tp));
    syncNum("ts-num", state.ts === null || state.ts === undefined ? "" : String(state.ts));
    syncNum("rs-num", state.rs === null || state.rs === undefined ? "" : String(state.rs));
    syncNum("th-num", String(state.thermalUm));
    var unit = document.getElementById("unit");
    if (unit && document.activeElement !== unit) unit.value = state.unit === "jupiter" ? "jupiter" : "earth";
    var thermal = document.getElementById("thermal-on");
    if (thermal) thermal.checked = !!state.thermalOn && reflected;

    syncSlider("ag-slider", D.linUnit(state.ag, D.AG_MIN, D.AG_MAX), 0, 1000, "Geometric albedo " + state.ag);
    syncSlider("radius-slider", D.logUnit(state.radius, D.R_MIN, D.R_MAX), 0, 1000, state.radius + " radii");
    syncSlider("au-slider", D.logUnit(state.au, D.AU_MIN, D.AU_MAX), 0, 1000, state.au + " AU");
    if (state.alphaDeg !== null && state.alphaDeg !== undefined) {
      syncSlider("alpha-slider", D.linUnit(state.alphaDeg, D.ALPHA_MIN, D.ALPHA_MAX), 0, 1000, state.alphaDeg + " degrees");
    }
    syncSlider("pc-slider", D.logUnit(state.pc, D.PC_MIN, D.PC_MAX), 0, 1000, state.pc + " pc");
    syncSlider("n-slider", D.linUnit(state.n, D.N_MIN, D.N_MAX), 0, 1000, state.n + " λ/D");
    syncSlider("diam-slider", D.logUnit(state.diameterM, D.D_MIN_M, D.D_MAX_M), 0, 1000, state.diameterM + " m");
    syncSlider("lam-slider", D.logUnit(state.lambdaNm, D.LAM_NM_MIN, D.LAM_NM_MAX), 0, 1000, state.lambdaNm + " nm");
    if (state.tp) syncSlider("tp-slider", D.logUnit(state.tp, D.T_MIN, D.T_MAX), 0, 1000, state.tp + " K");
    if (state.ts) syncSlider("ts-slider", D.logUnit(state.ts, D.T_MIN, D.T_MAX), 0, 1000, state.ts + " K");
    if (state.rs) syncSlider("rs-slider", D.logUnit(state.rs, D.RS_MIN, D.RS_MAX), 0, 1000, state.rs + " solar radii");
    syncSlider("th-slider", D.logUnit(state.thermalUm, D.TH_UM_MIN, D.TH_UM_MAX), 0, 1000, state.thermalUm + " µm");
    drawPlot(m);
  }

  function commit(next) {
    var trial = D.model(specFrom(next));
    if (!trial) return false;
    state = next;
    render();
    return true;
  }

  function asReflected(next) {
    if (next.mode === "reflected") return next;
    next.mode = "reflected";
    next.id = "";
    if (next.alphaDeg === null || next.alphaDeg === undefined) next.alphaDeg = 90;
    if (!next.tp) next.tp = D.T_EARTH_BB_K;
    if (!next.ts) next.ts = D.T_SUN_K;
    if (!next.rs) next.rs = 1;
    return next;
  }

  function onField(numId, errId, key, lo, hi, msg, scale, reflectedEdit) {
    var num = document.getElementById(numId);
    var slider = document.getElementById(numId.replace("-num", "-slider"));
    function apply(raw, fromSlider) {
      var value = fromSlider ? raw : parseNum(raw);
      if (!isFinite(value) || value < lo || value > hi) {
        showErr(errId, numId, msg);
        return;
      }
      clearErr(errId, numId);
      var next = Object.assign({}, state);
      next[key] = value;
      if (reflectedEdit) asReflected(next);
      if (!commit(next) && !fromSlider) showErr(errId, numId, msg);
    }
    if (num) {
      num.addEventListener("input", function () { apply(num.value, false); });
      num.addEventListener("change", function () { apply(num.value, false); render(); });
    }
    if (slider) {
      slider.addEventListener("input", function () {
        var value = scale === "log"
          ? D.fromLogUnit(Number(slider.value), lo, hi)
          : D.fromLinUnit(Number(slider.value), lo, hi);
        if (num && document.activeElement !== num) num.value = String(Number(value.toPrecision(6)));
        apply(value, true);
      });
    }
  }

  onField("ag-num", "ag-err", "ag", D.AG_MIN, D.AG_MAX, "Geometric albedo from 0 to 1.", "lin", true);
  onField("radius-num", "radius-err", "radius", D.R_MIN, D.R_MAX, "Radius from 0.05 to 20, in the selected unit.", "log", true);
  onField("au-num", "au-err", "au", D.AU_MIN, D.AU_MAX, "Orbital distance from 0.05 to 200 AU.", "log", false);
  onField("alpha-num", "alpha-err", "alphaDeg", D.ALPHA_MIN, D.ALPHA_MAX, "Phase angle from 0 to 180 degrees.", "lin", true);
  onField("pc-num", "pc-err", "pc", D.PC_MIN, D.PC_MAX, "Distance from 0.5 to 500 pc.", "log", false);
  onField("n-num", "n-err", "n", D.N_MIN, D.N_MAX, "n from 0.5 to 20.", "lin", false);
  onField("diam-num", "diam-err", "diameterM", D.D_MIN_M, D.D_MAX_M, "Aperture from 0.1 to 20 m.", "log", false);
  onField("lam-num", "lam-err", "lambdaNm", D.LAM_NM_MIN, D.LAM_NM_MAX, "Wavelength from 200 to 30,000 nm.", "log", false);
  onField("tp-num", "tp-err", "tp", D.T_MIN, D.T_MAX, "Planet temperature from 20 to 20,000 K.", "log", true);
  onField("ts-num", "ts-err", "ts", D.T_MIN, D.T_MAX, "Star temperature from 20 to 20,000 K.", "log", true);
  onField("rs-num", "rs-err", "rs", D.RS_MIN, D.RS_MAX, "Star radius from 0.05 to 100 solar radii.", "log", true);
  onField("th-num", "th-err", "thermalUm", D.TH_UM_MIN, D.TH_UM_MAX, "Wavelength from 0.3 to 30 µm.", "log", true);

  var unit = document.getElementById("unit");
  if (unit) {
    unit.addEventListener("change", function () {
      var next = asReflected(Object.assign({}, state));
      next.unit = unit.value === "jupiter" ? "jupiter" : "earth";
      if (!commit(next)) unit.value = state.unit === "jupiter" ? "jupiter" : "earth";
    });
  }
  var thermal = document.getElementById("thermal-on");
  if (thermal) {
    thermal.addEventListener("change", function () {
      var next = asReflected(Object.assign({}, state));
      next.thermalOn = thermal.checked;
      if (!commit(next)) thermal.checked = !!state.thermalOn && state.mode === "reflected";
    });
  }

  var buttons = document.querySelectorAll("#case-presets button");
  var bi;
  for (bi = 0; bi < buttons.length; bi++) {
    buttons[bi].addEventListener("click", function (ev) {
      var id = ev.currentTarget.getAttribute("data-case");
      var table = cases();
      if (!table[id]) return;
      var next = table[id]();
      if (next.mode !== "reflected") {
        next.ag = state.ag;
        next.radius = state.radius;
        next.unit = state.unit;
        next.alphaDeg = state.alphaDeg;
        next.tp = state.tp;
        next.ts = state.ts;
        next.rs = state.rs;
        next.thermalUm = state.thermalUm;
        next.thermalOn = false;
      }
      ["ag-err", "radius-err", "au-err", "alpha-err", "pc-err", "n-err", "diam-err", "lam-err", "tp-err", "ts-err", "rs-err", "th-err"].forEach(function (err) {
        clearErr(err, err.replace("-err", "-num"));
      });
      commit(next);
    });
  }

  var plot = document.getElementById("contrast-plot");
  if (plot) {
    plot.addEventListener("keydown", function (ev) {
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
      ev.preventDefault();
      var unitNow = D.logUnit(state.au, D.AU_MIN, D.AU_MAX);
      var step = ev.key === "ArrowRight" ? 12 : -12;
      var next = Object.assign({}, state);
      next.au = D.fromLogUnit(unitNow + step, D.AU_MIN, D.AU_MAX);
      commit(next);
    });
  }

  var helpBtn = document.getElementById("di-help");
  var helpDialog = document.getElementById("di-help-dialog");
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
        if (ev.key === "?" && !ev.metaKey && !ev.ctrlKey && !ev.altKey && !(ev.target && (ev.target.tagName === "INPUT" || ev.target.tagName === "TEXTAREA" || ev.target.tagName === "SELECT"))) {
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
  render();
})();
