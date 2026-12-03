/* Solar neutrinos.
   phi = 2 L / (Q_eff * 4 pi d^2).
   Q_eff = Q - E_loss.
   Run: node science/astronomy/neutrinos/neutrinos.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var N = require("./neutrinos.js");

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL", msg);
    process.exit(1);
  }
}

function near(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

assert(N.C_M_S === 299792458, "exact c");
assert(N.H_PLANCK === 6.62607015e-34, "exact h");
assert(N.E_C === 1.602176634e-19, "exact e");
assert(N.N_A === 6.02214076e23, "exact N_A");
assert(N.AU_M === 149597870700, "exact au");
assert(N.L_SUN_W === 3.828e26, "IAU nominal luminosity");
assert(N.U_C2_MEV === 931.49410372, "CODATA MeV per u");
assert(N.H1_U === 1.007825031898, "AME2020 hydrogen");
assert(N.HE4_U === 4.00260325413, "AME2020 helium");
assert(N.PP_ONE_MEV === 0.2668, "Bahcall pp average");
assert(N.ROUND_LOSS_MEV === 0.59, "cited round figure, not the opening loss");
assert(N.YEAR_S === 365.25 * 86400, "Julian year");
assert(N.SIN2_TH12 === 0.308, "NuFIT sin^2 theta12");
assert(N.SIN2_TH13 === 0.02215, "NuFIT sin^2 theta13");
assert(N.DM21_EV2 === 7.49e-5, "NuFIT dm21");
assert(N.DM31_EV2 === 2.513e-3, "NuFIT dm31");
assert(N.G_F_GEV2 === 1.1663788e-5, "PDG Fermi constant");
assert(N.SIN2_W === 0.23122, "PDG weak mixing");
assert(N.SNO_CC === 1.76 && N.SNO_NC === 5.09 && N.SNO_ES === 2.39, "SNO central values");
assert(N.BOREXINO[0].pee === 0.57 && N.BOREXINO[0].err === 0.09, "Borexino pp");
assert(N.SN1987A[0].events === 11 && N.SN1987A[1].events === 8 && N.SN1987A[2].events === 5, "SN 1987A counts");

var qHand = (4 * N.H1_U - N.HE4_U) * N.U_C2_MEV;
assert(near(N.qMeV(), qHand, 0), "Q is the mass defect");
assert(N.formatMeV(N.qMeV()) === "26.7310 MeV", "Q print " + N.formatMeV(N.qMeV()));
assert(near(N.qMeV(), 26.73, 0.01), "Q is the 26.73 MeV neighborhood");
assert(N.formatMeV(N.qMeV()) !== "26.7300 MeV", "26.73 is not substituted");

assert(near(N.ppLossMeV(), 0.5336, 0), "pp-I loss is twice 0.2668");
assert(N.ppLossMeV() !== 0.59, "0.59 is not the derived loss");

var open = N.model(N.opening());
assert(open.lossMeV === N.ppLossMeV(), "opening loss is pp-I");
assert(open.au === 1, "opening distance is 1 AU");
assert(near(open.qEffMeV, N.qMeV() - 0.5336, 1e-12), "Q_eff subtracts the loss");

var qEffJ = open.qEffMeV * 1e6 * N.E_C;
var phiHand = (2 * N.L_SUN_W) / (qEffJ * 4 * Math.PI * N.AU_M * N.AU_M) / 1e4;
assert(near(open.perCm2, phiHand, 0), "flux is 2 L / (Q_eff 4 pi d^2)");
assert(open.perCm2 > 6.0e10 && open.perCm2 < 7.0e10, "Earth flux is near 6.5e10");
assert(N.formatSci(open.perCm2, 4) === "6.486×10¹⁰", "flux print " + N.formatSci(open.perCm2, 4));

var ssm = 0;
var bi;
for (bi = 0; bi < N.B16.length; bi++) ssm += N.B16[bi].flux;
assert(near(N.b16FluxSum(), ssm, 0), "B16 sum is the table");
assert(N.formatSci(ssm, 4) === "6.537×10¹⁰", "B16 print " + N.formatSci(ssm, 4));
assert(near(open.ratioToSsm, open.perCm2 / ssm, 0), "ratio is flux over the sum");
assert(open.ratioToSsm > 0.97 && open.ratioToSsm < 1.03, "luminosity flux agrees with the B16 sum at the percent level");

var mercury = N.model(Object.assign({}, N.opening(), { au: N.PLANETS[0].au }));
assert(near(mercury.perCm2 / open.perCm2, 1 / (N.PLANETS[0].au * N.PLANETS[0].au), 1e-12), "Mercury is inverse square");
var neptune = N.model(Object.assign({}, N.opening(), { au: 30.06896348 }));
assert(near(neptune.perCm2 / open.perCm2, 1 / (30.06896348 * 30.06896348), 1e-12), "Neptune is inverse square");
assert(N.PLANETS.length === 8, "Mercury through Neptune");
assert(N.PLANETS[2].au === 1.00000011, "Earth fact sheet is not 1");
assert(N.PLANETS[2].au !== 1, "the fact-sheet axis is not the unit");

var round = N.model(Object.assign({}, N.opening(), { lossMeV: 0.59 }));
assert(round.perCm2 > open.perCm2, "a larger loss is a larger flux");
var weighted = N.b16LossMeV();
assert(weighted > 0.6 && weighted < 0.7, "weighted loss stays near 0.6 MeV");
assert(N.formatMeV(weighted) === "0.6307 MeV", "weighted print " + N.formatMeV(weighted));

/* Tree-level cross section. At 10 MeV the textbook neighborhood is ~10^-44 cm^2.
   9.5e-44 is not stored. The value is the formula. */
