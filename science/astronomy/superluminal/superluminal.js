/*! Superluminal motion and relativistic beaming.
    Educational approximation, not a jet model.
    β = v/c, with 0 ≤ β < 1. θ is the angle from the line of sight, 0 to 90°.
    Γ = 1 / √(1 − β²).
    Apparent transverse speed: β_app = β sin θ / (1 − β cos θ).
    That speed is largest when cos θ = β, and the maximum is β Γ.
    Doppler factor of the approaching side: δ = 1 / (Γ (1 − β cos θ)).
    The receding side uses +β cos θ in that denominator.
    α is the positive index in S_ν ∝ ν^{−α}.
    Urry and Padovani 1995, Appendix B: a continuous jet scales as δ^{2+α}
    and a discrete blob as δ^{3+α}. The same powers written with a negative
    spectral index are 2−α and 3−α. This page keeps α positive.
    The continuous-jet counterjet ratio is
    R = [(1 + β cos θ) / (1 − β cos θ)]^{2+α}.
    Nothing in the jet travels faster than light. β_app can. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.Superluminal = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var DEG = Math.PI / 180;
  var BETA_U_MAX = 6;
  var SLIDER_STEPS = 1000;
  var THETA_MIN = 0;
  var THETA_MAX = 90;
  var ALPHA_MIN = -2;
  var ALPHA_MAX = 3;
  var ALPHA_SLIDER_MIN = 0;
  var ALPHA_SLIDER_MAX = 1.5;
  /* Urry & Padovani 1995 assume α_r = 0.7 when shifting an FR I
     luminosity function to 408 MHz. Opening value, not a fit. */
  var DEFAULT_ALPHA = 0.7;

  /* Biretta, Sparks, and Macchetto 1999, ApJ 520, 621.
     HST-1 East emits new features moving at 6c.
     The button assumes the angle that maximizes β_app, so β_app = β Γ = 6.
     Their γ ≥ 6 and "within 19°" are the allowed region. They are not this pair. */
  var M87_APP = 6;

  /* Whitney et al. 1971, Science 173, 225.
     "an apparent speed about ten times that of light."
     The button uses 10. It does not re-reduce the visibilities.
     Same optimum-angle assumption. */
  var WHITNEY_APP = 10;

  var CHECK_BETA = 0.99;
  var CHECK_THETA = 8.1;

  function finite(x) {
    return typeof x === "number" && isFinite(x);
  }

  function clamp(x, lo, hi) {
    if (x < lo) return lo;
    if (x > hi) return hi;
    return x;
  }

  function sciParts(x) {
    if (!finite(x) || x === 0) return null;
    var ax = Math.abs(x);
    var exp = Math.floor(Math.log(ax) / Math.LN10);
    var coeff = ax / Math.pow(10, exp);
    if (coeff >= 10 - 1e-12) {
      coeff /= 10;
      exp += 1;
    }
    if (coeff < 1) {
      coeff *= 10;
      exp -= 1;
    }
    return { sign: x < 0 ? "-" : "", coeff: coeff, exp: exp };
  }

  function formatSci(x, digits) {
    var p = sciParts(x);
    if (!p) return "—";
    return p.sign + p.coeff.toFixed(digits) + " × 10^" + p.exp;
  }

  function formatPlain(x) {
    if (!finite(x)) return "—";
    var ax = Math.abs(x);
    if (ax !== 0 && (ax < 1e-4 || ax >= 1e6)) return formatSci(x, 6);
    var s = ax >= 1000 ? x.toFixed(4) : x.toFixed(6);
    return s;
  }

  function formatField(x) {
    if (!finite(x)) return "";
    var s = Math.abs(x) >= 1e6 || (x !== 0 && Math.abs(x) < 1e-6) ? x.toExponential(10) : x.toPrecision(12);
    if (/e/i.test(s)) {
      var m = /^([+-]?\d(?:\.\d+)?)[eE]([+-]?\d+)$/.exec(s);
      if (!m) return s;
      var exp = Number(m[2]);
      var coeff = m[1];
      if (exp >= 0 && exp <= 12) {
        var parts = coeff.split(".");
        var digits = (parts[1] || "");
        var whole = parts[0].replace("+", "");
        var sign = x < 0 ? "-" : "";
        var all = (whole + digits).replace("-", "");
        if (exp >= digits.length) s = sign + all + new Array(exp - digits.length + 1).join("0");
        else s = sign + all.slice(0, all.length - digits.length + exp) + "." + all.slice(all.length - digits.length + exp);
      }
    }
    if (s.indexOf(".") >= 0) s = s.replace(/0+$/, "").replace(/\.$/, "");
    return s;
  }

  function formatAngle(deg) {
    if (!finite(deg)) return "—";
    return formatPlain(deg) + "°";
  }

  function formatBeta(beta) {
    if (!finite(beta)) return "—";
    return formatPlain(beta);
  }

  function formatSpeed(betaApp) {
    if (!finite(betaApp)) return "—";
    return formatPlain(betaApp) + " c";
  }

  function formatBoost(x) {
    if (!finite(x) || x < 0) return "—";
    if (x === 0) return "0";
    if (x >= 10000 || x < 0.0001) return formatSci(x, 6);
    return x.toFixed(4);
  }

  function formatAlpha(a) {
    if (!finite(a)) return "—";
    var s = formatField(a);
    return s === "" ? "—" : s;
  }

  function gamma(beta) {
    if (!finite(beta) || beta < 0 || beta >= 1) return NaN;
    return 1 / Math.sqrt(1 - beta * beta);
  }

  function betaFromGamma(g) {
    if (!finite(g) || g < 1) return NaN;
    if (g === 1) return 0;
    var b2 = 1 - 1 / (g * g);
    if (b2 < 0) b2 = 0;
    return Math.sqrt(b2);
  }

  function thetaMaxRad(beta) {
    if (!finite(beta) || beta < 0 || beta > 1) return NaN;
    return Math.acos(clamp(beta, 0, 1));
  }

  function betaApp(beta, thetaRad) {
    if (!finite(beta) || !finite(thetaRad) || beta < 0 || beta >= 1) return NaN;
    var den = 1 - beta * Math.cos(thetaRad);
    if (!(den > 0)) return NaN;
    return beta * Math.sin(thetaRad) / den;
  }

  function doppler(beta, thetaRad) {
    var g = gamma(beta);
    if (!finite(g) || !finite(thetaRad)) return NaN;
    var den = g * (1 - beta * Math.cos(thetaRad));
    if (!(den > 0)) return NaN;
    return 1 / den;
  }

  function dopplerReceding(beta, thetaRad) {
    var g = gamma(beta);
    if (!finite(g) || !finite(thetaRad)) return NaN;
    var den = g * (1 + beta * Math.cos(thetaRad));
    if (!(den > 0)) return NaN;
    return 1 / den;
  }

  function betaForApparent(app) {
    if (!finite(app) || app < 0) return NaN;
    return app / Math.sqrt(1 + app * app);
  }

  function thetaForApparentDeg(app) {
    var b = betaForApparent(app);
    if (!finite(b)) return NaN;
    return thetaMaxRad(b) / DEG;
  }

  /* Largest angle that can still produce this β_app, in the limit β → 1.
     cot(θ/2) = β_app, so θ = 2 arctan(1/β_app). */
  function thetaLimitDeg(app) {
    if (!finite(app) || !(app > 0)) return NaN;
    return 2 * Math.atan(1 / app) / DEG;
  }

  function model(input) {
    if (!input) return null;
    var beta = input.beta;
    var thetaDeg = input.thetaDeg;
    var alpha = input.alpha;
    if (!finite(beta) || !finite(thetaDeg) || !finite(alpha)) return null;
    if (beta < 0 || beta >= 1) return null;
    if (thetaDeg < THETA_MIN || thetaDeg > THETA_MAX) return null;
    if (alpha < ALPHA_MIN || alpha > ALPHA_MAX) return null;
    var thetaRad = thetaDeg * DEG;
    var g = gamma(beta);
    var app = betaApp(beta, thetaRad);
    var tmax = thetaMaxRad(beta);
    var appMax = beta * g;
    var delta = doppler(beta, thetaRad);
    var deltaRec = dopplerReceding(beta, thetaRad);
    var cosT = Math.cos(thetaRad);
    var ratioBase = (1 + beta * cosT) / (1 - beta * cosT);
    var jetExp = 2 + alpha;
    var blobExp = 3 + alpha;
    var boostJet = Math.pow(delta, jetExp);
    var boostBlob = Math.pow(delta, blobExp);
    var ratio = Math.pow(ratioBase, jetExp);
    if (!finite(g) || !finite(app) || !finite(delta) || !finite(boostJet) || !finite(boostBlob) || !finite(ratio)) return null;
    return {
      beta: beta,
      thetaDeg: thetaDeg,
      thetaRad: thetaRad,
      alpha: alpha,
      gamma: g,
      betaApp: app,
      thetaMaxDeg: tmax / DEG,
      betaAppMax: appMax,
      delta: delta,
      deltaRec: deltaRec,
      jetExp: jetExp,
      blobExp: blobExp,
      boostJet: boostJet,
      boostBlob: boostBlob,
      ratio: ratio
    };
  }

  function curve(beta, alpha, n) {
    var count = n || 181;
    var rows = [];
    var i;
    for (i = 0; i < count; i++) {
      var deg = THETA_MIN + (THETA_MAX - THETA_MIN) * i / (count - 1);
      var row = model({ beta: beta, thetaDeg: deg, alpha: alpha });
      if (row) rows.push({ thetaDeg: deg, betaApp: row.betaApp });
    }
    return rows;
  }

  function betaToU(beta) {
    if (!finite(beta) || beta <= 0) return 0;
    if (beta >= 1) return BETA_U_MAX;
    var u = -Math.log(1 - beta) / Math.LN10;
    return clamp(u, 0, BETA_U_MAX);
  }

  function uToBeta(u) {
    if (!finite(u) || u <= 0) return 0;
    if (u >= BETA_U_MAX) u = BETA_U_MAX;
    return 1 - Math.pow(10, -u);
  }

  function sliderT(value, lo, hi) {
    if (!(hi > lo)) return 0;
    return clamp((value - lo) / (hi - lo), 0, 1);
  }

  function parseNumber(raw) {
    if (raw == null) return NaN;
    var s = String(raw).trim().replace(/,/g, "");
    if (!s) return NaN;
    var n = Number(s);
    return finite(n) ? n : NaN;
  }

  var PRESETS = [
    {
      id: "check",
      name: "Arithmetic check",
      tier: "Arithmetic · not a jet",
      beta: CHECK_BETA,
      thetaDeg: CHECK_THETA,
      assumed: false
    },
    {
      id: "m87-hst1",
      name: "M87 HST-1",
      tier: "Cited speed · assumed angle",
      beta: betaForApparent(M87_APP),
      thetaDeg: thetaForApparentDeg(M87_APP),
      assumed: true
    },
    {
      id: "3c279-1971",
      name: "3C 279, 1971",
      tier: "Cited speed · assumed angle",
      beta: betaForApparent(WHITNEY_APP),
      thetaDeg: thetaForApparentDeg(WHITNEY_APP),
      assumed: true
    }
  ];

  function presetById(id) {
    var i;
    for (i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].id === id) return PRESETS[i];
    }
    return null;
  }

  function disclaimer() {
    return "Educational approximation. Not a jet model.";
  }

  function caseNote(id) {
    if (id === "m87-hst1") {
      return "Biretta, Sparks, and Macchetto 1999 print new features from HST-1 East moving at 6c. The fastest speeds, they write, require a Lorentz factor γ ≥ 6 and a jet orientation within 19° of the line of sight. 19° is their rounding of the β → 1 limit, 2 arctan(1/6), which is " + formatAngle(thetaLimitDeg(M87_APP)) + ". γ ≥ 6 is their inequality. The minimum Γ for an apparent speed of exactly 6 is √(1 + 6²) = √37, which prints " + formatPlain(Math.sqrt(37)) + ". This button assumes the pattern sits at the angle that maximizes β_app, so cos θ = β and β_app = β Γ = 6. That angle is not a measured angle. 6c is their printed speed. It is not recomputed from a proper motion.";
    }
    if (id === "3c279-1971") {
      return "Whitney et al. 1971 print an apparent speed about ten times that of light for 3C 279. The button uses 10. It does not re-reduce the visibilities, and it does not turn “about” into extra digits. The angle is the same assumption as the M87 button: cos θ = β, so β_app = β Γ = 10. Cohen et al. 1971 also report super-light expansion in 3C 279 and 3C 273. Their Table 3 uses H = 75 km s^−1 Mpc^−1 and q0 = +1. This page does not recompute that distance, and it does not load a speed from that table. Unwin et al. 1989 print about 2.2c for a later epoch at H0 = 100. That later speed is not substituted.";
    }
    if (id === "check") {
      return "β = 0.99 and θ = 8.1° are an arithmetic check. They are not a jet. The angle that maximizes β_app is arccos(0.99), which prints " + formatAngle(thetaMaxRad(CHECK_BETA) / DEG) + ". 8.1° is that angle rounded to a tenth of a degree. It is not substituted for the exact arccos.";
    }
    return "The fields are typed. A cited button is not in force.";
  }

  function explain(m, id) {
    if (!m) return "The readout waits on a speed below the speed of light, an angle from 0 to 90 degrees, and a spectral index.";
    var parts = [];
    parts.push("β_app = β sin θ / (1 − β cos θ).");
    parts.push("β is " + formatBeta(m.beta) + ".");
    parts.push("θ is " + formatAngle(m.thetaDeg) + ".");
    parts.push("Γ = 1 / √(1 − β²) = " + formatPlain(m.gamma) + ".");
    parts.push("The apparent transverse speed is " + formatSpeed(m.betaApp) + ".");
    parts.push("The angle that maximizes it is cos θ = β, which is " + formatAngle(m.thetaMaxDeg) + ".");
    parts.push("The maximum is β Γ = " + formatSpeed(m.betaAppMax) + ".");
    parts.push("The approaching Doppler factor is δ = 1 / (Γ (1 − β cos θ)) = " + formatPlain(m.delta) + ".");
    parts.push("The receding side, with the sign of cos θ flipped, is " + formatPlain(m.deltaRec) + ".");
    parts.push("α is " + formatAlpha(m.alpha) + ", defined by S_ν ∝ ν^(−α).");
    parts.push("A continuous jet is boosted by δ^(" + formatAlpha(m.jetExp) + ") = " + formatBoost(m.boostJet) + ".");
    parts.push("A discrete blob is boosted by δ^(" + formatAlpha(m.blobExp) + ") = " + formatBoost(m.boostBlob) + ".");
    parts.push("The continuous-jet counterjet ratio is R = [(1 + β cos θ) / (1 − β cos θ)]^(" + formatAlpha(m.jetExp) + ") = " + formatBoost(m.ratio) + ".");
    parts.push(caseNote(id));
    parts.push("Lister et al. 2019, in the MOJAVE survey, print very few measured apparent speeds above 30c, and they write that the survey has not measured any instantaneous speed above 50c. They take the parent Lorentz-factor distribution up to Γ_max = 50. A single typical β_app is not printed. It is not a button.");
    parts.push("Nothing in the jet travels faster than light. The pattern on the sky can. The second flash has less distance to cover, so the arrival interval is shorter than the emission interval. The sideways step divided by that shortened interval is β_app.");
    parts.push(disclaimer());
    return parts.join(" ");
  }

  function scene(state) {
    var m = model(state);
    var id = state && state.id ? state.id : "";
    var preset = presetById(id);
    var name = preset ? preset.name : "Typed";
    var tier = preset ? preset.tier : "Typed";
    if (!m) {
      return {
        ok: false,
        id: id,
        name: name,
        tier: tier,
        why: explain(null, id),
        aria: "The diagram waits on a valid speed, angle, and spectral index. Educational approximation, not a jet model."
      };
    }
    return {
      ok: true,
      id: id,
      name: name,
      tier: tier,
      beta: m.beta,
      thetaDeg: m.thetaDeg,
      alpha: m.alpha,
      gamma: m.gamma,
      betaApp: m.betaApp,
      thetaMaxDeg: m.thetaMaxDeg,
      betaAppMax: m.betaAppMax,
      delta: m.delta,
      deltaRec: m.deltaRec,
      jetExp: m.jetExp,
      blobExp: m.blobExp,
      boostJet: m.boostJet,
      boostBlob: m.boostBlob,
      ratio: m.ratio,
      betaField: formatField(m.beta),
      thetaField: formatField(m.thetaDeg),
      alphaField: formatField(m.alpha),
      gammaField: formatField(m.gamma),
      betaText: formatBeta(m.beta),
      thetaText: formatAngle(m.thetaDeg),
      alphaText: formatAlpha(m.alpha),
      gammaText: formatPlain(m.gamma),
      betaAppText: formatSpeed(m.betaApp),
      thetaMaxText: formatAngle(m.thetaMaxDeg),
      betaAppMaxText: formatSpeed(m.betaAppMax),
      deltaText: formatPlain(m.delta),
      deltaRecText: formatPlain(m.deltaRec),
      jetExpText: formatAlpha(m.jetExp),
      blobExpText: formatAlpha(m.blobExp),
      boostJetText: formatBoost(m.boostJet),
      boostBlobText: formatBoost(m.boostBlob),
      ratioText: formatBoost(m.ratio),
      why: explain(m, id),
      aria: name + ". β " + formatBeta(m.beta) + ", θ " + formatAngle(m.thetaDeg) + ". Apparent speed " + formatSpeed(m.betaApp) + ". Maximum " + formatSpeed(m.betaAppMax) + " at " + formatAngle(m.thetaMaxDeg) + ". Doppler factor " + formatPlain(m.delta) + ". Educational approximation, not a jet model."
    };
  }

  function opening() {
    var p = presetById("m87-hst1");
    return scene({ id: p.id, beta: p.beta, thetaDeg: p.thetaDeg, alpha: DEFAULT_ALPHA });
  }

  function checkScene() {
    var p = presetById("check");
    return scene({ id: p.id, beta: p.beta, thetaDeg: p.thetaDeg, alpha: DEFAULT_ALPHA });
  }

  return {
    DEG: DEG,
    BETA_U_MAX: BETA_U_MAX,
    SLIDER_STEPS: SLIDER_STEPS,
    THETA_MIN: THETA_MIN,
    THETA_MAX: THETA_MAX,
    ALPHA_MIN: ALPHA_MIN,
    ALPHA_MAX: ALPHA_MAX,
    ALPHA_SLIDER_MIN: ALPHA_SLIDER_MIN,
    ALPHA_SLIDER_MAX: ALPHA_SLIDER_MAX,
    DEFAULT_ALPHA: DEFAULT_ALPHA,
    M87_APP: M87_APP,
    WHITNEY_APP: WHITNEY_APP,
    CHECK_BETA: CHECK_BETA,
    CHECK_THETA: CHECK_THETA,
    PRESETS: PRESETS,
    finite: finite,
    clamp: clamp,
    formatSci: formatSci,
    formatPlain: formatPlain,
    formatField: formatField,
    formatAngle: formatAngle,
    formatBeta: formatBeta,
    formatSpeed: formatSpeed,
    formatBoost: formatBoost,
    formatAlpha: formatAlpha,
    gamma: gamma,
    betaFromGamma: betaFromGamma,
    thetaMaxRad: thetaMaxRad,
    betaApp: betaApp,
    doppler: doppler,
    dopplerReceding: dopplerReceding,
    betaForApparent: betaForApparent,
    thetaForApparentDeg: thetaForApparentDeg,
    thetaLimitDeg: thetaLimitDeg,
    model: model,
    curve: curve,
    betaToU: betaToU,
    uToBeta: uToBeta,
    sliderT: sliderT,
    parseNumber: parseNumber,
    presetById: presetById,
    disclaimer: disclaimer,
    explain: explain,
    scene: scene,
    opening: opening,
    checkScene: checkScene
  };
});
