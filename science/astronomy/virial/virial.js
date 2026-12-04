/*! Virial mass. Educational approximation, not a mass model.
    M = k σ² R / G.
    σ is a one-dimensional line-of-sight rms dispersion.
    Isotropic motions: the mean-square speed is 3σ², so K = (3/2) M σ².
    k = 3 takes |W| = G M² / R, a structural factor of order unity.
    k = 5 is a uniform sphere, W = −(3/5) G M² / R, and R is that sphere's
    outer radius. 2K + W = 0 then gives M = 5 σ² R / G.
    The prefactor is model dependent. A half-light radius is not that
    outer radius, and a central dispersion is not a global one.
    G is the NIST 2022 CODATA central value, 6.67430 × 10^−11.
    Kilograms divide by that G. Solar masses use the IAU 2015 nominal
    GM☉, so M/M☉ = k σ² R / GM☉ and G cancels.
    A solar mass in kilograms is GM☉ / G.
    Presets load cited central values. Published masses that used a
    different estimator are not substituted. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.Virial = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* NIST 2022 CODATA. Standard uncertainty 0.00015 × 10^−11.
     https://physics.nist.gov/cgi-bin/cuu/Value?bg */
  var G = 6.67430e-11;

  /* IAU 2015 Resolution B3, nominal solar mass parameter. Exact as printed. */
  var GM_SUN = 1.3271244e20;

  /* NIST CODATA, exact. */
  var C_M_S = 299792458;

  /* Julian year: 365.25 × 86400 = 31557600. The light-year on this page
     is c times that year. It is not a 1937 metre. */
  var JULIAN_YEAR_S = 365.25 * 86400;
  var LY_M = C_M_S * JULIAN_YEAR_S;

  /* IAU 2012 Resolution B2. The astronomical unit is exactly this many metres. */
  var AU_M = 149597870700;

  /* IAU 2015 Resolution B2, footnote 4: 1 pc = (648000/π) au exactly. */
  var PC_M = (648000 / Math.PI) * AU_M;
  var KPC_M = 1000 * PC_M;
  var MPC_M = 1e6 * PC_M;

  var MSUN_KG = GM_SUN / G;

  /* NASA Sun Fact Sheet absolute visual magnitude. The magnitude desk uses it. */
  var SUN_MV = 4.83;

  var K_ISOTROPIC = 3;
  var K_UNIFORM = 5;
  var K_MIN = 0.1;
  var K_MAX = 20;
  var SIGMA_MIN = 1;
  var SIGMA_MAX = 3000;
  var KPC_MIN = 0.001;
  var KPC_MAX = 5000;
  var SLIDER_STEPS = 1000;

  /* Zwicky 1937, ApJ 86, 217. Mean square line-of-sight velocity,
     approximately 5 × 10^15 cm² s^−2. Radius of the order of 2 × 10^6
     light-years. About one thousand nebulae, each about 8.5 × 10^7 suns. */
  var ZWICKY_VS2_CM2 = 5e15;
  var ZWICKY_SIGMA_KMS = Math.sqrt(ZWICKY_VS2_CM2) / 1e5;
  var ZWICKY_RADIUS_LY = 2e6;
  var ZWICKY_RADIUS_M = ZWICKY_RADIUS_LY * LY_M;
  var ZWICKY_N_NEBULAE = 1000;
  var ZWICKY_L_PER = 8.5e7;
  var ZWICKY_L = ZWICKY_N_NEBULAE * ZWICKY_L_PER;

  /* Courteau & van den Bergh 1999, AJ 118, 337.
     Radial velocity dispersion 61 ± 8 km/s. They use r_h ≈ 350 kpc
     after assuming M31 holds about 60% of the mass. The 450 kpc
     number-weighted figure is the upper limit they do not use. */
  var LG_SIGMA_KMS = 61;
  var LG_RADIUS_KPC = 350;
  var LG_RADIUS_M = LG_RADIUS_KPC * KPC_M;

  /* Harris 1996 (2010 edition). NGC 5139, ω Centauri.
     Central velocity dispersion 16.8 km/s. Half-light radius 5.00 arcmin.
     Distance 5.2 kpc. Absolute visual magnitude M_V,t = −10.26. */
  var OMEGA_SIGMA_KMS = 16.8;
  var OMEGA_DIST_KPC = 5.2;
  var OMEGA_RH_ARCMIN = 5.00;
  var OMEGA_MV = -10.26;
  var OMEGA_RH_KPC = OMEGA_DIST_KPC * (OMEGA_RH_ARCMIN * Math.PI / (180 * 60));
  var OMEGA_RADIUS_M = OMEGA_RH_KPC * KPC_M;
  var OMEGA_L = Math.pow(10, (SUN_MV - OMEGA_MV) / 2.5);

  /* Colless & Dunn 1996, ApJ 458, 435. Cited in the prose. Not a preset:
     the harmonic radius that entered their virial mass is not loaded. */
  var COLLESS_SIGMA_KMS = 1082;
  var COLLESS_MASS_H = 0.9e15;

  /* Arithmetic anchor. Not a cluster. */
  var CHECK_SIGMA_KMS = 1000;
  var CHECK_RADIUS_MPC = 1;
  var CHECK_K = 5;

  var DEFAULT_K = K_UNIFORM;
  var DEFAULT_UPSILON = 1;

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
    if (coeff >= 10) {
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

  function formatSigma(s) {
    if (!finite(s) || !(s > 0)) return "—";
    if (Math.abs(s - Math.round(s)) < 1e-9) return String(Math.round(s)) + " km/s";
    if (Math.abs(s * 10 - Math.round(s * 10)) < 1e-6) return s.toFixed(1) + " km/s";
    return s.toFixed(6) + " km/s";
  }

  function formatSigmaField(s) {
    if (!finite(s) || !(s > 0)) return "";
    if (Math.abs(s - Math.round(s)) < 1e-9) return String(Math.round(s));
    if (Math.abs(s * 10 - Math.round(s * 10)) < 1e-6) return s.toFixed(1);
    return s.toFixed(6);
  }

  function unitMetres(unit) {
    return unit === "kpc" ? KPC_M : MPC_M;
  }

  function radiusInUnit(radiusM, unit) {
    return radiusM / unitMetres(unit);
  }

  function formatRadiusValue(radiusM, unit) {
    var v = radiusInUnit(radiusM, unit);
    if (!finite(v) || !(v > 0)) return "—";
    if (Math.abs(v - Math.round(v)) < 1e-9 && v >= 1) return String(Math.round(v));
    if (v >= 100) return v.toFixed(6);
    if (v >= 1) return v.toFixed(6);
    return v.toFixed(9);
  }

  function formatRadius(radiusM, unit) {
    var t = formatRadiusValue(radiusM, unit);
    if (t === "—") return t;
    return t + " " + unit;
  }

  function massKg(k, sigmaKms, radiusM) {
    if (!(k > 0) || !(sigmaKms > 0) || !(radiusM > 0)) return NaN;
    var sigma = sigmaKms * 1000;
    return k * sigma * sigma * radiusM / G;
  }

  function massSolar(k, sigmaKms, radiusM) {
    if (!(k > 0) || !(sigmaKms > 0) || !(radiusM > 0)) return NaN;
    var sigma = sigmaKms * 1000;
    return k * sigma * sigma * radiusM / GM_SUN;
  }

  function formatKg(m) {
    if (!finite(m) || !(m > 0)) return "—";
    return formatSci(m, 6) + " kg";
  }

  function formatSolar(m) {
    if (!finite(m) || !(m > 0)) return "—";
    return formatSci(m, 6) + " solar masses";
  }

  function formatRatio(m) {
    if (!finite(m) || !(m > 0)) return "—";
    return formatSci(m, 6) + " solar units";
  }

  function formatFraction(f) {
    if (!finite(f)) return "—";
    return f.toFixed(6);
  }

  function formatPercent(f) {
    if (!finite(f)) return "—";
    return (f * 100).toFixed(4) + "%";
  }

  function formatK(k) {
    if (!finite(k) || !(k > 0)) return "—";
    if (Math.abs(k - Math.round(k)) < 1e-9) return String(Math.round(k));
    return k.toFixed(3);
  }

  function disclaimer() {
    return "Educational approximation. Not a mass model.";
  }

  function kNote(k) {
    if (Math.abs(k - K_UNIFORM) < 1e-12) {
      return "k = 5 is the uniform sphere. Isotropic line-of-sight motions give K = (3/2) M σ². A uniform sphere has W = −(3/5) G M² / R, and R is the outer radius. 2K + W = 0 then gives M = 5 σ² R / G.";
    }
    if (Math.abs(k - K_ISOTROPIC) < 1e-12) {
      return "k = 3 is the isotropic estimate. The same kinetic energy, K = (3/2) M σ², with |W| taken as G M² / R. That structural factor is order unity. It is not a solved density law. 2K + W = 0 then gives M = 3 σ² R / G.";
    }
    return "k = " + formatK(k) + " is a typed prefactor. M = k σ² R / G. The uniform-sphere derivation gives 5. The order-unity isotropic estimate gives 3. A different radius definition changes k.";
  }

  var PRESETS = [
    {
      id: "zwicky-coma",
      name: "Zwicky 1937 Coma",
      shortName: "Zwicky Coma",
      sigmaKms: ZWICKY_SIGMA_KMS,
      radiusM: ZWICKY_RADIUS_M,
      unit: "Mpc",
      luminosity: ZWICKY_L,
      hasLuminosity: true
    },
    {
      id: "local-group",
      name: "Local Group",
      shortName: "Local Group",
      sigmaKms: LG_SIGMA_KMS,
      radiusM: LG_RADIUS_M,
      unit: "kpc",
      luminosity: null,
      hasLuminosity: false
    },
    {
      id: "omega-cen",
      name: "Omega Centauri",
      shortName: "Omega Centauri",
      sigmaKms: OMEGA_SIGMA_KMS,
      radiusM: OMEGA_RADIUS_M,
      unit: "kpc",
      luminosity: OMEGA_L,
      hasLuminosity: true
    }
  ];

  function presetById(id) {
    var i;
    for (i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].id === id) return PRESETS[i];
    }
    return null;
  }

  function parsePositive(x) {
    if (typeof x === "number") return x;
    if (typeof x !== "string") return NaN;
    var t = x.trim();
    if (!t) return NaN;
    var n = Number(t);
    return n;
  }

  function scene(input) {
    var src = input || {};
    var preset = src.id ? presetById(src.id) : null;
    var k = finite(src.k) ? src.k : DEFAULT_K;
    var sigma = finite(src.sigmaKms) ? src.sigmaKms : (preset ? preset.sigmaKms : ZWICKY_SIGMA_KMS);
    var radiusM = finite(src.radiusM) ? src.radiusM : (preset ? preset.radiusM : ZWICKY_RADIUS_M);
    var unit = src.unit === "kpc" || src.unit === "Mpc" ? src.unit : (preset ? preset.unit : "Mpc");
    var upsilon = finite(src.upsilon) ? src.upsilon : DEFAULT_UPSILON;
    var hasL = src.hasLuminosity === true || (src.hasLuminosity !== false && finite(src.luminosity) && src.luminosity > 0);
    var luminosity = hasL ? src.luminosity : NaN;
    if (src.hasLuminosity === false) {
      hasL = false;
      luminosity = NaN;
    }
    var ok = k > 0 && k <= K_MAX && sigma > 0 && radiusM > 0 && finite(upsilon) && upsilon >= 0;
    var mKg = ok ? massKg(k, sigma, radiusM) : NaN;
    var mSun = ok ? massSolar(k, sigma, radiusM) : NaN;
    var mStar = ok && hasL ? upsilon * luminosity : NaN;
    var ratio = ok && hasL && luminosity > 0 ? mSun / luminosity : NaN;
    var fraction = ok && hasL && mSun > 0 ? (mSun - mStar) / mSun : NaN;
    var otherK = Math.abs(k - K_UNIFORM) < 1e-12 ? K_ISOTROPIC : K_UNIFORM;
    var otherSun = ok ? massSolar(otherK, sigma, radiusM) : NaN;
    var name = src.name || (preset ? preset.name : "Typed");
    var id = preset ? preset.id : (src.id || "");
    var why = buildWhy({
      ok: ok,
      k: k,
      sigma: sigma,
      radiusM: radiusM,
      unit: unit,
      upsilon: upsilon,
      hasL: hasL,
      luminosity: luminosity,
      mKg: mKg,
      mSun: mSun,
      mStar: mStar,
      ratio: ratio,
      fraction: fraction,
      otherK: otherK,
      otherSun: otherSun,
      id: id,
      name: name
    });
    return {
      ok: ok,
      id: id,
      name: name,
      k: k,
      kText: formatK(k),
      sigmaKms: sigma,
      sigmaText: formatSigma(sigma),
      sigmaField: formatSigmaField(sigma),
      radiusM: radiusM,
      unit: unit,
      radiusText: formatRadius(radiusM, unit),
      radiusField: formatRadiusValue(radiusM, unit),
      massKg: mKg,
      massKgText: formatKg(mKg),
      massSolar: mSun,
      massSolarText: formatSolar(mSun),
      upsilon: upsilon,
      hasLuminosity: hasL,
      luminosity: hasL ? luminosity : null,
      luminosityText: hasL ? formatSci(luminosity, 6) + " solar luminosities" : "—",
      stellarText: hasL ? formatSolar(mStar) : "—",
      ratioText: formatRatio(ratio),
      fraction: fraction,
      fractionText: formatFraction(fraction),
      percentText: formatPercent(fraction),
      otherK: otherK,
      otherText: formatSolar(otherSun),
      why: why,
      aria: ariaLabel(name, formatK(k), formatSigma(sigma), formatRadius(radiusM, unit), formatSolar(mSun))
    };
  }

  function ariaLabel(name, kText, sigmaText, radiusText, massText) {
    return name + ". k = " + kText + ". σ " + sigmaText + " at " + radiusText + ". Virial mass " + massText + ". Log-log mass against dispersion for this radius. Educational approximation, not a mass model.";
  }

  function buildWhy(s) {
    if (!s.ok) return "The mass needs a positive prefactor, a positive dispersion, and a positive radius. " + disclaimer();
    var parts = [];
    parts.push("M = k σ² R / G.");
    parts.push(kNote(s.k));
    parts.push("σ is " + formatSigma(s.sigma) + ".");
    parts.push("R is " + formatRadius(s.radiusM, s.unit) + ".");
    parts.push("The mass is " + formatKg(s.mKg) + ", which is " + formatSolar(s.mSun) + ".");
    parts.push("Solar masses use M/M☉ = k σ² R / GM☉, so G cancels. Kilograms divide by the 2022 CODATA G.");
    parts.push("The other listed prefactor, k = " + formatK(s.otherK) + ", gives " + formatSolar(s.otherSun) + " at the same σ and R.");
    if (s.id === "zwicky-coma") {
      parts.push("Zwicky 1937 prints a mean square line-of-sight velocity of about 5 × 10^15 cm² s^−2. The square root of that figure, divided by 10^5, is the σ in the field. He prints a radius of the order of 2 × 10^6 light-years. This page converts that figure with the modern light-year, c times the Julian year. The radius field rounds that conversion to the digits it shows. The unrounded quotient is 0.613202787571 Mpc. At the mass digits printed here, the rounded field gives the same mass. He says the cluster contains about one thousand nebulae, and that an average nebula has the luminosity of about 8.5 × 10^7 suns. The product is the luminosity in the field. His minimum average mass is 4.5 × 10^10 solar masses per nebula, so about one thousand of them is 4.5 × 10^13 solar masses. That product is his inequality. It is not this formula. They are not averaged.");
    } else if (s.id === "local-group") {
      parts.push("Courteau and van den Bergh 1999 print a radial velocity dispersion of 61 ± 8 km/s. The field uses 61. The ±8 is not folded in. They estimate r_h ≈ 350 kpc if M31 accounts for about 60% of the mass. The field uses 350 kpc. Their number-weighted 450 kpc is an upper limit and is not substituted. Their published mass is (2.3 ± 0.6) × 10^12 solar masses, from a different estimator. It is not substituted. They print no total luminosity on the line this button uses, so the luminosity field is cleared.");
    } else if (s.id === "omega-cen") {
      parts.push("Harris 1996 (2010 edition) prints a central velocity dispersion of 16.8 km/s for NGC 5139, a half-light radius of 5.00 arcmin, a distance of 5.2 kpc, and M_V,t = −10.26. The linear radius is 5.2 kpc times 5.00 arcmin in radians. The ±0.3 km/s is not folded in. The luminosity is 10^((4.83 − (−10.26)) / 2.5), with +4.83 the Sun Fact Sheet absolute magnitude. A central dispersion and a half-light radius are not the outer radius of a uniform sphere. The catalog does not print a virial mass for this button to match.");
    } else {
      parts.push("These are the numbers in the fields. They are not a named cluster unless a preset button is pressed.");
    }
    if (s.hasL) {
      parts.push("The assumed stellar mass-to-light ratio is " + formatK(s.upsilon) + " in solar units. That assumption is not a measurement. Stellar mass is Υ L = " + formatSolar(s.mStar) + ".");
      parts.push("The virial mass-to-light ratio is " + formatRatio(s.ratio) + ".");
      parts.push("The implied missing fraction (M − Υ L) / M is " + formatFraction(s.fraction) + ", which is " + formatPercent(s.fraction) + ".");
      parts.push("Hot gas is baryonic and is not inside Υ L. A negative fraction means the assumed stellar mass exceeds this estimator.");
    } else {
      parts.push("No luminosity is loaded. The mass-to-light ratio and the missing fraction stay dashes until a luminosity is typed. Υ in the field is still only an assumption.");
    }
    parts.push("Colless and Dunn 1996 print σ_cz = 1082 km/s for the main Coma cluster and a virial mass of 0.9 × 10^15 h^−1 solar masses. Their harmonic radius is not loaded, so 1082 is not a button.");
    parts.push(disclaimer());
    return parts.join(" ");
  }

  function series(k, radiusM, sigmaMin, sigmaMax, n) {
    var count = n || 64;
    var lo = sigmaMin > 0 ? sigmaMin : SIGMA_MIN;
    var hi = sigmaMax > lo ? sigmaMax : SIGMA_MAX;
    var rows = [];
    var i;
    for (i = 0; i < count; i++) {
      var t = count === 1 ? 0 : i / (count - 1);
      var sigma = lo * Math.pow(hi / lo, t);
      rows.push({
        sigmaKms: sigma,
        massSolar: massSolar(k, sigma, radiusM),
        massKg: massKg(k, sigma, radiusM)
      });
    }
    return rows;
  }

  function markers(k) {
    return PRESETS.map(function (p) {
      return {
        id: p.id,
        name: p.shortName,
        sigmaKms: p.sigmaKms,
        radiusM: p.radiusM,
        massSolar: massSolar(k, p.sigmaKms, p.radiusM)
      };
    });
  }

  function opening() {
    var p = presetById("zwicky-coma");
    return scene({
      id: p.id,
      name: p.name,
      k: DEFAULT_K,
      sigmaKms: p.sigmaKms,
      radiusM: p.radiusM,
      unit: p.unit,
      luminosity: p.luminosity,
      hasLuminosity: true,
      upsilon: DEFAULT_UPSILON
    });
  }

  function sliderT(value, min, max) {
    var v = clamp(value, min, max);
    return Math.log(v / min) / Math.log(max / min);
  }

  function sliderValue(t, min, max) {
    var u = clamp(t, 0, 1);
    return min * Math.pow(max / min, u);
  }

  function radiusLimits(unit) {
    if (unit === "kpc") return { min: KPC_MIN, max: KPC_MAX };
    return { min: KPC_MIN / 1000, max: KPC_MAX / 1000 };
  }

  return {
    G: G,
    GM_SUN: GM_SUN,
    C_M_S: C_M_S,
    JULIAN_YEAR_S: JULIAN_YEAR_S,
    LY_M: LY_M,
    AU_M: AU_M,
    PC_M: PC_M,
    KPC_M: KPC_M,
    MPC_M: MPC_M,
    MSUN_KG: MSUN_KG,
    MSUN_TEXT: formatSci(MSUN_KG, 10) + " kg",
    PC_TEXT: formatSci(PC_M, 12) + " m",
    LY_TEXT: formatSci(LY_M, 13) + " m",
    SUN_MV: SUN_MV,
    K_ISOTROPIC: K_ISOTROPIC,
    K_UNIFORM: K_UNIFORM,
    K_MIN: K_MIN,
    K_MAX: K_MAX,
    SIGMA_MIN: SIGMA_MIN,
    SIGMA_MAX: SIGMA_MAX,
    KPC_MIN: KPC_MIN,
    KPC_MAX: KPC_MAX,
    SLIDER_STEPS: SLIDER_STEPS,
    DEFAULT_K: DEFAULT_K,
    DEFAULT_UPSILON: DEFAULT_UPSILON,
    ZWICKY_VS2_CM2: ZWICKY_VS2_CM2,
    ZWICKY_SIGMA_KMS: ZWICKY_SIGMA_KMS,
    ZWICKY_RADIUS_LY: ZWICKY_RADIUS_LY,
    ZWICKY_RADIUS_M: ZWICKY_RADIUS_M,
    ZWICKY_L: ZWICKY_L,
    LG_SIGMA_KMS: LG_SIGMA_KMS,
    LG_RADIUS_KPC: LG_RADIUS_KPC,
    OMEGA_SIGMA_KMS: OMEGA_SIGMA_KMS,
    OMEGA_DIST_KPC: OMEGA_DIST_KPC,
    OMEGA_RH_ARCMIN: OMEGA_RH_ARCMIN,
    OMEGA_MV: OMEGA_MV,
    OMEGA_RH_KPC: OMEGA_RH_KPC,
    OMEGA_L: OMEGA_L,
    COLLESS_SIGMA_KMS: COLLESS_SIGMA_KMS,
    COLLESS_MASS_H: COLLESS_MASS_H,
    CHECK_SIGMA_KMS: CHECK_SIGMA_KMS,
    CHECK_RADIUS_MPC: CHECK_RADIUS_MPC,
    CHECK_K: CHECK_K,
    PRESETS: PRESETS,
    presetById: presetById,
    massKg: massKg,
    massSolar: massSolar,
    scene: scene,
    series: series,
    markers: markers,
    opening: opening,
    formatSci: formatSci,
    formatSigma: formatSigma,
    formatSigmaField: formatSigmaField,
    formatRadius: formatRadius,
    formatRadiusValue: formatRadiusValue,
    formatKg: formatKg,
    formatSolar: formatSolar,
    formatRatio: formatRatio,
    formatFraction: formatFraction,
    formatK: formatK,
    sliderT: sliderT,
    sliderValue: sliderValue,
    radiusLimits: radiusLimits,
    unitMetres: unitMetres,
    radiusInUnit: radiusInUnit,
    parsePositive: parsePositive,
    disclaimer: disclaimer,
    kNote: kNote
  };
});
