/* Page controller. The arithmetic lives in radiometric-dating.js. */
(function () {
  "use strict";
  var R = window.RadiometricDating;
  var desk = document.querySelector(".subnav-desk");
  var phone = document.getElementById("phone-sections");
  if (desk && phone) phone.innerHTML = desk.innerHTML;
  if (!R) return;

  var u238 = R.systemById("u238");
  var openingYears = R.halfLifeYears(u238);

  var state = {
    systemId: "u238",
    mode: "time",
    tYears: openingYears,
    preset: "half",
    isoYears: R.CAI_AGE_YR,
    isoPreset: "cai",
    pbYears: R.CAI_AGE_YR,
    pbPreset: "cai",
    alMyr: R.HALF_AL26_YR / 1e6,
    alPreset: "half"
  };
  var problems = {};
  var helpBtn = document.getElementById("rd-help");
  var helpDialog = document.getElementById("rd-help-dialog");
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
  function press(group, attr, id) {
    var buttons = document.querySelectorAll(group + " button");
    var i;
    for (i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute(attr) === id;
      buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }
  function sys() {
    return R.systemById(state.systemId);
  }
  function unitOf() {
    var el = document.getElementById("time-unit");
    return el ? el.value : R.preferredUnit(sys());
  }
  function yearsToField(tYears) {
    var scale = R.timeUnitYears(unitOf());
    var digits = unitOf() === "yr" ? 2 : 6;
    return R.formatFixed(tYears / scale, digits);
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

  function strokeSeries(ctx, xs, ys, xOf, yOf) {
    ctx.beginPath();
    var started = false;
    var i;
    for (i = 0; i < xs.length; i++) {
      if (!R.finite(ys[i])) continue;
      var x = xOf(xs[i]);
      var y = yOf(ys[i]);
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else ctx.lineTo(x, y);
    }
    if (started) ctx.stroke();
  }

  function frame(ctx, box, pad) {
    ctx.strokeStyle = colors().line;
    ctx.lineWidth = 1;
    ctx.strokeRect(pad.l, pad.t, box.w - pad.l - pad.r, box.h - pad.t - pad.b);
  }

  function axisLabel(ctx, text, x, y, align) {
    var col = colors();
    ctx.fillStyle = col.muted;
    ctx.font = font(10);
    ctx.textAlign = align || "center";
    ctx.textBaseline = "top";
    ctx.fillText(text, x, y);
  }

  function drawDecay() {
    var canvas = document.getElementById("decay-canvas");
    if (!canvas) return;
    var box = fit(canvas);
    if (!box) return;
    var ctx = box.ctx;
    var col = colors();
    var s = sys();
    ctx.clearRect(0, 0, box.w, box.h);
    var pad = { l: 46, r: 14, t: 16, b: 32 };
    var span = R.plotSpanYears(s, state.tYears);
    var tMax = span.max;
    if (!R.finite(tMax) || tMax <= 0) tMax = R.halfLifeYears(s);
    var samples = R.curveSamples(s, tMax, 140);
    var plotW = box.w - pad.l - pad.r;
    var plotH = box.h - pad.t - pad.b;
    function xOf(t) { return pad.l + (t / tMax) * plotW; }
    function yOf(f) {
      var v = f;
      if (v < 0) v = 0;
      if (v > 1) v = 1;
      return pad.t + (1 - v) * plotH;
    }
    frame(ctx, box, pad);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = col.accent;
    var xs = [];
    var parent = [];
    var daughter = [];
    var calcium = [];
    var i;
    for (i = 0; i < samples.length; i++) {
      xs.push(samples[i].t);
      parent.push(samples[i].parent);
      daughter.push(samples[i].daughter);
      calcium.push(samples[i].calcium);
    }
    strokeSeries(ctx, xs, parent, xOf, yOf);
    ctx.strokeStyle = col.ink;
    ctx.setLineDash([5, 4]);
    strokeSeries(ctx, xs, daughter, xOf, yOf);
    ctx.setLineDash([]);
    if (s.branched) {
      ctx.strokeStyle = col.soft;
      ctx.setLineDash([2, 3]);
      strokeSeries(ctx, xs, calcium, xOf, yOf);
      ctx.setLineDash([]);
    }
    var markT = state.tYears;
    var off = span.markerOff || markT > tMax;
    var mx = xOf(off ? tMax : markT);
    ctx.strokeStyle = col.accent;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mx, pad.t);
    ctx.lineTo(mx, pad.t + plotH);
    ctx.stroke();
    ctx.globalAlpha = 1;
    var pf = R.fractionRemaining(s, off ? tMax : markT);
    var df = R.daughterOfOriginal(s, off ? tMax : markT);
    ctx.fillStyle = col.accent;
    ctx.beginPath();
    ctx.arc(mx, yOf(pf), 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col.ink;
    ctx.beginPath();
    ctx.arc(mx, yOf(df), 3.5, 0, Math.PI * 2);
    ctx.fill();
    axisLabel(ctx, "0", pad.l, pad.t + plotH + 6, "center");
    axisLabel(ctx, R.formatYears(tMax), pad.l + plotW, pad.t + plotH + 6, "right");
    axisLabel(ctx, "time", pad.l + plotW / 2, pad.t + plotH + 6, "center");
    ctx.save();
    ctx.translate(14, pad.t + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = col.muted;
    ctx.font = font(10);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("fraction", 0, 0);
    ctx.restore();
    canvas.setAttribute("aria-label",
      s.pair + ". Parent fraction " + R.formatFraction(R.fractionRemaining(s, state.tYears)) +
      " at " + R.formatYears(state.tYears) + ". Daughter of the original parent " +
      R.formatFraction(R.daughterOfOriginal(s, state.tYears)) + ".");
  }

  function drawIso() {
    var canvas = document.getElementById("iso-canvas");
    if (!canvas) return;
    var box = fit(canvas);
    if (!box) return;
    var ctx = box.ctx;
    var col = colors();
    ctx.clearRect(0, 0, box.w, box.h);
    var pad = { l: 52, r: 16, t: 16, b: 36 };
    var xMax = 44;
    var slope = R.isochronSlope(state.isoYears);
    if (!R.finite(slope)) slope = 0;
    var yTop = R.EXAMPLE_SR0 + xMax * slope;
    var yMax = Math.max(yTop * 1.08, R.EXAMPLE_SR0 + 0.05);
    var yMin = Math.max(0, R.EXAMPLE_SR0 - (yMax - R.EXAMPLE_SR0) * 0.08);
    var plotW = box.w - pad.l - pad.r;
    var plotH = box.h - pad.t - pad.b;
    function xOf(x) { return pad.l + (x / xMax) * plotW; }
    function yOf(y) {
      return pad.t + (1 - (y - yMin) / (yMax - yMin)) * plotH;
    }
    frame(ctx, box, pad);
    ctx.strokeStyle = col.line;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(xOf(0), yOf(R.EXAMPLE_SR0));
    ctx.lineTo(xOf(xMax), yOf(R.EXAMPLE_SR0));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(xOf(0), yOf(R.EXAMPLE_SR0));
    ctx.lineTo(xOf(xMax), yOf(yTop));
    ctx.stroke();
    var minerals = R.EXAMPLE_MINERALS;
    var i;
    for (i = 0; i < minerals.length; i++) {
      var y = R.mineralSr(minerals[i].rbSr, state.isoYears);
      ctx.fillStyle = col.ink;
      ctx.beginPath();
      ctx.arc(xOf(minerals[i].rbSr), yOf(y), 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    axisLabel(ctx, "0", pad.l, pad.t + plotH + 6, "center");
    axisLabel(ctx, "87Rb/86Sr", pad.l + plotW / 2, pad.t + plotH + 18, "center");
    ctx.save();
    ctx.translate(14, pad.t + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = col.muted;
    ctx.font = font(10);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("87Sr/86Sr", 0, 0);
    ctx.restore();
    canvas.setAttribute("aria-label",
      "Example Rb-Sr isochron. Slope " + R.formatRatio(slope) +
      " at " + R.formatYears(state.isoYears) +
      ". The line pivots on an example initial ratio of 0.700. Not a measured rock.");
  }

  function drawPb() {
    var canvas = document.getElementById("pb-canvas");
    if (!canvas) return;
    var box = fit(canvas);
    if (!box) return;
    var ctx = box.ctx;
    var col = colors();
    ctx.clearRect(0, 0, box.w, box.h);
    var pad = { l: 52, r: 14, t: 16, b: 32 };
    var tMax = Math.max(R.CAI_AGE_YR * 1.15, state.pbYears * 1.1, 1e6);
    var steps = 140;
    var xs = [];
    var ys = [];
    var yMax = 0.05;
    var i;
    for (i = 0; i <= steps; i++) {
      var t = (tMax * i) / steps;
      var y = R.radiogenic207206(t, R.U238_U235_STEIGER);
      xs.push(t);
      ys.push(y);
      if (R.finite(y) && y > yMax) yMax = y;
    }
    var here = R.radiogenic207206(state.pbYears, R.U238_U235_STEIGER);
    if (R.finite(here) && here > yMax) yMax = here;
    yMax *= 1.12;
    var plotW = box.w - pad.l - pad.r;
    var plotH = box.h - pad.t - pad.b;
    function xOf(t) { return pad.l + (t / tMax) * plotW; }
    function yOf(y) { return pad.t + (1 - y / yMax) * plotH; }
    frame(ctx, box, pad);
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 1.5;
    strokeSeries(ctx, xs, ys, xOf, yOf);
    if (R.finite(state.pbYears) && state.pbYears >= 0 && state.pbYears <= tMax && R.finite(here)) {
      ctx.strokeStyle = col.soft;
      ctx.beginPath();
      ctx.moveTo(xOf(state.pbYears), pad.t);
      ctx.lineTo(xOf(state.pbYears), pad.t + plotH);
      ctx.stroke();
      ctx.fillStyle = col.ink;
      ctx.beginPath();
      ctx.arc(xOf(state.pbYears), yOf(here), 4, 0, Math.PI * 2);
      ctx.fill();
    }
    var caiX = xOf(Math.min(R.CAI_AGE_YR, tMax));
    ctx.fillStyle = col.accent;
    ctx.fillRect(caiX - 0.5, pad.t, 1, 8);
    axisLabel(ctx, "0", pad.l, pad.t + plotH + 6, "center");
    axisLabel(ctx, R.formatYears(tMax), pad.l + plotW, pad.t + plotH + 6, "right");
    ctx.fillStyle = col.muted;
    ctx.font = font(10);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("238U/235U = 137.88", pad.l + 8, pad.t + 8);
    ctx.save();
    ctx.translate(12, pad.t + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = col.muted;
    ctx.font = font(10);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("207Pb* / 206Pb*", 0, 0);
    ctx.restore();
    canvas.setAttribute("aria-label",
      "Radiogenic 207 over 206 against time, using 238U/235U = 137.88. At " +
      R.formatYears(state.pbYears) + " the ratio is " + R.formatRatio(here) +
      ". The Connelly age is a tick, not a measured lead ratio.");
  }

  function drawAl() {
    var canvas = document.getElementById("al-canvas");
    if (!canvas) return;
    var box = fit(canvas);
    if (!box) return;
    var ctx = box.ctx;
    var col = colors();
    ctx.clearRect(0, 0, box.w, box.h);
    var pad = { l: 46, r: 14, t: 16, b: 32 };
    var myrMax = Math.max(8, state.alMyr * 1.25);
    var steps = 120;
    var xs = [];
    var ys = [];
    var i;
    for (i = 0; i <= steps; i++) {
      var m = (myrMax * i) / steps;
      xs.push(m);
      ys.push(R.alRemaining(m));
    }
    var plotW = box.w - pad.l - pad.r;
    var plotH = box.h - pad.t - pad.b;
    function xOf(m) { return pad.l + (m / myrMax) * plotW; }
    function yOf(f) { return pad.t + (1 - Math.max(0, Math.min(1, f))) * plotH; }
    frame(ctx, box, pad);
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 1.5;
    strokeSeries(ctx, xs, ys, xOf, yOf);
    var halfMyr = R.HALF_AL26_YR / 1e6;
    if (halfMyr < myrMax) {
      ctx.strokeStyle = col.line;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(xOf(halfMyr), pad.t);
      ctx.lineTo(xOf(halfMyr), pad.t + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    var left = R.alRemaining(state.alMyr);
    if (R.finite(left) && state.alMyr >= 0 && state.alMyr <= myrMax) {
      ctx.fillStyle = col.ink;
      ctx.beginPath();
      ctx.arc(xOf(state.alMyr), yOf(left), 4, 0, Math.PI * 2);
      ctx.fill();
    }
    axisLabel(ctx, "0", pad.l, pad.t + plotH + 6, "center");
    axisLabel(ctx, R.formatFixed(myrMax, 2) + " Myr", pad.l + plotW, pad.t + plotH + 6, "right");
    axisLabel(ctx, "Myr since the atoms were present", pad.l + plotW / 2, pad.t + plotH + 6, "center");
    ctx.save();
    ctx.translate(14, pad.t + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = col.muted;
    ctx.font = font(10);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("fraction of Al-26 remaining", 0, 0);
    ctx.restore();
    canvas.setAttribute("aria-label",
      "Al-26 remaining fraction. At " + R.formatFixed(state.alMyr, 4) +
      " Myr the fraction is " + R.formatFraction(left) +
      ". The dashed line is one half-life, 0.717 Myr.");
  }

  function fillList(id, rows) {
    var ul = document.getElementById(id);
    if (!ul) return;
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

  function decayWhy(s, model) {
    var bits = [];
    bits.push(s.pair + ".");
    bits.push("λ = " + R.formatLambda(s.lambda) + ".");
    bits.push("Half-life ln(2)/λ = " + R.formatYears(model.half) + ".");
    bits.push("Parent remaining e^(−λt) = " + R.formatFraction(model.frac) + ".");
    bits.push("D/P = " + R.formatRatio(model.dp) + ".");
    if (s.branched) {
      bits.push("Age t = ln(1 + (λ/λ_ε)(D/P)) / λ = " + R.formatYears(model.age) + ".");
      bits.push("The unbranched ln(1+D/P)/λ on this ratio is " + R.formatYears(model.naive) + " and is not the age.");
      bits.push("λ_ε/λ = " + R.formatFraction(R.branchToArgon()) + ".");
    } else {
      bits.push("Age t = ln(1 + D/P) / λ = " + R.formatYears(model.age) + ".");
    }
    bits.push("Half-lives t / t½ = " + R.formatHalfLives(model.halves) + ".");
    if (s.id === "c14") {
      bits.push("The same D/P with the Libby half-life is " + R.formatYears(model.libby) + ".");
      bits.push("5730/5568 = " + R.formatFixed(R.godwinFactorComputed(), 6) + ". Godwin’s 1.03 is not substituted.");
    }
    if (s.id === "u238") {
      bits.push("Jaffey et al. 1971 print 4.4683 × 10^9 yr. That half-life is not substituted.");
    }
    if (s.id === "u235") {
      bits.push("Jaffey et al. 1971 print 7.0381 × 10^8 yr. That half-life is not substituted.");
    }
    if (s.id === "rb87") {
      bits.push("Villa et al. 2015 print 49.61 Ga. That rounding is not substituted.");
    }
    bits.push(R.DISCLAIMER);
    return bits.join(" ");
  }

  function decayModel() {
    var s = sys();
    if (problems.time || problems.ratio) return null;
    var t = state.tYears;
    var dp = R.dpRatio(s, t);
    var age = state.mode === "ratio" ? R.ageFromDp(s, dp) : t;
    return {
      half: R.halfLifeYears(s),
      frac: R.fractionRemaining(s, t),
      daughter: R.daughterOfOriginal(s, t),
      calcium: s.branched ? R.calciumOfOriginal(t) : null,
      dp: dp,
      age: age,
      naive: R.naiveAgeFromDp(s, dp),
      halves: R.halfLivesElapsed(s, t),
      libby: s.id === "c14" ? R.libbyAgeYears(age) : null,
      lambda: s.lambda
    };
  }

  function renderDecay() {
    var s = sys();
    var model = decayModel();
    press("#decay-presets", "data-preset", state.preset);
    press("#mode-presets", "data-mode", state.mode);
    var sel = document.getElementById("system");
    if (sel && sel.value !== state.systemId) sel.value = state.systemId;
    var unit = document.getElementById("time-unit");
    if (unit && !unit.dataset.touched) unit.value = R.preferredUnit(s);
    if (!problems.time) setField("time", yearsToField(state.tYears));
    if (model && !problems.ratio) setField("ratio", R.formatRatio(model.dp));
    var slider = document.getElementById("time-slider");
    if (slider && model) {
      var half = model.half;
      var lo = Math.max(half / 1000, 1);
      var hi = Math.min(R.maxFiniteYears(s) * 0.25, Math.max(half * 8, R.CAI_AGE_YR));
      var t = Math.min(Math.max(state.tYears, lo), hi);
      var pos = Math.log(t / lo) / Math.log(hi / lo);
      if (pos < 0) pos = 0;
      if (pos > 1) pos = 1;
      slider.value = String(Math.round(pos * 1000));
      slider.setAttribute("aria-valuenow", slider.value);
      slider.setAttribute("aria-valuetext", R.formatYears(state.tYears));
    }
    setText("d-tier", s.pair);
    if (!model) {
      setText("d-frac", "—");
      setText("d-range", problems.time || problems.ratio || "");
      fillList("decay-stats", []);
      setText("d-why", problems.time || problems.ratio || "");
      showError("decay-err", problems.time || problems.ratio || "");
      drawDecay();
      return;
    }
    showError("decay-err", "");
    setText("d-frac", R.formatFraction(model.frac));
    setText("d-range", "D/P " + R.formatRatio(model.dp) + " · " + R.formatHalfLives(model.halves) + " half-lives");
    var rows = [
      ["λ", R.formatLambda(model.lambda)],
      ["Half-life ln(2)/λ", R.formatYears(model.half)],
      ["Elapsed time", R.formatYears(state.tYears)],
      ["Fraction remaining", R.formatFraction(model.frac)],
      ["Daughter / original parent", R.formatFraction(model.daughter)],
      ["D/P", R.formatRatio(model.dp)],
      ["Age from D/P", R.formatYears(model.age)],
      ["Half-lives", R.formatHalfLives(model.halves)]
    ];
    if (s.branched) {
      rows.push(["40Ca / original parent", R.formatFraction(model.calcium)]);
      rows.push(["λ_ε / λ", R.formatFraction(R.branchToArgon())]);
      rows.push(["Unbranched formula on this D/P", R.formatYears(model.naive)]);
    }
    if (s.id === "c14") {
      rows.push(["Libby age, same D/P", R.formatYears(model.libby)]);
      rows.push(["5730/5568", R.formatFixed(R.godwinFactorComputed(), 6)]);
      rows.push(["5568/ln(2)", R.formatFixed(R.libbyMeanLifeYears(), 6) + " yr"]);
    }
    if (s.id === "u238") rows.push(["Jaffey 1971 half-life, not used", "4.4683 × 10^9 yr"]);
    if (s.id === "u235") rows.push(["Jaffey 1971 half-life, not used", "7.0381 × 10^8 yr"]);
    if (s.id === "rb87") rows.push(["Villa 2015 half-life, not used", "49.61 Ga"]);
    fillList("decay-stats", rows);
    setText("d-why", decayWhy(s, model));
    drawDecay();
  }

  function renderIso() {
    press("#iso-presets", "data-iso", state.isoPreset);
    var slope = R.isochronSlope(state.isoYears);
    var age = R.ageFromSlope(slope);
    if (!problems.iso) setField("iso-age", R.formatFixed(state.isoYears / 1e6, 4));
    var slider = document.getElementById("iso-slider");
    if (slider) {
      var maxYr = 2 * R.halfLifeYears(R.systemById("rb87"));
      var pos = state.isoYears / maxYr;
      if (pos < 0) pos = 0;
      if (pos > 1) pos = 1;
      slider.value = String(Math.round(pos * 1000));
      slider.setAttribute("aria-valuetext", R.formatYears(state.isoYears));
    }
    setText("iso-slope", R.formatRatio(slope));
    setText("iso-range", "age from the slope " + R.formatYears(age));
    var rows = [
      ["λ(87Rb)", R.formatLambda(R.LAMBDA_RB87)],
      ["Half-life ln(2)/λ", R.formatYears(R.halfLifeYears(R.systemById("rb87")))],
      ["Example initial 87Sr/86Sr", R.formatFixed(R.EXAMPLE_SR0, 3)],
      ["Slope e^(λt) − 1", R.formatRatio(slope)],
      ["Age ln(1 + slope) / λ", R.formatYears(age)]
    ];
    var minerals = R.EXAMPLE_MINERALS;
    var i;
    for (i = 0; i < minerals.length; i++) {
      rows.push([
        minerals[i].name + " · Rb/Sr " + String(minerals[i].rbSr),
        R.formatFixed(R.mineralSr(minerals[i].rbSr, state.isoYears), 6)
      ]);
    }
    fillList("iso-stats", rows);
    setText("iso-why",
      "Example minerals, not a measured rock. The initial ratio 0.700 is not a measured 87Sr/86Sr. Slope = e^(λt) − 1 = " +
      R.formatRatio(slope) + ". Age = ln(1 + slope) / λ = " + R.formatYears(age) +
      ". Villa et al. 2015 print 49.61 Ga. This page’s ln(2)/λ is " +
      R.formatYears(R.halfLifeYears(R.systemById("rb87"))) + ". 49.61 is not substituted. " +
      R.DISCLAIMER);
    showError("iso-err", problems.iso || "");
    drawIso();
  }

  function renderPb() {
    press("#pb-presets", "data-pb", state.pbPreset);
    var r88 = R.radiogenic207206(state.pbYears, R.U238_U235_STEIGER);
    var back88 = R.ageFromRadiogenic(r88, R.U238_U235_STEIGER);
    var rSol = R.radiogenic207206(R.CAI_AGE_YR, R.U238_U235_SOLAR);
    var backSol = R.ageFromRadiogenic(rSol, R.U238_U235_SOLAR);
    var rNow = R.radiogenic207206(state.pbYears, R.U238_U235_SOLAR);
    var backNow = R.ageFromRadiogenic(rNow, R.U238_U235_SOLAR);
    if (!problems.pb) setField("pb-age", R.formatFixed(state.pbYears / 1e6, 4));
    if (!problems.pbRatio) setField("pb-ratio", R.formatRatio(r88));
    var slider = document.getElementById("pb-slider");
    if (slider) {
      var pos = state.pbYears / (6000 * 1e6);
      if (pos < 0) pos = 0;
      if (pos > 1) pos = 1;
      slider.value = String(Math.round(pos * 1000));
      slider.setAttribute("aria-valuetext", R.formatYears(state.pbYears));
    }
    setText("pb-age-read", R.formatFixed(back88 / 1e6, 2));
    setText("pb-range", "137.88 gives " + R.formatRatio(r88) + " · solved age " + R.formatYears(back88));
    var gapP = R.centralGapYears(R.CAI_AGE_YR, R.PATTERSON_AGE_YR);
    var gapM = R.centralGapYears(R.CAI_AGE_YR, R.BARBONI_AGE_YR);
    fillList("pb-stats", [
      ["Cited CAI age", "4567.30 ± 0.16 Myr"],
      ["This age", R.formatYears(state.pbYears)],
      ["207/206 at 137.88", R.formatRatio(r88)],
      ["Solved age, 137.88", R.formatYears(back88)],
      ["207/206 at this age, 137.786", R.formatRatio(rNow)],
      ["Solved age, 137.786", R.formatYears(backNow)],
      ["CAI ratio at 137.786", R.formatRatio(rSol)],
      ["CAI solved age, 137.786", R.formatYears(backSol)],
      ["Connelly minus Patterson, central values", R.formatFixed(gapP / 1e6, 2) + " Myr"],
      ["Connelly minus Barboni, central values", R.formatFixed(gapM / 1e6, 2) + " Myr"]
    ]);
    setText("pb-why",
      "At " + R.formatYears(state.pbYears) + ", (207Pb/206Pb)* = (1/137.88) (e^(λ235 t) − 1) / (e^(λ238 t) − 1) = " +
      R.formatRatio(r88) + ". Solving that ratio returns " + R.formatYears(back88) +
      ". With Connelly’s stated bulk solar 238U/235U of 137.786, the same age gives " +
      R.formatRatio(rNow) + " and solves back to " + R.formatYears(backNow) +
      ". Neither ratio is a measured lead composition from the paper. Patterson’s 4.55 ± 0.07 × 10^9 yr used 137.8, λ235 = 9.72 × 10^−10 /yr, and λ238 = 1.537 × 10^−10 /yr. It is not recomputed. The " +
      R.formatFixed(gapP / 1e6, 2) + " Myr gap is a subtraction of central values, not a formation interval. Barboni et al. 2017 print a minimum model age of 4.51 ± 0.01 Gy. The " +
      R.formatFixed(gapM / 1e6, 2) + " Myr subtraction is not their “~60 My,” and ~60 is not substituted. " +
      R.DISCLAIMER);
    showError("pb-err", problems.pb || problems.pbRatio || "");
    drawPb();
  }

  function renderAl() {
    press("#al-presets", "data-al", state.alPreset);
    var left = R.alRemaining(state.alMyr);
    var halves = state.alMyr / (R.HALF_AL26_YR / 1e6);
    if (!problems.al) setField("al-age", R.formatFixed(state.alMyr, 4));
    var slider = document.getElementById("al-slider");
    if (slider) {
      var pos = state.alMyr / 20;
      if (pos < 0) pos = 0;
      if (pos > 1) pos = 1;
      slider.value = String(Math.round(pos * 1000));
      slider.setAttribute("aria-valuetext", R.formatFixed(state.alMyr, 4) + " Myr");
    }
    setText("al-frac", R.formatFraction(left));
    setText("al-range", R.formatHalfLives(halves) + " half-lives · λ = " + R.formatLambda(R.lambdaAl26()));
    fillList("al-stats", [
      ["Half-life", "717 × 10^3 yr"],
      ["λ = ln(2) / 717000 yr", R.formatLambda(R.lambdaAl26())],
      ["Elapsed", R.formatFixed(state.alMyr, 4) + " Myr"],
      ["Fraction remaining", R.formatFraction(left)],
      ["Daughter fraction 1 − remaining", R.formatFraction(R.finite(left) ? 1 - left : NaN)],
      ["Half-lives", R.formatHalfLives(halves)]
    ]);
    setText("al-why",
      "Remaining fraction e^(−λt) = " + R.formatFraction(left) + " after " +
      R.formatFixed(state.alMyr, 4) + " Myr. One half-life is 0.717 Myr, and the fraction there is " +
      R.formatFraction(R.alRemaining(R.HALF_AL26_YR / 1e6)) +
      ". The (24) on 717 (24) × 10^3 a is not folded in. No initial 26Al/27Al is loaded, and no power in watts is computed. " +
      R.DISCLAIMER);
    showError("al-err", problems.al || "");
    drawAl();
  }

  function render() {
    renderDecay();
    renderIso();
    renderPb();
    renderAl();
  }

  function bindPresets(group, attr, apply) {
    var buttons = document.querySelectorAll(group + " button");
    var i;
    for (i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener("click", function (ev) {
        apply(ev.currentTarget.getAttribute(attr));
        render();
      });
    }
  }

  bindPresets("#decay-presets", "data-preset", function (id) {
    state.preset = id;
    setProblem("time", "");
    setProblem("ratio", "");
    invalid("time", false);
    invalid("ratio", false);
    if (id === "half") state.tYears = R.halfLifeYears(sys());
    else if (id === "cai") state.tYears = R.CAI_AGE_YR;
    else if (id === "myr1") state.tYears = 1e6;
    state.mode = "time";
    var unit = document.getElementById("time-unit");
    if (unit) {
      unit.value = R.preferredUnit(sys());
      delete unit.dataset.touched;
    }
  });
  bindPresets("#mode-presets", "data-mode", function (id) {
    state.mode = id === "ratio" ? "ratio" : "time";
    state.preset = "";
  });
  bindPresets("#iso-presets", "data-iso", function (id) {
    state.isoPreset = id;
    setProblem("iso", "");
    invalid("iso-age", false);
    if (id === "cai") state.isoYears = R.CAI_AGE_YR;
    else if (id === "half") state.isoYears = R.halfLifeYears(R.systemById("rb87"));
    else if (id === "zero") state.isoYears = 0;
  });
  bindPresets("#pb-presets", "data-pb", function (id) {
    state.pbPreset = id;
    setProblem("pb", "");
    setProblem("pbRatio", "");
    invalid("pb-age", false);
    invalid("pb-ratio", false);
    if (id === "cai") state.pbYears = R.CAI_AGE_YR;
    else if (id === "patterson") state.pbYears = R.PATTERSON_AGE_YR;
    else if (id === "barboni") state.pbYears = R.BARBONI_AGE_YR;
  });
  bindPresets("#al-presets", "data-al", function (id) {
    state.alPreset = id;
    setProblem("al", "");
    invalid("al-age", false);
    if (id === "half") state.alMyr = R.HALF_AL26_YR / 1e6;
    else if (id === "one") state.alMyr = 1;
    else if (id === "five") state.alMyr = 5;
  });

  var systemSel = document.getElementById("system");
  if (systemSel) {
    systemSel.addEventListener("change", function () {
      state.systemId = systemSel.value;
      var unit = document.getElementById("time-unit");
      if (unit) {
        unit.value = R.preferredUnit(sys());
        delete unit.dataset.touched;
      }
      if (state.preset === "half") state.tYears = R.halfLifeYears(sys());
      else if (state.preset === "cai") state.tYears = R.CAI_AGE_YR;
      else if (state.preset === "myr1") state.tYears = 1e6;
      setProblem("time", R.timeError(state.tYears, sys()));
      setProblem("ratio", "");
      invalid("time", !!problems.time);
      invalid("ratio", false);
      render();
    });
  }
  var unitSel = document.getElementById("time-unit");
  if (unitSel) {
    unitSel.addEventListener("change", function () {
      unitSel.dataset.touched = "1";
      state.preset = "";
      render();
    });
  }

  function bindNumber(id, key, read, errorFn) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", function () {
      var n = R.parseNumber(el.value);
      var err = errorFn(n);
      setProblem(key, err);
      invalid(id, !!err);
      if (!err) read(n);
      render();
    });
  }

  bindNumber("time", "time", function (n) {
    state.mode = "time";
    state.preset = "";
    state.tYears = n * R.timeUnitYears(unitOf());
  }, function (n) {
    if (!R.finite(n)) return "Enter the elapsed time in the selected unit.";
    return R.timeError(n * R.timeUnitYears(unitOf()), sys());
  });
  bindNumber("ratio", "ratio", function (n) {
    state.mode = "ratio";
    state.preset = "";
    state.tYears = R.ageFromDp(sys(), n);
  }, function (n) {
    return R.ratioError(n);
  });
  bindNumber("iso-age", "iso", function (n) {
    state.isoPreset = "";
    state.isoYears = n * 1e6;
  }, function (n) {
    if (!R.finite(n)) return "Enter an age in Myr.";
    if (n < 0) return "Age cannot be negative.";
    if (n > R.maxFiniteYears(R.systemById("rb87")) / 1e6) return "That age overflows the Rb exponential.";
    return "";
  });
  bindNumber("pb-age", "pb", function (n) {
    state.pbPreset = "";
    state.pbYears = n * 1e6;
  }, function (n) {
    if (!R.finite(n)) return "Enter an age in Myr.";
    if (n < 0) return "Age cannot be negative.";
    if (n * 1e6 > R.maxFiniteYears(u238)) return "That age overflows the uranium exponentials.";
    return "";
  });
  bindNumber("pb-ratio", "pbRatio", function (n) {
    state.pbPreset = "";
    var age = R.ageFromRadiogenic(n, R.U238_U235_STEIGER);
    if (!R.finite(age)) {
      setProblem("pbRatio", "That ratio is outside the solved range.");
      return;
    }
    state.pbYears = age;
  }, function (n) {
    if (!R.finite(n) || n <= 0) return "Enter a radiogenic 207/206 ratio above 0.";
    return "";
  });
  bindNumber("al-age", "al", function (n) {
    state.alPreset = "";
    state.alMyr = n;
  }, function (n) {
    if (!R.finite(n)) return "Enter a time in Myr.";
    if (n < 0) return "Time cannot be negative.";
    if (n > R.maxFiniteYears(R.systemById("al26")) / 1e6) return "That time overflows the Al-26 exponential.";
    return "";
  });

  function bindSlider(id, apply) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", function () {
      apply(Number(el.value) / 1000);
      render();
    });
  }
  bindSlider("time-slider", function (p) {
    var s = sys();
    var half = R.halfLifeYears(s);
    var lo = Math.max(half / 1000, 1);
    var hi = Math.min(R.maxFiniteYears(s) * 0.25, Math.max(half * 8, R.CAI_AGE_YR));
    state.tYears = Math.exp(Math.log(lo) + p * Math.log(hi / lo));
    state.mode = "time";
    state.preset = "";
    setProblem("time", "");
    setProblem("ratio", "");
    invalid("time", false);
    invalid("ratio", false);
  });
  bindSlider("iso-slider", function (p) {
    var maxYr = 2 * R.halfLifeYears(R.systemById("rb87"));
    state.isoYears = p * maxYr;
    state.isoPreset = "";
    setProblem("iso", "");
    invalid("iso-age", false);
  });
  bindSlider("pb-slider", function (p) {
    state.pbYears = p * 6000 * 1e6;
    state.pbPreset = "";
    setProblem("pb", "");
    setProblem("pbRatio", "");
    invalid("pb-age", false);
    invalid("pb-ratio", false);
  });
  bindSlider("al-slider", function (p) {
    state.alMyr = p * 20;
    state.alPreset = "";
    setProblem("al", "");
    invalid("al-age", false);
  });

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
    ["decay-canvas", "iso-canvas", "pb-canvas", "al-canvas"].forEach(function (id) {
      var canvas = document.getElementById(id);
      if (canvas && canvas.parentElement) new ResizeObserver(render).observe(canvas.parentElement);
    });
  }
  if (window.MutationObserver) {
    new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-font"] });
  }
  render();
})();
