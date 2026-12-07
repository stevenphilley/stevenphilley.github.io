/*! Radiometric dating desk.
    Educational, not authoritative. Not a laboratory age.
    Every displayed number is computed from the constants below.
    Uncertainties printed in the sources are not folded in.
    λ is per year. t is in years. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.RadiometricDating = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var LN2 = Math.LN2;

  /* Steiger and Jäger 1977, the IUGS convention.
     They say the uranium constants are Jaffey et al. 1971, not rounded further.
     λ(238U) = 1.55125 × 10^−10 /yr. λ(235U) = 9.8485 × 10^−10 /yr.
     238U/235U = 137.88. */
  var LAMBDA_U238 = 1.55125e-10;
  var LAMBDA_U235 = 9.8485e-10;
  var U238_U235_STEIGER = 137.88;

  /* Jaffey et al. 1971 half-lives. Cited beside ln(2)/λ. Not substituted. */
  var JAFFEY_U238_YR = 4.4683e9;
  var JAFFEY_U235_YR = 7.0381e8;

  /* Renne et al. 2011, the revision that drops the liquid-scintillation constraint.
     λ_ε = (5.757 ± 0.016) × 10^−11 a^−1. λ_β = (4.9548 ± 0.0134) × 10^−10 a^−1.
     The total is the sum. A later table’s 5.531 × 10^−10 is not stored. */
  var LAMBDA_K_EC = 5.757e-11;
  var LAMBDA_K_BETA = 4.9548e-10;

  /* Villa, De Bièvre, Holden, and Renne 2015.
     λ_87 = (1.3972 ± 0.0045) × 10^−11 a^−1.
     Their half-life (49.61 ± 0.16) Ga is not substituted for ln(2)/λ. */
  var LAMBDA_RB87 = 1.3972e-11;
  var VILLA_RB_HALF_GA = 49.61;

  /* Lugmair and Marti 1978. λ(147Sm) = 6.54 × 10^−12 /yr.
     A round 106 Ga half-life is not stored. */
  var LAMBDA_SM147 = 6.54e-12;

  /* Godwin 1962, the Cambridge conference value, 5730 ± 40 yr.
     The Libby half-life he tells laboratories to keep using is 5568 yr.
     Stuiver and Polach 1977: conventional radiocarbon ages use 5568 yr,
     and they print a mean life of 8033 yr. 8033 is not substituted. */
  var HALF_C14_CAMBRIDGE_YR = 5730;
  var HALF_C14_LIBBY_YR = 5568;
  var STUIVER_MEAN_LIFE_YR = 8033;
  var GODWIN_FACTOR = 1.03;

  /* DDEP evaluation of 26Al, Mougeot 2022, keeping the Wu and Browne
     evaluated half-life 717 (24) × 10^3 a. The (24) is not folded in. */
  var HALF_AL26_YR = 717000;

  /* Connelly et al. 2012. Weighted mean of four CAIs, 4567.30 ± 0.16 Myr.
     They state a bulk solar 238U/235U of 137.786. The ±0.16 is not folded in.
     4567.30 Myr is 4,567,300,000 years exactly. */
  var CAI_AGE_YR = 4567300000;
  var CAI_AGE_UNC_MYR = 0.16;
  var U238_U235_SOLAR = 137.786;

  /* Patterson 1956. 4.55 ± 0.07 × 10^9 yr, with his constants.
     Not recomputed. 4.55 × 10^9 years is 4,550,000,000. */
  var PATTERSON_AGE_YR = 4550000000;
  var PATTERSON_UNC_GYR = 0.07;
  var PATTERSON_U_RATIO = 137.8;
  var PATTERSON_L235 = 9.72e-10;
  var PATTERSON_L238 = 1.537e-10;

  /* Barboni et al. 2017. Minimum lunar-magma-ocean model age 4.51 ± 0.01 Gy.
     4.51 × 10^9 years is 4,510,000,000. The ±0.01 is not folded in. */
  var BARBONI_AGE_YR = 4510000000;
  var BARBONI_UNC_GYR = 0.01;

  /* Teaching isochron. The ratios are round examples, not analyses.
     The initial 0.700 is not a measured 87Sr/86Sr. */
  var EXAMPLE_SR0 = 0.7;
  var EXAMPLE_MINERALS = [
    { id: "plag", name: "Example plagioclase", rbSr: 0.5 },
    { id: "ksp", name: "Example K-feldspar", rbSr: 3 },
    { id: "musc", name: "Example muscovite", rbSr: 12 },
    { id: "biot", name: "Example biotite", rbSr: 40 }
  ];

  var EXP_LIMIT = 700;

  function finite(x) {
    return typeof x === "number" && isFinite(x);
  }

  function lambdaK() {
    return LAMBDA_K_EC + LAMBDA_K_BETA;
  }

  function lambdaC14() {
    return LN2 / HALF_C14_CAMBRIDGE_YR;
  }

  function lambdaC14Libby() {
    return LN2 / HALF_C14_LIBBY_YR;
  }

  function lambdaAl26() {
    return LN2 / HALF_AL26_YR;
  }

  function systems() {
    return [
      {
        id: "u238",
        parent: "U-238",
        daughter: "Pb-206",
        pair: "U-238 → Pb-206",
        lambda: LAMBDA_U238,
        branched: false,
        short: false
      },
      {
        id: "u235",
        parent: "U-235",
        daughter: "Pb-207",
        pair: "U-235 → Pb-207",
        lambda: LAMBDA_U235,
        branched: false,
        short: false
      },
      {
        id: "k40",
        parent: "K-40",
        daughter: "Ar-40",
        pair: "K-40 → Ar-40",
        lambda: lambdaK(),
        branched: true,
        short: false
      },
      {
        id: "rb87",
        parent: "Rb-87",
        daughter: "Sr-87",
        pair: "Rb-87 → Sr-87",
        lambda: LAMBDA_RB87,
        branched: false,
        short: false
      },
      {
        id: "sm147",
        parent: "Sm-147",
        daughter: "Nd-143",
        pair: "Sm-147 → Nd-143",
        lambda: LAMBDA_SM147,
        branched: false,
        short: false
      },
      {
        id: "al26",
        parent: "Al-26",
        daughter: "Mg-26",
        pair: "Al-26 → Mg-26",
        lambda: lambdaAl26(),
        branched: false,
        short: true
      },
      {
        id: "c14",
        parent: "C-14",
        daughter: "N-14",
        pair: "C-14 → N-14",
        lambda: lambdaC14(),
        branched: false,
        short: true
      }
    ];
  }

  function systemById(id) {
    var list = systems();
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return list[0];
  }

  function halfLifeYears(system) {
    return LN2 / system.lambda;
  }

  function safeExp(x) {
    if (x > EXP_LIMIT) return Infinity;
    if (x < -EXP_LIMIT) return 0;
    return Math.exp(x);
  }

  /* Parent atoms now, divided by parent atoms at the start. */
  function fractionRemaining(system, tYears) {
    if (!finite(tYears) || tYears < 0) return NaN;
    return safeExp(-system.lambda * tYears);
  }

  /* Radiogenic daughter now, divided by parent now.
     Unbranched: e^{λt} − 1.
     K-40: only the electron-capture branch makes 40Ar,
     so D/P = (λ_ε / λ) (e^{λt} − 1), with λ = λ_ε + λ_β. */
  function dpRatio(system, tYears) {
    if (!finite(tYears) || tYears < 0) return NaN;
    var grown = safeExp(system.lambda * tYears);
    if (!isFinite(grown)) return Infinity;
    var factor = grown - 1;
    if (system.branched) return (LAMBDA_K_EC / system.lambda) * factor;
    return factor;
  }

  /* t = ln(1 + D/P) / λ for one daughter.
     K-40: t = ln(1 + (λ / λ_ε) (D/P)) / λ. */
  function ageFromDp(system, dp) {
    if (!finite(dp) || dp < 0) return NaN;
    if (system.branched) {
      var scaled = (system.lambda / LAMBDA_K_EC) * dp;
      if (scaled > 1e300) return Infinity;
      return Math.log(1 + scaled) / system.lambda;
    }
    return Math.log(1 + dp) / system.lambda;
  }

  /* The unbranched formula applied to a K-Ar ratio. Not an age. */
  function naiveAgeFromDp(system, dp) {
    if (!finite(dp) || dp < 0) return NaN;
    return Math.log(1 + dp) / system.lambda;
  }

  function halfLivesElapsed(system, tYears) {
    if (!finite(tYears) || tYears < 0) return NaN;
    return tYears / halfLifeYears(system);
  }

  /* Daughter atoms now, divided by parent atoms at the start.
     Unbranched, that is 1 − e^{−λt}.
     For K-40 the Ar share is (λ_ε / λ) (1 − e^{−λt})
     and the Ca share is (λ_β / λ) (1 − e^{−λt}). */
  function daughterOfOriginal(system, tYears) {
    var left = fractionRemaining(system, tYears);
    if (!finite(left)) return NaN;
    var decayed = 1 - left;
    if (!system.branched) return decayed;
    return (LAMBDA_K_EC / system.lambda) * decayed;
  }

  function calciumOfOriginal(tYears) {
    var sys = systemById("k40");
    var left = fractionRemaining(sys, tYears);
    if (!finite(left)) return NaN;
    return (LAMBDA_K_BETA / sys.lambda) * (1 - left);
  }

  function branchToArgon() {
    return LAMBDA_K_EC / lambdaK();
  }

  /* (207Pb/206Pb)* = (235U/238U) (e^{λ235 t} − 1) / (e^{λ238 t} − 1).
     235/238 is 1 over the 238/235 ratio. No uranium concentration enters. */
  function radiogenic207206(tYears, u238OverU235) {
    if (!finite(tYears) || tYears < 0) return NaN;
    if (!finite(u238OverU235) || u238OverU235 <= 0) return NaN;
    var num = safeExp(LAMBDA_U235 * tYears);
    var den = safeExp(LAMBDA_U238 * tYears);
    if (!isFinite(num) || !isFinite(den)) return NaN;
    if (tYears === 0) return (LAMBDA_U235 / LAMBDA_U238) / u238OverU235;
    return ((num - 1) / (den - 1)) / u238OverU235;
  }

  function ageFromRadiogenic(ratio, u238OverU235) {
    if (!finite(ratio) || ratio <= 0) return NaN;
    if (!finite(u238OverU235) || u238OverU235 <= 0) return NaN;
    var lo = 0;
    var hi = 1e11;
    var fHi = radiogenic207206(hi, u238OverU235);
    if (!finite(fHi) || ratio > fHi) return NaN;
    var i;
    for (i = 0; i < 80; i++) {
      var mid = (lo + hi) / 2;
      var f = radiogenic207206(mid, u238OverU235);
      if (f < ratio) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function isochronSlope(tYears) {
    if (!finite(tYears) || tYears < 0) return NaN;
    var grown = safeExp(LAMBDA_RB87 * tYears);
    if (!isFinite(grown)) return Infinity;
    return grown - 1;
  }

  function ageFromSlope(slope) {
    if (!finite(slope) || slope < 0) return NaN;
    return Math.log(1 + slope) / LAMBDA_RB87;
  }

  function mineralSr(rbSr, tYears) {
    return EXAMPLE_SR0 + rbSr * isochronSlope(tYears);
  }

  function alRemaining(myr) {
    if (!finite(myr) || myr < 0) return NaN;
    return safeExp(-lambdaAl26() * myr * 1e6);
  }

  function libbyAgeYears(cambridgeYears) {
    if (!finite(cambridgeYears)) return NaN;
    return cambridgeYears * (HALF_C14_LIBBY_YR / HALF_C14_CAMBRIDGE_YR);
  }

  function godwinFactorComputed() {
    return HALF_C14_CAMBRIDGE_YR / HALF_C14_LIBBY_YR;
  }

  function libbyMeanLifeYears() {
    return HALF_C14_LIBBY_YR / LN2;
  }

  function centralGapYears(a, b) {
    return a - b;
  }

  function sciParts(x) {
    if (!finite(x) || x === 0) return null;
    var ax = Math.abs(x);
    var exp = Math.floor(Math.log(ax) / Math.LN10);
    var coeff = ax / Math.pow(10, exp);
    if (coeff >= 10 - 1e-9) {
      coeff /= 10;
      exp += 1;
    }
    if (coeff < 1) {
      coeff *= 10;
      exp -= 1;
    }
    return { sign: x < 0 ? "−" : "", coeff: coeff, exp: exp };
  }

  function formatSci(x, digits) {
    var p = sciParts(x);
    if (!p) return "—";
    var exp = p.exp < 0 ? "−" + String(-p.exp) : String(p.exp);
    return p.sign + p.coeff.toFixed(digits) + " × 10^" + exp;
  }

  function formatFixed(x, digits) {
    if (!finite(x)) return "—";
    return x.toFixed(digits);
  }

  function formatYears(t) {
    if (!finite(t)) return "—";
    var ax = Math.abs(t);
    if (ax >= 1e9) return formatFixed(t / 1e9, 6) + " Gyr";
    if (ax >= 1e6) return formatFixed(t / 1e6, 4) + " Myr";
    if (ax >= 1000) return formatFixed(t / 1000, 4) + " kyr";
    return formatFixed(t, 2) + " yr";
  }

  function formatRatio(x) {
    if (!finite(x)) return "—";
    if (x === 0) return "0";
    var ax = Math.abs(x);
    if (ax >= 1000 || ax < 0.0001) return formatSci(x, 6);
    return formatFixed(x, 6);
  }

  function formatFraction(x) {
    if (!finite(x) || x < 0) return "—";
    if (x === 0) return "0";
    if (x < 0.0001) return formatSci(x, 6);
    return formatFixed(x, 6);
  }

  function formatHalfLives(n) {
    if (!finite(n)) return "—";
    var ax = Math.abs(n);
    if (ax >= 1000 || (ax !== 0 && ax < 0.0001)) return formatSci(n, 6);
    return formatFixed(n, 6);
  }

  function formatLambda(x) {
    return formatSci(x, 6) + " /yr";
  }

  function parseNumber(text) {
    if (typeof text !== "string") return NaN;
    var s = text.replace(/−/g, "-").replace(/,/g, "").replace(/\s+/g, "");
    if (!s) return NaN;
    var n = Number(s);
    return finite(n) ? n : NaN;
  }

  function timeUnitYears(unit) {
    if (unit === "gyr") return 1e9;
    if (unit === "myr") return 1e6;
    if (unit === "kyr") return 1e3;
    return 1;
  }

  function preferredUnit(system) {
    if (system.id === "c14") return "yr";
    if (halfLifeYears(system) >= 1e9) return "gyr";
    return "myr";
  }

  function maxFiniteYears(system) {
    return (EXP_LIMIT * 0.9) / system.lambda;
  }

  function timeError(tYears, system) {
    if (!finite(tYears)) return "Enter a number of years.";
    if (tYears < 0) return "Time cannot be negative.";
    if (tYears > maxFiniteYears(system)) return "That time overflows the exponential for this λ.";
    return "";
  }

  function ratioError(dp) {
    if (!finite(dp)) return "Enter a daughter/parent ratio.";
    if (dp < 0) return "A ratio cannot be negative.";
    return "";
  }

  function curveSamples(system, tMax, n) {
    var count = n || 120;
    var out = [];
    var i;
    for (i = 0; i <= count; i++) {
      var t = (tMax * i) / count;
      out.push({
        t: t,
        parent: fractionRemaining(system, t),
        daughter: daughterOfOriginal(system, t),
        calcium: system.branched ? calciumOfOriginal(t) : null
      });
    }
    return out;
  }

  function plotSpanYears(system, tYears) {
    var half = halfLifeYears(system);
    var cap = Math.min(maxFiniteYears(system) * 0.5, 8 * half);
    var want = Math.max(2 * half, tYears * 1.15);
    if (want > cap && tYears > cap) return { max: cap, markerOff: true };
    return { max: Math.min(want, Math.max(cap, tYears * 1.05)), markerOff: false };
  }

  var DISCLAIMER = "Educational, not authoritative. Not a laboratory age.";

  return {
    LN2: LN2,
    LAMBDA_U238: LAMBDA_U238,
    LAMBDA_U235: LAMBDA_U235,
    U238_U235_STEIGER: U238_U235_STEIGER,
    JAFFEY_U238_YR: JAFFEY_U238_YR,
    JAFFEY_U235_YR: JAFFEY_U235_YR,
    LAMBDA_K_EC: LAMBDA_K_EC,
    LAMBDA_K_BETA: LAMBDA_K_BETA,
    LAMBDA_RB87: LAMBDA_RB87,
    VILLA_RB_HALF_GA: VILLA_RB_HALF_GA,
    LAMBDA_SM147: LAMBDA_SM147,
    HALF_C14_CAMBRIDGE_YR: HALF_C14_CAMBRIDGE_YR,
    HALF_C14_LIBBY_YR: HALF_C14_LIBBY_YR,
    STUIVER_MEAN_LIFE_YR: STUIVER_MEAN_LIFE_YR,
    GODWIN_FACTOR: GODWIN_FACTOR,
    HALF_AL26_YR: HALF_AL26_YR,
    CAI_AGE_YR: CAI_AGE_YR,
    CAI_AGE_UNC_MYR: CAI_AGE_UNC_MYR,
    U238_U235_SOLAR: U238_U235_SOLAR,
    PATTERSON_AGE_YR: PATTERSON_AGE_YR,
    PATTERSON_UNC_GYR: PATTERSON_UNC_GYR,
    PATTERSON_U_RATIO: PATTERSON_U_RATIO,
    PATTERSON_L235: PATTERSON_L235,
    PATTERSON_L238: PATTERSON_L238,
    BARBONI_AGE_YR: BARBONI_AGE_YR,
    BARBONI_UNC_GYR: BARBONI_UNC_GYR,
    EXAMPLE_SR0: EXAMPLE_SR0,
    EXAMPLE_MINERALS: EXAMPLE_MINERALS,
    DISCLAIMER: DISCLAIMER,
    finite: finite,
    lambdaK: lambdaK,
    lambdaC14: lambdaC14,
    lambdaC14Libby: lambdaC14Libby,
    lambdaAl26: lambdaAl26,
    systems: systems,
    systemById: systemById,
    halfLifeYears: halfLifeYears,
    fractionRemaining: fractionRemaining,
    dpRatio: dpRatio,
    ageFromDp: ageFromDp,
    naiveAgeFromDp: naiveAgeFromDp,
    halfLivesElapsed: halfLivesElapsed,
    daughterOfOriginal: daughterOfOriginal,
    calciumOfOriginal: calciumOfOriginal,
    branchToArgon: branchToArgon,
    radiogenic207206: radiogenic207206,
    ageFromRadiogenic: ageFromRadiogenic,
    isochronSlope: isochronSlope,
    ageFromSlope: ageFromSlope,
    mineralSr: mineralSr,
    alRemaining: alRemaining,
    libbyAgeYears: libbyAgeYears,
    godwinFactorComputed: godwinFactorComputed,
    libbyMeanLifeYears: libbyMeanLifeYears,
    centralGapYears: centralGapYears,
    formatSci: formatSci,
    formatFixed: formatFixed,
    formatYears: formatYears,
    formatRatio: formatRatio,
    formatFraction: formatFraction,
    formatHalfLives: formatHalfLives,
    formatLambda: formatLambda,
    parseNumber: parseNumber,
    timeUnitYears: timeUnitYears,
    preferredUnit: preferredUnit,
    maxFiniteYears: maxFiniteYears,
    timeError: timeError,
    ratioError: ratioError,
    curveSamples: curveSamples,
    plotSpanYears: plotSpanYears
  };
});
