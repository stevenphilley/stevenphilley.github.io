/* Interferometry and VLBI desk checks.
   Run: node science/astronomy/interferometry/interferometry.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var I = require("./interferometry.js");

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL", msg);
    process.exit(1);
  }
}

function near(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

assert(I.C_M_S === 299792458, "exact c");
assert(I.RAYLEIGH_FACTOR === 1.22, "Rayleigh factor");
assert(I.DISCLAIMER.indexOf("Educational approximation. Not for research or safety use.") !== -1, "disclaimer");
assert(I.MOON_KM === 384400, "Moon semimajor axis");
assert(I.MOON_RADIUS_KM === 1737.4, "Moon volumetric radius");
assert(I.MARS_DIAM_ARCSEC === 17.8, "Mars mean opposition diameter");
assert(I.formatWavelength(0.007) === "0.700 cm", "0.7 cm stays in centimetres");
var moonPhi = I.targetById("moon").phiRad;
assert(near(I.radToArcsec(moonPhi), 1864.527, 0.01), "Moon diameter at 384,400 km " + I.radToArcsec(moonPhi));
var moonV = I.presetSolve("vla-c");
assert(moonV.klass === "resolved", "Moon is resolved by VLA A at 6 cm");
assert(I.MARS_OPPOSITION_KM === 78.34e6, "Mars mean opposition");
assert(I.BETELGEUSE_PC === 168.1, "Joyce table distance");
assert(I.SGRA_PC === 8277, "GRAVITY 2022 R0");
assert(I.M87_MPC === 16.8, "EHT M87 distance");
assert(I.EHT_B_M === 10700000, "EHT baseline");
assert(I.VLBA_B_M === 8611000, "VLBA baseline");
assert(I.VLA_B_M === 36400, "VLA A baseline");

assert(near(I.besselJ1(0), 0, 1e-12), "J1(0)");
assert(near(I.besselJ1(1), 0.4400505857, 1e-8), "J1(1)");
assert(Math.abs(I.besselJ1(I.J1_FIRST_ZERO)) < 1e-8, "J1 first zero");
assert(I.visibilityUniformDisk(100, 0, 1e-3) === 1, "point source V = 1");

var ehtRad = I.fringeRad(0.0013, 10700000);
assert(near(ehtRad, 1.2149532710280373e-10, 1e-22), "EHT λ/B radians " + ehtRad);
assert(near(I.radToArcsec(ehtRad) * 1e6, 25.0602101, 1e-6), "EHT microarcseconds");
var vltiRad = I.fringeRad(2.2e-6, 130);
assert(near(I.radToArcsec(vltiRad) * 1000, 3.49063518, 1e-7), "VLTI mas");

var eht = I.presetSolve("eht");
assert(eht.ok, "EHT solves");
assert(eht.thetaText.indexOf("25.06 μas") !== -1, "EHT print " + eht.thetaText);
assert(eht.thetaAllText.indexOf("1.2150 × 10^-10 rad") !== -1, "EHT all " + eht.thetaAllText);
assert(eht.visText === "0.1312", "EHT visibility " + eht.visText);
assert(eht.klass === "resolved", "M87 ring is resolved at EHT");
assert(eht.linearText === "421.0115 AU", "EHT linear at M87 " + eht.linearText);
assert(eht.why.indexOf(I.DISCLAIMER) !== -1, "why carries the disclaimer");

var vlti = I.presetSolve("vlti");
assert(vlti.thetaText.indexOf("3.491 mas") !== -1, "VLTI print " + vlti.thetaText);
var chara = I.presetSolve("chara");
assert(chara.thetaText.indexOf("1.031 mas") !== -1, "CHARA print " + chara.thetaText);
var alma = I.presetSolve("alma");
assert(alma.thetaText.indexOf("16.759 mas") !== -1, "ALMA print " + alma.thetaText);
var vlaC = I.presetSolve("vla-c");
assert(vlaC.thetaText.indexOf("339.997 mas") !== -1, "VLA C print " + vlaC.thetaText);
var vlaQ = I.presetSolve("vla-q");
assert(vlaQ.thetaText.indexOf("39.666 mas") !== -1, "VLA Q print " + vlaQ.thetaText);
var vlba = I.presetSolve("vlba");
assert(vlba.thetaAllText.indexOf("0.311 mas") !== -1, "VLBA print " + vlba.thetaAllText);

assert(near(I.rayleighRad(0.0013, 12), 1.22 * 0.0013 / 12, 0), "12 m Rayleigh");
assert(I.rayleighMatchDiameterM(10700000) === 1.22 * 10700000, "Rayleigh match diameter");
assert(near(I.wavelengthFromGhz(230.61027076923078), 0.0013, 1e-12) || near(I.ghzFromWavelength(0.0013), 230.60958307692307, 1e-6), "c = λν");
assert(near(I.ghzFromWavelength(0.0013), I.C_M_S / 0.0013 / 1e9, 0), "GHz from 1.3 mm");

var unresolved = I.solve({ baselineM: 100, lambdaM: 0.06, dishM: 25, targetId: "moon", phiRad: I.masToRad(0.001) });
assert(unresolved.ok && unresolved.klass === "unresolved", "tiny source is unresolved");
assert(!I.solve({ baselineM: 0, lambdaM: 0.001, targetId: "m87" }).ok, "baseline must be positive");
assert(!I.presetById("nope"), "unknown preset");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
[
  "Educational approximation. Not for research or safety use.",
  "subnav-desk",
  "subnav-phone",
  "subnav-desk{display:none}",
  "id=\"if-help\"",
  "id=\"fringe-canvas\"",
  "id=\"uv-canvas\"",
  "Sections · Interferometry",
  "aria-current=\"page\">Interferometry",
  "25.06 μas",
  "1.215",
  "3.491 mas",
  "1.031 mas",
  "16.759 mas",
  "339.997 mas",
  "39.666 mas",
  "0.311 mas",
  "10,700 km",
  "8,611 km",
  "36.4 km",
  "Uniform-disk",
  "missing short spacings",
  "collecting area",
  "1.22",
  "{% include nav.html %}",
  "{% include head-layout.html %}",
  "{% include footer.html %}",
  "https://www.eso.org/public/teles-instr/paranal-observatory/vlt/vlti/",
  "https://chara.gsu.edu/instrumentation/chara-array",
  "https://almascience.nrao.edu/documents-and-tools/cycle13/alma-proposers-guide",
  "https://science.nrao.edu/facilities/vla/docs/manuals/oss2026b/performance/resolution",
  "https://public.nrao.edu/telescopes/vlba/",
  "https://doi.org/10.3847/2041-8213/ab0ec7",
  "https://doi.org/10.3847/2041-8213/ac6674",
  "https://doi.org/10.3847/1538-4357/abb8db",
  "https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html",
  "https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html",
  "Thompson, Moran, and Swenson",
  "/science/astronomy/telescope/",
  "/science/astronomy/angular-size/",
  "/science/astronomy/black-holes/",
  "/science/astronomy/21cm/"
].forEach(function (bit) {
  assert(html.indexOf(bit) !== -1, "page has " + bit);
});
assert(html.indexOf("G-2QSEBDSWKL") === -1, "measurement id stays in the nav include");
assert(html.indexOf("googletagmanager") === -1, "ga lives in the nav include");
assert(html.indexOf("fetch(") === -1, "no fetch in the page");

var pageJs = fs.readFileSync(path.join(__dirname, "interferometry-page.js"), "utf8");
assert(pageJs.indexOf("fetch(") === -1, "page script does not fetch");
assert(pageJs.indexOf("phone.innerHTML = desk.innerHTML") !== -1, "phone menu copies the desktop menu");
assert(pageJs.indexOf("if-help") !== -1, "help button is wired");

var hub = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert(hub.indexOf("/science/astronomy/interferometry/") !== -1, "hub links the desk");
assert(hub.indexOf(">Interferometry</a>") !== -1, "hub menu");
assert(hub.indexOf("<h3>Interferometry</h3>") !== -1, "hub card");
var science = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
assert(science.indexOf("/science/astronomy/interferometry/") !== -1, "science index links the desk");
assert(science.indexOf("<h2>Interferometry</h2>") !== -1, "science card");
var sitemap = fs.readFileSync(path.join(__dirname, "../../../sitemap.xml"), "utf8");
assert(sitemap.indexOf("https://stevenphilley.com/science/astronomy/interferometry/") !== -1, "sitemap");
var search = fs.readFileSync(path.join(__dirname, "../../../search/index.json"), "utf8");
assert(search.indexOf("/science/astronomy/interferometry/") !== -1, "search index");
var searchJson = JSON.parse(search);
assert(searchJson.count === searchJson.pages.length, "search count matches pages");
var siteHtml = fs.readFileSync(path.join(__dirname, "../../../sitemap.html"), "utf8");
assert(siteHtml.indexOf("science/astronomy/interferometry/") !== -1, "html sitemap");
var news = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../whats-new/entries.json"), "utf8"));
var found = false;
news.forEach(function (day) {
  (day.entries || []).forEach(function (entry) {
    if (entry.href === "/science/astronomy/interferometry/") found = true;
  });
});
assert(found, "whats-new lists the desk");
["telescope", "angular-size", "black-holes", "21cm", "seeing"].forEach(function (name) {
  var page = fs.readFileSync(path.join(__dirname, "../" + name + "/index.html"), "utf8");
  assert(page.indexOf("/science/astronomy/interferometry/") !== -1, name + " links back");
});
var nav = fs.readFileSync(path.join(__dirname, "../../../_includes/nav.html"), "utf8");
assert(nav.indexOf("G-2QSEBDSWKL") !== -1, "GA4 id");

console.log("interferometry.test.js: ok");
console.log("EHT", eht.thetaText, "V", eht.visText, eht.klass);
console.log("VLTI", vlti.thetaText, "CHARA", chara.thetaText, "ALMA", alma.thetaText);
console.log("VLA C", vlaC.thetaText, "Q", vlaQ.thetaText, "VLBA", vlba.thetaText);
