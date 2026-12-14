/* Page controller. The arithmetic lives in extinction.js. */
(function () {
  "use strict";
  var X = window.Extinction;
  var desk = document.querySelector(".subnav-desk");
  var phone = document.getElementById("phone-sections");
  if (desk && phone) phone.innerHTML = desk.innerHTML;
  if (!X) return;

  var open = X.opening();
  var state = {
    preset: "example",
    M: open.M,
    dPc: open.dPc,
    av: open.av,
    rv: open.rv,
    bv0: open.bv0,
    unit: "pc"
  };
  var helpBtn = document.getElementById("ex-help");
  var helpDialog = document.getElementById("ex-help-dialog");
  var previously = null;
  var scrollLock = "";
  var aspects = {};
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
  function press(id) {
    var buttons = document.querySelectorAll("#" + id + " button");
    var i;
    for (i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute("data-preset") === state.preset;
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
    var t = step / steps;
    return min * Math.pow(max / min, t);
  }

  function readState() {
    var M = num("m-abs");
    var dist = num("dist");
    var av = num("av");
    var rv = num("rv");
    var bv0 = num("bv0");
    var unit = state.unit;
    var dPc = unit === "ly" ? X.pcFromLy(dist) : dist;
    return X.solve({ M: M, dPc: dPc, av: av, rv: rv, bv0: bv0 });
  }

  function applyPreset(id) {
    var p = X.presetById(id);
    if (!p) return;
    state.preset = id;
    state.M = p.M;
    state.dPc = p.dPc;
    state.av = p.av;
    state.rv = p.rv;
    state.bv0 = p.bv0;
    clearErrors();
    render();
  }

  function clearErrors() {
    ["m-abs", "dist", "av", "rv", "bv0", "ebv"].forEach(function (id) { invalid(id, false); });
    showError("mod-err", "");
    showError("red-err", "");
  }

  function render() {
    var model = X.solve(state);
    if (!model.ok) return;
    painting = true;
    press("mod-presets");
    var distShown = state.unit === "ly" ? X.lyFromPc(state.dPc) : state.dPc;
    setNum("m-abs", X.formatFixed(state.M, 3).replace("−", "-"));
    setNum("dist", X.formatFixed(distShown, state.unit === "ly" ? 3 : 3).replace("−", "-"));
    setNum("av", X.formatFixed(state.av, 3));
    setNum("rv", X.formatFixed(state.rv, 2));
    setNum("bv0", X.formatFixed(state.bv0, 3).replace("−", "-"));
    setNum("ebv", model.ebvText);
    var unit = document.getElementById("dist-unit");
    if (unit) unit.value = state.unit;
    setSlider("dist-slider", logSlider(Math.min(20000, Math.max(1, state.dPc)), 1, 20000, 1000), "distance " + model.dText);
    setSlider("av-slider", Math.round(state.av * 100), "A_V " + X.formatFixed(state.av, 2));
    setSlider("rv-slider", Math.round(state.rv * 100), "R_V " + X.formatFixed(state.rv, 2));
    setSlider("m-slider", Math.round((state.M + 10) * 100), "absolute magnitude " + X.formatMag(state.M));
    setSlider("bv-slider", Math.round((state.bv0 + 0.4) * 100), "intrinsic B−V " + model.bv0Text);

    setText("mod-m", model.mText);
    setText("mod-range", model.dText + " · " + model.lyText + " · A_V " + X.formatFixed(state.av, 3));
    setText("bar-note", "The lower bar is " + model.wrongText + ", the true distance times " + model.factorText + ". The worked check is 158.489 pc, which is 158.5 pc at one decimal.");
    setText("mod-why", model.why + (state.preset === "example"
      ? " To one decimal, 158.489 pc is 158.5 pc."
      : ""));
    stat("mod-stats", [
      ["Apparent m", model.mText],
      ["True distance", model.dText + " · " + model.lyText],
      ["If A_V is ignored", model.wrongText],
      ["Distance factor", model.factorText],
      ["Flux factor", model.faintText]
    ]);

    setText("red-ebv", model.ebvText);
    setText("red-bv", model.bvObsText);
    setText("red-why", "A_V = R_V · E(B−V). R_V = " + X.formatFixed(state.rv, 2)
      + " and A_V = " + X.formatFixed(state.av, 3)
      + " give E(B−V) = " + model.ebvText
      + ". Intrinsic B−V " + model.bv0Text
      + " plus that excess is observed B−V " + model.bvObsText
      + " at three decimals. The swatches are a classroom hue, not a spectrum. "
      + X.DISCLAIMER);
    stat("red-stats", [
      ["R_V", X.formatFixed(state.rv, 2)],
      ["E(B−V)", model.ebvText],
      ["A_V", X.formatFixed(state.av, 3)],
      ["Intrinsic B−V", model.bv0Text],
      ["Observed B−V", model.bvObsText]
    ]);
    paintChip("chip-int", model.chip0, "Intrinsic B−V " + model.bv0Text);
    paintChip("chip-obs", model.chipObs, "Observed B−V " + model.bvObsText);

    setText("curve-k", model.kText);
    setText("curve-v", model.vText);
    setText("gc-ak", model.gcAkText + " mag");
    setText("gc-kfaint", model.gcKFaintText);
    setText("plane-product", model.planeText);
    setText("curve-note", "CCM89 at this R_V. A(x)/A(V) at x = 1.82 is " + model.vText
      + ". At 2.2 μm it is " + model.kText
      + ". The cited Galactic-center mean A_V = 30 then gives A(2.2 μm) = " + model.gcAkText
      + " mag on this formula, a flux factor " + model.gcKFaintText
      + ". That is not a measured K-band extinction.");
    drawBars(model);
    drawCurve(model);
    var bars = document.getElementById("mod-canvas");
    if (bars) {
      bars.setAttribute("aria-label", "True distance " + model.dText + " and the distance inferred if extinction is ignored, " + model.wrongText + ". Logarithmic bars. Not a map.");
    }
    var canvas = document.getElementById("law-canvas");
    if (canvas) {
      canvas.setAttribute("aria-label", "Cardelli, Clayton, and Mathis 1989 extinction ratio against wavelength at R_V "
        + X.formatFixed(state.rv, 2)
        + ". The curve rises toward the ultraviolet and is much lower in the near infrared. At 2.2 micrometers the ratio is "
        + model.kText + ". Mean formula, not a measured sightline. The far-ultraviolet segment is the paper’s more uncertain extension.");
    }
    painting = false;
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

  function paintChip(id, chip, label) {
    var el = document.getElementById(id);
    if (!el || !chip) return;
    el.style.background = chip.css;
    el.setAttribute("aria-label", label + ". Schematic hue " + chip.css + ".");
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

  function drawBars(model) {
    var canvas = document.getElementById("mod-canvas");
    if (!canvas) return;
    var box = fit(canvas);
    if (!box) return;
    var ctx = box.ctx;
    var col = colors();
    var w = box.w;
    var h = box.h;
    ctx.clearRect(0, 0, w, h);
    var padL = 16;
    var padR = 16;
    var top = 28;
    var gap = 18;
    var barH = Math.min(36, (h - top - 36) / 2);
    var min = 1;
    var max = Math.max(model.dPc, model.dWrong, 10) * 1.15;
    function xOf(d) {
      var t = (Math.log(d) - Math.log(min)) / (Math.log(max) - Math.log(min));
      if (t < 0) t = 0;
      if (t > 1) t = 1;
      return padL + t * (w - padL - padR);
    }
    ctx.fillStyle = col.muted;
    ctx.font = font(11);
    ctx.textAlign = "left";
    ctx.fillText("True distance", padL, 16);
    ctx.fillText("If extinction is ignored", padL, top + barH + gap + 4);
    ctx.fillStyle = col.accent;
    ctx.fillRect(padL, top, Math.max(2, xOf(model.dPc) - padL), barH);
    ctx.globalAlpha = 0.55;
    ctx.fillRect(padL, top + barH + gap + 16, Math.max(2, xOf(model.dWrong) - padL), barH);
    ctx.globalAlpha = 1;
    ctx.fillStyle = col.soft;
    ctx.textAlign = "right";
    ctx.fillText(model.dText, w - padR, 16);
    ctx.fillText(model.wrongText, w - padR, top + barH + gap + 4);
  }

  function drawCurve(model) {
    var canvas = document.getElementById("law-canvas");
    if (!canvas) return;
    var box = fit(canvas);
    if (!box) return;
    var ctx = box.ctx;
    var col = colors();
    var w = box.w;
    var h = box.h;
    ctx.clearRect(0, 0, w, h);
    var padL = 48;
    var padR = 16;
    var padT = 16;
    var padB = 36;
    var lamMin = 0.1;
    var lamMax = 3.333;
    var yMax = 6.2;
    function px(lam) {
      var t = (Math.log(lam) - Math.log(lamMin)) / (Math.log(lamMax) - Math.log(lamMin));
      return padL + t * (w - padL - padR);
    }
    function py(ratio) {
      var t = ratio / yMax;
      if (t < 0) t = 0;
      if (t > 1) t = 1;
      return padT + (1 - t) * (h - padT - padB);
    }
    ctx.strokeStyle = col.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, h - padB);
    ctx.lineTo(w - padR, h - padB);
    ctx.stroke();
    ctx.strokeStyle = col.muted;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, py(1));
    ctx.lineTo(w - padR, py(1));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = col.muted;
    ctx.font = font(11);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    [0, 1, 2, 4, 6].forEach(function (tick) {
      ctx.fillText(String(tick), padL - 8, py(tick));
    });
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    [0.1, 0.22, 0.55, 1, 2.2].forEach(function (lam) {
      if (lam < lamMin || lam > lamMax) return;
      ctx.fillText(lam < 1 ? lam.toFixed(2) : String(lam), px(lam), h - padB + 8);
    });
    ctx.textAlign = "left";
    ctx.fillText("μm", w - padR - 18, h - padB + 8);

    function strokeRange(x0, x1, dashed) {
      ctx.beginPath();
      var started = false;
      var n = 240;
      var i;
      for (i = 0; i <= n; i++) {
        var x = x0 + (x1 - x0) * i / n;
        var ratio = X.ccm89Ratio(x, model.rv);
        if (ratio === null) continue;
        var lam = 1 / x;
        if (dashed) ctx.setLineDash([5, 4]);
        else ctx.setLineDash([]);
        if (!started) {
          ctx.moveTo(px(lam), py(ratio));
          started = true;
        } else {
          ctx.lineTo(px(lam), py(ratio));
        }
      }
      ctx.strokeStyle = col.accent;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    strokeRange(0.3, 8, false);
    strokeRange(8, 10, true);

    ctx.fillStyle = col.soft;
    ctx.font = font(11);
    ctx.textAlign = "left";
    ctx.fillText("UV", padL + 8, padT + 4);
    ctx.textAlign = "right";
    ctx.fillText("near-IR", w - padR - 4, padT + 4);
    var mark = px(1 / 1.82);
    ctx.strokeStyle = col.soft;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mark, padT);
    ctx.lineTo(mark, h - padB);
    ctx.stroke();
    ctx.fillStyle = col.soft;
    ctx.textAlign = "left";
    ctx.fillText("x = 1.82", mark + 4, py(1) - 14);
  }

  function onField(id, key, errId) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", function () {
      if (painting) return;
      var trial = {
        M: state.M,
        dPc: state.dPc,
        av: state.av,
        rv: state.rv,
        bv0: state.bv0
      };
      if (key === "ebv") {
        var ebv = num("ebv");
        var rv = num("rv");
        if (!isFinite(ebv) || !isFinite(rv)) {
          invalid("ebv", true);
          showError(errId, "Type a color excess. A_V becomes R_V times that excess.");
          return;
        }
        trial.av = X.avFromExcess(ebv, rv);
      } else if (key === "dist") {
        var raw = num("dist");
        trial.dPc = state.unit === "ly" ? X.pcFromLy(raw) : raw;
      } else {
        trial[key] = num(id);
      }
      var model = X.solve(trial);
      if (!model.ok) {
        var bad = model.field === "distance" ? "dist" : model.field === "bv" ? "bv0" : model.field === "M" ? "m-abs" : model.field === "av" ? "av" : model.field === "rv" ? "rv" : id;
        invalid(bad, true);
        showError(errId, model.message);
        return;
      }
      state.M = trial.M;
      state.dPc = trial.dPc;
      state.av = trial.av;
      state.rv = trial.rv;
      state.bv0 = trial.bv0;
      state.preset = "";
      clearErrors();
      render();
    });
  }

  document.querySelectorAll("#mod-presets button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyPreset(btn.getAttribute("data-preset"));
    });
  });

  var unit = document.getElementById("dist-unit");
  if (unit) {
    unit.addEventListener("change", function () {
      state.unit = unit.value === "ly" ? "ly" : "pc";
      clearErrors();
      render();
    });
  }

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
  bindSlider("dist-slider", function (step) {
    state.dPc = logValue(step, 1, 20000, 1000);
  });
  bindSlider("av-slider", function (step) { state.av = step / 100; });
  bindSlider("rv-slider", function (step) { state.rv = step / 100; });
  bindSlider("m-slider", function (step) { state.M = step / 100 - 10; });
  bindSlider("bv-slider", function (step) { state.bv0 = step / 100 - 0.4; });

  onField("m-abs", "M", "mod-err");
  onField("dist", "dist", "mod-err");
  onField("av", "av", "mod-err");
  onField("rv", "rv", "red-err");
  onField("bv0", "bv0", "red-err");
  onField("ebv", "ebv", "red-err");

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
    ["mod-canvas", "law-canvas"].forEach(function (id) {
      var canvas = document.getElementById(id);
      if (canvas && canvas.parentElement) new ResizeObserver(render).observe(canvas.parentElement);
    });
  }
  render();
})();
