/* Virial-mass desk checks. Run: node science/astronomy/virial/virial.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var V = require("./virial.js");

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL", msg);
    process.exit(1);
  }
}

function near(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

assert(V.G === 6.67430e-11, "CODATA G");
assert(V.GM_SUN === 1.3271244e20, "IAU GM sun");
assert(V.C_M_S === 299792458, "c");
assert(V.JULIAN_YEAR_S === 31557600, "Julian year");
assert(V.AU_M === 149597870700, "IAU AU");
assert(near(V.PC_M, (648000 / Math.PI) * V.AU_M, 0), "parsec");
assert(V.LY_M === 299792458 * 31557600, "light-year is c times the Julian year");
assert(V.MSUN_TEXT === "1.9884098707 × 10^30 kg", "solar mass text " + V.MSUN_TEXT);
assert(V.PC_TEXT === "3.085677581491 × 10^16 m", "parsec text " + V.PC_TEXT);
assert(V.LY_TEXT === "9.4607304725808 × 10^15 m", "light-year text " + V.LY_TEXT);
assert(near(V.MSUN_KG, V.GM_SUN / V.G, 0), "solar mass is GM/G");
assert(V.K_UNIFORM === 5 && V.K_ISOTROPIC === 3, "prefactors");
assert(V.SUN_MV === 4.83, "Sun absolute magnitude");
assert(V.ZWICKY_VS2_CM2 === 5e15, "Zwicky mean square");
assert(near(V.ZWICKY_SIGMA_KMS, Math.sqrt(5e15) / 1e5, 0), "sigma is the square root");
assert(V.ZWICKY_SIGMA_KMS.toFixed(6) === "707.106781", "sigma digits");
assert(V.LG_SIGMA_KMS === 61 && V.LG_RADIUS_KPC === 350, "Local Group inputs");
assert(V.OMEGA_SIGMA_KMS === 16.8 && V.OMEGA_DIST_KPC === 5.2 && V.OMEGA_RH_ARCMIN === 5 && V.OMEGA_MV === -10.26, "Harris inputs");
assert(V.COLLESS_SIGMA_KMS === 1082, "Colless sigma is cited, not a preset radius");
assert(V.presetById("colless") === null, "1082 is not a preset");

/* Independent arithmetic. */
var pc = (648000 / Math.PI) * 149597870700;
var mpc = 1e6 * pc;
var checkSun = 5 * 1e6 * 1e6 * mpc / 1.3271244e20;
var checkKg = 5 * 1e6 * 1e6 * mpc / 6.67430e-11;
assert(V.formatSolar(checkSun) === "1.162543 × 10^15 solar masses", "round check solar " + V.formatSolar(checkSun));
assert(V.formatKg(checkKg) === "2.311611 × 10^45 kg", "round check kg " + V.formatKg(checkKg));
assert(near(V.massSolar(3, 1000, mpc), checkSun * 3 / 5, checkSun * 1e-12), "k = 3 is 3/5 of k = 5");

var ly = 299792458 * 31557600;
var zwR = 2e6 * ly;
var zwS = Math.sqrt(5e15) / 1e5 * 1000;
var zwSun = 5 * zwS * zwS * zwR / 1.3271244e20;
var zwKg = 5 * zwS * zwS * zwR / 6.67430e-11;
assert(V.formatSolar(zwSun) === "3.564372 × 10^14 solar masses", "Zwicky k=5 " + V.formatSolar(zwSun));
assert(V.formatKg(zwKg) === "7.087433 × 10^44 kg", "Zwicky kg " + V.formatKg(zwKg));
assert(V.formatSolar(zwSun * 3 / 5) === "2.138623 × 10^14 solar masses", "Zwicky k=3");
assert((zwR / mpc).toFixed(12) === "0.613202787571", "unrounded Mpc");

var rhKpc = 5.2 * (5 * Math.PI / (180 * 60));
assert(near(V.OMEGA_RH_KPC, rhKpc, 0), "half-light radius");
var omSun = 5 * 16800 * 16800 * (rhKpc * 1000 * pc) / 1.3271244e20;
assert(V.formatSolar(omSun) === "2.481572 × 10^6 solar masses", "omega k=5 " + V.formatSolar(omSun));
var omL = Math.pow(10, (4.83 - (-10.26)) / 2.5);
assert(near(V.OMEGA_L, omL, 0), "Harris luminosity");
assert(V.formatSci(omL, 6) === "1.086426 × 10^6", "luminosity digits");

var lgSun = 5 * 61000 * 61000 * (350 * 1000 * pc) / 1.3271244e20;
assert(V.formatSolar(lgSun) === "1.514037 × 10^12 solar masses", "Local Group k=5 " + V.formatSolar(lgSun));

var open = V.opening();
assert(open.massSolarText === "3.564372 × 10^14 solar masses", "opening mass");
assert(open.massKgText === "7.087433 × 10^44 kg", "opening kg");
assert(open.fractionText === "0.999762", "opening fraction");
assert(open.ratioText === "4.193379 × 10^3 solar units", "opening ratio");
assert(open.why.indexOf("Educational approximation. Not a mass model.") !== -1, "disclaimer");
assert(open.why.indexOf("not a button") !== -1, "Colless radius stays unloaded");

var parsedR = Number(open.radiusField) * V.MPC_M;
var parsedS = Number(open.sigmaField);
assert(V.formatSolar(V.massSolar(5, parsedS, parsedR)) === open.massSolarText, "rounded Zwicky field matches the printed mass");

