/*! Transmission spectroscopy: scale height and an annulus estimate.
    H = kT / (μ m_u g)
    Depth D = (Rp / Rs)²
    ΔD ≈ 2 n H Rp / Rs²
    The area difference (Rp + nH)²/Rs² − D keeps the (nH)² term.
    Classroom annulus, not a retrieval and not a spectrum. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.TransmissionSpectra = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* k is exact in the 2019 SI. u is the 2022 CODATA value the scale-height
     desk uses. GM and the volumetric mean radii are the NASA fact sheets
     the transit desk uses, so a Jupiter mass is that GM and a Jupiter
     radius is 69,911 km. */
  var K = 1.380649e-23;
  var U = 1.66053906892e-27;
  var GM_EARTH = 0.39860e6 * 1e9;
  var GM_JUPITER = 126.687e6 * 1e9;
  var R_SUN_M = 695700e3;
  var R_EARTH_M = 6371.0e3;
  var R_JUPITER_M = 69911e3;
  var AU_M = 149597870700;

  var R_STAR_MIN = 0.05;
  var R_STAR_MAX = 10;
  var RP_EARTH_MIN = 0.2;
  var RP_EARTH_MAX = 30;
  var MP_EARTH_MIN = 0.05;
  var MP_EARTH_MAX = 5000;
  var T_MIN = 40;
  var T_MAX = 3000;
  var MU_MIN = 1;
  var MU_MAX = 50;
  var N_MIN = 1;
  var N_MAX = 10;
  var N_DEFAULT = 5;

  /* Dimensionless mean molecular weights. Sing 2018 writes the H/He mean
     mass as 2.3 × u, so μ = 2.3 and m_u is applied once. The NIST figures
     are molecular weights. The Earth figure is the fact sheet. */
  var MU_HHE = 2.3;
  var MU_N2 = 28.0134;
  var MU_CO2 = 44.0095;
  var MU_H2O = 18.0153;
  var MU_EARTH = 28.97;

  var GASES = [
    { id: "hhe", name: "H₂/He", mu: MU_HHE, short: "2.3" },
    { id: "n2", name: "N₂", mu: MU_N2, short: "28.0134" },
    { id: "h2o", name: "H₂O", mu: MU_H2O, short: "18.0153" },
    { id: "co2", name: "CO₂", mu: MU_CO2, short: "44.0095" },
    { id: "earth-air", name: "Earth air", mu: MU_EARTH, short: "28.97" }
  ];

  /* Round drawing marks. Heights are ΔD. Widths are not stored here. */
  var LAMBDA_MIN = 0.3;
  var LAMBDA_MAX = 5.2;
  var FEATURES = [
    { id: "na", label: "Na", micron: 0.59 },
    { id: "h2o", label: "H₂O", micron: 1.4 },
    { id: "co2", label: "CO₂", micron: 4.3 }
  ];

  var DISCLAIMER = "Classroom annulus estimate, not a retrieval and not a spectrum.";

  /* Cited numbers that this page does not substitute for the arithmetic. */
  var MANCINI_G = 4.26;
  var NATURE_T = 1170;
  var NATURE_M = 0.28;
  var NATURE_R = 1.28;
  var BONOMO_MP = 0.682;
  var EARTH_SHEET_G = 9.820;
  var EARTH_BB = 254.0;
  var EARTH_AVERAGE_T = 288;
  var SCALE_HEIGHT_EARTH_KM = 8.417;
  var TEMPERATURES_EARTH_K = 255.1;

  function gasById(id) {
    var i;
    for (i = 0; i < GASES.length; i++) if (GASES[i].id === id) return GASES[i];
    return null;
  }

  function finitePositive(x) {
    return typeof x === "number" && isFinite(x) && x > 0;
  }

  function gmOf(mass, unit) {
    return mass * (unit === "jupiter" ? GM_JUPITER : GM_EARTH);
  }

  function radiusOf(radius, unit) {
    return radius * (unit === "jupiter" ? R_JUPITER_M : R_EARTH_M);
  }

  function radiusRange(unit) {
    var scale = unit === "jupiter" ? R_EARTH_M / R_JUPITER_M : 1;
    return { min: RP_EARTH_MIN * scale, max: RP_EARTH_MAX * scale };
  }

  function massRange(unit) {
    var scale = unit === "jupiter" ? GM_EARTH / GM_JUPITER : 1;
    return { min: MP_EARTH_MIN * scale, max: MP_EARTH_MAX * scale };
  }

  function gravity(mp, unit, rp) {
    if (!finitePositive(mp) || !finitePositive(rp)) return NaN;
    var r = radiusOf(rp, unit);
    return gmOf(mp, unit) / (r * r);
  }

  function scaleHeightM(T, mu, g) {
    if (!finitePositive(T) || !finitePositive(mu) || !finitePositive(g)) return NaN;
    return (K * T) / (mu * U * g);
  }

  function depthFraction(rPlanetM, rStarM) {
    var k = rPlanetM / rStarM;
    return k * k;
  }

  /* Kreidberg’s approximation, and Sing’s one-scale-height form times n. */
  function signalApprox(n, hM, rPlanetM, rStarM) {
    return (2 * n * hM * rPlanetM) / (rStarM * rStarM);
  }

  /* Difference of areas. Equals the approximation plus (nH)²/Rs². */
  function signalExact(n, hM, rPlanetM, rStarM) {
    var outer = rPlanetM + n * hM;
    return (outer * outer - rPlanetM * rPlanetM) / (rStarM * rStarM);
  }

  /* Sing’s equation (4): zero albedo, full redistribution.
     Teq = (1/4)^(1/4) Teff √(R★/a). */
  function equilibriumTemperature(teff, rStar, axisAU) {
    if (!finitePositive(teff) || !finitePositive(rStar) || !finitePositive(axisAU)) return NaN;
    var rM = rStar * R_SUN_M;
    var aM = axisAU * AU_M;
    return Math.pow(0.25, 0.25) * teff * Math.sqrt(rM / aM);
  }

  function commas(n) {
    var parts = String(n).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  }

  function formatG(g) {
    if (!isFinite(g)) return "";
    return g.toFixed(3);
  }

  function formatH(km) {
    if (!isFinite(km)) return "";
    return km.toFixed(3);
  }

  function formatPpm(fraction) {
    if (!(fraction >= 0) || !isFinite(fraction)) return "";
    var ppm = fraction * 1e6;
    var body = ppm >= 1 ? ppm.toFixed(2) : ppm.toFixed(3);
    return commas(body);
  }

  function formatPercent(fraction) {
    if (!isFinite(fraction)) return "";
    var p = fraction * 100;
    return Math.abs(p) >= 0.01 ? p.toFixed(4) : p.toFixed(6);
  }

  function formatRatio(x) {
    if (!isFinite(x)) return "";
    return x.toFixed(6);
  }

  function formatT(t) {
    if (!isFinite(t)) return "";
    if (Math.abs(t - Math.round(t)) < 1e-9) return String(Math.round(t));
    var tenth = Math.round(t * 10) / 10;
    if (Math.abs(t - tenth) < 1e-9 && Math.abs(t - Math.round(t)) > 1e-9) return t.toFixed(1);
    return t.toFixed(3);
  }

  function formatMu(mu) {
    if (!isFinite(mu)) return "";
    if (Math.abs(mu - MU_HHE) < 1e-12) return "2.3";
    if (Math.abs(mu - MU_EARTH) < 1e-12) return "28.97";
    return String(mu);
  }

  function formatFactor(x) {
    if (!isFinite(x)) return "";
    return x.toFixed(4);
  }

  function logMap(t, min, max) {
    var u = Math.min(1, Math.max(0, t));
    return min * Math.pow(max / min, u);
  }

  function logUnmap(v, min, max) {
    if (!(v > 0)) return 0;
    return Math.log(v / min) / Math.log(max / min);
  }

  var TRAPPIST_TEFF = 2566;
  var TRAPPIST_RSTAR = 0.1192;
  var TRAPPIST_AXIS = 0.02925;
  var TRAPPIST_T = equilibriumTemperature(TRAPPIST_TEFF, TRAPPIST_RSTAR, TRAPPIST_AXIS);

  function presets() {
    return [
      {
        id: "wasp-39b",
        name: "WASP-39 b",
        tier: "Hot Jupiter · H₂/He",
        rStar: 0.939,
        rp: 1.279,
        mp: 0.281,
        unit: "jupiter",
        T: 1166,
        mu: MU_HHE,
        gas: "hhe",
        n: N_DEFAULT,
        printedG: MANCINI_G,
        printedGLabel: "4.26 m/s²"
      },
      {
        id: "hd-209458-b",
        name: "HD 209458 b",
        tier: "Hot Jupiter · H₂/He",
        rStar: 1.155,
        rp: 1.359,
        mp: 0.685,
        unit: "jupiter",
        T: 1449,
        mu: MU_HHE,
        gas: "hhe",
        n: N_DEFAULT,
        printedG: null,
        printedGLabel: "—"
      },
      {
        id: "trappist-1-e",
        name: "TRAPPIST-1 e",
        tier: "Rocky · assumed N₂",
        rStar: TRAPPIST_RSTAR,
        rp: 0.920,
        mp: 0.692,
        unit: "earth",
        T: TRAPPIST_T,
        mu: MU_N2,
        gas: "n2",
        n: N_DEFAULT,
        printedG: null,
        printedGLabel: "—"
      },
      {
        id: "earth",
        name: "Earth–Sun",
        tier: "Sun · Earth air",
        rStar: 1,
        rp: 1,
        mp: 1,
        unit: "earth",
        T: EARTH_BB,
        mu: MU_EARTH,
        gas: "earth-air",
        n: N_DEFAULT,
        tLabel: "254.0",
        printedG: EARTH_SHEET_G,
        printedGLabel: "9.820 m/s²"
      }
    ];
  }

  function presetById(id) {
    var list = presets();
    var i;
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function inRange(x, lo, hi) {
    return finitePositive(x) && x >= lo - 1e-12 && x <= hi + 1e-12;
  }

  function same(a, b) {
    return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
  }

  function unitWord(unit) {
    return unit === "jupiter" ? "Jupiter" : "Earth";
  }

  function whyWasp(sc) {
    return "Annulus estimate. WASP-39 b loads the central values in Mancini et al. 2018, Table C.4: stellar radius 0.939 R☉, planet radius 1.279 RJup, planet mass 0.281 MJup, equilibrium temperature 1166 K. μ is 2.3. Sing 2018 writes that near-solar H/He mean mass as 2.3 × u, citing Lecavelier des Etangs et al. 2008. This page’s μ is the 2.3, and m_u is applied once. g = GM/R² = " + sc.gLong + " m/s², which prints as " + sc.gText + " at three decimals. GM is the Jupiter fact sheet’s 126.687 × 10^6 km³/s². R is 1.279 times the volumetric mean radius 69,911 km. Mancini prints 4.26 m/s². " + sc.gText + " does not round to 4.26. They are not averaged. H = kT/(μ m_u g) = " + sc.hText + " km. Depth (Rp/Rs)² = " + sc.depthPpm + " ppm. At n = " + formatT(sc.n) + ", ΔD = 2 n H Rp / Rs² = " + sc.signalPpm + " ppm, which is " + sc.ratioText + " of the depth. The area difference is " + sc.exactPpm + " ppm. The dropped (nH)²/Rs² term is " + sc.quadPpm + " ppm. It is not substituted for ΔD. The Nature 2023 paper prints 1,170 K, 0.28 MJup, and 1.28 RJup. Those rounded figures are not substituted. The CO₂ feature at 4.3 μm is why this button is here. The bumps are a schematic at height ΔD. They are not that spectrum. " + DISCLAIMER;
  }

  function whyHd(sc) {
    return "Annulus estimate. HD 209458 b loads the NASA Exoplanet Archive planetary-systems row for Torres et al. 2008: stellar radius 1.155 R☉, planet radius 1.359 RJup, planet mass 0.685 MJup, equilibrium temperature 1449 K. μ is 2.3, Sing’s near-solar H/He mean mass in units of u, applied once. g = GM/R² = " + sc.gLong + " m/s², which prints as " + sc.gText + " at three decimals, with the Jupiter fact sheet’s GM and volumetric mean radius. H = " + sc.hText + " km. Depth = " + sc.depthPpm + " ppm. At n = " + formatT(sc.n) + ", ΔD = " + sc.signalPpm + " ppm, " + sc.ratioText + " of the depth. The area difference is " + sc.exactPpm + " ppm. The dropped term is " + sc.quadPpm + " ppm. It is not substituted. The transit desk’s Bonomo et al. 2017 mass, 0.682 MJup, is not substituted for 0.685. Charbonneau et al. 2002 detected sodium. This page does not paste that absorption depth. The Na bump is this ΔD, drawn at a round 0.59 μm mark. " + DISCLAIMER;
  }

  function whyTrappist(sc) {
    return "Annulus estimate. TRAPPIST-1 e loads Agol et al. 2021: stellar radius 0.1192 R☉, planet radius 0.920 R⊕, planet mass 0.692 M⊕, stellar Teff 2566 K, semimajor axis 0.02925 AU. The temperature is Sing’s zero-albedo full-redistribution formula, Teq = (1/4)^(1/4) Teff √(R★/a), with the fact-sheet solar radius and the IAU au. This arithmetic is " + sc.tText + " K. It is not rounded to 250. Agol et al. 2021 do not print a mean molecular weight for planet e. μ = 28.0134 is the NIST molecular weight of N₂, an assumption, not a detection of nitrogen. g = GM/R² = " + sc.gLong + " m/s², which prints as " + sc.gText + " at three decimals, with the Earth fact sheet’s GM and volumetric mean radius. H = " + sc.hText + " km. The depth is " + sc.depthPpm + " ppm because the star is small. ΔD at n = " + formatT(sc.n) + " is " + sc.signalPpm + " ppm, " + sc.ratioText + " of that depth. A heavy gas on a small star is still a small spectral signal next to a puffy hydrogen envelope. The area difference is " + sc.exactPpm + " ppm. " + DISCLAIMER;
  }

  function whyEarth(sc) {
    return "Annulus estimate. An Earth–Sun analog. Radii and GM are the NASA fact sheets: solar volumetric mean radius 695,700 km, Earth 6,371.0 km, Earth GM 0.39860 × 10^6 km³/s². The temperature is the Earth sheet’s black-body temperature, 254.0 K. The notes define that as radiative equilibrium with no atmosphere and the same albedo. The temperatures desk’s 255.1 K is not substituted. The average temperature 288 K is not substituted. μ is the sheet’s mean molecular weight, 28.97, not the NIST N₂ value 28.0134. g = GM/R² = " + sc.gLong + " m/s², which prints as " + sc.gText + " at three decimals. That is the sheet’s 9.820. They are not averaged. H = " + sc.hText + " km. The scale-height desk uses 288 K and prints 8.417 km. That temperature is not this input. Depth = " + sc.depthPpm + " ppm, the same fact-sheet radii as the transit desk. ΔD at n = " + formatT(sc.n) + " is " + sc.signalPpm + " ppm, " + sc.ratioText + " of the depth. The area difference is " + sc.exactPpm + " ppm. " + DISCLAIMER;
  }

  function whyCustom(sc) {
    var gas = gasById(sc.gas);
    var named = gas ? " The μ button is " + gas.name + "." : "";
    return "Sliders. H = kT/(μ m_u g) at " + sc.tText + " K, μ = " + sc.muText + ", and g = " + sc.gLong + " m/s², which prints as " + sc.gText + " at three decimals. H = " + sc.hText + " km. Depth = " + sc.depthPpm + " ppm. At n = " + formatT(sc.n) + ", ΔD = 2 n H Rp / Rs² = " + sc.signalPpm + " ppm, " + sc.ratioText + " of the depth. The area difference is " + sc.exactPpm + " ppm. The dropped term is " + sc.quadPpm + " ppm. It is not substituted. These numbers are not a published atmosphere." + named + " " + DISCLAIMER;
  }

  function whyFor(preset, sc) {
    if (!preset) return whyCustom(sc);
    if (preset.id === "wasp-39b") return whyWasp(sc);
    if (preset.id === "hd-209458-b") return whyHd(sc);
    if (preset.id === "trappist-1-e") return whyTrappist(sc);
    if (preset.id === "earth") return whyEarth(sc);
    return whyCustom(sc);
  }

  function solve(spec) {
    spec = spec || {};
    var preset = spec.preset ? presetById(spec.preset) : null;
    if (spec.preset && !preset) return { ok: false, why: "" };
    var rStar = spec.rStar != null ? spec.rStar : preset && preset.rStar;
    var rp = spec.rp != null ? spec.rp : preset && preset.rp;
    var mp = spec.mp != null ? spec.mp : preset && preset.mp;
    var unit = spec.unit || (preset && preset.unit) || "earth";
    if (unit !== "jupiter" && unit !== "earth") return { ok: false, why: "" };
    var T = spec.T != null ? spec.T : preset && preset.T;
    var mu = spec.mu != null ? spec.mu : preset && preset.mu;
    var n = spec.n != null ? spec.n : preset ? preset.n : N_DEFAULT;
    var rr = radiusRange(unit);
    var mr = massRange(unit);
    if (!inRange(rStar, R_STAR_MIN, R_STAR_MAX)) return { ok: false, why: "" };
    if (!inRange(rp, rr.min, rr.max)) return { ok: false, why: "" };
    if (!inRange(mp, mr.min, mr.max)) return { ok: false, why: "" };
    if (!inRange(T, T_MIN, T_MAX)) return { ok: false, why: "" };
    if (!inRange(mu, MU_MIN, MU_MAX)) return { ok: false, why: "" };
    if (!inRange(n, N_MIN, N_MAX)) return { ok: false, why: "" };

    var g = gravity(mp, unit, rp);
    var hM = scaleHeightM(T, mu, g);
    var rStarM = rStar * R_SUN_M;
    var rPlanetM = radiusOf(rp, unit);
    var depth = depthFraction(rPlanetM, rStarM);
    var signal = signalApprox(n, hM, rPlanetM, rStarM);
    var exact = signalExact(n, hM, rPlanetM, rStarM);
    var ratio = signal / depth;
    var nh = (n * hM) / rPlanetM;
    var bodyStill = preset && same(rStar, preset.rStar) && same(rp, preset.rp) && same(mp, preset.mp) && unit === preset.unit && same(T, preset.T);
    var named = bodyStill ? preset : null;
    var gas = null;
    var i;
    for (i = 0; i < GASES.length; i++) {
      if (Math.abs(GASES[i].mu - mu) < 1e-9) gas = GASES[i].id;
    }
    var sc = {
      ok: true,
      preset: named,
      name: named ? named.name : "Custom",
      tier: named ? named.tier : "Sliders · not a published atmosphere",
      unit: unit,
      rStar: rStar,
      rp: rp,
      mp: mp,
      T: T,
      mu: mu,
      n: n,
      gas: gas,
      g: g,
      hM: hM,
      hKm: hM / 1000,
      rStarM: rStarM,
      rPlanetM: rPlanetM,
      depth: depth,
      signal: signal,
      exact: exact,
      ratio: ratio,
      nhOverRp: nh,
      quad: exact - signal,
      gLong: g.toFixed(6),
      gText: formatG(g),
      hText: formatH(hM / 1000),
      depthPpm: formatPpm(depth),
      depthPercent: formatPercent(depth),
      signalPpm: formatPpm(signal),
      exactPpm: formatPpm(exact),
      quadPpm: formatPpm(exact - signal),
      ratioText: formatRatio(ratio),
      nhText: formatRatio(nh),
      tText: named && named.tLabel ? named.tLabel : formatT(T),
      muText: formatMu(mu),
      printedGLabel: named && named.printedGLabel ? named.printedGLabel : "—",
      unitWord: unitWord(unit)
    };
    sc.why = whyFor(named, sc);
    sc.aria = "Schematic transmission spectrum, not a measured spectrum. " + sc.name + ". Scale height " + sc.hText + " kilometres. Transit depth " + sc.depthPpm + " parts per million. Atmospheric signal " + sc.signalPpm + " parts per million at " + formatT(n) + " scale heights.";
    sc.limbAria = "Limb schematic. A planet in front of its star with an atmospheric annulus. The ring is thickened when the true thickness would be a hairline. True nH over Rp is " + sc.nhText + ". Not a measured image.";
    sc.stats = [
      ["Surface gravity", sc.gText + " m/s²"],
      ["Printed g", sc.printedGLabel],
      ["Scale height", sc.hText + " km"],
      ["Transit depth", sc.depthPpm + " ppm"],
      ["Depth, percent", sc.depthPercent + "%"],
      ["Signal ΔD", sc.signalPpm + " ppm"],
      ["Area difference", sc.exactPpm + " ppm"],
      ["ΔD / depth", sc.ratioText],
      ["n H / Rp", sc.nhText],
      ["Temperature", sc.tText + " K"],
      ["Mean molecular weight", sc.muText],
      ["Scale heights", formatT(sc.n)]
    ];
    return sc;
  }

  return {
    K: K,
    U: U,
    GM_EARTH: GM_EARTH,
    GM_JUPITER: GM_JUPITER,
    R_SUN_M: R_SUN_M,
    R_EARTH_M: R_EARTH_M,
    R_JUPITER_M: R_JUPITER_M,
    AU_M: AU_M,
    R_STAR_MIN: R_STAR_MIN,
    R_STAR_MAX: R_STAR_MAX,
    RP_EARTH_MIN: RP_EARTH_MIN,
    RP_EARTH_MAX: RP_EARTH_MAX,
    MP_EARTH_MIN: MP_EARTH_MIN,
    MP_EARTH_MAX: MP_EARTH_MAX,
    T_MIN: T_MIN,
    T_MAX: T_MAX,
    MU_MIN: MU_MIN,
    MU_MAX: MU_MAX,
    N_MIN: N_MIN,
    N_MAX: N_MAX,
    N_DEFAULT: N_DEFAULT,
    MU_HHE: MU_HHE,
    MU_N2: MU_N2,
    MU_CO2: MU_CO2,
    MU_H2O: MU_H2O,
    MU_EARTH: MU_EARTH,
    GASES: GASES,
    FEATURES: FEATURES,
    LAMBDA_MIN: LAMBDA_MIN,
    LAMBDA_MAX: LAMBDA_MAX,
    DISCLAIMER: DISCLAIMER,
    MANCINI_G: MANCINI_G,
    NATURE_T: NATURE_T,
    NATURE_M: NATURE_M,
    NATURE_R: NATURE_R,
    BONOMO_MP: BONOMO_MP,
    EARTH_SHEET_G: EARTH_SHEET_G,
    EARTH_BB: EARTH_BB,
    EARTH_AVERAGE_T: EARTH_AVERAGE_T,
    SCALE_HEIGHT_EARTH_KM: SCALE_HEIGHT_EARTH_KM,
    TEMPERATURES_EARTH_K: TEMPERATURES_EARTH_K,
    TRAPPIST_TEFF: TRAPPIST_TEFF,
    TRAPPIST_RSTAR: TRAPPIST_RSTAR,
    TRAPPIST_AXIS: TRAPPIST_AXIS,
    TRAPPIST_T: TRAPPIST_T,
    gasById: gasById,
    gmOf: gmOf,
    radiusOf: radiusOf,
    radiusRange: radiusRange,
    massRange: massRange,
    gravity: gravity,
    scaleHeightM: scaleHeightM,
    depthFraction: depthFraction,
    signalApprox: signalApprox,
    signalExact: signalExact,
    equilibriumTemperature: equilibriumTemperature,
    formatG: formatG,
    formatH: formatH,
    formatPpm: formatPpm,
    formatPercent: formatPercent,
    formatRatio: formatRatio,
    formatT: formatT,
    formatMu: formatMu,
    formatFactor: formatFactor,
    logMap: logMap,
    logUnmap: logUnmap,
    presets: presets,
    presetById: presetById,
    solve: solve
  };
});
