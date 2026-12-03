/* Page wiring for the occultations desk. The arithmetic is in occultations.js. */
(function () {
  "use strict";
  var O = window.Occultations;
  var desk = document.querySelector(".subnav-desk");
  var phone = document.getElementById("phone-sections");
  if (desk && phone) phone.innerHTML = desk.innerHTML;
  if (!O) return;

  var state = O.opening();
  state.distUnit = "km";
  var last = O.model(state);
  var lock = false;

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

  function formatNum(n) {
    if (typeof n !== "number" || !isFinite(n)) return "";
    if (Math.abs(n - Math.round(n)) <= 1e-8 * Math.max(1, Math.abs(n))) return String(Math.round(n));
    return String(Number(n.toPrecision(12)));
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

  function logSlider(value, min, max) {
    var t = Math.log(value / min) / Math.log(max / min);
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    return Math.round(t * 1000);
  }

  function sliderLog(pos, min, max) {
    var t = Number(pos) / 1000;
    return min * Math.pow(max / min, t);
  }

  function linSlider(value, min, max) {
    if (max === min) return 0;
    var t = (value - min) / (max - min);
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    return Math.round(t * 1000);
  }

  function sliderLin(pos, min, max) {
    return min + (Number(pos) / 1000) * (max - min);
  }

  function syncSlider(id, pos, text) {
    var el = document.getElementById(id);
    if (!el) return;
    el.value = String(pos);
    el.setAttribute("aria-valuemin", "0");
    el.setAttribute("aria-valuemax", "1000");
    el.setAttribute("aria-valuenow", String(pos));
    el.setAttribute("aria-valuetext", text);
  }

  function presets() {
    return {
      moon: { spec: O.moon, unit: "km" },
      jupiter: { spec: O.jupiter, unit: "km" },
      pluto: { spec: O.pluto, unit: "km" },
      arrokoth: { spec: O.arrokoth, unit: "au" }
    };
  }

  function close(a, b) {
    if (a === b) return true;
    if (typeof a !== "number" || typeof b !== "number") return false;
    if (!isFinite(a) || !isFinite(b)) return false;
    return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
  }

  function sameOpt(a, b) {
    if (a == null && b == null) return true;
    return close(a, b);
  }

  function matches(preset) {
    return close(state.diameterKm, preset.diameterKm) &&
      close(state.speedKmS, preset.speedKmS) &&
      close(state.distanceKm, preset.distanceKm) &&
      close(state.offsetKm, preset.offsetKm) &&
      close(state.lambdaNm, preset.lambdaNm) &&
      sameOpt(state.starMas, preset.starMas) &&
      sameOpt(state.starMag, preset.starMag) &&
      sameOpt(state.bodyMag, preset.bodyMag);
  }

  function press() {
    var buttons = document.querySelectorAll("#case-presets button");
    var table = presets();
    var found = "";
    var ids = Object.keys(table);
    var i;
    for (i = 0; i < ids.length; i++) {
      if (matches(table[ids[i]].spec())) found = ids[i];
    }
    state.id = found;
    for (i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute("data-case") === found;
      buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function distText(km, unit) {
    if (unit === "au") return formatNum(km / O.AU_KM);
    return formatNum(km);
  }

  function writeFields() {
    lock = true;
    syncNum("diam-num", formatNum(state.diameterKm));
    syncNum("speed-num", formatNum(state.speedKmS));
    syncNum("dist-num", distText(state.distanceKm, state.distUnit));
    syncNum("off-num", formatNum(state.offsetKm));
    syncNum("lam-num", formatNum(state.lambdaNm));
    syncNum("mas-num", state.starMas == null ? "" : formatNum(state.starMas));
    syncNum("star-mag", state.starMag == null ? "" : formatNum(state.starMag));
    syncNum("body-mag", state.bodyMag == null ? "" : formatNum(state.bodyMag));
    var unit = document.getElementById("dist-unit");
    if (unit && document.activeElement !== unit) unit.value = state.distUnit;
    var radius = state.diameterKm / 2;
    syncSlider("diam-slider", logSlider(state.diameterKm, O.DIAMETER_MIN_KM, O.DIAMETER_MAX_KM), O.formatLengthKm(state.diameterKm));
    syncSlider("speed-slider", logSlider(state.speedKmS, O.SPEED_MIN, O.SPEED_MAX), O.formatSpeed(state.speedKmS));
    syncSlider("dist-slider", logSlider(state.distanceKm, O.DISTANCE_MIN_KM, O.DISTANCE_MAX_KM), O.formatPlace(state.distanceKm));
    syncSlider("off-slider", linSlider(state.offsetKm, 0, Math.max(radius * 1.5, state.offsetKm)), "offset " + O.formatLengthKm(state.offsetKm));
    syncSlider("lam-slider", linSlider(state.lambdaNm, O.LAMBDA_MIN_NM, O.LAMBDA_MAX_NM), state.lambdaNm.toFixed(0) + " nm");
    var masNow = state.starMas == null ? 0 : state.starMas;
    syncSlider("mas-slider", linSlider(masNow, 0, 50), state.starMas == null ? "stellar diameter not loaded" : O.formatMasInput(state.starMas));
    lock = false;
  }

  function read() {
    if (lock) return;
    var diam = parseNum(document.getElementById("diam-num").value);
    var speed = parseNum(document.getElementById("speed-num").value);
    var distRaw = parseNum(document.getElementById("dist-num").value);
    var unitEl = document.getElementById("dist-unit");
    var unit = unitEl ? unitEl.value : "km";
    var dist = unit === "au" ? distRaw * O.AU_KM : distRaw;
    var off = parseNum(document.getElementById("off-num").value);
    var lam = parseNum(document.getElementById("lam-num").value);
    var masRaw = document.getElementById("mas-num").value;
    var starRaw = document.getElementById("star-mag").value;
    var bodyRaw = document.getElementById("body-mag").value;
    var mas = masRaw.trim() ? parseNum(masRaw) : null;
    var star = starRaw.trim() ? parseNum(starRaw) : null;
    var body = bodyRaw.trim() ? parseNum(bodyRaw) : null;
    var bad = false;

    if (!(diam >= O.DIAMETER_MIN_KM && diam <= O.DIAMETER_MAX_KM)) {
      showErr("diam-err", "diam-num", "Diameter from 0.1 to 300,000 km.");
      bad = true;
    } else clearErr("diam-err", "diam-num");

    if (!(speed >= O.SPEED_MIN && speed <= O.SPEED_MAX)) {
      showErr("speed-err", "speed-num", "Shadow speed from 0.01 to 100 km/s.");
      bad = true;
    } else clearErr("speed-err", "speed-num");

    if (!(dist >= O.DISTANCE_MIN_KM && dist <= O.DISTANCE_MAX_KM)) {
      showErr("dist-err", "dist-num", unit === "au" ? "Distance from about 0.0000067 to 1,000 AU." : "Distance from 1,000 km to 1.5×10¹¹ km.");
      bad = true;
    } else clearErr("dist-err", "dist-num");

    if (!(off >= 0 && off <= O.OFFSET_MAX_KM)) {
      showErr("off-err", "off-num", "Offset from 0 to 10,000,000 km.");
      bad = true;
    } else clearErr("off-err", "off-num");

    if (!(lam >= O.LAMBDA_MIN_NM && lam <= O.LAMBDA_MAX_NM)) {
      showErr("lam-err", "lam-num", "Wavelength from 100 to 5,000 nm.");
      bad = true;
    } else clearErr("lam-err", "lam-num");

    if (mas !== null && !(mas >= 0 && mas <= 200)) {
      showErr("mas-err", "mas-num", "Angular diameter from 0 to 200 mas, or leave it blank.");
      bad = true;
    } else clearErr("mas-err", "mas-num");

    if (star !== null && !(star >= -30 && star <= 30)) {
      showErr("star-err", "star-mag", "Star magnitude from −30 to 30, or leave it blank.");
      bad = true;
    } else clearErr("star-err", "star-mag");

    if (body !== null && !(body >= -30 && body <= 30)) {
      showErr("body-err", "body-mag", "Body magnitude from −30 to 30, or leave it blank.");
      bad = true;
    } else clearErr("body-err", "body-mag");

    if (bad) {
      setText("d-why", "Check the inputs. The last valid drawing is still on the page.");
      return;
    }

    state = {
      id: "",
      diameterKm: diam,
      speedKmS: speed,
      distanceKm: dist,
      offsetKm: off,
      lambdaNm: lam,
      starMas: mas,
      starMag: star,
      bodyMag: body,
      distUnit: unit
    };
    paint();
  }

  function titleFor(m) {
    if (m.id === "moon") return "Moon and Aldebaran";
    if (m.id === "jupiter") return "Jupiter, opposition geometry";
    if (m.id === "pluto") return "Pluto, opposition geometry";
    if (m.id === "arrokoth") return "Arrokoth, 2017 July 17";
    return "Your inputs";
  }

  function chordLabel(m) {
    var bits = "Shadow diagram. A circle of diameter " + O.formatLengthKm(m.diameterKm) + ". ";
    if (m.miss) bits += "The path misses the circle. The chord is 0. ";
    else bits += "The chord is " + O.formatLengthKm(m.chordKm) + " and the geometric duration is " + O.formatDuration(m.chordS) + ". ";
    bits += "Fresnel scale " + O.formatLengthKm(m.fresnelKm) + ". ";
    if (m.projectedKm == null) bits += "No stellar diameter is loaded. ";
    else bits += "Projected stellar diameter " + O.formatLengthKm(m.projectedKm) + ". ";
    bits += "Idealized model. Not for event prediction.";
    return bits;
  }

  function curveLabel(m) {
    var bits = "Idealized light curve. Geometric central duration " + O.formatDuration(m.centralS) + ". ";
    bits += "Each edge is spread over " + O.formatDuration(m.edgeS) + ". ";
    if (m.paired) {
      bits += "Fraction of combined light lost at mid-event " + O.formatFraction(m.fractionLost) + ". ";
      bits += "Combined magnitude drop " + O.formatMagDrop(m.magDrop) + ". ";
    } else {
      bits += "The curve is the star’s own light. No combined magnitude drop is computed. ";
    }
    bits += "Not a Fresnel integral. Not for event prediction.";
    return bits;
  }

  function drawChord(m) {
    var canvas = document.getElementById("chord-plot");
    if (!canvas || !canvas.getContext) return;
    var c = colors();
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth || 640;
    if (w < 20) return;
    var h = Math.max(280, Math.round(Math.min(w * 0.72, 460)));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.height = h + "px";
    canvas.setAttribute("aria-label", chordLabel(m));
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var barH = 72;
    var plotH = h - barH;
    var cx = w * 0.5;
    var cy = plotH * 0.52;
    var rad = Math.min(w * 0.32, plotH * 0.38);
    var radiusKm = m.radiusKm;
    var scale = rad / radiusKm;
    var offPx = m.offsetKm * scale;

    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(200,180,138,0.14)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = c.accent;
    ctx.stroke();

    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = c.muted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - rad - 28, cy);
    ctx.lineTo(cx + rad + 36, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    var y = cy - offPx;
    var inside = m.offsetKm < radiusKm;
    var half = inside ? Math.sqrt(Math.max(0, rad * rad - offPx * offPx)) : 0;
    ctx.strokeStyle = inside ? c.ink : c.soft;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (inside) {
      ctx.moveTo(cx - half, y);
      ctx.lineTo(cx + half, y);
    } else {
      ctx.moveTo(cx - rad, y);
      ctx.lineTo(cx + rad, y);
    }
    ctx.stroke();

    if (inside && half > 8) {
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.moveTo(cx + half - 10, y - 4);
      ctx.lineTo(cx + half, y);
      ctx.lineTo(cx + half - 10, y + 4);
      ctx.fill();
    }

    ctx.fillStyle = c.muted;
    ctx.font = "11px 'IBM Plex Mono', ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.fillText(inside ? "chord" : "miss", Math.min(w - 52, cx + (inside ? half : rad) + 8), y - 6);
    ctx.textAlign = "right";
    ctx.fillText("centerline", cx - rad - 8, cy - 6);

    var blurKm = Math.max(m.smoothKm, m.fresnelKm);
    var blurPx = blurKm * scale;
    if (inside && blurPx >= 3 && blurPx < rad) {
      ctx.strokeStyle = c.soft;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - half - blurPx, y - 10);
      ctx.lineTo(cx - half + blurPx, y - 10);
      ctx.moveTo(cx - half, y - 13);
      ctx.lineTo(cx - half, y - 7);
      ctx.stroke();
    }

    var by = h - barH + 16;
    ctx.fillStyle = c.muted;
    ctx.font = "10px 'IBM Plex Mono', ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.fillText("BLUR SCALE", 16, by);
    var maxBlur = Math.max(m.fresnelKm, m.projectedKm || 0, 1e-9);
    var barW = Math.max(40, w - 32);
    function bar(label, km, yy, col) {
      var len = Math.max(2, (km / maxBlur) * (barW * 0.62));
      ctx.fillStyle = col;
      ctx.fillRect(16, yy, len, 8);
      ctx.fillStyle = c.soft;
      ctx.font = "11px 'IBM Plex Mono', ui-monospace, monospace";
      ctx.fillText(label + "  " + O.formatLengthKm(km), 16 + len + 8, yy + 8);
    }
    bar("Fresnel", m.fresnelKm, by + 8, c.accent);
    if (m.projectedKm == null) {
      ctx.fillStyle = c.muted;
      ctx.fillText("Stellar size not loaded", 16, by + 40);
    } else {
      bar("Star", m.projectedKm, by + 26, c.ink);
    }
  }

  function drawCurve(m) {
    var canvas = document.getElementById("light-plot");
    if (!canvas || !canvas.getContext) return;
    var c = colors();
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth || 640;
    if (w < 20) return;
    var h = Math.max(220, Math.round(Math.min(w * 0.48, 320)));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.height = h + "px";
    canvas.setAttribute("aria-label", curveLabel(m));
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var padL = 44;
    var padR = 16;
    var padT = 16;
    var padB = 32;
    var half = Math.max(m.radiusKm, m.smoothKm) * 1.35;
    var x0 = padL;
    var x1 = w - padR;
    var y0 = padT;
    var y1 = h - padB;

    function X(xKm) {
      return x0 + ((xKm + half) / (2 * half)) * (x1 - x0);
    }
    function Y(flux) {
      return y1 - flux * (y1 - y0);
    }

    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0, y1);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    var halfChord = m.miss ? 0 : m.chordKm / 2;
    if (!m.miss) {
      ctx.fillStyle = "rgba(200,180,138,0.16)";
      ctx.fillRect(X(-halfChord), y0, X(halfChord) - X(-halfChord), y1 - y0);
    }

    var steps = 240;
    var i;
    function sample(iStep) {
      var x = -half + (2 * half * iStep) / steps;
      var r = Math.sqrt(x * x + m.offsetKm * m.offsetKm);
      var star = O.starFractionAt(r, m.radiusKm, m.smoothKm);
      var combined = star;
      if (m.paired) {
        var fStar = O.fluxOf(m.starMag);
        var fBody = O.fluxOf(m.bodyMag);
        combined = (star * fStar + fBody) / (fStar + fBody);
      }
      return { x: x, star: star, combined: combined };
    }

    ctx.beginPath();
    for (i = 0; i <= steps; i++) {
      var p = sample(i);
      var px = X(p.x);
      var py = Y(m.paired ? p.combined : p.star);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    var showStar = m.paired && m.fractionLost != null && m.fractionLost < 0.02;
    if (showStar) {
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (i = 0; i <= steps; i++) {
        var q = sample(i);
        if (i === 0) ctx.moveTo(X(q.x), Y(q.star));
        else ctx.lineTo(X(q.x), Y(q.star));
      }
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = c.muted;
    ctx.font = "10px 'IBM Plex Mono', ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("time along the shadow path", (x0 + x1) / 2, h - 8);
    ctx.save();
    ctx.translate(12, (y0 + y1) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(m.paired ? "combined" : "star", 0, 0);
    ctx.restore();
    ctx.textAlign = "right";
    ctx.fillText("1", x0 - 6, y0 + 4);
    ctx.fillText("0", x0 - 6, y1);

    if (m.smoothKm < 0.5 * m.radiusKm && !m.miss) {
      var iw = Math.min(168, (x1 - x0) * 0.42);
      var ih = Math.min(78, (y1 - y0) * 0.55);
      var ix = x1 - iw - 8;
      var iy = y0 + 8;
      ctx.fillStyle = "rgba(20,22,28,0.92)";
      ctx.strokeStyle = c.line;
      ctx.lineWidth = 1;
      ctx.fillRect(ix, iy, iw, ih);
      ctx.strokeRect(ix, iy, iw, ih);
      var ingress = -halfChord;
      var span = Math.max(m.smoothKm * 3, m.edgeS * m.speedKmS * 3);
      function Xi(xKm) {
        return ix + 8 + ((xKm - (ingress - span)) / (2 * span)) * (iw - 16);
      }
      function Yi(flux) {
        return iy + ih - 16 - flux * (ih - 26);
      }
      ctx.beginPath();
      var k;
      for (k = 0; k <= 80; k++) {
        var xk = ingress - span + (2 * span * k) / 80;
        var rk = Math.sqrt(xk * xk + m.offsetKm * m.offsetKm);
        var sk = O.starFractionAt(rk, m.radiusKm, m.smoothKm);
        if (k === 0) ctx.moveTo(Xi(xk), Yi(sk));
        else ctx.lineTo(Xi(xk), Yi(sk));
      }
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = c.soft;
      ctx.font = "10px 'IBM Plex Mono', ui-monospace, monospace";
      ctx.textAlign = "left";
      ctx.fillText("Ingress, stretched", ix + 8, iy + 12);
    }
  }

  function paint() {
    var m = O.model(state);
    if (!m) return;
    last = m;
    press();
    writeFields();
    setText("d-tier", m.miss ? "Geometric miss" : "Geometric chord");
    setText("d-name", titleFor(m));
    setText("d-range", m.miss ? "No chord" : O.formatDuration(m.chordS));
    setText("stat-central", O.formatDuration(m.centralS));
    setText("stat-chord", m.miss ? "0" : O.formatLengthKm(m.chordKm));
    setText("stat-chord-t", m.miss ? "0 s" : O.formatDuration(m.chordS));
    setText("stat-fresnel", O.formatLengthKm(m.fresnelKm));
    setText("stat-star", m.projectedKm == null ? "Not loaded" : O.formatLengthKm(m.projectedKm));
    setText("stat-smooth", O.formatLengthKm(m.smoothKm) + (m.smoothFrom === "star" ? " · star" : " · Fresnel"));
    setText("stat-edge", O.formatDuration(m.edgeS));
    setText("stat-frac", m.paired ? O.formatFraction(m.fractionLost) : "—");
    setText("stat-drop", m.paired ? O.formatMagDrop(m.magDrop) : "—");
    setText("d-why", O.explain(m));
    setText("d-case", O.explainCase(m));
    var note = "The circle is the shadow. The chord is the path at this offset. ";
    if (m.projectedKm == null) note += "The blur bar is the Fresnel scale. No stellar diameter is loaded. ";
    else if (m.smoothFrom === "star") note += "The star’s projected size is longer than the Fresnel scale, so the star sets the blur. ";
    else note += "The Fresnel scale is longer than the star’s projected size, so diffraction sets the blur. ";
    note += "Idealized model. Not for event prediction.";
    setText("plot-note", note);
    var curveNote = "Idealized straight ramp. The shade is the sharp-edge chord. ";
    if (m.paired && m.fractionLost < 0.02) curveNote += "The solid line is the combined light. The dashed line is the star alone, because the body dominates the total. ";
    else if (!m.paired) curveNote += "Magnitudes are not both loaded, so this is the star’s own light. ";
    if (m.smoothKm < 0.5 * m.radiusKm && !m.miss) curveNote += "The inset stretches one ingress. ";
    curveNote += "Not a Fresnel integral.";
    setText("curve-note", curveNote);
    drawChord(m);
    drawCurve(m);
  }

  function bindSlider(sliderId, numberId, convert) {
    var slider = document.getElementById(sliderId);
    var number = document.getElementById(numberId);
    if (!slider || !number) return;
    slider.addEventListener("input", function () {
      if (lock) return;
      number.value = formatNum(convert(slider.value));
      read();
    });
  }

  bindSlider("diam-slider", "diam-num", function (pos) {
    return sliderLog(pos, O.DIAMETER_MIN_KM, O.DIAMETER_MAX_KM);
  });
  bindSlider("speed-slider", "speed-num", function (pos) {
    return sliderLog(pos, O.SPEED_MIN, O.SPEED_MAX);
  });
  bindSlider("dist-slider", "dist-num", function (pos) {
    var km = sliderLog(pos, O.DISTANCE_MIN_KM, O.DISTANCE_MAX_KM);
    return state.distUnit === "au" ? km / O.AU_KM : km;
  });
  bindSlider("off-slider", "off-num", function (pos) {
    var radius = (last ? last.radiusKm : state.diameterKm / 2);
    var max = Math.max(radius * 1.5, state.offsetKm);
    return sliderLin(pos, 0, max);
  });
  bindSlider("lam-slider", "lam-num", function (pos) {
    return sliderLin(pos, O.LAMBDA_MIN_NM, O.LAMBDA_MAX_NM);
  });
  bindSlider("mas-slider", "mas-num", function (pos) {
    return sliderLin(pos, 0, 50);
  });

  ["diam-num", "speed-num", "dist-num", "off-num", "lam-num", "mas-num", "star-mag", "body-mag"].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", read);
    el.addEventListener("change", read);
  });

  var unit = document.getElementById("dist-unit");
  if (unit) {
    unit.addEventListener("change", function () {
      state.distUnit = unit.value;
      writeFields();
      read();
    });
  }

  var buttons = document.querySelectorAll("#case-presets button");
  var bi;
  for (bi = 0; bi < buttons.length; bi++) {
    buttons[bi].addEventListener("click", function (ev) {
      var id = ev.currentTarget.getAttribute("data-case");
      var row = presets()[id];
      if (!row) return;
      state = row.spec();
      state.distUnit = row.unit;
      ["diam-err", "speed-err", "dist-err", "off-err", "lam-err", "mas-err", "star-err", "body-err"].forEach(function (err) {
        var input = err.replace("-err", "-num");
        if (err === "star-err") input = "star-mag";
        if (err === "body-err") input = "body-mag";
        clearErr(err, input);
      });
      paint();
    });
  }

  var chord = document.getElementById("chord-plot");
  if (chord) {
    chord.addEventListener("keydown", function (ev) {
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
      ev.preventDefault();
      var step = Math.max(state.diameterKm / 100, 0.001);
      var next = state.offsetKm + (ev.key === "ArrowRight" ? step : -step);
      if (next < 0) next = 0;
      if (next > O.OFFSET_MAX_KM) next = O.OFFSET_MAX_KM;
      state.offsetKm = next;
      paint();
    });
  }

  var helpBtn = document.getElementById("occ-help");
  var helpDialog = document.getElementById("occ-help-dialog");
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

  window.addEventListener("resize", function () {
    if (last) {
      drawChord(last);
      drawCurve(last);
    }
  });
  if (window.MutationObserver) {
    new MutationObserver(function () {
      if (last) {
        drawChord(last);
        drawCurve(last);
      }
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-font"] });
  }
  paint();
})();