var om = V.presetById("omega-cen");
var omScene = V.scene({
  id: om.id,
  k: 5,
  sigmaKms: om.sigmaKms,
  radiusM: om.radiusM,
  unit: "kpc",
  luminosity: om.luminosity,
  hasLuminosity: true,
  upsilon: 1
});
assert(omScene.ratioText === "2.284162 × 10^0 solar units", "omega ratio " + omScene.ratioText);
assert(omScene.fractionText === "0.562203", "omega fraction");
assert(V.formatSolar(V.massSolar(5, 16.8, Number(omScene.radiusField) * V.KPC_M)) === omScene.massSolarText, "omega field round trip");

var lg = V.presetById("local-group");
var lgScene = V.scene({
  id: lg.id,
  k: 5,
  sigmaKms: lg.sigmaKms,
  radiusM: lg.radiusM,
  unit: "kpc",
  hasLuminosity: false,
  upsilon: 1
});
assert(lgScene.luminosityText === "—", "Local Group luminosity stays blank");
assert(lgScene.fractionText === "—", "no fraction without a luminosity");

var rows = V.series(5, V.MPC_M, 10, 1000, 5);
assert(rows.length === 5, "series length");
var slope = Math.log(rows[4].massSolar / rows[0].massSolar) / Math.log(rows[4].sigmaKms / rows[0].sigmaKms);
assert(near(slope, 2, 1e-12), "log-log slope is 2, got " + slope);

var bad = V.scene({ k: 5, sigmaKms: -1, radiusM: V.MPC_M, hasLuminosity: false, upsilon: 1 });
assert(!bad.ok && bad.massSolarText === "—", "rejects a negative dispersion");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
function has(bit) {
  assert(html.indexOf(bit) !== -1, "html missing " + bit);
}
[
  open.why,
  "3.564372 × 10^14",
  "7.087433 × 10^44",
  "2.138623 × 10^14",
  "0.999762",
  "4.193379 × 10^3",
  "1.514037 × 10^12",
  "9.084225 × 10^11",
  "2.481572 × 10^6",
  "1.086426 × 10^6",
  "0.562203",
  "1.162543 × 10^15",
  "2.311611 × 10^45",
  "707.106781",
  "0.613202788",
  "0.613202787571",
  "1.9884098707",
  "6.67430",
  "1.3271244",
  "1082",
  "1019",
  "Educational approximation. Not a mass model.",
  "subnav-desk",
  "subnav-phone",
  "subnav-desk{display:none}",
  "id=\"virial-canvas\"",
  "id=\"virial-help\"",
  "id=\"sigma\"",
  "id=\"radius\"",
  "Sections · Virial mass",
  "/science/astronomy/rotation-curve/",
  "/science/astronomy/lensing/",
  "https://physics.nist.gov/cgi-bin/cuu/Value?bg",
  "https://ui.adsabs.harvard.edu/abs/1937ApJ....86..217Z/abstract",
  "https://doi.org/10.1086/300942",
  "https://physics.mcmaster.ca/Fac_Harris/mwgc.dat",
  "{% include nav.html %}",
  "{% include head-layout.html %}",
  "{% include footer.html %}",
  "aria-current=\"page\">Virial mass"
].forEach(has);
assert(html.indexOf("G-2QSEBDSWKL") === -1, "measurement id stays in the nav include");
assert(html.indexOf("googletagmanager") === -1, "ga lives in the nav include");

var hub = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert(hub.indexOf("/science/astronomy/virial/") !== -1, "hub links the desk");
assert(hub.indexOf(">Virial mass</a>") !== -1, "hub menu");
assert(hub.indexOf("<h3>Virial mass</h3>") !== -1, "hub card");
assert(hub.indexOf("3.564372 × 10") !== -1, "hub states the mass");
var science = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
assert(science.indexOf("/science/astronomy/virial/") !== -1, "science index links the desk");
assert(science.indexOf("<h2>Virial mass</h2>") !== -1, "science card");
var sitemap = fs.readFileSync(path.join(__dirname, "../../../sitemap.xml"), "utf8");
assert(sitemap.indexOf("https://stevenphilley.com/science/astronomy/virial/") !== -1, "sitemap");
var search = fs.readFileSync(path.join(__dirname, "../../../search/index.json"), "utf8");
assert(search.indexOf("/science/astronomy/virial/") !== -1, "search index");
JSON.parse(search);
var siteHtml = fs.readFileSync(path.join(__dirname, "../../../sitemap.html"), "utf8");
assert(siteHtml.indexOf("science/astronomy/virial/") !== -1, "html sitemap");
var news = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../whats-new/entries.json"), "utf8"));
var found = false;
news.forEach(function (day) {
  (day.entries || []).forEach(function (entry) {
    if (entry.href === "/science/astronomy/virial/") found = true;
  });
});
assert(found, "whats-new lists the desk");
["rotation-curve", "lensing"].forEach(function (name) {
  var page = fs.readFileSync(path.join(__dirname, "../" + name + "/index.html"), "utf8");
  assert(page.indexOf("/science/astronomy/virial/") !== -1, name + " links back");
});
var nav = fs.readFileSync(path.join(__dirname, "../../../_includes/nav.html"), "utf8");
assert(nav.indexOf("G-2QSEBDSWKL") !== -1, "GA4 id");

console.log("virial.test.js: ok");
console.log("Zwicky k=5", open.massKgText, open.massSolarText, "fraction", open.fractionText);
console.log("Zwicky k=3", "2.138623 × 10^14 solar masses");
console.log("Local Group k=5", lgScene.massSolarText);
console.log("Omega Cen k=5", omScene.massSolarText, omScene.ratioText, omScene.fractionText);
console.log("Round check", V.formatSolar(checkSun), V.formatKg(checkKg));
