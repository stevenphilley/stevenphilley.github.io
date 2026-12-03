/*! Solar neutrinos from the Sun's luminosity, and a classroom MSW curve.

    phi = 2 L / (Q_eff * 4 pi d^2)
    Q_eff = Q - E_loss
    Q is the AME2020 mass defect for 4 ¹H → ⁴He, the same masses as the
    fusion desk, times the 2022 CODATA MeV per u. Two electron neutrinos
    leave with each helium nucleus. E_loss is an input. The opening value
    is the pp-I case: twice Bahcall 2002's average pp-neutrino energy.

    The survival curve is the adiabatic MSW-LMA formula in Xu,
    arXiv:2209.14832, equations (2.20)–(2.24), with NuFIT 6.0 parameters
    and one production density from the innermost BS05(OP) zone.
    Daytime. No Earth regeneration. Not a production-weighted profile.

    The interaction arithmetic uses the tree-level ν_e–e total cross
    section in the E_ν ≫ m_e limit. Radiative corrections are not applied.
    Cross sections depend strongly on energy. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.Neutrinos = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* Exact SI. h, e, and c are defining constants. N_A is exact since 2019. */
  var C_M_S = 299792458;
  var H_PLANCK = 6.62607015e-34;
  var E_C = 1.602176634e-19;
  var N_A = 6.02214076e23;

  /* IAU 2012 Resolution B2. The astronomical unit is exactly this many metres. */
  var AU_M = 149597870700;

  /* IAU 2015 Resolution B3 nominal solar luminosity. A conversion constant. */
  var L_SUN_W = 3.828e26;

  /* 2022 CODATA energy equivalent of one atomic mass unit.
     Same central value as the fusion desk. Uncertainty is not folded in. */
  var U_C2_MEV = 931.49410372;

  /* AME2020 atomic masses, the same two rows the fusion desk uses.
     Wang et al., Chinese Physics C 45, 030003 (2021). */
  var H1_U = 1.007825031898;
  var HE4_U = 4.00260325413;

  /* Bahcall 2002, Phys. Rev. C 65, 025801, Table I.
     Average energy of one pp neutrino, including the solar corrections
     he lists. The pp-I branch emits two of them. */
  var PP_ONE_MEV = 0.2668;

  /* A cited round figure for the energy carried off by the two neutrinos.
     Bilenky, arXiv:0908.4267, writes ⟨E(2ν_e)⟩ = 0.59 MeV.
     It is a button. It is not the opening value. */
  var ROUND_LOSS_MEV = 0.59;

  /* Julian year, 365.25 days of 86400 s. Same span as the dust desk.
     A light-year on this page is c times that span. */
  var YEAR_S = 365.25 * 86400;

  /* NuFIT 6.0, Esteban et al., JHEP 12 (2024) 216, Table 1.
     IC24 with SK atmospheric data, normal ordering, best fit.
     Central values. The ±1σ ranges are not folded in.
     Δm²_3ℓ is Δm²_31 for normal ordering. */
  var SIN2_TH12 = 0.308;
  var SIN2_TH13 = 0.02215;
  var DM21_EV2 = 7.49e-5;
  var DM31_EV2 = 2.513e-3;

  /* PDG 2024 Fermi constant, G_F/(ℏc)³. */
  var G_F_GEV2 = 1.1663788e-5;

  /* PDG 2024 MSbar weak mixing angle at the Z pole, central value.
     Used in the tree-level couplings. Radiative corrections are not applied. */
  var SIN2_W = 0.23122;

  /* CODATA 2022 electron mass energy equivalent, MeV. Central value. */
  var M_E_MEV = 0.51099895069;

  /* Bahcall 2002 Table I, ⁸B average energy. The opening cross-section energy.
     It is above 5 m_e, where the E ≫ m_e line is the one being evaluated. */
  var B8_MEAN_MEV = 6.735;

  /* The formula is the high-energy limit. Below 5 m_e the page still
     evaluates it and says so. */
  var HIGH_E_FACTOR = 5;

  /* BS05(OP) innermost tabulated zone. Bahcall, Serenelli, and Basu,
     astro-ph/0412440, the exported model file bs05op.dat.
     Mass fraction 0.0000004, radius 0.00160 R☉.
     Density 1.529×10² g cm⁻³. X(¹H) = 0.34608. Y(⁴He) = 0.63368.
     Not the production average. One zone. */
  var BS05_RHO_G_CM3 = 152.9;
  var BS05_X = 0.34608;
  var BS05_Y = 0.63368;

  /* Vinyoles et al. 2017, ApJ 835, 202, Table 6, B16-GS98 central values.
     Units in that table: 10^10 (pp), 10^9 (⁷Be), 10^8 (pep, ¹³N, ¹⁵O),
     10^6 (⁸B, ¹⁷F), 10^3 (hep), all cm⁻² s⁻¹.
     Stored here already in cm⁻² s⁻¹. Uncertainties are not folded in.
     ¹⁷F has no average energy in Bahcall 2002 Table I, so it is in the
     flux sum and out of the weighted energy. */
  var B16 = [
    { id: "pp", name: "pp", flux: 5.98e10, eMeV: 0.2668, weighted: true },
    { id: "pep", name: "pep", flux: 1.44e8, eMeV: 1.445, weighted: true },
    { id: "hep", name: "hep", flux: 7.98e3, eMeV: 9.628, weighted: true },
    { id: "be7", name: "⁷Be", flux: 4.93e9, eMeV: 0.814, weighted: true },
    { id: "b8", name: "⁸B", flux: 5.46e6, eMeV: 6.735, weighted: true },
    { id: "n13", name: "¹³N", flux: 2.78e8, eMeV: 0.706, weighted: true },
    { id: "o15", name: "¹⁵O", flux: 2.05e8, eMeV: 0.996, weighted: true },
    { id: "f17", name: "¹⁷F", flux: 5.29e6, eMeV: null, weighted: false }
  ];

  /* SNO 2002, Ahmad et al., Phys. Rev. Lett. 89, 011301.
     Central values above T_eff ≥ 5 MeV, in 10^6 cm⁻² s⁻¹.
     The asymmetric uncertainties are not folded into the ratio. */
  var SNO_CC = 1.76;
  var SNO_NC = 5.09;
  var SNO_ES = 2.39;

  /* Borexino Collaboration, Nature 562, 505 (2018).
     Pee assuming HZ-SSM fluxes. The uncertainties include the SSM flux
     uncertainties, as that paper states. Plotted, not fitted. */
  var BOREXINO = [
    { id: "pp", name: "pp", energyMeV: 0.267, pee: 0.57, err: 0.09 },
    { id: "be7", name: "⁷Be", energyMeV: 0.862, pee: 0.53, err: 0.05 },
    { id: "pep", name: "pep", energyMeV: 1.44, pee: 0.43, err: 0.11 },
    { id: "b8", name: "⁸B", energyMeV: 8.1, pee: 0.37, err: 0.08 }
  ];

  /* Ivanez-Ballesteros and Volpe, Phys. Lett. B 846, 138252 (2023):
     Kamiokande-II, IMB, and Baksan recorded 11, 8, and 5 events.
     They cite Hirata et al. 1987, Bionta et al. 1987, and Alexeyev et al. 1988.
     This page does not reanalyze the lists. Mont Blanc is not added. */
  var SN1987A = [
    { id: "kamiokande", name: "Kamiokande-II", events: 11, paper: "Hirata et al. 1987" },
    { id: "imb", name: "IMB", events: 8, paper: "Bionta et al. 1987" },
    { id: "baksan", name: "Baksan", events: 5, paper: "Alexeyev et al. 1988" }
  ];

  /* NSSDCA fact-sheet J2000 semimajor axes, the same numbers as the
     temperatures desk. Earth is not 1. The opening distance is 1 AU. */
  var PLANETS = [
    { id: "mercury", name: "Mercury", au: 0.38709893 },
    { id: "venus", name: "Venus", au: 0.72333199 },
    { id: "earth", name: "Earth", au: 1.00000011 },
    { id: "mars", name: "Mars", au: 1.52366231 },
    { id: "jupiter", name: "Jupiter", au: 5.20336301 },
    { id: "saturn", name: "Saturn", au: 9.53707032 },
    { id: "uranus", name: "Uranus", au: 19.19126393 },
    { id: "neptune", name: "Neptune", au: 30.06896348 }
  ];

  /* Compositions. Densities are presets, not a measured sample.
     Water: 997 kg/m³, three figures for liquid water near 25 °C.
     Lead: 11340 kg/m³. IUPAC conventional atomic weight 207.2, Z = 82.
     Quartz: SiO₂, 2650 kg/m³, a rock stand-in. Si conventional weight 28.085,
     O 15.999, so the molar mass is 60.083 g/mol. Electrons: 14 + 16 + 16. */
  var MATERIALS = [
    { id: "water", name: "Water", electrons: 10, molarG: 18.015, density: 997, kind: "water" },
    { id: "lead", name: "Lead", electrons: 82, molarG: 207.2, density: 11340, kind: "lead" },
    { id: "quartz", name: "Quartz", electrons: 46, molarG: 60.083, density: 2650, kind: "rock" }
  ];

  var AU_MIN = 0.3;
  var AU_MAX = 40;
  var LOSS_MIN = 0;
  var LOSS_MAX = 10;
  var AREA_MIN = 0.01;
  var AREA_MAX = 2;
  var THICK_MIN = 0.01;
  var THICK_MAX = 2;
  var E_MIN = 0.05;
  var E_MAX = 20;
  var RHO_MIN = 100;
  var RHO_MAX = 20000;

  var SUP = {
    "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
    "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
    "-": "⁻", "+": "⁺"
  };

  function log10(x) {
    return Math.log(x) / Math.LN10;
  }

  function formatSup(exp) {
    var s = String(exp);
    var out = "";
    var k;
    for (k = 0; k < s.length; k++) out += SUP[s.charAt(k)] || s.charAt(k);
    return out;
  }

  function formatSci(x, sig) {
    if (typeof x !== "number" || !isFinite(x)) return "—";
    var sign = x < 0 ? "−" : "";
    var ax = Math.abs(x);
    if (ax === 0) return "0";
    var exp = Math.floor(log10(ax));
    var mant = ax / Math.pow(10, exp);
    var mantNum = Number(mant.toPrecision(sig));
    if (mantNum >= 10) {
      mantNum = mantNum / 10;
      exp += 1;
    }
    var mantStr = mantNum.toPrecision(sig);
    return sign + mantStr + "×10" + formatSup(exp);
  }

  function formatMeV(x) {
    if (typeof x !== "number" || !isFinite(x)) return "—";
    return x.toFixed(4) + " MeV";
  }

  function formatAu(au) {
    if (typeof au !== "number" || !isFinite(au)) return "—";
    if (Math.abs(au - 1) < 1e-15) return "1 AU";
    var s = au.toFixed(8).replace(/0+$/, "").replace(/\.$/, "");
    return s + " AU";
  }

  function formatLy(x) {
    if (typeof x !== "number" || !isFinite(x)) return "—";
    if (x >= 1000 || x < 0.01) return formatSci(x, 4) + " ly";
    if (x >= 10) return x.toFixed(2) + " ly";
    return x.toFixed(3) + " ly";
  }

  function formatProb(x) {
    if (typeof x !== "number" || !isFinite(x)) return "—";
    return x.toFixed(4);
  }

  function formatYears(x) {
    if (typeof x !== "number" || !isFinite(x)) return "—";
    var ax = Math.abs(x);
    if (ax === 0) return "0";
    if (ax >= 1e6 || ax < 0.01) return formatSci(x, 4);
    if (ax >= 100) return x.toFixed(1);
    if (ax >= 1) return x.toFixed(3);
    return x.toFixed(4);
  }

  function qMeV() {
    return (4 * H1_U - HE4_U) * U_C2_MEV;
  }

  function ppLossMeV() {
    return 2 * PP_ONE_MEV;
  }

  function b16FluxSum() {
    var s = 0;
    var i;
    for (i = 0; i < B16.length; i++) s += B16[i].flux;
    return s;
  }

  /* Number-weighted mean energy carried off per helium, counting two
     neutrinos per completion. ¹⁷F is excluded: no ⟨E⟩ in Bahcall's table. */
  function b16LossMeV() {
    var flux = 0;
    var energy = 0;
    var i;
    for (i = 0; i < B16.length; i++) {
      if (!B16[i].weighted) continue;
      flux += B16[i].flux;
      energy += B16[i].flux * B16[i].eMeV;
    }
    if (!(flux > 0)) return NaN;
    return 2 * energy / flux;
  }

  function mevToJoules(mev) {
    return mev * 1e6 * E_C;
  }

  /* phi in m⁻² s⁻¹. d is in metres. */
  function fluxAt(lossMeV, dM) {
    var q = qMeV();
    if (!(lossMeV >= 0) || !(lossMeV < q) || !(dM > 0)) return null;
    var qEffJ = mevToJoules(q - lossMeV);
    return (2 * L_SUN_W) / (qEffJ * 4 * Math.PI * dM * dM);
  }

  function fluxPerCm2(lossMeV, dM) {
    var phi = fluxAt(lossMeV, dM);
    if (phi === null) return null;
    return phi / 1e4;
  }

  /* Fully ionized, Z/A = 1/2 for everything that is not hydrogen.
     Helium is exactly that. Metals in the zone are treated the same way.
     n_e = ρ N_A (1 + X) / 2, with ρ in g cm⁻³ and n_e in cm⁻³. */
  function coreElectronsPerCm3() {
    return BS05_RHO_G_CM3 * N_A * (1 + BS05_X) / 2;
  }

  function hbarCGevCm() {
    var hbar = H_PLANCK / (2 * Math.PI);
    var jouleM = hbar * C_M_S;
    var gevM = jouleM / (E_C * 1e9);
    return gevM * 100;
  }

  /* Tree-level ν_e–e total cross section, E_ν ≫ m_e.
     σ = (2 G_F² m_e E / π) (g_L² + g_R² / 3)
     g_L = 1/2 + sin²θ_W, g_R = sin²θ_W.
     Returns cm². */
  function sigmaCm2(energyMeV) {
    if (!(energyMeV > 0)) return null;
    var gL = 0.5 + SIN2_W;
    var gR = SIN2_W;
    var factor = gL * gL + (gR * gR) / 3;
    var eGeV = energyMeV / 1000;
    var mGeV = M_E_MEV / 1000;
    var gf2 = G_F_GEV2 * G_F_GEV2;
    var sigmaGeV = (2 * gf2 * mGeV * eGeV / Math.PI) * factor;
    var hc = hbarCGevCm();
    return sigmaGeV * hc * hc;
  }

  function highEnergyOk(energyMeV) {
    return energyMeV >= HIGH_E_FACTOR * M_E_MEV;
  }

  function materialById(id) {
    var i;
    for (i = 0; i < MATERIALS.length; i++) if (MATERIALS[i].id === id) return MATERIALS[i];
    return null;
  }

  function electronsPerM3(mat, densityKgM3) {
    if (!mat || !(densityKgM3 > 0)) return null;
    var gramsPerM3 = densityKgM3 * 1000;
    var moles = gramsPerM3 / mat.molarG;
    return moles * N_A * mat.electrons;
  }

  function meanFreePathM(nPerM3, sigmaCm) {
    if (!(nPerM3 > 0) || !(sigmaCm > 0)) return null;
    var sigmaM2 = sigmaCm * 1e-4;
    return 1 / (nPerM3 * sigmaM2);
  }

  function lightYearM() {
    return C_M_S * YEAR_S;
  }

  /* Two-flavor vacuum average, θ_13 neglected. Review equation (2.25). */
  function peeVacuum() {
    var s2 = SIN2_TH12;
    var c2 = 1 - s2;
    return c2 * c2 + s2 * s2;
  }

  /* High-energy adiabatic limit, β_12 → ∞ and β_13 → 0.
     P ≈ sin²θ_12 cos⁴θ_13 + sin²θ_13. */
  function peeHigh() {
    var c13_2 = 1 - SIN2_TH13;
    return SIN2_TH12 * c13_2 * c13_2 + SIN2_TH13;
  }

  /* Matter potential V in eV at the BS05 zone, or at a supplied n_e (cm⁻³). */
  function potentialEV(nPerCm3) {
    var hc = hbarCGevCm();
    var nNat = nPerCm3 * hc * hc * hc;
    var vGeV = Math.SQRT2 * G_F_GEV2 * nNat;
    return vGeV * 1e9;
  }

  /* Adiabatic daytime survival probability. Xu equations (2.20)–(2.24).
     c_13^m = √(1 − (s_13^m)²), from (s_13^m)² ≈ s_13² (1 + 2 β_13). */
  function peeAt(energyMeV) {
    if (!(energyMeV > 0)) return null;
    var n = coreElectronsPerCm3();
    var v = potentialEV(n);
    var eEV = energyMeV * 1e6;
    var s12 = Math.sqrt(SIN2_TH12);
    var c12 = Math.sqrt(1 - SIN2_TH12);
    var s13 = Math.sqrt(SIN2_TH13);
    var c13 = Math.sqrt(1 - SIN2_TH13);
    var cos2 = c12 * c12 - s12 * s12;
    var sin2 = 2 * s12 * c12;
    var beta12 = (2 * c13 * c13 * v * eEV) / DM21_EV2;
    var beta13 = (2 * v * eEV) / DM31_EV2;
    var disc = (cos2 - beta12) * (cos2 - beta12) + sin2 * sin2;
    var cos2m = (cos2 - beta12) / Math.sqrt(disc);
    var s13m2 = SIN2_TH13 * (1 + 2 * beta13);
    if (s13m2 < 0) s13m2 = 0;
    if (s13m2 > 1) s13m2 = 1;
    var c13m2 = 1 - s13m2;
    var half = 0.5 + 0.5 * cos2m * cos2;
    return (c13 * c13) * c13m2 * half + s13m2;
  }

  function snoRatio() {
    return SNO_CC / SNO_NC;
  }

  /* Mean free path in each preset material at its preset density.
     The selected card can override the density. These three stay on the presets. */
  function presetPaths(energyMeV) {
    var sigma = sigmaCm2(energyMeV);
    var ly = lightYearM();
    var out = [];
    var i;
    for (i = 0; i < MATERIALS.length; i++) {
      var mat = MATERIALS[i];
      var n = electronsPerM3(mat, mat.density);
      var lambda = meanFreePathM(n, sigma);
      out.push({
        id: mat.id,
        name: mat.name,
        kind: mat.kind,
        density: mat.density,
        lambdaM: lambda,
        lambdaLy: lambda / ly
      });
    }
    return out;
  }

  function opening() {
    return {
      au: 1,
      lossMeV: ppLossMeV(),
      areaM2: 0.5,
      thicknessM: 0.2,
      materialId: "water",
      density: 997,
      energyMeV: B8_MEAN_MEV
    };
  }

  function model(state) {
    if (!state) return null;
    var q = qMeV();
    var loss = state.lossMeV;
    var au = state.au;
    if (!(loss >= LOSS_MIN) || loss > LOSS_MAX || !(loss < q)) return null;
    if (!(au >= AU_MIN) || au > AU_MAX) return null;
    if (!(state.areaM2 >= AREA_MIN) || state.areaM2 > AREA_MAX) return null;
    if (!(state.thicknessM >= THICK_MIN) || state.thicknessM > THICK_MAX) return null;
    if (!(state.energyMeV >= E_MIN) || state.energyMeV > E_MAX) return null;
    if (!(state.density >= RHO_MIN) || state.density > RHO_MAX) return null;
    var mat = materialById(state.materialId);
    if (!mat) return null;
    var dM = au * AU_M;
    var perM2 = fluxAt(loss, dM);
    var perCm2 = perM2 / 1e4;
    var sigma = sigmaCm2(state.energyMeV);
    var nM3 = electronsPerM3(mat, state.density);
    var lambda = meanFreePathM(nM3, sigma);
    var ly = lambda / lightYearM();
    var crossing = perM2 * state.areaM2;
    var volume = state.areaM2 * state.thicknessM;
    var targets = nM3 * volume;
    var interactions = perM2 * (sigma * 1e-4) * targets;
    var qEff = q - loss;
    return {
      qMeV: q,
      lossMeV: loss,
      qEffMeV: qEff,
      au: au,
      dM: dM,
      perM2: perM2,
      perCm2: perCm2,
      ssmCm2: b16FluxSum(),
      ratioToSsm: perCm2 / b16FluxSum(),
      areaM2: state.areaM2,
      thicknessM: state.thicknessM,
      material: mat,
      density: state.density,
      energyMeV: state.energyMeV,
      sigmaCm2: sigma,
      highE: highEnergyOk(state.energyMeV),
      nM3: nM3,
      lambdaM: lambda,
      lambdaLy: ly,
      crossing: crossing,
      interactions: interactions,
      perYear: interactions * YEAR_S,
      peeVac: peeVacuum(),
      peeHigh: peeHigh(),
      peeHere: peeAt(state.energyMeV),
      sno: snoRatio(),
      coreN: coreElectronsPerCm3(),
      paths: presetPaths(state.energyMeV)
    };
  }

  function distanceCurve(lossMeV, n) {
    var pts = [];
    var i;
    var count = n || 81;
    for (i = 0; i < count; i++) {
      var t = count === 1 ? 0 : i / (count - 1);
      var logA = log10(AU_MIN) + t * (log10(AU_MAX) - log10(AU_MIN));
      var au = Math.pow(10, logA);
      var phi = fluxPerCm2(lossMeV, au * AU_M);
      pts.push({ au: au, phi: phi });
    }
    return pts;
  }

  function survivalCurve(n) {
    var pts = [];
    var i;
    var count = n || 121;
    var e0 = Math.log(0.1);
    var e1 = Math.log(15);
    for (i = 0; i < count; i++) {
      var t = count === 1 ? 0 : i / (count - 1);
      var energy = Math.exp(e0 + t * (e1 - e0));
      pts.push({ energyMeV: energy, pee: peeAt(energy) });
    }
    return pts;
  }

  function disclaimer() {
    return "Educational calculator. Not a detector, not a solar model, and not for experiment design.";
  }

  function explain(m) {
    if (!m) return "The inputs are outside the desk.";
    return "φ = 2 L / (Q_eff × 4π d²). Q is " + formatMeV(m.qMeV) + ", the AME2020 mass defect for four hydrogen atoms to helium-4. The neutrino loss on the card is " + formatMeV(m.lossMeV) + ", so Q_eff is " + formatMeV(m.qEffMeV) + ". L is the IAU 2015 nominal solar luminosity, 3.828×10²⁶ W. At " + formatAu(m.au) + " the flux is " + formatSci(m.perCm2, 4) + " cm⁻² s⁻¹. The sum of the B16-GS98 central fluxes is " + formatSci(m.ssmCm2, 4) + " cm⁻² s⁻¹. This flux over that sum is " + m.ratioToSsm.toFixed(4) + ". " + disclaimer();
  }

  function explainLoss(m) {
    if (!m) return "";
    var pp = ppLossMeV();
    var weighted = b16LossMeV();
    return "The opening loss is the pp-I case, two times Bahcall’s 0.2668 MeV, which is " + formatMeV(pp) + ". The round 0.59 MeV is a cited figure and is not substituted. The B16-weighted loss, two neutrinos times the flux-weighted Bahcall energies, excluding ¹⁷F, is " + formatMeV(weighted) + ". The card is using " + formatMeV(m.lossMeV) + ".";
  }

  function explainPerson(m) {
    if (!m) return "";
    var limit = m.highE
      ? "This energy is at least five electron masses, so the E ≫ m_e line is the one being evaluated."
      : "This energy is below five electron masses. The formula is still the E ≫ m_e line, and it is not a pp-spectrum average.";
    var paths = m.paths;
    var pathText = "At this energy the preset mean free paths are " + formatLy(paths[0].lambdaLy) + " in water, " + formatLy(paths[1].lambdaLy) + " in lead, and " + formatLy(paths[2].lambdaLy) + " in quartz.";
    return "Across " + m.areaM2.toFixed(2) + " m² the crossing rate is " + formatSci(m.crossing, 4) + " s⁻¹. The area is an assumption. The slab is " + m.thicknessM.toFixed(2) + " m thick, also an assumption. In " + m.material.name.toLowerCase() + " at " + String(m.density) + " kg/m³, the tree-level ν_e–e cross section at " + m.energyMeV + " MeV is σ = " + formatSci(m.sigmaCm2, 4) + " cm². The mean free path in that material is " + formatLy(m.lambdaLy) + ". " + pathText + " If every neutrino in the number flux had this one cross section, the slab would see " + formatSci(m.interactions, 4) + " interactions s⁻¹, which is " + formatSci(m.perYear, 4) + " in a Julian year. That product is not a spectrum average. Most of the flux is pp neutrinos, and this energy is whatever is on the card. " + limit + " In this limit the cross section is proportional to energy. It is not a nuclear capture cross section.";
  }

  function explainOsc() {
    return "The low-energy limit, with θ_13 left out, is " + formatProb(peeVacuum()) + ". The high-energy limit is " + formatProb(peeHigh()) + ". Borexino’s pp point is 0.57 ± 0.09. The ratio of SNO’s central values, 1.76 / 5.09, is " + formatProb(snoRatio()) + ". The curve is the adiabatic daytime formula at one density. It is not a fit to those points.";
  }

  function explainSsm() {
    return "B16-GS98 central values, summed on this page: " + formatSci(b16FluxSum(), 4) + " cm⁻² s⁻¹. Uncertainties in Table 6 are not folded in. ¹⁷F is in the sum.";
  }

  return {
    C_M_S: C_M_S,
    H_PLANCK: H_PLANCK,
    E_C: E_C,
    N_A: N_A,
    AU_M: AU_M,
    L_SUN_W: L_SUN_W,
    U_C2_MEV: U_C2_MEV,
    H1_U: H1_U,
    HE4_U: HE4_U,
    PP_ONE_MEV: PP_ONE_MEV,
    ROUND_LOSS_MEV: ROUND_LOSS_MEV,
    YEAR_S: YEAR_S,
    SIN2_TH12: SIN2_TH12,
    SIN2_TH13: SIN2_TH13,
    DM21_EV2: DM21_EV2,
    DM31_EV2: DM31_EV2,
    G_F_GEV2: G_F_GEV2,
    SIN2_W: SIN2_W,
    M_E_MEV: M_E_MEV,
    B8_MEAN_MEV: B8_MEAN_MEV,
    BS05_RHO_G_CM3: BS05_RHO_G_CM3,
    BS05_X: BS05_X,
    BS05_Y: BS05_Y,
    B16: B16,
    SNO_CC: SNO_CC,
    SNO_NC: SNO_NC,
    SNO_ES: SNO_ES,
    BOREXINO: BOREXINO,
    SN1987A: SN1987A,
    PLANETS: PLANETS,
    MATERIALS: MATERIALS,
    AU_MIN: AU_MIN,
    AU_MAX: AU_MAX,
    LOSS_MIN: LOSS_MIN,
    LOSS_MAX: LOSS_MAX,
    AREA_MIN: AREA_MIN,
    AREA_MAX: AREA_MAX,
    THICK_MIN: THICK_MIN,
    THICK_MAX: THICK_MAX,
    E_MIN: E_MIN,
    E_MAX: E_MAX,
    RHO_MIN: RHO_MIN,
    RHO_MAX: RHO_MAX,
    qMeV: qMeV,
    ppLossMeV: ppLossMeV,
    b16FluxSum: b16FluxSum,
    b16LossMeV: b16LossMeV,
    fluxAt: fluxAt,
    fluxPerCm2: fluxPerCm2,
    coreElectronsPerCm3: coreElectronsPerCm3,
    hbarCGevCm: hbarCGevCm,
    sigmaCm2: sigmaCm2,
    potentialEV: potentialEV,
    peeVacuum: peeVacuum,
    peeHigh: peeHigh,
    peeAt: peeAt,
    snoRatio: snoRatio,
    lightYearM: lightYearM,
    opening: opening,
    model: model,
    distanceCurve: distanceCurve,
    survivalCurve: survivalCurve,
    explain: explain,
    explainLoss: explainLoss,
    explainPerson: explainPerson,
    explainOsc: explainOsc,
    explainSsm: explainSsm,
    disclaimer: disclaimer,
    formatSci: formatSci,
    formatMeV: formatMeV,
    formatAu: formatAu,
    formatProb: formatProb,
    formatYears: formatYears,
    formatLy: formatLy,
    materialById: materialById,
    presetPaths: presetPaths
  };
});
