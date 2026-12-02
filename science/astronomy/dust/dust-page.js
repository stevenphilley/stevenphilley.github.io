/* Page wiring for the dust desk. The arithmetic is in dust.js. */
(function () {
  "use strict";
  var D = window.Dust;
  var desk = document.querySelector(".subnav-desk");
  var phone = document.getElementById("phone-sections");
  if (desk && phone) phone.innerHTML = desk.innerHTML;
  if (!D) return;

  var state = D.opening();
  var last = D.model(state);
  var phase = 0.35;
  var raf = 0;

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

  function display(x) {
    if (typeof x !== "number" || !isFinite(x)) return "";
    var ax = Math.abs(x);
    if (ax !== 0 && (ax < 1e-4 || ax >= 1e6)) return String(Number(x.toPrecision(6)));
    return String(Number(x.toPrecision(8)));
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

  function matchedStar() {
    var i;
    for (i = 0; i < D.STARS.length; i++) {
      var s = D.STARS[i];
      if (s.lum === state.lum && s.mass === state.mass) return s.id;
    }
    return "";
  }

  function matchedDist() {
    var i;
    for (i = 0; i < D.DISTANCES.length; i++) {
      if (D.DISTANCES[i].au === state.au) return D.DISTANCES[i].id;
    }
    return "";
  }

  function syncSlider(id, value, min, max, now, text) {
    var el = document.getElementById(id);
    if (!el) return;
    el.value = String(value);
    el.setAttribute("aria-valuemin", String(min));
    el.setAttribute("aria-valuemax", String(max));
    el.setAttribute("aria-valuenow", String(Math.round(value)));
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

  function plotLabel(m) {
    if (!m) return "Radiation-pressure ratio against grain size.";
    var shade = m.blownOut ? "The marked grain is in the blowout region." : "The marked grain is below the blowout line.";
    return "Log-log plot of β against grain radius. " + shade + " β is " + D.formatBeta(m.beta) + " at " + D.formatUm(m.sUm) + ". Blowout, β = 0.5, is " + D.formatUm(m.blowoutUm) + ".";
  }

  function spiralLabel(m) {
    if (!m) return "Top-down diagram of a grain and the star.";
    if (m.q === 0) return "No radiation-pressure force. The grain stays on the circle. Schematic, not an ephemeris.";
    if (m.blownOut) return "Schematic of a grain released from a circular orbit with β at or above 0.5. It leaves. Not an ephemeris.";
    return "Schematic top-down spiral. Many orbits are packed into a few turns so the inward drift is visible. From " + D.formatAu(m.au) + " the Poynting–Robertson time is " + D.formatYears(m.prYears) + ". Not an ephemeris.";
  }

  function drawPlot(m) {
    var canvas = document.getElementById("beta-plot");
    if (!canvas || !canvas.getContext) return;
    var c = colors();
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth || 640;
    if (w < 20) return;
    var h = Math.max(240, Math.round(Math.min(w * 0.62, 420)));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.height = h + "px";
    canvas.setAttribute("aria-label", plotLabel(m));
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var padL = 52;
    var padR = 14;
    var padT = 16;
    var padB = 36;
    var pw = w - padL - padR;
    var ph = h - padT - padB;
    var spec = { rho: m.rho, q: m.q, lum: m.lum, mass: m.mass, au: 1 };
    var pts = D.curve(spec, 181);
    ctx.fillStyle = c.base;
    ctx.fillRect(padL, padT, pw, ph);

    if (!pts || m.q === 0) {
      ctx.fillStyle = c.muted;
      ctx.font = "12px 'IBM Plex Mono', ui-monospace, monospace";
      ctx.fillText("Q_pr is 0. β is 0 at every size.", padL + 12, padT + 24);
      return;
    }

    var bMin = Infinity;
    var bMax = 0;
    var i;
    for (i = 0; i < pts.length; i++) {
      if (pts[i].beta > bMax) bMax = pts[i].beta;
      if (pts[i].beta > 0 && pts[i].beta < bMin) bMin = pts[i].beta;
    }
    bMin = Math.min(bMin, D.BLOWOUT_BETA) / 3;
    bMax = Math.max(bMax, D.BLOWOUT_BETA) * 3;
    var x0 = Math.log(D.S_MIN_UM);
    var x1 = Math.log(D.S_MAX_UM);
    var y0 = Math.log(bMin);
    var y1 = Math.log(bMax);

    function xOf(sUm) {
      return padL + (Math.log(sUm) - x0) / (x1 - x0) * pw;
    }
    function yOf(beta) {
      return padT + (1 - (Math.log(beta) - y0) / (y1 - y0)) * ph;
    }

    var blowX = xOf(Math.min(Math.max(m.blowoutUm, D.S_MIN_UM), D.S_MAX_UM));
    if (m.blowoutUm > D.S_MIN_UM) {
      ctx.fillStyle = "rgba(200, 180, 138, 0.16)";
      var left = padL;
      var right = m.blowoutUm >= D.S_MAX_UM ? padL + pw : blowX;
      if (right > left) ctx.fillRect(left, padT, right - left, ph);
    }

    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1;
    ctx.font = "11px 'IBM Plex Mono', ui-monospace, monospace";
    ctx.fillStyle = c.muted;
    var xticks = [0.01, 0.1, 1, 10, 100, 1000];
    for (i = 0; i < xticks.length; i++) {
      var xx = xOf(xticks[i]);
      ctx.beginPath();
      ctx.moveTo(xx, padT);
      ctx.lineTo(xx, padT + ph);
      ctx.stroke();
      var lab = xticks[i] >= 1 ? String(xticks[i]) : String(xticks[i]);
      ctx.fillText(lab, xx - 8, padT + ph + 16);
    }
    var yticks = [1e-6, 1e-5, 1e-4, 1e-3, 0.01, 0.1, 1, 10, 100, 1000];
    for (i = 0; i < yticks.length; i++) {
      if (yticks[i] <= bMin || yticks[i] >= bMax) continue;
      var yy = yOf(yticks[i]);
      ctx.beginPath();
      ctx.moveTo(padL, yy);
      ctx.lineTo(padL + pw, yy);
      ctx.stroke();
      ctx.fillText(yticks[i] >= 0.001 ? String(yticks[i]) : D.formatBeta(yticks[i]), 4, yy + 4);
    }

    var yBlow = yOf(D.BLOWOUT_BETA);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = c.soft;
    ctx.beginPath();
    ctx.moveTo(padL, yBlow);
    ctx.lineTo(padL + pw, yBlow);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = c.soft;
    ctx.fillText("β = 0.5", padL + 6, yBlow - 6);

    ctx.beginPath();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2;
    for (i = 0; i < pts.length; i++) {
      var px = xOf(pts[i].sUm);
      var py = yOf(pts[i].beta);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    var gx = xOf(m.sUm);
    var gy = yOf(Math.max(m.beta, bMin));
    ctx.fillStyle = c.ink;
    ctx.beginPath();
    ctx.arc(gx, gy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = c.base;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function drawSpiral(m, t) {
    var canvas = document.getElementById("spiral-canvas");
    if (!canvas || !canvas.getContext) return;
    var c = colors();
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth || 640;
    if (w < 20) return;
    var h = Math.max(220, Math.round(Math.min(w * 0.72, 360)));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.height = h + "px";
    canvas.setAttribute("aria-label", spiralLabel(m));
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var cx = w * 0.5;
    var cy = h * 0.52;
    var R = Math.min(w, h) * 0.38;
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(4, R * 0.045), 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = c.muted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    var turns = 5.5;
    var steps = 240;
    var i;
    ctx.beginPath();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 1.75;
    if (!m || m.q === 0) {
      ctx.fillStyle = c.ink;
      ctx.beginPath();
      ctx.arc(cx + R, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (m.blownOut) {
      for (i = 0; i <= steps; i++) {
        var u = i / steps;
        var ang = u * Math.PI * 0.85 - 0.4;
        var rad = R * (1 + u * 0.55);
        var x = cx + Math.cos(ang) * rad;
        var y = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      var g = (0.15 + 0.7 * t);
      var ga = g * Math.PI * 0.85 - 0.4;
      var gr = R * (1 + g * 0.55);
      ctx.fillStyle = c.ink;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ga) * gr, cy + Math.sin(ga) * gr, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      for (i = 0; i <= steps; i++) {
        var f = i / steps;
        var ang2 = -f * turns * Math.PI * 2;
        var rad2 = R * (1 - 0.78 * f);
        var x2 = cx + Math.cos(ang2) * rad2;
        var y2 = cy + Math.sin(ang2) * rad2;
        if (i === 0) ctx.moveTo(x2, y2);
        else ctx.lineTo(x2, y2);
      }
      ctx.stroke();
      var f2 = t;
      var ang3 = -f2 * turns * Math.PI * 2;
      var rad3 = R * (1 - 0.78 * f2);
      ctx.fillStyle = c.ink;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang3) * rad3, cy + Math.sin(ang3) * rad3, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = c.muted;
    ctx.font = "11px 'IBM Plex Mono', ui-monospace, monospace";
    ctx.fillText("star", cx + 8, cy - 8);
  }

  function render() {
    var m = D.model(state);
    if (!m) return;
    last = m;
    syncSlider("size-slider", D.logUnit(state.sUm, D.S_MIN_UM, D.S_MAX_UM), 0, 1000, D.logUnit(state.sUm, D.S_MIN_UM, D.S_MAX_UM), D.formatUm(state.sUm));
    syncSlider("rho-slider", D.linUnit(state.rho, D.RHO_MIN, D.RHO_MAX), 0, 1000, D.linUnit(state.rho, D.RHO_MIN, D.RHO_MAX), D.formatRho(state.rho));
    syncSlider("q-slider", D.linUnit(state.q, D.Q_MIN, D.Q_MAX), 0, 1000, D.linUnit(state.q, D.Q_MIN, D.Q_MAX), "Q_pr " + D.formatPlain(state.q));
    syncSlider("lum-slider", D.logUnit(state.lum, D.L_MIN, D.L_MAX), 0, 1000, D.logUnit(state.lum, D.L_MIN, D.L_MAX), D.formatPlain(state.lum) + " L☉");
    syncSlider("mass-slider", D.logUnit(state.mass, D.M_MIN, D.M_MAX), 0, 1000, D.logUnit(state.mass, D.M_MIN, D.M_MAX), D.formatPlain(state.mass) + " M☉");
    syncSlider("au-slider", D.logUnit(state.au, D.AU_MIN, D.AU_MAX), 0, 1000, D.logUnit(state.au, D.AU_MIN, D.AU_MAX), D.formatAu(state.au));
    syncNum("size-num", display(state.sUm));
    syncNum("rho-num", display(state.rho));
    syncNum("q-num", display(state.q));
    syncNum("lum-num", display(state.lum));
    syncNum("mass-num", display(state.mass));
    syncNum("au-num", display(state.au));
    setPressed("star-presets", "data-star", matchedStar());
    setPressed("dist-presets", "data-dist", matchedDist());

    var tier = D.formatUm(m.sUm) + " · " + D.formatPlain(m.rho) + " g/cm³ · Q_pr " + D.formatPlain(m.q);
    setText("d-tier", tier);
    setText("d-beta", D.formatBeta(m.beta));
    setText("d-range", "L/L☉ " + D.formatPlain(m.lum) + " · M/M☉ " + D.formatPlain(m.mass) + " · " + D.formatAu(m.au));
    setText("stat-blow", D.formatUm(m.blowoutUm));
    setText("stat-time", m.bound ? D.formatYears(m.prYears) : "Not bound");
    setText("stat-loss", m.loss == null ? "—" : D.formatLoss(m.loss));
    setText("stat-factor", D.formatFactor(D.sunPrFactor()) + " yr");
    setText("d-why", D.explain(m));
    var note = document.getElementById("spiral-note");
    if (note) note.textContent = spiralLabel(m);
    drawPlot(m);
    drawSpiral(m, phase);
  }

  function commit(next, errId, inputId, msg) {
    var m = D.model(next);
    if (!m) {
      showErr(errId, inputId, msg);
      return;
    }
    clearErr(errId, inputId);
    state = next;
    render();
  }

  function changed(key, value) {
    var next = {
      sUm: state.sUm,
      rho: state.rho,
      q: state.q,
      lum: state.lum,
      mass: state.mass,
      au: state.au
    };
    next[key] = value;
    return next;
  }

  function bindRange(sliderId, errId, numId, msg, read) {
    var el = document.getElementById(sliderId);
    if (!el) return;
    el.addEventListener("input", function () {
      commit(read(Number(el.value)), errId, numId, msg);
    });
  }

  bindRange("size-slider", "size-err", "size-num", "Radius from 0.01 to 1,000 µm.", function (u) {
    return changed("sUm", D.fromLogUnit(u, D.S_MIN_UM, D.S_MAX_UM));
  });
  bindRange("rho-slider", "rho-err", "rho-num", "Density from 0.1 to 10 g/cm³.", function (u) {
    return changed("rho", D.fromLinUnit(u, D.RHO_MIN, D.RHO_MAX));
  });
  bindRange("q-slider", "q-err", "q-num", "Q_pr from 0 to 2.", function (u) {
    return changed("q", D.fromLinUnit(u, D.Q_MIN, D.Q_MAX));
  });
  bindRange("lum-slider", "lum-err", "lum-num", "Luminosity from 0.0001 to 1,000,000 L☉.", function (u) {
    return changed("lum", D.fromLogUnit(u, D.L_MIN, D.L_MAX));
  });
  bindRange("mass-slider", "mass-err", "mass-num", "Mass from 0.01 to 150 M☉.", function (u) {
    return changed("mass", D.fromLogUnit(u, D.M_MIN, D.M_MAX));
  });
  bindRange("au-slider", "au-err", "au-num", "Distance from 0.1 to 100 AU.", function (u) {
    return changed("au", D.fromLogUnit(u, D.AU_MIN, D.AU_MAX));
  });

  function onNum(id, errId, key, msg) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("change", function () {
      var n = parseNum(el.value);
      if (!isFinite(n)) {
        showErr(errId, id, msg);
        return;
      }
      commit(changed(key, n), errId, id, msg);
    });
  }
  onNum("size-num", "size-err", "sUm", "Radius from 0.01 to 1,000 µm.");
  onNum("rho-num", "rho-err", "rho", "Density from 0.1 to 10 g/cm³.");
  onNum("q-num", "q-err", "q", "Q_pr from 0 to 2.");
  onNum("lum-num", "lum-err", "lum", "Luminosity from 0.0001 to 1,000,000 L☉.");
  onNum("mass-num", "mass-err", "mass", "Mass from 0.01 to 150 M☉.");
  onNum("au-num", "au-err", "au", "Distance from 0.1 to 100 AU.");

  var starButtons = document.querySelectorAll("#star-presets button");
  var si;
  for (si = 0; si < starButtons.length; si++) {
    starButtons[si].addEventListener("click", function (ev) {
      var id = ev.currentTarget.getAttribute("data-star");
      var star = D.starById(id);
      if (!star) return;
      var next = changed("lum", star.lum);
      next.mass = star.mass;
      commit(next, "lum-err", "lum-num", "Luminosity from 0.0001 to 1,000,000 L☉.");
      clearErr("mass-err", "mass-num");
    });
  }
  var distButtons = document.querySelectorAll("#dist-presets button");
  var di;
  for (di = 0; di < distButtons.length; di++) {
    distButtons[di].addEventListener("click", function (ev) {
      var id = ev.currentTarget.getAttribute("data-dist");
      var row = D.distanceById(id);
      if (!row) return;
      commit(changed("au", row.au), "au-err", "au-num", "Distance from 0.1 to 100 AU.");
    });
  }

  var plot = document.getElementById("beta-plot");
  if (plot) {
    plot.addEventListener("keydown", function (ev) {
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
      ev.preventDefault();
      var unit = D.logUnit(state.sUm, D.S_MIN_UM, D.S_MAX_UM);
      var step = ev.key === "ArrowRight" ? 10 : -10;
      commit(changed("sUm", D.fromLogUnit(unit + step, D.S_MIN_UM, D.S_MAX_UM)), "size-err", "size-num", "Radius from 0.01 to 1,000 µm.");
    });
  }

  var helpBtn = document.getElementById("dust-help");
  var helpDialog = document.getElementById("dust-help-dialog");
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

  var reduced = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  function tick(now) {
    if (!(reduced && reduced.matches)) phase = (now % 9000) / 9000;
    if (last) drawSpiral(last, phase);
    raf = window.requestAnimationFrame(tick);
  }
  if (!(reduced && reduced.matches)) raf = window.requestAnimationFrame(tick);

  window.addEventListener("resize", render);
  window.addEventListener("load", render);
  if (window.MutationObserver) {
    new MutationObserver(function () { render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-font"] });
  }
  window.requestAnimationFrame(render);
})();
