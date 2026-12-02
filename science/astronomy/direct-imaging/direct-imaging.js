/*! Planet–star contrast for direct imaging.

    Reflected light, Lambert phase function:
      C = A_g · Φ(α) · (R_p / a)²
      Φ(α) = [sin α + (π − α) cos α] / π
    Robinson 2026, PSJ, equations A17 and A27. α is in radians.
    Φ(0) = 1. At quadrature, α = 90°, Φ = 1/π.

    Magnitude difference, Pogson, the same relation as the magnitude desk:
      Δm = −2.5 log10(C)
    Five magnitudes is a factor of 100, so one magnitude is 10^0.4.

    Angular separation of a circular orbit’s semimajor axis:
      θ (arcsec) = a (AU) / d (pc)
    IAU 2015 Resolution B2 defines the parsec as (648000/π) au, which
    is the small-angle definition that makes that quotient exact.

    Inner working angle, a count of diffraction widths:
      θ_IWA = n · λ / D
    in radians, then the same 648000/π into arcseconds.
    n is an input. It is not Rayleigh’s 1.22.

    Optional thermal contrast, an approximation, not a spectrum:
      C_Planck = (R_p / R_★)² · B_λ(T_p) / B_λ(T_★)
      B_λ(T) ∝ 1 / (exp(hc / λkT) − 1)
      The λ⁻⁵ factor cancels.
      Rayleigh–Jeans, hc / λkT ≪ 1, replaces the Planck ratio with T_p / T_★.
    h, c, and k are the exact SI values used on the blackbody desk.

    Every preset number is a cited value or this arithmetic. A familiar
    round figure is not substituted for the arithmetic. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.DirectImaging = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* IAU 2012 Resolution B2. The astronomical unit is exactly this many metres.
     The fact-sheet notes print the same length as 149,597,870.7 km. */
  var AU_M = 149597870700;
  var AU_KM = 149597870.7;

  /* IAU 2015 Resolution B2. One parsec is (648000/π) au.
     One radian is that many arcseconds. */
  var ARCSEC_PER_RAD = 648000 / Math.PI;

  /* NASA NSSDCA Earth Fact Sheet, updated 15 November 2024.
     Volumetric mean radius 6,371.000 km. Geometric albedo 0.434.
     J2000 semimajor axis 1.00000011 AU. Black-body temperature 254.0 K.
     The equatorial radius 6,378.137 km is not the radius in (R/a)². */
  var R_EARTH_KM = 6371.000;
  var AG_EARTH = 0.434;
  var A_EARTH_AU = 1.00000011;
  var T_EARTH_BB_K = 254.0;

  /* NASA NSSDCA Jupiter Fact Sheet, updated 2 October 2024.
     Volumetric mean radius 69,911 km. Geometric albedo 0.538.
     J2000 semimajor axis 5.20336301 AU. Black-body temperature 109.9 K.
     The 1-bar equatorial radius 71,492 km is not the radius in (R/a)².
     The 1-bar temperature 165 K is not the thermal temperature. */
  var R_JUP_KM = 69911;
  var AG_JUP = 0.538;
  var A_JUP_AU = 5.20336301;
  var T_JUP_BB_K = 109.9;

  /* NASA Sun Fact Sheet volumetric mean radius 695,700 km and effective
     temperature 5772 K. Those two figures match the IAU 2015 Resolution B3
     nominal solar radius 6.957 × 10⁸ m and nominal effective temperature
     5772 K. This page uses the common figures. It does not average them. */
  var R_SUN_KM = 695700;
  var T_SUN_K = 5772;

  /* Exact SI constants. The blackbody desk cites the same three. */
  var H_J_S = 6.62607015e-34;
  var C_M_S = 299792458;
  var K_J_K = 1.380649e-23;

  /* NASA Exoplanet Exploration Program technology page.
     At 400 nm, a 3 λ/D coronagraph, and an aperture of 3.3 m, the page
     also prints an angular resolution of 25 mas. λ/D at 3.3 m and 400 nm
     is 25.00 mas. The inner working angle on this desk is n·λ/D, so
     n = 3 is 75.01 mas. 25 mas is not substituted for that product. */
  var EXEP_N = 3;
  var EXEP_LAMBDA_NM = 400;
  var EXEP_D_M = 3.3;
  var EXEP_PRINTED_MAS = 25;

  /* Hypothetical twins. 10 pc is the distance of the example, the same
     distance the ExEP page uses for an exo-Earth at quadrature (100 mas
     for 1 AU). It is not a catalog distance. Quadrature is 90°. */
  var TWIN_PC = 10;
  var QUADRATURE_DEG = 90;

  /* A round mid-infrared wavelength typed on this page so the thermal
     readout has a λ. The ExEP page says mid-infrared and does not print
     10 µm. 10 is not a filter. */
  var THERMAL_UM = 10;

  /* NASA Exoplanet Archive, Planetary Systems Composite Parameters,
     consulted 2 December 2026.
     HR 8799 e: a = 16.4 AU, Gravity Collaboration et al. 2019,
     uncertainties +2.1 and −1.1, not folded in.
     Distance 41.2441 pc, TICv8 (Stassun et al. 2019), uncertainties
     +0.1515 and −0.1505 pc, not folded in.
     51 Eri b: a = 10.4 AU, Dupuy et al. 2022, uncertainties +0.8 and −1.1.
     Distance 29.7575 pc, the same TICv8 distance column, uncertainties
     +0.1213 and −0.1203 pc. The row’s planet radius is null. */
  var HR8799E_AU = 16.4;
  var HR8799E_PC = 41.2441;
  var ERI51_AU = 10.4;
  var ERI51_PC = 29.7575;

  /* Marois et al. 2010, Nature 468, 1080, Table 1.
     Planet-to-star flux ratio in Ks (2.146 µm): 10.67 ± 0.22 mag.
     The central value only. 0.22 is not folded in.
     L′ 9.37 ± 0.12 is not substituted.
     The paper’s averaged projected separation 0.368 ± 0.009 arcsec
     (14.5 ± 0.5 AU) and the star distance 39.4 ± 1.0 pc are not
     substituted for a/d from the archive row. */
  var HR8799E_KS_MAG = 10.67;

  var AG_MIN = 0;
  var AG_MAX = 1;
  var R_MIN = 0.05;
  var R_MAX = 20;
  var AU_MIN = 0.05;
  var AU_MAX = 200;
  var ALPHA_MIN = 0;
  var ALPHA_MAX = 180;
  var PC_MIN = 0.5;
  var PC_MAX = 500;
  var N_MIN = 0.5;
  var N_MAX = 20;
  var D_MIN_M = 0.1;
  var D_MAX_M = 20;
  var LAM_NM_MIN = 200;
  var LAM_NM_MAX = 30000;
  var T_MIN = 20;
  var T_MAX = 20000;
  var RS_MIN = 0.05;
  var RS_MAX = 100;
  var TH_UM_MIN = 0.3;
  var TH_UM_MAX = 30;

  var SUP = {
    "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
    "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
    "-": "⁻", "+": "⁺"
  };

  function log10(x) {
    return Math.log(x) / Math.LN10;
  }

  function finiteNumber(x) {
    return typeof x === "number" && isFinite(x);
  }

  function inRange(x, lo, hi) {
    return finiteNumber(x) && x >= lo && x <= hi;
  }

  function radiusKm(radius, unit) {
    if (unit === "earth") return radius * R_EARTH_KM;
    if (unit === "jupiter") return radius * R_JUP_KM;
    return NaN;
  }

  /* Lambert phase function. α in radians. Robinson 2026, eq. A27. */
  function lambertPhi(alphaRad) {
    return (Math.sin(alphaRad) + (Math.PI - alphaRad) * Math.cos(alphaRad)) / Math.PI;
  }

  function reflectedContrast(ag, radiusKmValue, au, alphaDeg) {
    var alpha = alphaDeg * Math.PI / 180;
    var phi = lambertPhi(alpha);
    var aKm = au * AU_KM;
    var ratio = radiusKmValue / aKm;
    var contrast = ag * phi * ratio * ratio;
    return { phi: phi, contrast: contrast };
  }

  function separationArcsec(au, pc) {
    return au / pc;
  }

  function iwaArcsec(n, lambdaM, diameterM) {
    return n * (lambdaM / diameterM) * ARCSEC_PER_RAD;
  }

  function planckRatio(tp, ts, lambdaM) {
    var hcOverK = H_J_S * C_M_S / K_J_K;
    var xp = hcOverK / (lambdaM * tp);
    var xs = hcOverK / (lambdaM * ts);
    if (xp > 80) return 0;
    return (Math.exp(xs) - 1) / (Math.exp(xp) - 1);
  }

  function thermalContrast(rpKm, rsKm, tp, ts, lambdaM) {
    var area = (rpKm / rsKm) * (rpKm / rsKm);
    return {
      area: area,
      planck: area * planckRatio(tp, ts, lambdaM),
      rj: area * (tp / ts)
    };
  }

  function deltaMag(contrast) {
    if (!finiteNumber(contrast) || contrast <= 0) return null;
    return -2.5 * log10(contrast);
  }

  function contrastFromMag(dm) {
    return Math.pow(10, -0.4 * dm);
  }

  function iwaFlag(sep, iwa) {
    if (!finiteNumber(sep) || !finiteNumber(iwa) || iwa <= 0) return "unknown";
    var scale = Math.max(Math.abs(sep), Math.abs(iwa), 1e-12);
    if (Math.abs(sep - iwa) / scale < 1e-9) return "on";
    if (sep > iwa) return "outside";
    return "inside";
  }

  function supExp(n) {
    var s = String(n);
    var out = "";
    var i;
    for (i = 0; i < s.length; i++) out += SUP[s.charAt(i)] || s.charAt(i);
    return out;
  }

  function formatContrast(x) {
    if (!finiteNumber(x) || x <= 0) return "—";
    if (x >= 0.01 && x < 100) {
      var plain = x.toPrecision(4);
      if (plain.indexOf("e") === -1 && plain.indexOf("E") === -1) return plain;
    }
    var exp = Math.floor(log10(x));
    var mant = x / Math.pow(10, exp);
    var m = mant.toFixed(3);
    if (Number(m) >= 10) {
      m = (mant / 10).toFixed(3);
      exp += 1;
    }
    if (exp === 0) return m;
    return m + "×10" + supExp(exp);
  }

  function formatMag(dm) {
    if (!finiteNumber(dm)) return "—";
    var sign = dm < 0 ? "−" : "";
    return sign + Math.abs(dm).toFixed(3);
  }

  function formatArcsec(x) {
    if (!finiteNumber(x)) return "—";
    if (x >= 10) return x.toFixed(2) + "″";
    if (x >= 1) return x.toFixed(3) + "″";
    return x.toFixed(4) + "″";
  }

  function formatMas(x) {
    if (!finiteNumber(x)) return "—";
    return (x * 1000).toFixed(2) + " mas";
  }

  function formatPhi(phi) {
    if (!finiteNumber(phi)) return "—";
    return phi.toFixed(5);
  }

  function formatN(n) {
    if (!finiteNumber(n)) return "—";
    var t = Number(n.toPrecision(4));
    return String(t);
  }

  function logUnit(value, min, max) {
    if (!(value > 0) || min <= 0 || max <= min) return 0;
    var u = (Math.log(value) - Math.log(min)) / (Math.log(max) - Math.log(min));
    if (u < 0) u = 0;
    if (u > 1) u = 1;
    return u * 1000;
  }

  function fromLogUnit(unit, min, max) {
    var u = unit / 1000;
    if (u < 0) u = 0;
    if (u > 1) u = 1;
    return min * Math.pow(max / min, u);
  }

  function linUnit(value, min, max) {
    var u = (value - min) / (max - min);
    if (u < 0) u = 0;
    if (u > 1) u = 1;
    return u * 1000;
  }

  function fromLinUnit(unit, min, max) {
    var u = unit / 1000;
    if (u < 0) u = 0;
    if (u > 1) u = 1;
    return min + u * (max - min);
  }

  function telescope() {
    return { n: EXEP_N, diameterM: EXEP_D_M, lambdaNm: EXEP_LAMBDA_NM };
  }

  function opening() {
    var tel = telescope();
    return {
      id: "earth-twin",
      mode: "reflected",
      ag: AG_EARTH,
      radius: 1,
      unit: "earth",
      au: A_EARTH_AU,
      alphaDeg: QUADRATURE_DEG,
      pc: TWIN_PC,
      n: tel.n,
      diameterM: tel.diameterM,
      lambdaNm: tel.lambdaNm,
      thermalOn: true,
      tp: T_EARTH_BB_K,
      ts: T_SUN_K,
      rs: 1,
      thermalUm: THERMAL_UM
    };
  }

  function jupiterTwin() {
    var tel = telescope();
    return {
      id: "jupiter-twin",
      mode: "reflected",
      ag: AG_JUP,
      radius: 1,
      unit: "jupiter",
      au: A_JUP_AU,
      alphaDeg: QUADRATURE_DEG,
      pc: TWIN_PC,
      n: tel.n,
      diameterM: tel.diameterM,
      lambdaNm: tel.lambdaNm,
      thermalOn: true,
      tp: T_JUP_BB_K,
      ts: T_SUN_K,
      rs: 1,
      thermalUm: THERMAL_UM
    };
  }

  function hr8799e() {
    var tel = telescope();
    return {
      id: "hr8799e",
      mode: "measured",
      ag: null,
      radius: null,
      unit: "jupiter",
      au: HR8799E_AU,
      alphaDeg: null,
      pc: HR8799E_PC,
      measuredMag: HR8799E_KS_MAG,
      n: tel.n,
      diameterM: tel.diameterM,
      lambdaNm: tel.lambdaNm,
      thermalOn: false,
      tp: null,
      ts: null,
      rs: null,
      thermalUm: THERMAL_UM
    };
  }

  function eri51() {
    var tel = telescope();
    return {
      id: "51eri",
      mode: "angle",
      ag: null,
      radius: null,
      unit: "jupiter",
      au: ERI51_AU,
      alphaDeg: null,
      pc: ERI51_PC,
      n: tel.n,
      diameterM: tel.diameterM,
      lambdaNm: tel.lambdaNm,
      thermalOn: false,
      tp: null,
      ts: null,
      rs: null,
      thermalUm: THERMAL_UM
    };
  }

  function inputsOk(state, reflected) {
    if (!state) return false;
    if (!inRange(state.au, AU_MIN, AU_MAX)) return false;
    if (!inRange(state.pc, PC_MIN, PC_MAX)) return false;
    if (!inRange(state.n, N_MIN, N_MAX)) return false;
    if (!inRange(state.diameterM, D_MIN_M, D_MAX_M)) return false;
    if (!inRange(state.lambdaNm, LAM_NM_MIN, LAM_NM_MAX)) return false;
    if (!reflected) return true;
    if (!inRange(state.ag, AG_MIN, AG_MAX)) return false;
    if (!inRange(state.radius, R_MIN, R_MAX)) return false;
    if (state.unit !== "earth" && state.unit !== "jupiter") return false;
    if (!inRange(state.alphaDeg, ALPHA_MIN, ALPHA_MAX)) return false;
    return true;
  }

  function thermalOk(state) {
    if (!state || !state.thermalOn) return false;
    if (!inRange(state.tp, T_MIN, T_MAX)) return false;
    if (!inRange(state.ts, T_MIN, T_MAX)) return false;
    if (!inRange(state.rs, RS_MIN, RS_MAX)) return false;
    if (!inRange(state.thermalUm, TH_UM_MIN, TH_UM_MAX)) return false;
    if (!inRange(state.radius, R_MIN, R_MAX)) return false;
    if (state.unit !== "earth" && state.unit !== "jupiter") return false;
    return true;
  }

  function model(state) {
    if (!state) return null;
    var reflected = state.mode === "reflected";
    if (!inputsOk(state, reflected)) return null;
    var sep = separationArcsec(state.au, state.pc);
    var iwa = iwaArcsec(state.n, state.lambdaNm * 1e-9, state.diameterM);
    var out = {
      id: state.id || "",
      mode: state.mode,
      au: state.au,
      pc: state.pc,
      sep: sep,
      n: state.n,
      diameterM: state.diameterM,
      lambdaNm: state.lambdaNm,
      iwa: iwa,
      flag: iwaFlag(sep, iwa),
      phi: null,
      contrast: null,
      deltaMag: null,
      ag: null,
      radius: state.radius,
      unit: state.unit,
      radiusKm: null,
      alphaDeg: state.alphaDeg,
      measuredMag: null,
      measuredContrast: null,
      thermal: null
    };
    if (reflected) {
      var rp = radiusKm(state.radius, state.unit);
      var ref = reflectedContrast(state.ag, rp, state.au, state.alphaDeg);
      out.ag = state.ag;
      out.radiusKm = rp;
      out.phi = ref.phi;
      out.contrast = ref.contrast;
      out.deltaMag = deltaMag(ref.contrast);
    }
    if (state.mode === "measured") {
      if (!finiteNumber(state.measuredMag)) return null;
      out.measuredMag = state.measuredMag;
      out.measuredContrast = contrastFromMag(state.measuredMag);
    }
    if (thermalOk(state)) {
      var rpTh = radiusKm(state.radius, state.unit);
      var th = thermalContrast(rpTh, state.rs * R_SUN_KM, state.tp, state.ts, state.thermalUm * 1e-6);
      out.thermal = {
        tp: state.tp,
        ts: state.ts,
        rs: state.rs,
        um: state.thermalUm,
        planck: th.planck,
        rj: th.rj
      };
      out.radiusKm = rpTh;
    }
    return out;
  }

  function curve(state, count) {
    if (!inputsOk(state, true)) return [];
    var n = count || 81;
    var pts = [];
    var i;
    var rp = radiusKm(state.radius, state.unit);
    for (i = 0; i < n; i++) {
      var u = n === 1 ? 0 : i / (n - 1);
      var au = AU_MIN * Math.pow(AU_MAX / AU_MIN, u);
      var ref = reflectedContrast(state.ag, rp, au, state.alphaDeg);
      pts.push({
        au: au,
        sep: separationArcsec(au, state.pc),
        contrast: ref.contrast
      });
    }
    return pts;
  }

  function explain(m) {
    if (!m) return "";
    if (m.mode === "measured" && m.id === "hr8799e") {
      return "HR 8799 e is self-luminous. Marois et al. 2010 give a Ks planet-to-star magnitude difference of 10.67. The flux ratio from that central value is " + formatContrast(m.measuredContrast) + ". The ±0.22 mag is not folded in. The angle of the archive semimajor axis, 16.4 AU at 41.2441 pc, is " + formatArcsec(m.sep) + " (" + formatMas(m.sep) + "). That is a/d. The archive’s calculated separation on the row is 398 mas. 398 is not substituted. It is not the paper’s projected separation of 0.368″. The reflected-light formula is not this contrast.";
    }
    if (m.mode === "measured") {
      return "The loaded magnitude difference converts to a flux ratio of " + formatContrast(m.measuredContrast) + ". The angle a/d is " + formatArcsec(m.sep) + " (" + formatMas(m.sep) + "). The reflected-light formula is not this contrast.";
    }
    if (m.mode === "angle" && m.id === "51eri") {
      return "51 Eri b has no planet radius on the archive composite row consulted for this page, and this page does not quote a planet-to-star flux ratio for it. The angle of the archive semimajor axis, 10.4 AU at 29.7575 pc, is " + formatArcsec(m.sep) + " (" + formatMas(m.sep) + "). The archive’s calculated separation on the row is 349 mas. 349 is not substituted. Macintosh et al. 2015 give a projected separation of 13 AU and a luminosity of 1.6–4.0 × 10⁻⁶ L☉. Neither number is a flux ratio, and neither is substituted for a/d.";
    }
    if (m.mode === "angle") {
      return "No reflected contrast is loaded. The angle a/d is " + formatArcsec(m.sep) + " (" + formatMas(m.sep) + ").";
    }
    var one = m.radius === 1;
    var unitName = m.unit === "jupiter" ? (one ? "Jupiter radius" : "Jupiter radii") : (one ? "Earth radius" : "Earth radii");
    var who = m.id === "jupiter-twin" ? "Jupiter-twin" : (m.id === "earth-twin" ? "Earth-twin" : "This case");
    return who + " reflected contrast at " + formatN(m.alphaDeg) + "° is " + formatContrast(m.contrast) + ", which is Δm = " + formatMag(m.deltaMag) + ". Φ is " + formatPhi(m.phi) + ". The semimajor axis at " + formatN(m.pc) + " pc subtends " + formatArcsec(m.sep) + " (" + formatMas(m.sep) + "). Radius is " + formatN(m.radius) + " " + unitName + ".";
  }

  function flagSentence(m) {
    if (!m) return "";
    var iwa = formatArcsec(m.iwa) + " (" + formatMas(m.iwa) + ")";
    if (m.flag === "outside") return "The planet’s a/d is outside the inner working angle. θ_IWA = " + formatN(m.n) + " λ/D = " + iwa + ".";
    if (m.flag === "inside") return "The planet’s a/d is inside the inner working angle. θ_IWA = " + formatN(m.n) + " λ/D = " + iwa + ".";
    if (m.flag === "on") return "The planet’s a/d is on the inner working angle. θ_IWA = " + formatN(m.n) + " λ/D = " + iwa + ".";
    return "";
  }

  function explainThermal(m) {
    if (!m || !m.thermal) return "Thermal contrast is off. The reflected formula does not include the planet’s own heat.";
    return "At " + formatN(m.thermal.um) + " µm the Planck ratio is " + formatContrast(m.thermal.planck) + " and the Rayleigh–Jeans stand-in is " + formatContrast(m.thermal.rj) + ". Both multiply (R_p/R_★)². Rayleigh–Jeans replaces the Planck function with T. It is the long-wavelength limit, and it is not the Planck ratio unless hc/λkT is small. 10 µm, when that is the wavelength, is a round mark. It is not a filter.";
  }

  function explainExep() {
    var one = iwaArcsec(1, EXEP_LAMBDA_NM * 1e-9, EXEP_D_M);
    var three = iwaArcsec(EXEP_N, EXEP_LAMBDA_NM * 1e-9, EXEP_D_M);
    return "The ExEP technology page prints 3.3 m, 400 nm, a 3 λ/D coronagraph, and an angular resolution of 25 mas in one paragraph. λ/D at 3.3 m and 400 nm is " + formatMas(one) + ". The inner working angle on this page is n·λ/D, so n = 3 is " + formatMas(three) + ". 25 mas is not substituted for that product. An Earth-twin semimajor axis at 10 pc is 100.00 mas, outside " + formatMas(three) + ".";
  }

  function whyHard() {
    return "An Earth-twin’s reflected contrast at quadrature is of order 10⁻¹⁰. The planet is about ten billion times fainter than the star in visible reflected light. NASA’s Exoplanet Exploration Program technology page states the range directly: Earth-like exoplanets are between 10 million and 10 billion times fainter than their stars, mid-infrared at the bright end of that sentence and visible light at the faint end. A coronagraph has to reject the star without also rejecting the planet. Diffraction sets an inner working angle of order n·λ/D, so a small angle and a tiny contrast are two different problems. Being outside the inner working angle does not make 10⁻¹⁰ easy.";
  }

  function whyTools() {
    return "A coronagraph blocks starlight inside the telescope, with masks and, on the designs NASA is flying next, deformable mirrors that take out speckles. NASA’s Roman Coronagraph page describes that instrument as masks, prisms, detectors, and self-flexing mirrors built to block the glare and reveal planets, and says Roman will demonstrate the technique on Jupiter-size worlds as a path toward more Earth-like ones. A starshade is the other approach: a separate spacecraft that casts a shadow on the telescope. The ExEP technology page calls these external occulters, and says the separation that produces the inner working angle typically puts a starshade tens of meters across and tens of thousands of kilometers from the telescope. NASA’s Habitable Worlds Observatory page states the later goal in one line: identify and directly image 25 potentially habitable worlds. This page does not design either instrument.";
  }

  return {
    AU_M: AU_M,
    AU_KM: AU_KM,
    ARCSEC_PER_RAD: ARCSEC_PER_RAD,
    R_EARTH_KM: R_EARTH_KM,
    R_JUP_KM: R_JUP_KM,
    R_SUN_KM: R_SUN_KM,
    AG_EARTH: AG_EARTH,
    AG_JUP: AG_JUP,
    A_EARTH_AU: A_EARTH_AU,
    A_JUP_AU: A_JUP_AU,
    T_EARTH_BB_K: T_EARTH_BB_K,
    T_JUP_BB_K: T_JUP_BB_K,
    T_SUN_K: T_SUN_K,
    H_J_S: H_J_S,
    C_M_S: C_M_S,
    K_J_K: K_J_K,
    EXEP_N: EXEP_N,
    EXEP_LAMBDA_NM: EXEP_LAMBDA_NM,
    EXEP_D_M: EXEP_D_M,
    EXEP_PRINTED_MAS: EXEP_PRINTED_MAS,
    TWIN_PC: TWIN_PC,
    THERMAL_UM: THERMAL_UM,
    HR8799E_AU: HR8799E_AU,
    HR8799E_PC: HR8799E_PC,
    HR8799E_KS_MAG: HR8799E_KS_MAG,
    ERI51_AU: ERI51_AU,
    ERI51_PC: ERI51_PC,
    AG_MIN: AG_MIN,
    AG_MAX: AG_MAX,
    R_MIN: R_MIN,
    R_MAX: R_MAX,
    AU_MIN: AU_MIN,
    AU_MAX: AU_MAX,
    ALPHA_MIN: ALPHA_MIN,
    ALPHA_MAX: ALPHA_MAX,
    PC_MIN: PC_MIN,
    PC_MAX: PC_MAX,
    N_MIN: N_MIN,
    N_MAX: N_MAX,
    D_MIN_M: D_MIN_M,
    D_MAX_M: D_MAX_M,
    LAM_NM_MIN: LAM_NM_MIN,
    LAM_NM_MAX: LAM_NM_MAX,
    T_MIN: T_MIN,
    T_MAX: T_MAX,
    RS_MIN: RS_MIN,
    RS_MAX: RS_MAX,
    TH_UM_MIN: TH_UM_MIN,
    TH_UM_MAX: TH_UM_MAX,
    lambertPhi: lambertPhi,
    reflectedContrast: reflectedContrast,
    separationArcsec: separationArcsec,
    iwaArcsec: iwaArcsec,
    planckRatio: planckRatio,
    thermalContrast: thermalContrast,
    deltaMag: deltaMag,
    contrastFromMag: contrastFromMag,
    iwaFlag: iwaFlag,
    formatContrast: formatContrast,
    formatMag: formatMag,
    formatArcsec: formatArcsec,
    formatMas: formatMas,
    formatPhi: formatPhi,
    formatN: formatN,
    logUnit: logUnit,
    fromLogUnit: fromLogUnit,
    linUnit: linUnit,
    fromLinUnit: fromLinUnit,
    opening: opening,
    jupiterTwin: jupiterTwin,
    hr8799e: hr8799e,
    eri51: eri51,
    model: model,
    curve: curve,
    explain: explain,
    flagSentence: flagSentence,
    explainThermal: explainThermal,
    explainExep: explainExep,
    whyHard: whyHard,
    whyTools: whyTools
  };
});