var gL = 0.5 + N.SIN2_W;
var gR = N.SIN2_W;
var factor = gL * gL + (gR * gR) / 3;
var hc = N.hbarCGevCm();
var sigma10 = (2 * N.G_F_GEV2 * N.G_F_GEV2 * (N.M_E_MEV / 1000) * 0.01 / Math.PI) * factor * hc * hc;
assert(near(N.sigmaCm2(10), sigma10, 0), "sigma is the tree-level formula");
assert(N.sigmaCm2(10) > 8e-44 && N.sigmaCm2(10) < 1.1e-43, "10 MeV is the 10^-44 neighborhood");
assert(near(N.sigmaCm2(6.735) / N.sigmaCm2(1), 6.735, 1e-9), "sigma scales with energy");
assert(N.formatSci(open.sigmaCm2, 4) === "6.412×10⁻⁴⁴", "opening sigma " + N.formatSci(open.sigmaCm2, 4));

var s2 = N.SIN2_TH12;
var c2 = 1 - s2;
assert(near(N.peeVacuum(), c2 * c2 + s2 * s2, 0), "vacuum limit is c^4 + s^4");
assert(N.formatProb(N.peeVacuum()) === "0.5737", "vacuum print " + N.formatProb(N.peeVacuum()));
var c13_2 = 1 - N.SIN2_TH13;
var high = N.SIN2_TH12 * c13_2 * c13_2 + N.SIN2_TH13;
assert(near(N.peeHigh(), high, 0), "high-energy limit");
assert(N.formatProb(N.peeHigh()) === "0.3167", "high print " + N.formatProb(N.peeHigh()));
assert(N.peeVacuum() > 0.55 && N.peeVacuum() < 0.6, "low-energy limit is the 0.55 neighborhood");
assert(N.peeHigh() > 0.3 && N.peeHigh() < 0.35, "high-energy limit is the 0.3 neighborhood");
assert(N.peeAt(0.05) > N.peeAt(1) && N.peeAt(1) > N.peeAt(10), "survival falls as energy rises");
assert(Math.abs(N.peeAt(0.05) - N.peeVacuum()) < 0.02, "very low energy is near the vacuum limit");
assert(Math.abs(N.peeAt(15) - N.peeHigh()) < Math.abs(N.peeAt(15) - N.peeVacuum()), "15 MeV is nearer the high-energy limit");
assert(near(N.snoRatio(), 1.76 / 5.09, 0), "SNO ratio is the central values");
assert(N.formatProb(N.snoRatio()) === "0.3458", "SNO print " + N.formatProb(N.snoRatio()));
assert(N.formatProb(N.snoRatio()) !== "0.3000", "0.3 is not substituted for SNO");

/* Mean free path. n from composition, lambda = 1/(n sigma). */
var water = N.MATERIALS[0];
var nWater = (997 * 1000 / water.molarG) * N.N_A * water.electrons;
var lambdaM = 1 / (nWater * open.sigmaCm2 * 1e-4);
var ly = lambdaM / N.lightYearM();
assert(near(open.lambdaLy, ly, 1e-9), "water mean free path is 1/(n sigma)");
assert(N.formatLy(open.lambdaLy) === "49.46 ly", "water ly " + N.formatLy(open.lambdaLy));
assert(open.paths[0].name === "Water" && open.paths[1].name === "Lead" && open.paths[2].name === "Quartz", "three materials");
assert(open.paths[1].lambdaLy < open.paths[2].lambdaLy && open.paths[2].lambdaLy < open.paths[0].lambdaLy, "lead is shorter than quartz, quartz shorter than water");
assert(open.paths[1].lambdaLy > 1 && open.paths[0].lambdaLy < 1000, "paths are light-years, not metres");

