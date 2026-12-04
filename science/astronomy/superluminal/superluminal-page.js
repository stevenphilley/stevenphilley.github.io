/* Page controller for the superluminal desk. The arithmetic lives in superluminal.js. */
(function () {
  "use strict";
  var S = window.Superluminal;
  var desk = document.querySelector(".subnav-desk");
  var phone = document.getElementById("phone-sections");
  if (desk && phone) phone.innerHTML = desk.innerHTML;
  if (!S) return;

  var preset0 = S.presetById("m87-hst1");
  var state = {
    id: preset0.id,
    beta: preset0.beta,
    thetaDeg: preset0.thetaDeg,
    alpha: S.DEFAULT_ALPHA
  };
  var problems = {};
  var axis = null;
  var canvas = document.getElementById("superluminal-canvas");
  var helpBtn = document.getElementById("superluminal-help");
  var helpDialog = document.getElementById("superluminal-help-dialog");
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
      ["Speed β", sc.ok ? sc.betaText : "—"],
      ["Angle θ", sc.ok ? sc.thetaText : "—"],
      ["Lorentz factor Γ", sc.ok ? sc.gammaText : "—"],
      ["Apparent speed β_app", sc.ok ? sc.betaAppText : "—"],
      ["Angle of the maximum", sc.ok ? sc.thetaMaxText : "—"],
      ["Maximum β Γ", sc.ok ? sc.betaAppMaxText : "—"],
      ["Doppler factor δ", sc.ok ? sc.deltaText : "—"],
      ["Receding δ", sc.ok ? sc.deltaRecText : "—"],
      ["Spectral index α", sc.ok ? sc.alphaText : "—"],
      ["Continuous jet δ^(2+α)", sc.ok ? sc.boostJetText : "—"],
      ["Discrete blob δ^(3+α)", sc.ok ? sc.boostBlobText : "—"],
      ["Counterjet ratio R", sc.ok ? sc.ratioText : "—"]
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
  }
  function applyPreset(id) {
    var p = S.presetById(id);
    if (!p) return;
    var active = document.activeElement;
    if (active && active.blur && (active.tagName === "INPUT" || active.tagName === "SELECT")) active.blur();
    problems = {};
    invalid("beta", false);
    invalid("gamma", false);
    invalid("theta", false);
    invalid("alpha", false);
    state.id = p.id;
    state.beta = p.beta;
    state.thetaDeg = p.thetaDeg;
    render();
  }
  function readBeta() {
    var el = document.getElementById("beta");
    var n = S.parseNumber(el ? el.value : "");
    var bad = !(n >= 0 && n < 1);
    invalid("beta", bad);
    setProblem("beta", bad ? "β has to be from 0 up to, but not including, 1." : "");
    if (bad) return false;
    clearPreset();
    state.beta = n;
    invalid("gamma", false);
    setProblem("gamma", "");
    return true;
  }
  function readGamma() {
    var el = document.getElementById("gamma");
    var n = S.parseNumber(el ? el.value : "");
    var bad = !(n >= 1);
    invalid("gamma", bad);
    setProblem("gamma", bad ? "Γ has to be 1 or greater." : "");
    if (bad) return false;
    var beta = S.betaFromGamma(n);
    if (!(beta >= 0 && beta < 1)) {
      invalid("gamma", true);
      setProblem("gamma", "That Lorentz factor is too close to a speed of light for this page.");
      return false;
    }
    clearPreset();
    state.beta = beta;
    invalid("beta", false);
    setProblem("beta", "");
    return true;
  }
  function readTheta() {
    var el = document.getElementById("theta");
    var n = S.parseNumber(el ? el.value : "");
    var bad = !(n >= S.THETA_MIN && n <= S.THETA_MAX);
    invalid("theta", bad);
    setProblem("theta", bad ? "θ has to be from 0 to 90 degrees." : "");
    if (bad) return false;
    clearPreset();
    state.thetaDeg = n;
    return true;
  }
  function readAlpha() {
    var el = document.getElementById("alpha");
    var n = S.parseNumber(el ? el.value : "");
    var bad = !(n >= S.ALPHA_MIN && n <= S.ALPHA_MAX);
    invalid("alpha", bad);
    setProblem("alpha", bad ? "α has to be from −2 to 3." : "");
    if (bad) return false;
    state.alpha = n;
    return true;
  }
  function sizeCanvas() {
    if (!canvas) return null;
    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(280, Math.round(rect.width || canvas.clientWidth || 640));
    var h = Math.round(w * 1.15);
    if (h < 420) h = 420;
    if (h > 760) h = 760;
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
  function drawGeometry(ctx, w, top, height, sc, col) {
    var coreX = Math.max(44, Math.min(64, w * 0.1));
    var coreY = top + height * 0.62;
    var th = sc.thetaDeg * S.DEG;
    var maxRise = coreY - (top + 28);
    var sinT = Math.sin(th);
    var reachCap = sinT > 0.08 ? maxRise / sinT : w * 0.42;
    var reach = Math.min(w * 0.42, reachCap);
    if (reach < 70) reach = 70;
    function along(f) {
      return {
        x: coreX + f * reach * Math.cos(th),
        y: coreY - f * reach * Math.sin(th)
      };
    }
    var p1 = along(0.36);
    var p2 = along(0.78);
    var rayEnd = w - 18;
    var bracketY = Math.min(top + height - 22, coreY + 28);
    ctx.save();
    ctx.strokeStyle = col.line;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(coreX, coreY);
    ctx.lineTo(rayEnd, coreY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(coreX, coreY);
    ctx.lineTo(along(1).x, along(1).y);
    ctx.stroke();
    var arcR = Math.min(28, reach * 0.18);
    ctx.strokeStyle = col.soft;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(coreX, coreY, arcR, -th, 0, false);
    ctx.stroke();
    ctx.fillStyle = col.soft;
    ctx.font = font(11);
    ctx.textBaseline = "bottom";
    ctx.fillText("θ", coreX + arcR + 6, coreY - 4);
    ctx.strokeStyle = col.soft;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(rayEnd, p1.y);
    ctx.moveTo(p2.x, p2.y);
    ctx.lineTo(rayEnd, p2.y);
    ctx.stroke();
    if (p2.x > p1.x + 6) {
      ctx.strokeStyle = col.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p1.x, bracketY);
      ctx.lineTo(p2.x, bracketY);
      ctx.moveTo(p1.x, bracketY - 5);
      ctx.lineTo(p1.x, bracketY + 5);
      ctx.moveTo(p2.x, bracketY - 5);
      ctx.lineTo(p2.x, bracketY + 5);
      ctx.stroke();
      ctx.fillStyle = col.accent;
      ctx.font = font(10);
      ctx.textBaseline = "top";
      var caption = w < 460 ? "shortcut" : "light-travel shortcut";
      var capX = (p1.x + p2.x) / 2 - (w < 460 ? 24 : 52);
      if (capX < 8) capX = 8;
      if (capX > w - 120) capX = w - 120;
      ctx.fillText(caption, capX, bracketY + 6);
    }
    function blob(p, name, lift) {
      ctx.beginPath();
      ctx.fillStyle = col.ink;
      ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.ink;
      ctx.font = font(11);
      ctx.textBaseline = "bottom";
      ctx.fillText(name, p.x - 3, p.y - lift);
    }
    blob(p1, "1", 10);
    blob(p2, "2", 18);
    ctx.beginPath();
    ctx.fillStyle = col.accent;
    ctx.arc(coreX, coreY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col.muted;
    ctx.font = font(10);
    ctx.textBaseline = "top";
    ctx.fillText("core", coreX - 10, coreY + 8);
    ctx.textBaseline = "bottom";
    ctx.fillText("to observer", Math.max(coreX + 80, rayEnd - 78), coreY - 6);
    ctx.restore();
  }
  function drawPlot(ctx, w, top, height, sc, col) {
    var padL = w < 460 ? 46 : 58;
    var padR = 14;
    var padT = 16;
    var padB = 28;
    var plotW = w - padL - padR;
    var plotH = height - padT - padB;
    if (!(plotW > 40) || !(plotH > 40)) return;
    var rows = S.curve(sc.beta, sc.alpha, 181);
    var yMax = Math.max(1, sc.betaAppMax, sc.betaApp);
    yMax = yMax * 1.08;
    if (!(yMax > 0)) yMax = 1;
    axis = {
      top: top,
      padL: padL,
      plotW: plotW,
      plotH: plotH,
      padT: padT,
      yMax: yMax
    };
    function xOf(deg) {
      return padL + (deg / 90) * plotW;
    }
    function yOf(v) {
      var t = v / yMax;
      if (t < 0) t = 0;
      if (t > 1) t = 1;
      return top + padT + plotH - t * plotH;
    }
    ctx.strokeStyle = col.line;
    ctx.lineWidth = 1;
    ctx.fillStyle = col.muted;
    ctx.font = font(10);
    ctx.textBaseline = "middle";
    var ticks = 4;
    var i;
    for (i = 0; i <= ticks; i++) {
      var val = yMax * i / ticks;
      var y = yOf(val);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
      ctx.fillText(val >= 10 ? val.toFixed(0) : val.toFixed(1), 6, y);
    }
    ctx.textBaseline = "alphabetic";
    var xt = [0, 30, 60, 90];
    for (i = 0; i < xt.length; i++) {
      var x = xOf(xt[i]);
      ctx.beginPath();
      ctx.moveTo(x, top + padT);
      ctx.lineTo(x, top + padT + plotH);
      ctx.stroke();
      ctx.fillText(String(xt[i]) + "°", x - 8, top + height - 8);
    }
    if (yMax > 1) {
      ctx.save();
      ctx.strokeStyle = col.soft;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(padL, yOf(1));
      ctx.lineTo(padL + plotW, yOf(1));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = col.soft;
      ctx.textBaseline = "bottom";
      ctx.fillText("c", padL + 4, yOf(1) - 2);
      ctx.restore();
    }
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (i = 0; i < rows.length; i++) {
      var px = xOf(rows[i].thetaDeg);
      var py = yOf(rows[i].betaApp);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    var mx = xOf(sc.thetaMaxDeg);
    ctx.save();
    ctx.strokeStyle = "#6ea4b8";
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mx, top + padT);
    ctx.lineTo(mx, top + padT + plotH);
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.strokeStyle = "#6ea4b8";
    ctx.lineWidth = 2;
    ctx.arc(mx, yOf(sc.betaAppMax), 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.fillStyle = col.ink;
    ctx.arc(xOf(sc.thetaDeg), yOf(sc.betaApp), 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  function draw(sc) {
    var fit = sizeCanvas();
    if (!fit) return;
    var ctx = fit.ctx;
    var w = fit.w;
    var h = fit.h;
    ctx.clearRect(0, 0, w, h);
    if (!sc.ok) {
      axis = null;
      return;
    }
    var split = Math.round(h * 0.52);
    var col = colors();
    drawGeometry(ctx, w, 0, split - 8, sc, col);
    ctx.strokeStyle = col.line;
    ctx.beginPath();
    ctx.moveTo(12, split);
    ctx.lineTo(w - 12, split);
    ctx.stroke();
    drawPlot(ctx, w, split + 4, h - split - 4, sc, col);
  }
  function render() {
    var sc = S.scene(state);
    showError(problemText());
    setText("d-tier", sc.tier);
    setText("d-title", sc.name);
    setText("d-range", sc.ok ? (sc.betaAppText + " · Γ " + sc.gammaText) : "—");
    setText("d-why", sc.why);
    setText("orbit-hint", sc.ok ? ("β_app versus θ · this β · maximum at " + sc.thetaMaxText) : "The plot waits on a speed below c");
    setText("scale-note", sc.ok
      ? "The upper drawing is not to scale. Flash 2 is later and closer to the observer, so its light has a shorter trip. The bracket under the line of sight is that shortcut. The curve is β_app against θ for this β. The blue ring is the maximum, at cos θ = β. The ink dot is the field. The dashed line, when the curve rises past it, is the speed of light. Tap the curve or use the arrow keys. Shift steps farther."
      : "The drawing waits on a valid β, θ, and α.");
    fillStats(sc);
    press(sc.id);
    markRow(sc.id);
    setField("beta", sc.ok ? sc.betaField : "");
    setField("theta", sc.ok ? sc.thetaField : "");
    setField("alpha", sc.ok ? sc.alphaField : "");
    setField("gamma", sc.ok ? sc.gammaField : "");
    var betaRange = document.getElementById("beta-range");
    if (betaRange && state.beta >= 0 && state.beta < 1) {
      var t = S.betaToU(state.beta) / S.BETA_U_MAX;
      betaRange.value = String(Math.round(t * S.SLIDER_STEPS));
      betaRange.setAttribute("aria-valuetext", sc.ok ? sc.betaText : "");
    }
    var thetaRange = document.getElementById("theta-range");
    if (thetaRange && state.thetaDeg >= 0) {
      thetaRange.value = String(state.thetaDeg);
      thetaRange.setAttribute("aria-valuetext", sc.ok ? sc.thetaText : "");
    }
    var alphaRange = document.getElementById("alpha-range");
    if (alphaRange && isFinite(state.alpha)) {
      var a = S.clamp(state.alpha, S.ALPHA_SLIDER_MIN, S.ALPHA_SLIDER_MAX);
      alphaRange.value = String(a);
      alphaRange.setAttribute("aria-valuetext", sc.ok ? sc.alphaText : "");
    }
    if (canvas && sc.aria) canvas.setAttribute("aria-label", sc.aria);
    draw(sc);
  }

  var presetButtons = document.querySelectorAll("#preset-kind button");
  var b;
  for (b = 0; b < presetButtons.length; b++) {
    presetButtons[b].addEventListener("click", function (ev) {
      applyPreset(ev.currentTarget.getAttribute("data-preset"));
    });
  }
  var rows = document.querySelectorAll("#preset-rows tr");
  for (b = 0; b < rows.length; b++) {
    rows[b].addEventListener("click", function (ev) {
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
  bindInput("beta", readBeta);
  bindInput("gamma", readGamma);
  bindInput("theta", readTheta);
  bindInput("alpha", readAlpha);

  var betaRange = document.getElementById("beta-range");
  if (betaRange) {
    betaRange.addEventListener("input", function () {
      clearPreset();
      setProblem("beta", "");
      setProblem("gamma", "");
      invalid("beta", false);
      invalid("gamma", false);
      var t = Number(betaRange.value) / S.SLIDER_STEPS;
      state.beta = S.uToBeta(t * S.BETA_U_MAX);
      render();
    });
  }
  var thetaRange = document.getElementById("theta-range");
  if (thetaRange) {
    thetaRange.addEventListener("input", function () {
      clearPreset();
      setProblem("theta", "");
      invalid("theta", false);
      state.thetaDeg = Number(thetaRange.value);
      render();
    });
  }
  var alphaRange = document.getElementById("alpha-range");
  if (alphaRange) {
    alphaRange.addEventListener("input", function () {
      setProblem("alpha", "");
      invalid("alpha", false);
      state.alpha = Number(alphaRange.value);
      render();
    });
  }
  var maxBtn = document.getElementById("theta-max");
  if (maxBtn) {
    maxBtn.addEventListener("click", function () {
      if (!(state.beta >= 0 && state.beta < 1)) return;
      clearPreset();
      setProblem("theta", "");
      invalid("theta", false);
      state.thetaDeg = S.thetaMaxRad(state.beta) / S.DEG;
      render();
    });
  }
  function thetaFromEvent(ev) {
    if (!axis || !canvas) return null;
    var rect = canvas.getBoundingClientRect();
    var y = ev.clientY - rect.top;
    if (y < axis.top) return null;
    var t = (ev.clientX - rect.left - axis.padL) / axis.plotW;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    return t * 90;
  }
  if (canvas) {
    canvas.addEventListener("pointerup", function (ev) {
      if (helpDialog && !helpDialog.hidden) return;
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      var deg = thetaFromEvent(ev);
      if (deg == null) return;
      clearPreset();
      setProblem("theta", "");
      invalid("theta", false);
      state.thetaDeg = deg;
      render();
    });
    canvas.addEventListener("keydown", function (ev) {
      if (helpDialog && !helpDialog.hidden) return;
      var key = ev.key;
      if (key !== "ArrowLeft" && key !== "ArrowRight" && key !== "ArrowUp" && key !== "ArrowDown") return;
      ev.preventDefault();
      if (key === "ArrowLeft" || key === "ArrowRight") {
        var step = ev.shiftKey ? 5 : 0.5;
        clearPreset();
        state.thetaDeg = S.clamp(state.thetaDeg + (key === "ArrowRight" ? step : -step), 0, 90);
      } else {
        var du = ev.shiftKey ? 0.25 : 0.05;
        var u = S.betaToU(state.beta) + (key === "ArrowUp" ? du : -du);
        clearPreset();
        state.beta = S.uToBeta(S.clamp(u, 0, S.BETA_U_MAX));
        setProblem("beta", "");
        setProblem("gamma", "");
        invalid("beta", false);
        invalid("gamma", false);
      }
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
