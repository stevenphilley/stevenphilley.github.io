/*! Cosmic-ray muons and the primary spectrum.
    Educational approximation. Not for research or safety use.
    Survival: constant speed, flat vertical path, no energy loss, no scattering.
    t = L / (β c). Survival without relativity is exp(−t/τ).
    With time dilation it is exp(−t/(γ τ)).
    Length contraction is the same number: the muon-frame path is L/γ,
    so the proper time is t/γ.
    Sea-level intensity uses the PDG approximate vertical integral
    I0 = 70 m^−2 s^−1 sr^−1 and I(θ) = I0 cos^2 θ.
    The primary curve is the PDG nucleon formula extended with the
    2024 review’s ∼ indexes. It is a schematic, not a fit. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.CosmicRays = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* SI metre and second. NIST exact. */
  var C_M_S = 299792458;
  /* PDG listing, OUR AVERAGE. The ±0.0000022 is not folded in. */
  var TAU_S = 2.1969811e-6;
  /* PDG listing, MeV. The ±0.0000023 is not folded in. */
  var MU_MEV = 105.6583755;
  var MU_GEV = MU_MEV / 1000;
  /* PDG Cosmic Rays, the approximate vertical integral above 1 GeV/c.
     Recent measurements favoring 10–15% lower are not substituted. */
  var I0 = 70;
  /* PDG 2022 eq. (30.2). α ≈ 2.7. Nucleons, not the all-particle flux. */
  var NUCLEON_NORM = 1.8e4;
  var INDEX_LOW = 2.7;
  /* PDG 2024: ∼3 at the knee, ∼3.3 at the second knee, ∼2.5 above the ankle.
     The curve uses those central figures. A textbook ∼3.1 is not drawn. */
  var INDEX_KNEE = 3.0;
  var INDEX_SECOND = 3.3;
  var INDEX_ANKLE = 2.5;
  /* Schematic marker for “a few PeV”. PDG 2024 does not print 3×10^15.
     The 2022 review puts the steepening between 10^15 and 10^16 eV. */
  var KNEE_EV = 3e15;
  /* ∼100 PeV. 100 × 10^15 eV. KASCADE-Grande’s near 8×10^16 eV is not substituted. */
  var SECOND_KNEE_EV = 1e17;
  /* PDG 2024: a flattening around 5 EeV. The 2022 “around 10^18.5 eV” is not substituted. */
  var ANKLE_EV = 5e18;
  /* PDG 2022: GZK feature around 5×10^19 eV. PDG 2024: suppression starting around 50 EeV.
     50 EeV is 5×10^19 eV. The curve does not change index here. */
  var GZK_EV = 5e19;
  /* Bird et al. 1995 abstract: (3.2 ± 0.9) × 10^20 eV. The ±0.9 is not folded into the mark. */
  var OMG_EV = 3.2e20;
  /* Telescope Array, Science 2023: 244 EeV central value.
     244 × 10^18 eV = 2.44 × 10^20 eV.
     ±29 (stat.) +51/−76 (syst.) EeV are not folded into the mark. */
  var AMATERASU_EV = 2.44e20;
  /* Magnien, CLEA Cahiers Clairaut 139, a teaching summary of the film:
     a descent of 1907 m. The 1963 abstract does not print this metre figure
     in the sentences used here. Not a re-survey. */
  var FRISCH_M = 1907;
  /* Frisch & Smith 1963 abstract: speeds between 0.9950c and 0.9954c. */
  var FRISCH_BETA_LOW = 0.9950;
  var FRISCH_BETA_HIGH = 0.9954;
  /* Their printed factors. Not recomputed from the speeds. */
  var FRISCH_OBSERVED = 8.8;
  var FRISCH_OBSERVED_ERR = 0.8;
  var FRISCH_GEOMETRY = 8.4;
  var FRISCH_GEOMETRY_ERR = 2;
  /* PDG: produced typically at 15 km. Mean energy at the ground ≈ 4 GeV.
     The 2.4 GeV example has a decay length they round to 15 km. */
  var PROD_M = 15000;
  var MEAN_GEV = 4;
  var EXAMPLE_GEV = 2.4;
  var PDG_DECAY_KM = 15;
  /* Assumed areas. Not a measured hand or body.
     0.01 m² is a square 10 cm on a side.
     0.50 m² is the same assumed slab the neutrino desk uses. */
  var PALM_M2 = 0.01;
  var BODY_M2 = 0.5;
  var ZENITH_MAX_DEG = 70;

  var E_MIN = 0.15;
  var E_MAX = 10000;
  var L_MIN_M = 50;
  var L_MAX_M = 40000;
  var AREA_MIN = 1e-6;
  var AREA_MAX = 100;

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

  function formatGamma(g) {
    if (!finite(g) || g < 1) return "—";
    if (g >= 1000) return formatSci(g, 6);
    return formatFixed(g, 6);
  }

  function formatBeta(b) {
    if (!finite(b) || b < 0 || b >= 1) return "—";
    return formatFixed(b, 6);
  }

  function formatGeV(e) {
    if (!finite(e) || e <= 0) return "—";
    if (e >= 1000 || e < 0.01) return formatSci(e, 6) + " GeV";
    return formatFixed(e, 6) + " GeV";
  }

  function formatUs(t) {
    if (!finite(t)) return "—";
    var us = t * 1e6;
    if (us !== 0 && (Math.abs(us) < 0.0001 || Math.abs(us) >= 1e6)) return formatSci(us, 6) + " µs";
    return formatFixed(us, 6) + " µs";
  }

  function formatSurvival(x) {
    if (!finite(x) || x < 0) return "—";
    if (x === 0) return "0";
    if (x >= 0.0001) return formatFixed(x, 6);
    return formatSci(x, 6);
  }

  function formatKm(m) {
    if (!finite(m)) return "—";
    if (Math.abs(m) >= 1000) return formatFixed(m / 1000, 4) + " km";
    return formatFixed(m, 3) + " m";
  }

  function formatRate(x) {
    if (!finite(x)) return "—";
    var ax = Math.abs(x);
    if (ax !== 0 && (ax < 0.0001 || ax >= 1e6)) return formatSci(x, 6);
    return formatFixed(x, 6);
  }

  function gammaFromBeta(beta) {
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

  function gammaFromEnergy(gev) {
    if (!finite(gev) || gev <= MU_GEV) return NaN;
    return gev / MU_GEV;
  }

  function energyFromGamma(g) {
    if (!finite(g) || g < 1) return NaN;
    return g * MU_GEV;
  }

  /* Mean lab path β c γ τ. The β → 1 limit is c γ τ. */
  function decayLengthM(gev) {
    var g = gammaFromEnergy(gev);
    var b = betaFromGamma(g);
    if (!finite(g) || !finite(b)) return NaN;
    return b * C_M_S * g * TAU_S;
  }

  function decayLengthBeta1M(gev) {
    var g = gammaFromEnergy(gev);
    if (!finite(g)) return NaN;
    return C_M_S * g * TAU_S;
  }

  function survivalModel(distanceM, beta) {
    if (!finite(distanceM) || distanceM <= 0) return null;
    if (!finite(beta) || beta <= 0 || beta >= 1) return null;
    var g = gammaFromBeta(beta);
    var t = distanceM / (beta * C_M_S);
    var classical = Math.exp(-t / TAU_S);
    var dilated = Math.exp(-t / (g * TAU_S));
    return {
      distanceM: distanceM,
      beta: beta,
      gamma: g,
      energyGeV: energyFromGamma(g),
      tEarthS: t,
      tProperS: t / g,
      lengthMuonM: distanceM / g,
      survClassical: classical,
      survRel: dilated,
      decayLengthM: beta * C_M_S * g * TAU_S
    };
  }

  function parseEnergy(text) {
    if (text == null) return NaN;
    var s = String(text).trim().replace(/,/g, "").replace(/−/g, "-");
    if (!s) return NaN;
    var n = Number(s);
    return finite(n) ? n : NaN;
  }

  function energyError(gev) {
    if (!finite(gev)) return "Energy in GeV, a number above the rest energy.";
    if (gev <= MU_GEV) return "Energy must be above the rest energy, 0.105658 GeV.";
    if (gev < E_MIN || gev > E_MAX) return "Energy from 0.15 to 10,000 GeV.";
    return "";
  }

  function distanceError(m) {
    if (!finite(m)) return "Distance in kilometres, a positive number.";
    if (m < L_MIN_M || m > L_MAX_M) return "Distance from 0.05 to 40 km.";
    return "";
  }

  function opening() {
    return survivalModel(PROD_M, betaFromGamma(gammaFromEnergy(MEAN_GEV)));
  }

  function presetById(id) {
    var i;
    for (i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].id === id) return PRESETS[i];
    }
    return null;
  }

  function modelPreset(id) {
    var p = presetById(id);
    if (!p) return null;
    if (finite(p.beta)) return survivalModel(p.distanceM, p.beta);
    return survivalModel(p.distanceM, betaFromGamma(gammaFromEnergy(p.energyGeV)));
  }

  var PRESETS = [
    {
      id: "ground",
      label: "4 GeV · 15 km",
      energyGeV: MEAN_GEV,
      distanceM: PROD_M,
      note: "PDG mean energy at the ground, about 4 GeV, held constant over the typical 15 km production altitude. Energy loss is not integrated."
    },
    {
      id: "frisch-low",
      label: "Frisch & Smith · 0.9950c",
      beta: FRISCH_BETA_LOW,
      distanceM: FRISCH_M,
      note: "Abstract’s low end of the Mt. Washington speed window. Descent 1907 m is the CLEA summary, not a figure in the abstract sentences used here."
    },
    {
      id: "frisch-high",
      label: "Frisch & Smith · 0.9954c",
      beta: FRISCH_BETA_HIGH,
      distanceM: FRISCH_M,
      note: "Abstract’s high end of the same speed window. Same 1907 m descent."
    },
    {
      id: "pdg-2.4",
      label: "2.4 GeV · their 15 km",
      energyGeV: EXAMPLE_GEV,
      distanceM: PDG_DECAY_KM * 1000,
      note: "PDG’s example: 2.4 GeV muons, decay length rounded to 15 km. This page’s γβcτ is printed beside that round 15 km and is not substituted for it."
    }
  ];

  function whySurvival(sc, preset) {
    if (!sc) return "Educational approximation. Not for research or safety use.";
    var lines = [];
    lines.push("β = " + formatBeta(sc.beta) + ". γ = 1 / √(1 − β²) = " + formatGamma(sc.gamma) + ".");
    lines.push("Total energy is γ × 105.6583755 MeV = " + formatGeV(sc.energyGeV) + ".");
    lines.push("Earth-frame flight time is L / (β c) = " + formatUs(sc.tEarthS) + ".");
    lines.push("Without relativity the survival fraction is exp(−t/τ) = " + formatSurvival(sc.survClassical) + ".");
    lines.push("With time dilation it is exp(−t/(γ τ)) = " + formatSurvival(sc.survRel) + ".");
    lines.push("Length contraction: the path in the muon frame is L/γ = " + formatKm(sc.lengthMuonM) + ", so the proper time is " + formatUs(sc.tProperS) + ". The exponential is the same number.");
    lines.push("τ is the PDG mean life, 2.1969811 µs. c is 299,792,458 m/s. The speed is constant. Ionization loss is not integrated.");
    if (preset && preset.id.indexOf("frisch") === 0) {
      lines.push("Frisch and Smith 1963 selected speeds from 0.9950c to 0.9954c. They print an observed time-dilation factor 8.8 ± 0.8 and a geometry factor 8.4 ± 2. Those factors are not this survival ratio, and 8.4 ± 2 is not replaced by " + formatGamma(sc.gamma) + ".");
      lines.push("The 1907 m descent is from Magnien’s account of the film in Cahiers Clairaut 139. The abstract does not print that metre figure in the sentences used here.");
    }
    if (preset && preset.id === "pdg-2.4") {
      lines.push("At 2.4 GeV this page’s mean lab path γβcτ is " + formatKm(decayLengthM(EXAMPLE_GEV)) + ". The β → 1 length γcτ is " + formatKm(decayLengthBeta1M(EXAMPLE_GEV)) + ". PDG rounds the decay length to 15 km. 15 km is the distance on the card. It is not replaced.");
    }
    if (preset && preset.id === "ground") {
      lines.push("PDG says muons are produced typically at 15 km and that the mean energy at the ground is about 4 GeV. They also lose about 2 GeV on the way down. That loss is named and not integrated, so 4 GeV is held fixed.");
    }
    lines.push("Educational approximation. Not for research or safety use. Not a shower simulation and not a dose.");
    return lines.join(" ");
  }

  function fluxModel(areaM2, zenithDeg) {
    if (!finite(areaM2) || !finite(zenithDeg)) return null;
    var rad = zenithDeg * Math.PI / 180;
    var cos = Math.cos(rad);
    var intensity = I0 * cos * cos;
    var perSrPerS = intensity * cos * areaM2;
    var hemiPerS = (Math.PI / 2) * I0 * areaM2;
    return {
      areaM2: areaM2,
      zenithDeg: zenithDeg,
      intensity: intensity,
      perSrPerS: perSrPerS,
      perSrPerMin: perSrPerS * 60,
      hemiPerS: hemiPerS,
      hemiPerMin: hemiPerS * 60,
      palmPerS: (Math.PI / 2) * I0 * PALM_M2,
      bodyPerS: (Math.PI / 2) * I0 * BODY_M2,
      cm2PerMin: (Math.PI / 2) * I0 * 1e-4 * 60
    };
  }

  function areaError(a) {
    if (!finite(a)) return "Area in square metres, a positive number.";
    if (a < AREA_MIN || a > AREA_MAX) return "Area from 10^−6 to 100 m².";
    return "";
  }

  function zenithError(deg) {
    if (!finite(deg)) return "Zenith angle in degrees.";
    if (deg < 0 || deg > ZENITH_MAX_DEG) return "Zenith angle from 0° to 70°.";
    return "";
  }

  function whyFlux(fx) {
    if (!fx) return "Educational approximation. Not for research or safety use.";
    return [
      "I(θ) = 70 cos²θ = " + formatRate(fx.intensity) + " m^−2 s^−1 sr^−1 at " + formatFixed(fx.zenithDeg, 1) + "°.",
      "A horizontal detector in a 1 sr patch also picks up cosθ from the projected area, so the rate is I(θ) cosθ × A × 60 = " + formatRate(fx.perSrPerMin) + " counts per minute.",
      "One steradian is an assumed patch, not a measured acceptance.",
      "The whole upper hemisphere for the same horizontal area is (π/2) × 70 × A = " + formatRate(fx.hemiPerS) + " per second, which is " + formatRate(fx.hemiPerMin) + " per minute. That integral does not use the single angle.",
      "For 1 cm² the hemisphere integral is " + formatRate(fx.cm2PerMin) + " per minute. PDG’s familiar “about 1 cm^−2 min^−1” is the same paragraph’s round figure. It is not substituted.",
      "An assumed palm of 0.01 m², a square 10 cm on a side, gives " + formatRate(fx.palmPerS) + " per second through the hemisphere. An assumed 0.50 m² body gives " + formatRate(fx.bodyPerS) + " per second. Neither area is a measurement.",
      "Recent measurements that sit 10–15% below 70 are not folded in. The cos²θ law is the PDG overall distribution for muons around 3 GeV, not the high-energy secθ form. The angle stops at 70°, where that review still neglects Earth curvature in the extrapolation formula.",
      "Educational approximation. Not for research or safety use. Not a dose."
    ].join(" ");
  }

  function gevFromEv(ev) {
    return ev / 1e9;
  }

  /* Schematic differential flux, nucleon-style units:
     m^−2 s^−1 sr^−1 GeV^−1. Continuous at the breaks.
     Below the knee it is the PDG formula. Above the knee the index
     changes are the 2024 ∼ figures and the height is not a fit. */
  function spectrumAtEv(ev) {
    var E = gevFromEv(ev);
    if (!finite(E) || E <= 0) return NaN;
    var knee = gevFromEv(KNEE_EV);
    var second = gevFromEv(SECOND_KNEE_EV);
    var ankle = gevFromEv(ANKLE_EV);
    if (E <= knee) return NUCLEON_NORM * Math.pow(E, -INDEX_LOW);
    var f = NUCLEON_NORM * Math.pow(knee, -INDEX_LOW);
    if (E <= second) return f * Math.pow(E / knee, -INDEX_KNEE);
    f *= Math.pow(second / knee, -INDEX_KNEE);
    if (E <= ankle) return f * Math.pow(E / second, -INDEX_SECOND);
    f *= Math.pow(ankle / second, -INDEX_SECOND);
    return f * Math.pow(E / ankle, -INDEX_ANKLE);
  }

  function spectrumMarks() {
    return [
      { id: "gev", name: "1 GeV anchor", ev: 1e9, note: "PDG nucleon formula, 1.8×10^4 at 1 GeV." },
      { id: "knee", name: "Knee marker", ev: KNEE_EV, note: "Schematic point for a few PeV. Not a fitted break." },
      { id: "second", name: "Second knee", ev: SECOND_KNEE_EV, note: "∼100 PeV. Index drawn as 3.3." },
      { id: "ankle", name: "Ankle", ev: ANKLE_EV, note: "Around 5 EeV. Index drawn as 2.5." },
      { id: "gzk", name: "GZK region", ev: GZK_EV, note: "Around 5×10^19 eV. The line does not steepen further." },
      { id: "omg", name: "Oh-My-God", ev: OMG_EV, note: "Bird et al. 1995, 3.2×10^20 eV. A single event, not a flux." },
      { id: "amaterasu", name: "TA 2021", ev: AMATERASU_EV, note: "244 EeV central value. A single event, not a flux." }
    ];
  }

  function formatEv(ev) {
    if (!finite(ev) || ev <= 0) return "—";
    return formatSci(ev, 2) + " eV";
  }

  function formatSpectrum(x) {
    if (!finite(x) || x < 0) return "—";
    if (x === 0) return "0";
    if (x >= 0.01 && x < 10000) return formatFixed(x, 4);
    return formatSci(x, 4);
  }

  return {
    C_M_S: C_M_S,
    TAU_S: TAU_S,
    MU_MEV: MU_MEV,
    MU_GEV: MU_GEV,
    I0: I0,
    NUCLEON_NORM: NUCLEON_NORM,
    INDEX_LOW: INDEX_LOW,
    INDEX_KNEE: INDEX_KNEE,
    INDEX_SECOND: INDEX_SECOND,
    INDEX_ANKLE: INDEX_ANKLE,
    KNEE_EV: KNEE_EV,
    SECOND_KNEE_EV: SECOND_KNEE_EV,
    ANKLE_EV: ANKLE_EV,
    GZK_EV: GZK_EV,
    OMG_EV: OMG_EV,
    AMATERASU_EV: AMATERASU_EV,
    FRISCH_M: FRISCH_M,
    FRISCH_BETA_LOW: FRISCH_BETA_LOW,
    FRISCH_BETA_HIGH: FRISCH_BETA_HIGH,
    FRISCH_OBSERVED: FRISCH_OBSERVED,
    FRISCH_OBSERVED_ERR: FRISCH_OBSERVED_ERR,
    FRISCH_GEOMETRY: FRISCH_GEOMETRY,
    FRISCH_GEOMETRY_ERR: FRISCH_GEOMETRY_ERR,
    PROD_M: PROD_M,
    MEAN_GEV: MEAN_GEV,
    EXAMPLE_GEV: EXAMPLE_GEV,
    PDG_DECAY_KM: PDG_DECAY_KM,
    PALM_M2: PALM_M2,
    BODY_M2: BODY_M2,
    ZENITH_MAX_DEG: ZENITH_MAX_DEG,
    E_MIN: E_MIN,
    E_MAX: E_MAX,
    PRESETS: PRESETS,
    finite: finite,
    clamp: clamp,
    formatSci: formatSci,
    formatFixed: formatFixed,
    formatGamma: formatGamma,
    formatBeta: formatBeta,
    formatGeV: formatGeV,
    formatUs: formatUs,
    formatSurvival: formatSurvival,
    formatKm: formatKm,
    formatRate: formatRate,
    formatEv: formatEv,
    formatSpectrum: formatSpectrum,
    gammaFromBeta: gammaFromBeta,
    betaFromGamma: betaFromGamma,
    gammaFromEnergy: gammaFromEnergy,
    energyFromGamma: energyFromGamma,
    decayLengthM: decayLengthM,
    decayLengthBeta1M: decayLengthBeta1M,
    survivalModel: survivalModel,
    parseEnergy: parseEnergy,
    energyError: energyError,
    distanceError: distanceError,
    opening: opening,
    presetById: presetById,
    modelPreset: modelPreset,
    whySurvival: whySurvival,
    fluxModel: fluxModel,
    areaError: areaError,
    zenithError: zenithError,
    whyFlux: whyFlux,
    spectrumAtEv: spectrumAtEv,
    spectrumMarks: spectrumMarks
  };
});
