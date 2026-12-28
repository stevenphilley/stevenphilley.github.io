/* Page controller. The arithmetic lives in interferometry.js. */
(function () {
  "use strict";
  var I = window.Interferometry;
  var desk = document.querySelector(".subnav-desk");
  var phone = document.getElementById("phone-sections");
  if (desk && phone) phone.innerHTML = desk.innerHTML;
  if (!I) return;

  var open = I.opening();
  var state = {
    preset: "eht",
    baselineM: open.baselineM,
    lambdaM: open.lambdaM,
    dishM: open.dishM,
    targetId: open.target.id,
    phiRad: open.phiRad,
    view: "fringe",
    hour: 0.35
  };
  var helpBtn = document.getElementById("if-help");
  var helpDialog = document.getElementById("if-help-dialog");
  var previously = null;
  var scrollLock = "";
  var painting = false;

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
  function num(id) {
    var el = document.getElementById(id);
    if (!el) return NaN;
    var raw = el.value.replace(/−/g, "-").replace(/,/g, "").trim();
    if (raw === "") return NaN;
    return Number(raw);
  }
  function setNum(id, text) {
    var el = document.getElementById(id);
    if (el && document.activeElement !== el) el.value = text;
  }
  function press(id, attr, value) {
    var buttons = document.querySelectorAll("#" + id + " button");
    var i;
    for (i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute(attr) === value;
      buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }
  function logSlider(value, min, max, steps) {
    var t = Math.log(value / min) / Math.log(max / min);
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    return Math.round(t * steps);
  }
  function logValue(step, min, max, steps) {
    return min * Math.pow(max / min, step / steps);
  }
  function setSlider(id, value, text) {
    var el = document.getElementById(id);
    if (!el) return;
    el.value = String(value);
    el.setAttribute("aria-valuenow", String(value));
    el.setAttribute("aria-valuetext", text);
  }
  function stat(id, rows) {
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

  function baselineShown() {
    var unit = document.getElementById("b-unit");
    if (unit && unit.value === "km") return state.baselineM / 1000;
    return state.baselineM;
  }
  function lambdaShown() {
    var unit = document.getElementById("l-unit");
    var u = unit ? unit.value : "mm";
    if (u === "um") return state.lambdaM * 1e6;
    if (u === "cm") return state.lambdaM * 100;
    if (u === "ghz") return I.ghzFromWavelength(state.lambdaM);
    return state.lambdaM * 1000;
  }
  function lambdaFromField(value) {
    var unit = document.getElementById("l-unit");
    var u = unit ? unit.value : "mm";
    if (u === "um") return value * 1e-6;
    if (u === "cm") return value / 100;
    if (u === "ghz") return I.wavelengthFromGhz(value);
    return value / 1000;
  }

  function currentModel() {
    return I.solve({
      baselineM: state.baselineM,
      lambdaM: state.lambdaM,
      dishM: state.dishM,
      targetId: state.targetId,
      phiRad: state.phiRad
    });
  }

  function applyPreset(id) {
    var p = I.presetById(id);
    if (!p) return;
    var t = I.targetById(p.targetId);
    state.preset = id;
    state.baselineM = p.baselineM;
    state.lambdaM = p.lambdaM;
    state.dishM = p.dishM;
    state.targetId = p.targetId;
    state.phiRad = t && t.phiRad ? t.phiRad : I.masToRad(1);
    clearErrors();
    render();
  }

  function clearErrors() {
    ["b-num", "l-num", "d-num", "phi-num"].forEach(function (id) { invalid(id, false); });
    showError("calc-err", "");
  }

  function fitCanvas(canvas) {
    var parent = canvas.parentElement;
    var cssW = Math.max(280, parent ? parent.clientWidth - 24 : 640);
    var cssH = canvas.id === "uv-canvas" ? 280 : 400;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: cssW, h: cssH };
  }

  function drawFringe(model) {
    var canvas = document.getElementById("fringe-canvas");
    if (!canvas) return;
    var fit = fitCanvas(canvas);
    var ctx = fit.ctx;
    var w = fit.w;
    var h = fit.h;
    var c = colors();
    ctx.clearRect(0, 0, w, h);

    var left = 36;
    var right = w - 18;
    var skyTop = 18;
    var dishY = 118;
    var mid = (left + right) / 2;
    var span = Math.min(150, (right - left) * 0.28);
    var x1 = mid - span / 2;
    var x2 = mid + span / 2;
    var i;

    ctx.strokeStyle = c.soft;
    for (i = 0; i < 5; i++) {
      var y = skyTop + i * 9;
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y + 8);
      ctx.stroke();
    }

    ctx.strokeStyle = c.line;
    ctx.beginPath();
    ctx.moveTo(left, dishY + 10);
    ctx.lineTo(right, dishY + 10);
    ctx.stroke();

    function dish(x) {
      ctx.strokeStyle = c.ink;
      ctx.beginPath();
      ctx.arc(x, dishY, 14, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, dishY);
      ctx.lineTo(x, dishY + 10);
      ctx.stroke();
    }
    dish(x1);
    dish(x2);

    ctx.strokeStyle = c.accent;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x1, dishY - 14);
    ctx.lineTo(x1 - 16, skyTop + 44);
    ctx.moveTo(x2, dishY - 14);
    ctx.lineTo(x2 + 6, skyTop + 44);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = c.accent;
    ctx.beginPath();
    ctx.moveTo(x1, dishY + 18);
    ctx.lineTo(x2, dishY + 18);
    ctx.stroke();
    ctx.fillStyle = c.accent;
    ctx.font = font(10);
    ctx.textAlign = "center";
    ctx.fillText("B = " + I.formatBaseline(model.baselineM), mid, dishY + 32);

    var fringeTop = dishY + 48;
    var fringeH = 28;
    var nPix = Math.max(80, Math.floor(right - left));
    var vis = model.vis;
    for (i = 0; i < nPix; i++) {
      var phase = (i / nPix) * Math.PI * 10;
      var amp = 0.5 + 0.5 * vis * Math.cos(phase);
      var g = Math.round(40 + amp * 180);
      ctx.fillStyle = "rgb(" + g + "," + Math.round(g * 0.92) + "," + Math.round(g * 0.78) + ")";
      ctx.fillRect(left + i * (right - left) / nPix, fringeTop, (right - left) / nPix + 0.5, fringeH);
    }
    ctx.strokeStyle = c.line;
    ctx.strokeRect(left, fringeTop, right - left, fringeH);
    ctx.fillStyle = c.muted;
    ctx.font = font(10);
    ctx.textAlign = "left";
    ctx.fillText("fringe spacing λ/B · contrast set by V", left, fringeTop - 6);

    var plotTop = fringeTop + fringeH + 28;
    var plotBot = h - 18;
    var plotH = plotBot - plotTop;
    ctx.strokeStyle = c.line;
    ctx.beginPath();
    ctx.moveTo(left, plotBot);
    ctx.lineTo(right, plotBot);
    ctx.moveTo(left, plotTop);
    ctx.lineTo(left, plotBot);
    ctx.stroke();

    ctx.strokeStyle = c.accent;
    ctx.beginPath();
    var maxU = 2.4;
    for (i = 0; i <= 160; i++) {
      var u = maxU * i / 160;
      var phi = model.phiRad || 0;
      var b = phi > 0 ? u * model.lambdaM / phi : model.baselineM * i / 160;
      var v = I.visibilityUniformDisk(b, phi, model.lambdaM);
      var px = left + (right - left) * i / 160;
      var py = plotBot - plotH * (v || 0);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    var markU = model.bpf || 0;
    var offScale = markU > maxU;
    if (offScale) markU = maxU;
    var mx = left + (right - left) * (markU / maxU);
    ctx.strokeStyle = c.ink;
    ctx.beginPath();
    ctx.moveTo(mx, plotTop);
    ctx.lineTo(mx, plotBot);
    ctx.stroke();
    ctx.fillStyle = c.ink;
    ctx.font = font(10);
    ctx.textAlign = "right";
    ctx.fillText((offScale ? "off scale  " : "now  ") + "Bφ/λ = " + model.bpfText, right - 4, plotTop + 12);
    ctx.textAlign = "left";
    ctx.fillStyle = c.muted;
    ctx.fillText("V  uniform disk", left + 6, plotTop + 12);
    ctx.fillText("0", left - 14, plotBot + 4);
    ctx.fillText("Bφ/λ", right - 36, plotBot + 14);
    ctx.fillText("1.22 null", left + (right - left) * (1.22 / maxU) - 18, plotBot + 14);
  }

  function drawUv() {
    var canvas = document.getElementById("uv-canvas");
    if (!canvas) return;
    var fit = fitCanvas(canvas);
    var ctx = fit.ctx;
    var w = fit.w;
    var h = fit.h;
    var c = colors();
    ctx.clearRect(0, 0, w, h);
    var cx = w / 2;
    var cy = h / 2 + 6;
    var r = Math.min(w, h) * 0.36;

    ctx.strokeStyle = c.line;
    ctx.beginPath();
    ctx.moveTo(cx - r - 16, cy);
    ctx.lineTo(cx + r + 16, cy);
    ctx.moveTo(cx, cy - r - 16);
    ctx.lineTo(cx, cy + r + 16);
    ctx.stroke();
    ctx.fillStyle = c.muted;
    ctx.font = font(10);
    ctx.fillText("u", cx + r + 8, cy - 6);
    ctx.fillText("v", cx + 6, cy - r - 8);

    var haMax = state.hour * Math.PI;
    var steps = Math.max(24, Math.round(80 * state.hour));
    var i;
    ctx.strokeStyle = c.accent;
    ctx.beginPath();
    for (i = 0; i <= steps; i++) {
      var ha = -haMax + 2 * haMax * i / steps;
      var u = Math.cos(ha);
      var v = 0.55 * Math.sin(ha);
      var x = cx + r * u;
      var y = cy - r * v;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.beginPath();
    for (i = 0; i <= steps; i++) {
      ha = -haMax + 2 * haMax * i / steps;
      u = Math.cos(ha);
      v = 0.55 * Math.sin(ha);
      x = cx - r * u;
      y = cy + r * v;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = c.soft;
    ctx.fillText("Earth-rotation tracks · schematic ellipse, not a station map", 16, 18);
    ctx.fillText("hour-angle span " + I.formatFixed(state.hour * 12, 1) + " h", 16, h - 12);
  }

  function render() {
    var model = currentModel();
    if (!model.ok) {
      showError("calc-err", model.error);
      return;
    }
    painting = true;
    press("obs-presets", "data-preset", state.preset);
    press("view-toggle", "data-view", state.view);
    press("target-presets", "data-target", state.targetId);

    var bUnit = document.getElementById("b-unit");
    var lUnit = document.getElementById("l-unit");
    setNum("b-num", I.formatFixed(baselineShown(), bUnit && bUnit.value === "km" ? 3 : 3).replace("−", "-"));
    var lDigits = lUnit && lUnit.value === "ghz" ? 3 : 4;
    setNum("l-num", I.formatFixed(lambdaShown(), lDigits).replace("−", "-"));
    setNum("d-num", state.dishM ? I.formatFixed(state.dishM, 2) : "");
    var phiMas = I.radToArcsec(state.phiRad) * 1000;
    setNum("phi-num", phiMas >= 1000 ? I.formatFixed(phiMas, 1) : I.formatFixed(phiMas, 4));
    setSlider("b-slider", logSlider(state.baselineM, 1, 2e7, 1000), "baseline " + I.formatBaseline(state.baselineM));
    setSlider("l-slider", logSlider(state.lambdaM, 1e-7, 30, 1000), "wavelength " + I.formatWavelength(state.lambdaM));
    setSlider("phi-slider", logSlider(Math.max(state.phiRad, 1e-16), 1e-16, 0.02, 1000), "source " + I.formatAngle(state.phiRad));
    setSlider("ha-slider", Math.round(state.hour * 100), "hour-angle span " + I.formatFixed(state.hour * 12, 1) + " hours");

    var p = I.presetById(state.preset);
    setText("res-main", model.thetaText);
    setText("res-range", I.formatBaseline(model.baselineM) + " · " + I.formatWavelength(model.lambdaM) + " · " + model.ghzText);
    setText("calc-why", (p ? p.note + " " : "") + model.why);
    stat("calc-stats", [
      ["λ / B", model.thetaAllText],
      ["Rayleigh 1.22 λ/D", model.dishThetaText],
      ["Equivalent diameter", model.equivText],
      ["D for 1.22 λ/D = λ/B", model.rayleighMatchText],
      ["Linear size at " + model.target.name, model.linearText],
      ["Frequency", model.ghzText]
    ]);

    setText("vis-main", model.visText);
    setText("vis-range", model.klass + " · Bφ/λ = " + model.bpfText);
    setText("vis-why", "Uniform-disk approximation. V = |2 J₁(π B φ / λ) / (π B φ / λ)|. First null near B φ / λ ≈ 1.22. This source is " + model.klass + ". " + I.DISCLAIMER);
    stat("vis-stats", [
      ["Visibility V", model.visText],
      ["B φ / λ", model.bpfText],
      ["Class", model.klass],
      ["Source φ", I.formatAngle(model.phiRad)],
      ["Target", model.target.name]
    ]);
    setText("target-note", model.target.note);

    var fringePanel = document.getElementById("fringe-panel");
    var uvPanel = document.getElementById("uv-panel");
    if (fringePanel) fringePanel.hidden = state.view !== "fringe";
    if (uvPanel) uvPanel.hidden = state.view !== "uv";
    if (state.view === "fringe") drawFringe(model);
    else drawUv();

    var fringe = document.getElementById("fringe-canvas");
    if (fringe) {
      fringe.setAttribute("aria-label", "Two dishes on baseline " + I.formatBaseline(model.baselineM)
        + " make fringes of spacing " + model.thetaText
        + ". Uniform-disk visibility " + model.visText + ", " + model.klass + ". Schematic, not a correlator.");
    }
    var uv = document.getElementById("uv-canvas");
    if (uv) {
      uv.setAttribute("aria-label", "Schematic Earth-rotation tracks in the u-v plane. Hour-angle span "
        + I.formatFixed(state.hour * 12, 1) + " hours. Not a station layout.");
    }
    painting = false;
  }

  function readFields() {
    var b = num("b-num");
    var l = num("l-num");
    var dRaw = document.getElementById("d-num");
    var d = dRaw && dRaw.value.trim() === "" ? null : num("d-num");
    var phiMas = num("phi-num");
    var bUnit = document.getElementById("b-unit");
    var baselineM = bUnit && bUnit.value === "km" ? b * 1000 : b;
    var lambdaM = lambdaFromField(l);
    var trial = I.solve({
      baselineM: baselineM,
      lambdaM: lambdaM,
      dishM: d,
      targetId: state.targetId,
      phiRad: I.masToRad(phiMas)
    });
    if (!trial.ok) {
      invalid("b-num", true);
      showError("calc-err", trial.error);
      return;
    }
    state.baselineM = baselineM;
    state.lambdaM = lambdaM;
    state.dishM = d;
    state.phiRad = I.masToRad(phiMas);
    state.preset = "";
    clearErrors();
    render();
  }

  function onField(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("change", readFields);
    el.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") {
        ev.preventDefault();
        readFields();
      }
    });
  }

  document.querySelectorAll("#obs-presets button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyPreset(btn.getAttribute("data-preset"));
    });
  });
  document.querySelectorAll("#view-toggle button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      state.view = btn.getAttribute("data-view") === "uv" ? "uv" : "fringe";
      render();
    });
  });
  document.querySelectorAll("#target-presets button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var t = I.targetById(btn.getAttribute("data-target"));
      if (!t) return;
      state.targetId = t.id;
      if (t.phiRad) state.phiRad = t.phiRad;
      state.preset = "";
      render();
    });
  });

  ["b-unit", "l-unit"].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("change", function () {
      render();
    });
  });

  function bindSlider(id, fn) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", function () {
      if (painting) return;
      fn(Number(el.value));
      state.preset = "";
      clearErrors();
      render();
    });
  }
  bindSlider("b-slider", function (step) {
    state.baselineM = logValue(step, 1, 2e7, 1000);
  });
  bindSlider("l-slider", function (step) {
    state.lambdaM = logValue(step, 1e-7, 30, 1000);
  });
  bindSlider("phi-slider", function (step) {
    state.phiRad = logValue(step, 1e-16, 0.02, 1000);
  });
  bindSlider("ha-slider", function (step) {
    state.hour = Math.max(0.05, step / 100);
  });

  onField("b-num");
  onField("l-num");
  onField("d-num");
  onField("phi-num");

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
    ["fringe-canvas", "uv-canvas"].forEach(function (id) {
      var canvas = document.getElementById(id);
      if (canvas && canvas.parentElement) new ResizeObserver(render).observe(canvas.parentElement);
    });
  }
  render();
})();
