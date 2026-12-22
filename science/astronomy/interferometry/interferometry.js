/*! Astronomical interferometry and VLBI.
    Educational approximation. Not for research or safety use.
    Nominal fringe spacing and the classroom resolution used here:
      θ = λ / B
    in radians. Some facilities print λ/(2B), and a synthesized beam
    is a weighted FWHM, not this quotient. Those printed figures stay
    cited on the page and are not substituted.
    Single-dish Rayleigh limit:
      θ_dish = 1.22 λ / D
    Uniform-disk visibility, the classroom approximation:
      V(B) = |2 J1(π B φ / λ) / (π B φ / λ)|
    First null near B φ / λ ≈ 1.22.
    c = 299792458 m/s. 1 AU = 149597870700 m. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.Interferometry = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var C_M_S = 299792458;
  var AU_M = 149597870700;
  var AU_PER_PC = 648000 / Math.PI;
  var PC_M = AU_PER_PC * AU_M;
  var RAD_TO_ARCSEC = (180 / Math.PI) * 3600;
  var RAYLEIGH_FACTOR = 1.22;
  var J1_FIRST_ZERO = 3.8317059702075125;
  var DISCLAIMER = "Educational approximation. Not for research or safety use.";

  /* NASA Moon Fact Sheet: semimajor axis 0.3844 × 10^6 km.
     The same 384,400 km is the Moon circle on the time-dilation desk. */
  var MOON_KM = 384400;
  /* Moon Fact Sheet volumetric mean radius 1,737.4 km.
     Classroom diameter at the semimajor axis: 2 atan(R / d). */
  var MOON_RADIUS_KM = 1737.4;
  var MOON_DIAM_RAD = 2 * Math.atan(MOON_RADIUS_KM / MOON_KM);

  /* NASA Mars Fact Sheet: mean distance at opposition 78.34 × 10^6 km.
     0.5 AU is the rounded classroom companion, not substituted. */
  var MARS_OPPOSITION_KM = 78.34e6;
  var MARS_HALF_AU_M = 0.5 * AU_M;
  /* Mars Fact Sheet: mean apparent diameter at opposition 17.8″. */
  var MARS_DIAM_ARCSEC = 17.8;

  /* Joyce et al. 2020, ApJ 902, 63, Table 2: 168.1 (+27.5, −14.9) pc.
     The abstract prints 168 (+27, −15) pc. Angular diameter 42.28 ± 0.43 mas. */
  var BETELGEUSE_PC = 168.1;
  var BETELGEUSE_DIAM_MAS = 42.28;

  /* GRAVITY Collaboration 2022: R0 = (8277 ± 9) pc.
     EHT 2022 Paper I: ring diameter 51.8 ± 2.3 μas. */
  var SGRA_PC = 8277;
  var SGRA_RING_UAS = 51.8;

  /* EHT 2019 Paper VI: distance 16.8 Mpc. Paper I: ring 42 ± 3 μas. */
  var M87_MPC = 16.8;
  var M87_RING_UAS = 42;

  /* ESO VLTI: Unit Telescopes, maximum 130 m baseline. GRAVITY K-band 2.2 μm. */
  var VLTI_B_M = 130;
  var VLTI_LAMBDA_M = 2.2e-6;
  var VLTI_D_M = 8.2;

  /* CHARA E1–S1 is 330.66 m. The classroom preset uses the rounded 330 m
     the user-facing literature often prints, and the page cites 330.66 m. */
  var CHARA_B_M = 330;
  var CHARA_B_CITED_M = 330.66;
  var CHARA_LAMBDA_M = 1.65e-6;
  var CHARA_D_M = 1;

  /* ALMA Cycle 13 C-10 longest baseline 16.2 km. Classroom preset uses 16 km.
     Band 6 is 1.3 mm. */
  var ALMA_B_M = 16000;
  var ALMA_B_CITED_M = 16200;
  var ALMA_LAMBDA_M = 1.3e-3;
  var ALMA_D_M = 12;

  /* NRAO: VLA A-configuration B_max = 36.4 km. C band listed at 6.0 GHz
     with synthesized beam 0.33″. Q band 45 GHz, 0.043″. Classroom
     wavelengths are 6 cm and 0.7 cm. */
  var VLA_B_M = 36400;
  var VLA_C_LAMBDA_M = 0.06;
  var VLA_Q_LAMBDA_M = 0.007;
  var VLA_D_M = 25;

  /* NRAO: VLBA longest baseline 8,611 km, Mauna Kea to St. Croix. */
  var VLBA_B_M = 8611000;
  var VLBA_LAMBDA_M = 0.013;
  var VLBA_D_M = 25;

  /* EHT 2019: baselines toward M87* up to 10,700 km, λ = 1.3 mm. */
  var EHT_B_M = 10700000;
  var EHT_LAMBDA_M = 1.3e-3;

  var B_MIN_M = 1;
  var B_MAX_M = 2e7;
  var LAMBDA_MIN_M = 1e-7;
  var LAMBDA_MAX_M = 30;
  var D_MIN_M = 0.05;
  var D_MAX_M = 500;
  var PHI_MIN_RAD = 1e-16;
  var PHI_MAX_RAD = 0.02;

  function finitePositive(x) {
    return typeof x === "number" && isFinite(x) && x > 0;
  }

  function wavelengthFromGhz(ghz) {
    if (!finitePositive(ghz)) return null;
    return C_M_S / (ghz * 1e9);
  }

  function ghzFromWavelength(lambdaM) {
    if (!finitePositive(lambdaM)) return null;
    return C_M_S / lambdaM / 1e9;
  }

  function fringeRad(lambdaM, baselineM) {
    if (!finitePositive(lambdaM) || !finitePositive(baselineM)) return null;
    return lambdaM / baselineM;
  }

  function rayleighRad(lambdaM, diameterM) {
    if (!finitePositive(lambdaM) || !finitePositive(diameterM)) return null;
    return RAYLEIGH_FACTOR * lambdaM / diameterM;
  }

  function equivalentDiameterM(baselineM) {
    if (!finitePositive(baselineM)) return null;
    return baselineM;
  }

  function rayleighMatchDiameterM(baselineM) {
    if (!finitePositive(baselineM)) return null;
    return RAYLEIGH_FACTOR * baselineM;
  }

  function linearSizeM(thetaRad, distanceM) {
    if (!finitePositive(thetaRad) || !finitePositive(distanceM)) return null;
    return thetaRad * distanceM;
  }

  function radToArcsec(rad) {
    return rad * RAD_TO_ARCSEC;
  }

  function arcsecToRad(arcsec) {
    return arcsec / RAD_TO_ARCSEC;
  }

  function masToRad(mas) {
    return arcsecToRad(mas / 1000);
  }

  function uasToRad(uas) {
    return masToRad(uas / 1000);
  }

  /* Cephes-style J1. Accurate enough for the classroom visibility curve. */
  function besselJ1(x) {
    var ax = Math.abs(x);
    var y, z, p, q, xx, r;
    if (ax < 8) {
      y = x * x;
      p = x * (72362614232.0 + y * (-7895059235.0 + y * (242396853.1
        + y * (-2972611.439 + y * (15704.48260 + y * (-30.16036606))))));
      q = 144725228442.0 + y * (2300535178.0 + y * (18583304.74
        + y * (99447.43394 + y * (376.9991397 + y * 1.0))));
      return p / q;
    }
    z = 8 / ax;
    y = z * z;
    xx = ax - 2.356194491;
    p = 1 + y * (0.183105e-2 + y * (-0.3516396496e-4
      + y * (0.2457520174e-5 + y * (-0.240337019e-6))));
    q = 0.04687499995 + y * (-0.2002690873e-3
      + y * (0.8449199096e-5 + y * (-0.88228987e-6
      + y * 0.105787412e-6)));
    r = Math.sqrt(0.636619772 / ax) * (Math.cos(xx) * p - z * Math.sin(xx) * q);
    return x < 0 ? -r : r;
  }

  function visibilityUniformDisk(baselineM, phiRad, lambdaM) {
    if (!finitePositive(baselineM) || !finitePositive(lambdaM)) return null;
    if (!(typeof phiRad === "number" && isFinite(phiRad)) || phiRad < 0) return null;
    if (phiRad === 0) return 1;
    var x = Math.PI * baselineM * phiRad / lambdaM;
    if (x === 0) return 1;
    return Math.abs(2 * besselJ1(x) / x);
  }

  function spatialFrequency(baselineM, phiRad, lambdaM) {
    if (!finitePositive(baselineM) || !finitePositive(lambdaM)) return null;
    if (!(typeof phiRad === "number" && isFinite(phiRad)) || phiRad < 0) return null;
    return baselineM * phiRad / lambdaM;
  }

  function resolveClass(vis, bPhiOverLambda) {
    if (vis === null || bPhiOverLambda === null) return null;
    if (bPhiOverLambda >= RAYLEIGH_FACTOR || vis < 0.1) return "resolved";
    if (vis >= 0.9) return "unresolved";
    return "partially resolved";
  }

  function formatFixed(x, digits) {
    if (!(typeof x === "number" && isFinite(x))) return "—";
    var n = Number(x.toFixed(digits));
    var sign = n < 0 ? "−" : "";
    return sign + Math.abs(n).toFixed(digits);
  }

  function formatSci(x, digits) {
    if (!(typeof x === "number" && isFinite(x))) return "—";
    if (x === 0) return "0";
    var exp = Math.floor(Math.log10(Math.abs(x)));
    var mant = x / Math.pow(10, exp);
    return formatFixed(mant, digits) + " × 10^" + exp;
  }

  function formatAngle(rad) {
    if (!finitePositive(rad) && rad !== 0) return "—";
    var uas = radToArcsec(rad) * 1e6;
    var mas = uas / 1000;
    var arcsec = mas / 1000;
    if (uas < 1) return formatSci(rad, 3) + " rad · " + formatFixed(uas, 3) + " μas";
    if (mas < 1) return formatFixed(uas, 2) + " μas · " + formatSci(rad, 3) + " rad";
    if (arcsec < 1) return formatFixed(mas, 3) + " mas · " + formatFixed(uas, 1) + " μas";
    if (arcsec < 60) return formatFixed(arcsec, 3) + "″ · " + formatFixed(mas, 2) + " mas";
    return formatFixed(arcsec / 60, 3) + "′ · " + formatFixed(arcsec, 2) + "″";
  }

  function formatAngleAll(rad) {
    if (!(typeof rad === "number" && isFinite(rad))) return "—";
    var arcsec = radToArcsec(rad);
    return formatSci(rad, 4) + " rad · "
      + formatFixed(arcsec, 6) + "″ · "
      + formatFixed(arcsec * 1000, 3) + " mas · "
      + formatFixed(arcsec * 1e6, 2) + " μas";
  }

  function formatLength(m) {
    if (!(typeof m === "number" && isFinite(m))) return "—";
    var am = Math.abs(m);
    if (am < 1e-3) return formatFixed(m * 1e6, 2) + " μm";
    if (am < 1) return formatFixed(m * 1000, 3) + " mm";
    if (am < 1000) return formatFixed(m, 3) + " m";
    if (am < AU_M / 20) return formatFixed(m / 1000, 3) + " km";
    if (am < PC_M / 20) return formatFixed(m / AU_M, 4) + " AU";
    if (am < 1e6 * PC_M) return formatFixed(m / PC_M, 3) + " pc";
    return formatFixed(m / (1e6 * PC_M), 3) + " Mpc";
  }

  function formatBaseline(m) {
    if (!finitePositive(m)) return "—";
    if (m < 1000) return formatFixed(m, m >= 100 ? 2 : 3) + " m";
    if (m < 1e6) return formatFixed(m / 1000, 3) + " km";
    return formatFixed(m / 1000, 1).replace(/\.0$/, "") + " km";
  }

  function formatWavelength(m) {
    if (!finitePositive(m)) return "—";
    if (m < 1e-5) return formatFixed(m * 1e6, 3) + " μm";
    if (m < 0.003) return formatFixed(m * 1000, 3) + " mm";
    if (m < 1) return formatFixed(m * 100, 3) + " cm";
    return formatFixed(m, 3) + " m";
  }

  function targets() {
    return [
      {
        id: "moon",
        name: "Moon",
        distanceM: MOON_KM * 1000,
        phiRad: MOON_DIAM_RAD,
        note: "Moon Fact Sheet semimajor axis 384,400 km and volumetric radius 1,737.4 km. The diameter is 2 atan(R / d)."
      },
      {
        id: "mars",
        name: "Mars at mean opposition",
        distanceM: MARS_OPPOSITION_KM * 1000,
        phiRad: arcsecToRad(MARS_DIAM_ARCSEC),
        note: "Mars Fact Sheet mean opposition distance 78.34 × 10^6 km and mean apparent diameter 17.8″. 0.5 AU is the rounded companion."
      },
      {
        id: "betelgeuse",
        name: "Betelgeuse",
        distanceM: BETELGEUSE_PC * PC_M,
        phiRad: masToRad(BETELGEUSE_DIAM_MAS),
        note: "Joyce et al. 2020 Table 2, 168.1 pc, and angular diameter 42.28 mas."
      },
      {
        id: "sgra",
        name: "Sgr A*",
        distanceM: SGRA_PC * PC_M,
        phiRad: uasToRad(SGRA_RING_UAS),
        note: "GRAVITY 2022, 8277 pc. EHT 2022 ring 51.8 μas."
      },
      {
        id: "m87",
        name: "M87*",
        distanceM: M87_MPC * 1e6 * PC_M,
        phiRad: uasToRad(M87_RING_UAS),
        note: "EHT 2019, 16.8 Mpc, ring 42 μas."
      }
    ];
  }

  function targetById(id) {
    var list = targets();
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function presets() {
    return [
      {
        id: "vlti",
        name: "VLTI / GRAVITY",
        button: "VLTI · 130 m",
        baselineM: VLTI_B_M,
        lambdaM: VLTI_LAMBDA_M,
        dishM: VLTI_D_M,
        targetId: "sgra",
        note: "ESO: Unit Telescopes, maximum 130 m baseline. GRAVITY K-band 2.2 μm. λ/B is the classroom fringe spacing. GRAVITY first light prints λ/(2B) ≈ 1.7 mas. ESO’s public page says up to 3 mas."
      },
      {
        id: "chara",
        name: "CHARA Array",
        button: "CHARA · 330 m",
        baselineM: CHARA_B_M,
        lambdaM: CHARA_LAMBDA_M,
        dishM: CHARA_D_M,
        targetId: "betelgeuse",
        note: "Classroom 330 m and 1.65 μm. CHARA’s E1–S1 baseline is 330.66 m. The facility prints 0.5 λ/B, 0.52 mas in H at 1.67 μm on 331 m. Those figures are not substituted."
      },
      {
        id: "alma",
        name: "ALMA 16 km",
        button: "ALMA · 16 km",
        baselineM: ALMA_B_M,
        lambdaM: ALMA_LAMBDA_M,
        dishM: ALMA_D_M,
        targetId: "mars",
        note: "Classroom 16 km and 1.3 mm. Cycle 13 C-10 lists L_max = 16.2 km. Band 6 at 230 GHz has a guideline beam of 0.022″ to 0.025″, a synthesized FWHM, not λ/B."
      },
      {
        id: "vla-c",
        name: "VLA A · 6 cm",
        button: "VLA A · 6 cm",
        baselineM: VLA_B_M,
        lambdaM: VLA_C_LAMBDA_M,
        dishM: VLA_D_M,
        targetId: "moon",
        note: "NRAO A-configuration B_max = 36.4 km. Classroom λ = 6 cm. The OSS lists C band at 6.0 GHz with synthesized beam 0.33″. That FWHM is not substituted."
      },
      {
        id: "vla-q",
        name: "VLA A · 0.7 cm",
        button: "VLA A · 0.7 cm",
        baselineM: VLA_B_M,
        lambdaM: VLA_Q_LAMBDA_M,
        dishM: VLA_D_M,
        targetId: "moon",
        note: "Same 36.4 km. Classroom λ = 0.7 cm. NRAO lists Q band at 45 GHz with synthesized beam 0.043″. That FWHM is not substituted."
      },
      {
        id: "vlba",
        name: "VLBA",
        button: "VLBA · 8,611 km",
        baselineM: VLBA_B_M,
        lambdaM: VLBA_LAMBDA_M,
        dishM: VLBA_D_M,
        targetId: "sgra",
        note: "NRAO: longest baseline 8,611 km, Mauna Kea to St. Croix. Classroom λ = 1.3 cm. The OSS HPBW formula is 2063 × λ_cm / B_km mas, the same λ/B scale."
      },
      {
        id: "eht",
        name: "Event Horizon Telescope",
        button: "EHT · 10,700 km",
        baselineM: EHT_B_M,
        lambdaM: EHT_LAMBDA_M,
        dishM: ALMA_D_M,
        targetId: "m87",
        note: "EHT 2019: baselines toward M87* up to 10,700 km at 1.3 mm, theoretical diffraction limit ∼25 μas. Ring diameters 42 ± 3 μas (M87*) and 51.8 ± 2.3 μas (Sgr A*)."
      }
    ];
  }

  function presetById(id) {
    var list = presets();
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function solve(input) {
    var baselineM = input && input.baselineM;
    var lambdaM = input && input.lambdaM;
    var dishM = input && input.dishM;
    var targetId = (input && input.targetId) || "m87";
    var phiRad = input && input.phiRad;
    var target = targetById(targetId) || targetById("m87");
    if (!finitePositive(baselineM) || baselineM < B_MIN_M || baselineM > B_MAX_M) {
      return { ok: false, error: "Baseline from 1 m to 20,000 km." };
    }
    if (!finitePositive(lambdaM) || lambdaM < LAMBDA_MIN_M || lambdaM > LAMBDA_MAX_M) {
      return { ok: false, error: "Wavelength from 0.1 μm to 30 m." };
    }
    if (dishM !== null && dishM !== undefined && dishM !== "") {
      if (!finitePositive(dishM) || dishM < D_MIN_M || dishM > D_MAX_M) {
        return { ok: false, error: "Dish diameter from 5 cm to 500 m, or leave it blank." };
      }
    } else {
      dishM = null;
    }
    if (phiRad === null || phiRad === undefined || phiRad === "") {
      phiRad = target && target.phiRad ? target.phiRad : masToRad(1);
    }
    if (!(typeof phiRad === "number" && isFinite(phiRad)) || phiRad < 0 || phiRad > PHI_MAX_RAD) {
      return { ok: false, error: "Source diameter from 0 to about 1 degree." };
    }

    var theta = fringeRad(lambdaM, baselineM);
    var dishTheta = dishM ? rayleighRad(lambdaM, dishM) : null;
    var vis = visibilityUniformDisk(baselineM, phiRad, lambdaM);
    var bpf = spatialFrequency(baselineM, phiRad, lambdaM);
    var klass = resolveClass(vis, bpf);
    var linear = linearSizeM(theta, target.distanceM);
    var ghz = ghzFromWavelength(lambdaM);
    var why = "θ = λ / B. λ = " + formatWavelength(lambdaM)
      + ", B = " + formatBaseline(baselineM)
      + ". The fringe spacing is " + formatAngleAll(theta)
      + ". A filled aperture of diameter B has the same λ/B scale. "
      + "Rayleigh’s 1.22 λ/D equals that scale when D = 1.22 B = "
      + formatBaseline(rayleighMatchDiameterM(baselineM)) + ". "
      + "Sensitivity still follows the collecting area of the dishes, not B. "
      + DISCLAIMER;

    return {
      ok: true,
      baselineM: baselineM,
      lambdaM: lambdaM,
      dishM: dishM,
      phiRad: phiRad,
      target: target,
      thetaRad: theta,
      thetaText: formatAngle(theta),
      thetaAllText: formatAngleAll(theta),
      dishThetaRad: dishTheta,
      dishThetaText: dishTheta ? formatAngle(dishTheta) : "—",
      equivM: equivalentDiameterM(baselineM),
      equivText: formatBaseline(equivalentDiameterM(baselineM)),
      rayleighMatchM: rayleighMatchDiameterM(baselineM),
      rayleighMatchText: formatBaseline(rayleighMatchDiameterM(baselineM)),
      linearM: linear,
      linearText: formatLength(linear),
      vis: vis,
      visText: vis === null ? "—" : formatFixed(vis, 4),
      bpf: bpf,
      bpfText: bpf === null ? "—" : (bpf >= 100 ? formatSci(bpf, 3) : formatFixed(bpf, 4)),
      klass: klass,
      ghz: ghz,
      ghzText: ghz >= 1 ? formatFixed(ghz, 3) + " GHz" : formatFixed(ghz * 1000, 3) + " MHz",
      why: why
    };
  }

  function opening() {
    var p = presetById("eht");
    return solve({
      baselineM: p.baselineM,
      lambdaM: p.lambdaM,
      dishM: p.dishM,
      targetId: p.targetId,
      phiRad: targetById(p.targetId).phiRad
    });
  }

  function presetSolve(id) {
    var p = presetById(id);
    if (!p) return { ok: false };
    var t = targetById(p.targetId);
    return solve({
      baselineM: p.baselineM,
      lambdaM: p.lambdaM,
      dishM: p.dishM,
      targetId: p.targetId,
      phiRad: t && t.phiRad ? t.phiRad : masToRad(1)
    });
  }

  return {
    C_M_S: C_M_S,
    AU_M: AU_M,
    PC_M: PC_M,
    RAD_TO_ARCSEC: RAD_TO_ARCSEC,
    RAYLEIGH_FACTOR: RAYLEIGH_FACTOR,
    J1_FIRST_ZERO: J1_FIRST_ZERO,
    DISCLAIMER: DISCLAIMER,
    MOON_KM: MOON_KM,
    MOON_RADIUS_KM: MOON_RADIUS_KM,
    MOON_DIAM_RAD: MOON_DIAM_RAD,
    MARS_DIAM_ARCSEC: MARS_DIAM_ARCSEC,
    MARS_OPPOSITION_KM: MARS_OPPOSITION_KM,
    BETELGEUSE_PC: BETELGEUSE_PC,
    BETELGEUSE_DIAM_MAS: BETELGEUSE_DIAM_MAS,
    SGRA_PC: SGRA_PC,
    SGRA_RING_UAS: SGRA_RING_UAS,
    M87_MPC: M87_MPC,
    M87_RING_UAS: M87_RING_UAS,
    VLTI_B_M: VLTI_B_M,
    CHARA_B_M: CHARA_B_M,
    CHARA_B_CITED_M: CHARA_B_CITED_M,
    ALMA_B_M: ALMA_B_M,
    ALMA_B_CITED_M: ALMA_B_CITED_M,
    VLA_B_M: VLA_B_M,
    VLBA_B_M: VLBA_B_M,
    EHT_B_M: EHT_B_M,
    EHT_LAMBDA_M: EHT_LAMBDA_M,
    wavelengthFromGhz: wavelengthFromGhz,
    ghzFromWavelength: ghzFromWavelength,
    fringeRad: fringeRad,
    rayleighRad: rayleighRad,
    equivalentDiameterM: equivalentDiameterM,
    rayleighMatchDiameterM: rayleighMatchDiameterM,
    linearSizeM: linearSizeM,
    radToArcsec: radToArcsec,
    masToRad: masToRad,
    uasToRad: uasToRad,
    besselJ1: besselJ1,
    visibilityUniformDisk: visibilityUniformDisk,
    spatialFrequency: spatialFrequency,
    resolveClass: resolveClass,
    formatFixed: formatFixed,
    formatSci: formatSci,
    formatAngle: formatAngle,
    formatAngleAll: formatAngleAll,
    formatLength: formatLength,
    formatBaseline: formatBaseline,
    formatWavelength: formatWavelength,
    targets: targets,
    targetById: targetById,
    presets: presets,
    presetById: presetById,
    solve: solve,
    presetSolve: presetSolve,
    opening: opening
  };
});
