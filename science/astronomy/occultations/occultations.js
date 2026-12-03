/*! Stellar and planetary occultations.

    Geometric shadow, for a circular limb and a star at infinity:
      central chord = diameter
      chord at offset b = 2 √(R² − b²) when |b| < R, else 0
      duration = chord / shadow speed
    The circle is the body's shadow on a plane. It is not a ground track.

    Fresnel scale, the diffraction length used for occultation edges:
      F = √(λ D / 2)
    NASA PDS defines fresnel_scale as sqrt(lambda * D/2).
    Roques and Moncuquet 2000 and Gomes Júnior et al. 2022 print the same form.

    A star of angular diameter θ, in milliarcseconds, has a projected
    length at distance D of θ in radians times D. One radian is
    648000/π arcseconds (IAU 2015 Resolution B2).

    The light curve is an idealized straight ramp across the larger of
    F and that projected length. It is not a Fresnel integral.

    Combined light, when both magnitudes are loaded and in one band:
      flux ∝ 10^(−0.4 m)
      fraction lost = (1 − star fraction) × f_star / (f_star + f_body)
      magnitude drop = −2.5 log10(f_mid / f_out)
    A blank magnitude is not a zero. Different bandpasses are not combined.

    Every preset number is a cited value or this arithmetic.
    A familiar round figure is not substituted for the arithmetic.
    Educational approximations, not for event prediction. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.Occultations = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* IAU 2012 Resolution B2. The fact-sheet notes print 149,597,870.7 km. */
  var AU_M = 149597870700;
  var AU_KM = 149597870.7;

  /* IAU 2015 Resolution B2. One radian is this many arcseconds. */
  var ARCSEC_PER_RAD = 648000 / Math.PI;

  /* NASA NSSDCA notes on the fact sheets. Geometric albedo is quoted
     in the V band, 0.549 µm. This page uses that wavelength for the
     Fresnel scale. It is not a filter from any occultation camera. */
  var LAMBDA_V_M = 549e-9;

  /* Moon Fact Sheet. Volumetric mean radius. The equatorial radius
     1,738.1 km is not the diameter. Semimajor axis 0.3844 × 10^6 km.
     The mean-opposition distance 378,000 km is not this distance.
     Mean orbital velocity. The max 1.082 and min 0.970 are not used.
     Apparent visual magnitude is the mean at opposition. */
  var MOON_RADIUS_KM = 1737.4;
  var MOON_SMA_KM = 384400;
  var MOON_SPEED_KM_S = 1.022;
  var MOON_MAG = -12.74;

  /* Richichi and Roccatagliata 2005. Limb-darkened diameter.
     The uniform-disk 19.96 mas is not substituted. ±0.03 is not folded in. */
  var ALDEBARAN_MAS = 20.58;

  /* ESA Hipparcos brightest-stars table. HIP 21421, V = 0.87.
     Variability is not folded in. */
  var ALDEBARAN_V = 0.87;

  /* Jupiter Fact Sheet. Volumetric mean radius. The 1-bar equatorial
     radius 71,492 km is not the diameter. Mean orbital velocities are
     the Earth and Jupiter columns of the orbital table. Mean distance
     from Earth at opposition is 628.81 × 10^6 km. The apparent visual
     magnitude −2.7 is cited on the page and not loaded: no background
     star is cited to put beside it. */
  var JUPITER_RADIUS_KM = 69911;
  var EARTH_SPEED_ON_JUPITER_SHEET = 29.78;
  var JUPITER_SPEED_KM_S = 13.06;
  var JUPITER_OPPOSITION_KM = 628.81e6;

  /* Pluto Fact Sheet. Radius 1,188 km on every radius row.
     Mean orbital velocities are the Earth and Pluto columns.
     Mean distance from Earth at opposition is 5,756.78 × 10^6 km. */
  var PLUTO_RADIUS_KM = 1188;
  var EARTH_SPEED_ON_PLUTO_SHEET = 29.78;
  var PLUTO_SPEED_KM_S = 4.64;
  var PLUTO_OPPOSITION_KM = 5756.78e6;

  /* Buie et al. 2020. The 2017 July 17 figure caption prints a shadow
     velocity of 23.5 km/s and draws the track for a 30 km diameter.
     The abstract's outline is rough dimensions of 20 by 30 km.
     20 km is not the diameter. Heliocentric distance in 2017 is 43.3 AU.
     The paper does not print a separate geocentric distance.
     Gaia G = 12.75 for the July 17 star and mean apparent R = 27 for
     the body are different bandpasses. They are not loaded into the
     flux formula. June 3 was 20.0 km/s, July 10 was 25.0, and 2018
     August 4 was 21.4. Those speeds are not this button. */
  var ARROKOTH_DIAMETER_KM = 30;
  var ARROKOTH_SHORT_KM = 20;
  var ARROKOTH_SPEED_KM_S = 23.5;
  var ARROKOTH_AU = 43.3;

  var DIAMETER_MIN_KM = 0.1;
  var DIAMETER_MAX_KM = 300000;
  var SPEED_MIN = 0.01;
  var SPEED_MAX = 100;
  var DISTANCE_MIN_KM = 1000;
  var DISTANCE_MAX_KM = 1.5e11;
  var OFFSET_MAX_KM = 1e7;
  var LAMBDA_MIN_NM = 100;
  var LAMBDA_MAX_NM = 5000;
  var MAS_MAX = 200;
  var MAG_MIN = -30;
  var MAG_MAX = 30;

  var SUP = {
    "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
    "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹"
  };

  function finiteNumber(x) {
    return typeof x === "number" && isFinite(x);
  }

  function supExp(n) {
    var s = String(n);
    var out = "";
    var i;
    for (i = 0; i < s.length; i++) out += SUP[s.charAt(i)] || s.charAt(i);
    return out;
  }

  function groupInt(n) {
    var neg = n < 0;
    var s = String(Math.abs(n));
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (neg ? "−" : "") + s;
  }

  function trimZeros(frac) {
    return frac.replace(/0+$/, "").replace(/\.$/, "");
  }

  function formatSci(x) {
    if (!finiteNumber(x) || x === 0) return "0";
    var sign = x < 0 ? "−" : "";
    var exp = Math.floor(Math.log(Math.abs(x)) / Math.LN10);
    var mant = Math.abs(x) / Math.pow(10, exp);
    var m = mant.toFixed(3);
    if (Number(m) >= 10) {
      m = (mant / 10).toFixed(3);
      exp += 1;
    }
    if (exp === 0) return sign + m;
    return sign + m + "×10" + supExp(exp);
  }

  function fresnelKm(lambdaM, distanceKm) {
    var lambdaKm = lambdaM / 1000;
    return Math.sqrt(lambdaKm * distanceKm / 2);
  }

  function projectedKm(mas, distanceKm) {
    var rad = (mas * 0.001) / ARCSEC_PER_RAD;
    return rad * distanceKm;
  }

  function chordKm(diameterKm, offsetKm) {
    var radius = diameterKm / 2;
    var b = Math.abs(offsetKm);
    if (b >= radius) return 0;
    return 2 * Math.sqrt(radius * radius - b * b);
  }

  function starFractionAt(rKm, radiusKm, smoothKm) {
    if (!(smoothKm > 0)) return rKm >= radiusKm ? 1 : 0;
    var half = smoothKm / 2;
    var inner = radiusKm - half;
    if (rKm >= radiusKm + half) return 1;
    if (rKm <= inner) return 0;
    return (rKm - inner) / smoothKm;
  }

  function fluxOf(mag) {
    return Math.pow(10, -0.4 * mag);
  }

  function blank(v) {
    return v === null || v === undefined || v === "";
  }

  function inRange(x, lo, hi) {
    return finiteNumber(x) && x >= lo && x <= hi;
  }

  function moon() {
    return {
      id: "moon",
      diameterKm: 2 * MOON_RADIUS_KM,
      speedKmS: MOON_SPEED_KM_S,
      distanceKm: MOON_SMA_KM,
      offsetKm: 0,
      lambdaNm: LAMBDA_V_M * 1e9,
      starMas: ALDEBARAN_MAS,
      starMag: ALDEBARAN_V,
      bodyMag: MOON_MAG
    };
  }

  function jupiter() {
    return {
      id: "jupiter",
      diameterKm: 2 * JUPITER_RADIUS_KM,
      speedKmS: EARTH_SPEED_ON_JUPITER_SHEET - JUPITER_SPEED_KM_S,
      distanceKm: JUPITER_OPPOSITION_KM,
      offsetKm: 0,
      lambdaNm: LAMBDA_V_M * 1e9,
      starMas: null,
      starMag: null,
      bodyMag: null
    };
  }

  function pluto() {
    return {
      id: "pluto",
      diameterKm: 2 * PLUTO_RADIUS_KM,
      speedKmS: EARTH_SPEED_ON_PLUTO_SHEET - PLUTO_SPEED_KM_S,
      distanceKm: PLUTO_OPPOSITION_KM,
      offsetKm: 0,
      lambdaNm: LAMBDA_V_M * 1e9,
      starMas: null,
      starMag: null,
      bodyMag: null
    };
  }

  function arrokoth() {
    return {
      id: "arrokoth",
      diameterKm: ARROKOTH_DIAMETER_KM,
      speedKmS: ARROKOTH_SPEED_KM_S,
      distanceKm: ARROKOTH_AU * AU_KM,
      offsetKm: 0,
      lambdaNm: LAMBDA_V_M * 1e9,
      starMas: null,
      starMag: null,
      bodyMag: null
    };
  }

  function opening() {
    return moon();
  }

  function model(spec) {
    if (!spec) return null;
    if (!inRange(spec.diameterKm, DIAMETER_MIN_KM, DIAMETER_MAX_KM)) return null;
    if (!inRange(spec.speedKmS, SPEED_MIN, SPEED_MAX)) return null;
    if (!inRange(spec.distanceKm, DISTANCE_MIN_KM, DISTANCE_MAX_KM)) return null;
    if (!inRange(spec.offsetKm, 0, OFFSET_MAX_KM)) return null;
    if (!inRange(spec.lambdaNm, LAMBDA_MIN_NM, LAMBDA_MAX_NM)) return null;
    var starMas = blank(spec.starMas) ? null : spec.starMas;
    var starMag = blank(spec.starMag) ? null : spec.starMag;
    var bodyMag = blank(spec.bodyMag) ? null : spec.bodyMag;
    if (starMas !== null && !inRange(starMas, 0, MAS_MAX)) return null;
    if (starMag !== null && !inRange(starMag, MAG_MIN, MAG_MAX)) return null;
    if (bodyMag !== null && !inRange(bodyMag, MAG_MIN, MAG_MAX)) return null;

    var radiusKm = spec.diameterKm / 2;
    var lambdaM = spec.lambdaNm * 1e-9;
    var fresnel = fresnelKm(lambdaM, spec.distanceKm);
    var projected = starMas === null ? null : projectedKm(starMas, spec.distanceKm);
    var smooth = projected === null ? fresnel : Math.max(fresnel, projected);
    var smoothFrom = "fresnel";
    if (projected !== null) {
      if (Math.abs(projected - fresnel) <= 1e-12 * Math.max(fresnel, 1)) smoothFrom = "equal";
      else smoothFrom = projected > fresnel ? "star" : "fresnel";
    }
    var chord = chordKm(spec.diameterKm, spec.offsetKm);
    var centralS = spec.diameterKm / spec.speedKmS;
    var chordS = chord / spec.speedKmS;
    var edgeS = smooth / spec.speedKmS;
    var midR = spec.offsetKm;
    var starMid = starFractionAt(midR, radiusKm, smooth);
    var paired = starMag !== null && bodyMag !== null;
    var fractionLost = null;
    var magDrop = null;
    var residual = null;
    if (paired) {
      var fStar = fluxOf(starMag);
      var fBody = fluxOf(bodyMag);
      var fOut = fStar + fBody;
      var fMid = starMid * fStar + fBody;
      fractionLost = (fOut - fMid) / fOut;
      residual = fMid / fOut;
      if (fMid > 0) magDrop = -2.5 * Math.log(fMid / fOut) / Math.LN10;
    }

    return {
      id: spec.id || "",
      diameterKm: spec.diameterKm,
      radiusKm: radiusKm,
      speedKmS: spec.speedKmS,
      distanceKm: spec.distanceKm,
      distanceAu: spec.distanceKm / AU_KM,
      offsetKm: spec.offsetKm,
      lambdaNm: spec.lambdaNm,
      starMas: starMas,
      starMag: starMag,
      bodyMag: bodyMag,
      fresnelKm: fresnel,
      projectedKm: projected,
      smoothKm: smooth,
      smoothFrom: smoothFrom,
      chordKm: chord,
      centralS: centralS,
      chordS: chordS,
      edgeS: edgeS,
      miss: spec.offsetKm >= radiusKm,
      starMid: starMid,
      paired: paired,
      fractionLost: fractionLost,
      magDrop: magDrop,
      residual: residual
    };
  }

  function curve(spec, n) {
    var m = model(spec);
    if (!m) return [];
    var count = n || 241;
    var half = Math.max(m.radiusKm, m.smoothKm, 1) * 1.35;
    var pts = [];
    var i;
    for (i = 0; i < count; i++) {
      var x = -half + (2 * half * i) / (count - 1);
      var r = Math.sqrt(x * x + m.offsetKm * m.offsetKm);
      var star = starFractionAt(r, m.radiusKm, m.smoothKm);
      var combined = star;
      if (m.paired) {
        var fStar = fluxOf(m.starMag);
        var fBody = fluxOf(m.bodyMag);
        combined = (star * fStar + fBody) / (fStar + fBody);
      }
      pts.push({ xKm: x, tS: x / m.speedKmS, star: star, combined: combined });
    }
    return pts;
  }

  function groupFixed(n, digits) {
    var neg = n < 0;
    var s = Math.abs(n).toFixed(digits);
    var parts = s.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    var out = parts[0];
    if (digits > 0) out += "." + parts[1];
    return (neg ? "−" : "") + out;
  }

  function formatLengthKm(km) {
    if (!finiteNumber(km)) return "—";
    var sign = km < 0 ? "−" : "";
    var abs = Math.abs(km);
    if (abs === 0) return "0 km";
    if (abs < 0.001) return sign + (abs * 1e6).toFixed(2) + " mm";
    if (abs < 1) {
      var metres = abs * 1000;
      var md = metres >= 100 ? 1 : 2;
      return sign + metres.toFixed(md) + " m";
    }
    if (Math.abs(abs - Math.round(abs)) < 1e-6) return sign + groupInt(Math.round(abs)) + " km";
    if (abs >= 100) return groupFixed(km, 1) + " km";
    if (abs >= 10) return groupFixed(km, 2) + " km";
    return groupFixed(km, 3) + " km";
  }

  function formatDuration(s) {
    if (!finiteNumber(s)) return "—";
    if (s === 0) return "0 s";
    var abs = Math.abs(s);
    var core;
    if (abs < 0.001) core = formatSci(abs) + " s";
    else if (abs < 10) core = abs.toFixed(3) + " s";
    else if (abs < 100) core = abs.toFixed(2) + " s";
    else if (Math.abs(abs - Math.round(abs)) < 0.05) core = groupInt(Math.round(abs)) + " s";
    else core = groupFixed(abs, 1) + " s";
    if (abs >= 3600) {
      core += " · " + (abs / 3600).toFixed(3) + " h";
    } else if (abs >= 60) {
      var min = Math.floor(abs / 60 + 1e-10);
      var sec = abs - min * 60;
      var secText = Math.abs(sec - Math.round(sec)) < 0.05 ? String(Math.round(sec)) : sec.toFixed(1);
      core += " · " + min + " min " + secText + " s";
    }
    return core;
  }

  function formatSpeed(v) {
    if (!finiteNumber(v)) return "—";
    var hundred = Math.round(v * 100) / 100;
    if (Math.abs(v - hundred) < 1e-8) {
      return hundred.toFixed(2).replace(/0$/, "") + " km/s";
    }
    return v.toFixed(3) + " km/s";
  }

  function formatMagDrop(dm) {
    if (!finiteNumber(dm)) return "—";
    if (dm === 0) return "0 mag";
    if (dm < 0.001) return formatSci(dm) + " mag";
    if (dm < 0.01) return dm.toFixed(4) + " mag";
    return dm.toFixed(3) + " mag";
  }

  function formatFraction(x) {
    if (!finiteNumber(x)) return "—";
    if (x === 0) return "0";
    if (x >= 0.001 && x <= 1) {
      if (x > 0.9995) return "1";
      return x.toFixed(4);
    }
    return formatSci(x);
  }

  function formatAu(au) {
    if (!finiteNumber(au)) return "—";
    var digits = au >= 10 ? 3 : (au >= 1 ? 3 : 5);
    var s = au.toFixed(digits).replace(/0+$/, "").replace(/\.$/, "");
    return s + " AU";
  }

  function formatPlace(km) {
    if (!finiteNumber(km)) return "—";
    if (km / AU_KM < 0.1) return formatLengthKm(km);
    return formatLengthKm(km) + " (" + formatAu(km / AU_KM) + ")";
  }

  function formatMasInput(mas) {
    if (!finiteNumber(mas)) return "—";
    return mas.toFixed(2) + " mas";
  }

  function roquesScaleKm() {
    /* Roques and Moncuquet 2000 print 1.1 km at 40 AU and 0.4 µm.
       This is that arithmetic. 1.1 is not substituted. */
    return fresnelKm(0.4e-6, 40 * AU_KM);
  }

  function skyScaleKmPerMas(distanceKm) {
    return projectedKm(1, distanceKm);
  }

  function explain(m) {
    if (!m) return "Check the inputs.";
    var bits = "Geometric central duration is " + formatDuration(m.centralS) + ", the diameter " + formatLengthKm(m.diameterKm) + " divided by " + formatSpeed(m.speedKmS) + ".";
    if (m.miss) {
      bits += " The offset " + formatLengthKm(m.offsetKm) + " is outside the radius " + formatLengthKm(m.radiusKm) + ", so the chord is 0.";
    } else if (m.offsetKm === 0) {
      bits += " The offset is the centerline, so the chord is the diameter.";
    } else {
      bits += " At an offset of " + formatLengthKm(m.offsetKm) + " the chord is " + formatLengthKm(m.chordKm) + " and the geometric duration is " + formatDuration(m.chordS) + ".";
    }
    bits += " The Fresnel scale at " + formatPlace(m.distanceKm) + " and " + m.lambdaNm.toFixed(0) + " nm is " + formatLengthKm(m.fresnelKm) + ".";
    if (m.projectedKm === null) {
      bits += " No stellar angular diameter is loaded, so the projected stellar size stays off and the smoothing length is the Fresnel scale.";
    } else {
      bits += " The projected stellar diameter is " + formatLengthKm(m.projectedKm) + ".";
      if (m.smoothFrom === "star") bits += " The star is the larger blur, so the smoothing length is the projected stellar diameter.";
      else if (m.smoothFrom === "fresnel") bits += " Fresnel diffraction is the larger blur, so the smoothing length is the Fresnel scale.";
      else bits += " The two blur lengths match, so either one is the smoothing length.";
    }
    bits += " Each edge of the idealized light curve is spread over " + formatDuration(m.edgeS) + ".";
    if (m.paired) {
      bits += " The fraction of the combined light lost at mid-event is " + formatFraction(m.fractionLost) + ".";
      if (m.magDrop === null) bits += " The star is fully blocked and the body contributes no light, so no residual magnitude is defined.";
      else bits += " The combined magnitude drop is " + formatMagDrop(m.magDrop) + ".";
    } else {
      bits += " Magnitudes are not both loaded, so the curve is the star’s own light and no combined magnitude drop is computed.";
    }
    bits += " Idealized model. Educational approximations, not for event prediction.";
    return bits;
  }

  function explainCase(m) {
    if (!m) return "";
    if (m.id === "moon") {
      return "The Moon button uses twice the volumetric mean radius, 1,737.4 km, the semimajor axis 384,400 km, and the mean orbital velocity 1.022 km/s. That speed is the Moon’s mean motion about Earth. It is not a ground-track speed, and Earth’s rotation is not in it. The equatorial radius 1,738.1 km and the mean-opposition distance 378,000 km are not substituted. Aldebaran’s limb-darkened diameter is 20.58 mas. The uniform-disk 19.96 mas is not substituted. The Moon’s mean-opposition magnitude is −12.74 and Aldebaran’s Hipparcos V is 0.87. Those two are one classroom pair. They are not a magnitude from a particular night.";
    }
    if (m.id === "jupiter") {
      return "The Jupiter button uses twice the volumetric mean radius, 69,911 km. The 1-bar equatorial radius, 71,492 km, is not substituted. The distance is the fact sheet’s mean opposition distance, 628.81 × 10^6 km. The speed is 29.78 − 13.06 km/s, the Earth column minus the Jupiter column. It is a classroom stand-in for opposition, with both mean speeds perpendicular to a radial line of sight. Inclination, eccentricity, and Earth’s rotation are left out. It is not a published shadow velocity. Jupiter’s mean-opposition magnitude −2.7 is not loaded. No background star is cited beside it.";
    }
    if (m.id === "pluto") {
      return "The Pluto button uses twice the fact-sheet radius, 1,188 km, and the mean opposition distance, 5,756.78 × 10^6 km. The speed is 29.78 − 4.64 km/s, the Earth column minus the Pluto column on that sheet. Pluto’s inclination is 17.16°, so a coplanar opposition is a rougher stand-in than Jupiter’s. It is not a published shadow velocity. No background-star magnitude or angular diameter is cited here, so neither is loaded.";
    }
    if (m.id === "arrokoth") {
      var scale = skyScaleKmPerMas(m.distanceKm);
      var micro = 1 / scale * 1000;
      return "The Arrokoth button is the 2017 July 17 campaign. The figure caption prints a shadow velocity of 23.5 km/s and draws the track for a 30 km diameter. The outline in the abstract is a rough 20 by 30 km. 20 km is not substituted, and the body is not a circle. The distance is the paper’s heliocentric 43.3 AU. A separate geocentric distance is not printed, so 43.3 AU is D. One milliarcsecond at that distance is " + formatLengthKm(scale) + ". The paper prints 31.4 km/mas. 31.4 is not substituted. One kilometre is " + micro.toFixed(2) + " µas. The paper’s 32 microarcsec is not substituted. Gaia G = 12.75 and mean R = 27 are different bandpasses and are not combined. June 3 at 20.0 km/s, July 10 at 25.0 km/s, and 2018 August 4 at 21.4 km/s are not this button.";
    }
    return "These inputs are yours. The chord, the Fresnel scale, and the light curve are the formulas on the card. A result here is not a prediction for a station.";
  }

  return {
    AU_M: AU_M,
    AU_KM: AU_KM,
    ARCSEC_PER_RAD: ARCSEC_PER_RAD,
    LAMBDA_V_M: LAMBDA_V_M,
    MOON_RADIUS_KM: MOON_RADIUS_KM,
    MOON_SMA_KM: MOON_SMA_KM,
    MOON_SPEED_KM_S: MOON_SPEED_KM_S,
    MOON_MAG: MOON_MAG,
    ALDEBARAN_MAS: ALDEBARAN_MAS,
    ALDEBARAN_V: ALDEBARAN_V,
    JUPITER_RADIUS_KM: JUPITER_RADIUS_KM,
    EARTH_SPEED_ON_JUPITER_SHEET: EARTH_SPEED_ON_JUPITER_SHEET,
    JUPITER_SPEED_KM_S: JUPITER_SPEED_KM_S,
    JUPITER_OPPOSITION_KM: JUPITER_OPPOSITION_KM,
    PLUTO_RADIUS_KM: PLUTO_RADIUS_KM,
    EARTH_SPEED_ON_PLUTO_SHEET: EARTH_SPEED_ON_PLUTO_SHEET,
    PLUTO_SPEED_KM_S: PLUTO_SPEED_KM_S,
    PLUTO_OPPOSITION_KM: PLUTO_OPPOSITION_KM,
    ARROKOTH_DIAMETER_KM: ARROKOTH_DIAMETER_KM,
    ARROKOTH_SHORT_KM: ARROKOTH_SHORT_KM,
    ARROKOTH_SPEED_KM_S: ARROKOTH_SPEED_KM_S,
    ARROKOTH_AU: ARROKOTH_AU,
    DIAMETER_MIN_KM: DIAMETER_MIN_KM,
    DIAMETER_MAX_KM: DIAMETER_MAX_KM,
    SPEED_MIN: SPEED_MIN,
    SPEED_MAX: SPEED_MAX,
    DISTANCE_MIN_KM: DISTANCE_MIN_KM,
    DISTANCE_MAX_KM: DISTANCE_MAX_KM,
    OFFSET_MAX_KM: OFFSET_MAX_KM,
    LAMBDA_MIN_NM: LAMBDA_MIN_NM,
    LAMBDA_MAX_NM: LAMBDA_MAX_NM,
    fresnelKm: fresnelKm,
    projectedKm: projectedKm,
    chordKm: chordKm,
    starFractionAt: starFractionAt,
    fluxOf: fluxOf,
    moon: moon,
    jupiter: jupiter,
    pluto: pluto,
    arrokoth: arrokoth,
    opening: opening,
    model: model,
    curve: curve,
    formatLengthKm: formatLengthKm,
    formatDuration: formatDuration,
    formatSpeed: formatSpeed,
    formatMagDrop: formatMagDrop,
    formatFraction: formatFraction,
    formatAu: formatAu,
    formatPlace: formatPlace,
    formatMasInput: formatMasInput,
    formatSci: formatSci,
    roquesScaleKm: roquesScaleKm,
    skyScaleKmPerMas: skyScaleKmPerMas,
    explain: explain,
    explainCase: explainCase
  };
});
