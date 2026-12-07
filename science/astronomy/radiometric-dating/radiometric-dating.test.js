/* Radiometric-dating desk checks.
   Run: node science/astronomy/radiometric-dating/radiometric-dating.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var R = require("./radiometric-dating.js");

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL", msg);
    process.exit(1);
  }
}

function near(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

assert(R.LAMBDA_U238 === 1.55125e-10, "Steiger λ238");
assert(R.LAMBDA_U235 === 9.8485e-10, "Steiger λ235");
assert(R.U238_U235_STEIGER === 137.88, "Steiger uranium ratio");
assert(R.JAFFEY_U238_YR === 4.4683e9, "Jaffey 238 half-life stays cited");
assert(R.JAFFEY_U235_YR === 7.0381e8, "Jaffey 235 half-life stays cited");
assert(R.LAMBDA_K_EC === 5.757e-11, "Renne 2011 λ epsilon");
assert(R.LAMBDA_K_BETA === 4.9548e-10, "Renne 2011 λ beta");
assert(near(R.lambdaK(), 5.5305e-10, 1e-22), "potassium total is the sum");
assert(R.LAMBDA_RB87 === 1.3972e-11, "Villa λ");
assert(R.VILLA_RB_HALF_GA === 49.61, "Villa half-life stays cited");
assert(R.LAMBDA_SM147 === 6.54e-12, "Lugmair λ");
assert(R.HALF_C14_CAMBRIDGE_YR === 5730, "Cambridge half-life");
assert(R.HALF_C14_LIBBY_YR === 5568, "Libby half-life");
assert(R.STUIVER_MEAN_LIFE_YR === 8033, "printed mean life stays cited");
assert(R.GODWIN_FACTOR === 1.03, "Godwin factor stays cited");
assert(R.HALF_AL26_YR === 717000, "DDEP half-life");
assert(R.CAI_AGE_YR === 4567300000, "Connelly central age");
assert(R.CAI_AGE_UNC_MYR === 0.16, "Connelly uncertainty stays cited");
assert(R.U238_U235_SOLAR === 137.786, "Connelly bulk solar ratio");
assert(R.PATTERSON_AGE_YR === 4550000000, "Patterson central age");
assert(R.PATTERSON_U_RATIO === 137.8, "Patterson ratio stays his");
assert(R.PATTERSON_L238 === 1.537e-10, "Patterson λ238 stays his");
assert(R.BARBONI_AGE_YR === 4510000000, "Barboni central age");
assert(R.EXAMPLE_SR0 === 0.7, "example initial ratio");
assert(R.systems().length === 7, "seven systems");

var u = R.systemById("u238");
var half238 = R.halfLifeYears(u);
assert(near(half238 / 1e9, 4.468, 0.001), "U-238 half-life is about 4.468 Gyr");
assert(R.formatYears(half238) === "4.468314 Gyr", "half-life print " + R.formatYears(half238));
assert(half238 !== R.JAFFEY_U238_YR, "Jaffey half-life is not substituted");
var fracHalf = R.fractionRemaining(u, half238);
var dpHalf = R.dpRatio(u, half238);
assert(R.formatFraction(fracHalf) === "0.500000", "one half-life fraction " + R.formatFraction(fracHalf));
assert(R.formatRatio(dpHalf) === "1.000000", "one half-life D/P " + R.formatRatio(dpHalf));
assert(near(R.ageFromDp(u, dpHalf), half238, 1e-3), "age from D/P returns the half-life");
assert(R.formatHalfLives(R.halfLivesElapsed(u, half238)) === "1.000000", "one half-life count");
assert(near(R.daughterOfOriginal(u, half238), 0.5, 1e-12), "daughter is the other half");

var u5 = R.systemById("u235");
assert(R.formatYears(R.halfLifeYears(u5)) === "703.8099 Myr", "U-235 print " + R.formatYears(R.halfLifeYears(u5)));
assert(R.halfLifeYears(u5) !== R.JAFFEY_U235_YR, "Jaffey 235 is not substituted");

var k = R.systemById("k40");
var halfK = R.halfLifeYears(k);
assert(R.formatLambda(R.lambdaK()) === "5.530500 × 10^−10 /yr", "K total print");
assert(R.formatFraction(R.branchToArgon()) === "0.104095", "argon branch " + R.formatFraction(R.branchToArgon()));
assert(R.formatFraction(R.fractionRemaining(k, halfK)) === "0.500000", "K half-life fraction");
assert(R.formatRatio(R.dpRatio(k, halfK)) === "0.104095", "K D/P at one half-life is the branch");
assert(near(R.ageFromDp(k, R.dpRatio(k, halfK)), halfK, 1), "branched age returns the half-life");
var naive = R.naiveAgeFromDp(k, R.dpRatio(k, halfK));
assert(R.formatYears(naive) === "179.0551 Myr", "unbranched formula is not the age " + R.formatYears(naive));
assert(naive < halfK / 2, "the plain formula is far from the branched age");
assert(near(R.daughterOfOriginal(k, halfK) + R.calciumOfOriginal(halfK) + R.fractionRemaining(k, halfK), 1, 1e-12), "K branches plus parent sum to 1");

var rb = R.systemById("rb87");
assert(R.formatYears(R.halfLifeYears(rb)) === "49.609732 Gyr", "Rb half-life print");
assert(Math.abs(R.halfLifeYears(rb) / 1e9 - R.VILLA_RB_HALF_GA) > 0.0001, "49.61 Ga is not substituted");

var sm = R.systemById("sm147");
assert(R.formatYears(R.halfLifeYears(sm)) === "105.985807 Gyr", "Sm half-life print");

var c14 = R.systemById("c14");
assert(near(R.lambdaC14(), Math.LN2 / 5730, 0), "Cambridge λ is ln2/5730");
assert(R.formatRatio(R.dpRatio(c14, 5730)) === "1.000000", "C-14 one half-life D/P");
assert(R.formatYears(R.libbyAgeYears(5730)) === "5.5680 kyr", "Libby age of one Cambridge half-life");
assert(R.formatFixed(R.godwinFactorComputed(), 6) === "1.029095", "5730/5568");
assert(R.godwinFactorComputed() !== R.GODWIN_FACTOR, "1.03 is not substituted");
assert(R.formatFixed(R.libbyMeanLifeYears(), 6) === "8032.925988", "5568/ln2");
assert(Math.abs(R.libbyMeanLifeYears() - R.STUIVER_MEAN_LIFE_YR) > 0.01, "8033 is not substituted");

var al = R.systemById("al26");
assert(near(R.halfLifeYears(al), 717000, 0), "Al half-life is the stored 717000 yr");
assert(R.formatFraction(R.alRemaining(0.717)) === "0.500000", "Al-26 at 0.717 Myr");
assert(R.formatFraction(R.fractionRemaining(al, 717000)) === "0.500000", "Al-26 calculator agrees");
assert(R.formatFraction(R.alRemaining(1)) === "0.380324", "Al-26 at 1 Myr " + R.formatFraction(R.alRemaining(1)));
assert(R.formatFraction(R.alRemaining(5)) === "0.007957", "Al-26 at 5 Myr " + R.formatFraction(R.alRemaining(5)));
assert(R.formatLambda(R.lambdaAl26()) === "9.667325 × 10^−7 /yr", "Al λ");

var tCai = R.CAI_AGE_YR;
assert(R.formatFraction(R.fractionRemaining(u, tCai)) === "0.492381", "U-238 left at the CAI age");
assert(R.formatRatio(R.dpRatio(u, tCai)) === "1.030947", "U-238 D/P at the CAI age");
assert(near(R.ageFromDp(u, R.dpRatio(u, tCai)), tCai, 1), "U-238 CAI ratio ages back out");
assert(near(R.ageFromDp(R.systemById("u235"), R.dpRatio(R.systemById("u235"), tCai)), tCai, 1), "U-235 CAI ratio ages back out");
assert(near(R.ageFromDp(k, R.dpRatio(k, tCai)), tCai, 1), "K-40 CAI ratio ages back out");

var r88 = R.radiogenic207206(tCai, R.U238_U235_STEIGER);
var rSol = R.radiogenic207206(tCai, R.U238_U235_SOLAR);
assert(R.formatRatio(r88) === "0.625034", "207/206 at 137.88 " + R.formatRatio(r88));
assert(R.formatRatio(rSol) === "0.625461", "207/206 at 137.786 " + R.formatRatio(rSol));
assert(near(R.ageFromRadiogenic(r88, R.U238_U235_STEIGER), tCai, 0.05), "137.88 ratio ages back to 4567.30 Myr");
assert(near(R.ageFromRadiogenic(rSol, R.U238_U235_SOLAR), tCai, 0.05), "137.786 ratio ages back to 4567.30 Myr");
assert(R.formatYears(R.ageFromRadiogenic(r88, R.U238_U235_STEIGER)) === "4.567300 Gyr", "solved CAI print");
assert(R.centralGapYears(tCai, R.PATTERSON_AGE_YR) === 17300000, "17.30 Myr central gap");
assert(R.centralGapYears(tCai, R.BARBONI_AGE_YR) === 57300000, "57.30 Myr central gap");

var slope = R.isochronSlope(tCai);
assert(R.formatRatio(slope) === "0.065894", "CAI isochron slope " + R.formatRatio(slope));
assert(near(R.ageFromSlope(slope), tCai, 0.01), "isochron slope ages back out");
assert(near(R.isochronSlope(R.halfLifeYears(rb)), 1, 1e-9), "one Rb half-life has slope 1");
assert(R.mineralSr(0, tCai) === R.EXAMPLE_SR0, "the line pivots on the initial ratio");
var minerals = R.EXAMPLE_MINERALS;
assert(minerals.length === 4, "four example minerals");
assert(minerals[0].name.indexOf("Example") === 0, "minerals are labeled examples");
assert(near(R.mineralSr(minerals[3].rbSr, tCai), R.EXAMPLE_SR0 + minerals[3].rbSr * slope, 0), "biotite sits on the line");

assert(R.DISCLAIMER.indexOf("Educational, not authoritative") !== -1, "disclaimer");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
[
  "Educational, not authoritative. Not a laboratory age.",
  "subnav-desk",
  "subnav-phone",
  "subnav-desk{display:none}",
  "id=\"decay-canvas\"",
  "id=\"iso-canvas\"",
  "id=\"pb-canvas\"",
  "id=\"al-canvas\"",
  "id=\"rd-help\"",
  "Sections · Radiometric dating",
  "4.468314",
  "0.500000",
  "1.000000",
  "0.625034",
  "0.625461",
  "0.065894",
  "4567.30",
  "137.88",
  "137.786",
  "4.55",
  "4.51",
  "5730",
  "5568",
  "717",
  "1.55125",
  "{% include nav.html %}",
  "{% include head-layout.html %}",
  "{% include footer.html %}",
  "aria-current=\"page\">Radiometric dating",
  "https://doi.org/10.1016/0012-821x(77)90060-7",
  "https://doi.org/10.1103/PhysRevC.4.1889",
  "https://doi.org/10.1016/j.gca.2015.05.025",
  "https://doi.org/10.1016/j.gca.2011.06.021",
  "https://doi.org/10.1126/science.1226919",
  "https://doi.org/10.1038/195984a0",
  "https://www.bipm.org/documents/d/guest/al-26_report",
  "https://ui.adsabs.harvard.edu/abs/1978E%26PSL..39..349L/abstract"
].forEach(function (bit) {
  assert(html.indexOf(bit) !== -1, "page has " + bit);
});
assert(html.indexOf("G-2QSEBDSWKL") === -1, "measurement id stays in the nav include");
assert(html.indexOf("googletagmanager") === -1, "ga lives in the nav include");
assert(html.indexOf("fetch(") === -1, "no fetch in the page");

var hub = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert(hub.indexOf("/science/astronomy/radiometric-dating/") !== -1, "hub links the desk");
assert(hub.indexOf(">Radiometric dating</a>") !== -1, "hub menu");
assert(hub.indexOf("<h3>Radiometric dating</h3>") !== -1, "hub card");
var science = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
assert(science.indexOf("/science/astronomy/radiometric-dating/") !== -1, "science index links the desk");
assert(science.indexOf("<h2>Radiometric dating</h2>") !== -1, "science card");
var sitemap = fs.readFileSync(path.join(__dirname, "../../../sitemap.xml"), "utf8");
assert(sitemap.indexOf("https://stevenphilley.com/science/astronomy/radiometric-dating/") !== -1, "sitemap");
var search = fs.readFileSync(path.join(__dirname, "../../../search/index.json"), "utf8");
assert(search.indexOf("/science/astronomy/radiometric-dating/") !== -1, "search index");
var searchJson = JSON.parse(search);
assert(searchJson.count === searchJson.pages.length, "search count matches pages");
var siteHtml = fs.readFileSync(path.join(__dirname, "../../../sitemap.html"), "utf8");
assert(siteHtml.indexOf("science/astronomy/radiometric-dating/") !== -1, "html sitemap");
var news = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../whats-new/entries.json"), "utf8"));
var found = false;
news.forEach(function (day) {
  (day.entries || []).forEach(function (entry) {
    if (entry.href === "/science/astronomy/radiometric-dating/") found = true;
  });
});
assert(found, "whats-new lists the desk");
var sn = fs.readFileSync(path.join(__dirname, "../supernovae/index.html"), "utf8");
assert(sn.indexOf("/science/astronomy/radiometric-dating/") !== -1, "supernovae links back");
var nav = fs.readFileSync(path.join(__dirname, "../../../_includes/nav.html"), "utf8");
assert(nav.indexOf("G-2QSEBDSWKL") !== -1, "GA4 id");

var pageJs = fs.readFileSync(path.join(__dirname, "radiometric-dating-page.js"), "utf8");
assert(pageJs.indexOf("fetch(") === -1, "page script does not fetch");
assert(pageJs.indexOf("phone.innerHTML = desk.innerHTML") !== -1, "phone menu copies the desktop menu");

console.log("radiometric-dating.test.js: ok");
console.log("U-238 half-life", R.formatYears(half238), "fraction", R.formatFraction(fracHalf), "D/P", R.formatRatio(dpHalf));
console.log("CAI 207/206", R.formatRatio(r88), "backs out", R.formatYears(R.ageFromRadiogenic(r88, 137.88)));
console.log("Al-26 at 5 Myr", R.formatFraction(R.alRemaining(5)));