var crossing = open.perM2 * 0.5;
assert(near(open.crossing, crossing, 0), "crossing is flux times area");
assert(N.formatSci(open.crossing, 4) === "3.243×10¹⁴", "crossing print " + N.formatSci(open.crossing, 4));
var targets = nWater * 0.5 * 0.2;
var rate = open.perM2 * (open.sigmaCm2 * 1e-4) * targets;
assert(near(open.interactions, rate, 1e-12 * rate), "interactions are flux times sigma times targets");
assert(near(open.perYear, open.interactions * N.YEAR_S, 0), "year is the Julian span");

assert(N.explain(open).indexOf("6.486×10¹⁰") !== -1, "explain names the flux");
assert(N.explain(open).indexOf("Not a detector") !== -1, "disclaimer in the readout");
assert(N.explainLoss(open).indexOf("not substituted") !== -1, "0.59 is refused as the opening value");
assert(N.explainPerson(open).indexOf("not a spectrum average") !== -1, "the slab is not a spectrum weight");
assert(N.explainPerson(open).indexOf("49.46 ly") !== -1, "water path named");
assert(N.explainPerson(open).indexOf("6.099 ly") !== -1, "lead path named");
assert(N.explainPerson(open).indexOf("13.49 ly") !== -1, "quartz path named");
assert(N.explainOsc().indexOf("0.5737") !== -1, "vacuum named");
assert(N.explainOsc().indexOf("0.3167") !== -1, "high limit named");
assert(N.explainOsc().indexOf("0.57 ± 0.09") !== -1, "Borexino named");
assert(N.explainOsc().indexOf("0.3458") !== -1, "SNO named");
assert(N.explainOsc().indexOf("not a fit") !== -1, "curve is not a fit");

assert(N.model(Object.assign({}, N.opening(), { lossMeV: 30 })) === null, "loss above Q");
assert(N.model(Object.assign({}, N.opening(), { au: 0 })) === null, "zero distance");
assert(N.model(Object.assign({}, N.opening(), { areaM2: 0 })) === null, "zero area");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
var hub = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert(html.indexOf("{% include head-layout.html %}") !== -1, "head layout");
assert(html.indexOf("{% include nav.html %}") !== -1, "nav include");
assert(html.indexOf("{% include footer.html %}") !== -1, "footer include");
assert(html.indexOf('class="subnav subnav-desk"') !== -1, "desktop nav");
assert(html.indexOf('class="subnav-phone"') !== -1, "phone nav");
assert(html.indexOf('aria-current="page">Neutrinos') !== -1, "current section");
assert(html.indexOf("/science/astronomy/neutrinos/") !== -1, "self link");
assert(html.indexOf("G-2QSEBDSWKL") === -1, "tag lives in the nav include");
var nav = fs.readFileSync(path.join(__dirname, "../../../_includes/nav.html"), "utf8");
assert(nav.indexOf("G-2QSEBDSWKL") !== -1, "GA4 id");
assert(html.indexOf('id="nu-help"') !== -1, "help button");
assert(html.indexOf("Educational calculator. Not a detector, not a solar model, and not for experiment design.") !== -1, "educational disclaimer");
assert(html.indexOf(N.explain(open)) !== -1, "opening explanation");
assert(html.indexOf(N.explainLoss(open)) !== -1, "loss explanation");
assert(html.indexOf(N.explainPerson(open)) !== -1, "person explanation");
assert(html.indexOf(N.explainOsc()) !== -1, "oscillation explanation");
assert(html.indexOf('id="flux-plot"') !== -1, "flux canvas");
assert(html.indexOf('id="pee-plot"') !== -1, "survival canvas");
assert(html.indexOf("0.50 m²") !== -1 || html.indexOf("0.5") !== -1, "area is on the page");
assert(html.indexOf("assumption") !== -1, "area is labeled an assumption");
assert(html.indexOf("11, 8, and 5") !== -1, "SN 1987A counts");
assert(html.indexOf("not added") !== -1, "Mont Blanc is not added");
assert(html.indexOf("Kamiokande-II") !== -1 && html.indexOf("IMB") !== -1 && html.indexOf("Baksan") !== -1, "three detectors");
assert(hub.indexOf("/science/astronomy/neutrinos/") !== -1, "hub links the desk");
assert(hub.indexOf(">Neutrinos<") !== -1, "hub names the desk");
assert(hub.indexOf("6.486×10") !== -1, "hub carries the computed flux");

console.log("neutrinos.test.js ok");
console.log("flux", N.formatSci(open.perCm2, 4), "ssm", N.formatSci(ssm, 4), "Pee", N.formatProb(N.peeVacuum()), N.formatProb(N.peeHigh()), "SNO", N.formatProb(N.snoRatio()));
