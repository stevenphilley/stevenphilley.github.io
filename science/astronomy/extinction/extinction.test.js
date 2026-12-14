/* Extinction and reddening desk checks.
   Run: node science/astronomy/extinction/extinction.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var X = require("./extinction.js");

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL", msg);
    process.exit(1);
  }
}

function near(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

assert(X.RV_DIFFUSE === 3.1, "diffuse R_V");
assert(X.GC_AV === 30, "cited Galactic-center mean");
assert(X.GC_PC === 8178, "GRAVITY distance");
assert(X.SUN_M === 4.83, "Sun fact sheet");
assert(X.PLANE_AV_PER_KPC === 1.8, "Whittet rate as quoted");
assert(X.LY_PER_PC === 3.2616, "same light-year rounding as the magnitude desk");
assert(X.DISCLAIMER.indexOf("Educational approximation. Not for research or safety use.") !== -1, "disclaimer");

/* Hand check: M = 0, d = 100 pc, A_V = 1 → m = 6, inferred 158.489 pc. */
var handM = 0 + 5 * Math.log10(100 / 10) + 1;
assert(handM === 6, "hand apparent magnitude is 6");
var handWrong = 100 * Math.pow(10, 0.2);
assert(near(handWrong, 158.489319246, 1e-9), "hand inferred distance");
var open = X.opening();
assert(open.ok, "opening solves");
assert(near(open.m, 6, 1e-12), "opening m");
assert(open.mText === "+6.000", "m print " + open.mText);
assert(near(open.dWrong, handWrong, 1e-9), "opening inferred");
assert(open.wrongText === "158.489 pc", "inferred print " + open.wrongText);
assert(open.factorText === "1.584893", "factor " + open.factorText);
assert(near(open.factor, Math.pow(10, 0.2), 0), "factor is 10^(A_V/5)");
assert(open.faintText === "2.511886", "flux factor " + open.faintText);
assert(open.why.indexOf("158.489 pc") !== -1, "why quotes the distance");
assert(open.why.indexOf(X.DISCLAIMER) !== -1, "why carries the disclaimer");
assert(near(X.lyFromPc(100), 326.16, 1e-12), "100 pc is 326.16 ly");

/* Optical polynomial is 1 at x = 1.82 for any R_V. */
assert(X.ccm89Ratio(1.82, 3.1) === 1, "normalized at x = 1.82");
assert(X.ccm89Ratio(1.82, 5) === 1, "normalization does not depend on R_V");
assert(X.ccm89Ratio(0.2, 3.1) === null, "short of the infrared piece");
assert(X.ccm89Ratio(10.1, 3.1) === null, "past the far-UV piece");
var k = X.ccm89Ratio(1 / 2.2, 3.1);
assert(k < 0.2 && k > 0.05, "near-IR is much smaller than the visual");
var uv = X.ccm89Ratio(1 / 0.15, 3.1);
assert(uv > 2, "ultraviolet extinction is higher than the visual");
assert(X.ccm89Ratio(1 / 2.2, 3.1) < X.ccm89Ratio(1 / 0.44, 3.1), "extinction rises from K toward B");

/* A_B / A_V from the definition is 1 + 1/R_V. The formula at 0.44 μm is close, not forced. */
var defined = 1 + 1 / 3.1;
var atB = X.ccm89Ratio(1 / 0.44, 3.1);
assert(near(atB, defined, 0.01), "0.44 μm sits near 1 + 1/R_V");

var ebv = X.colorExcess(1, 3.1);
assert(near(ebv, 1 / 3.1, 0), "E = A / R");
assert(near(X.avFromExcess(ebv, 3.1), 1, 1e-12), "A = R E");
assert(open.ebvText === "0.322581", "excess print " + open.ebvText);
assert(open.bvObsText === "0.323", "observed color " + open.bvObsText);
assert(open.kText === "0.113522", "K ratio " + open.kText);
assert(open.chipObs.warmth > open.chip0.warmth, "observed swatch is redder");

var sun = X.solve(X.presetById("sun"));
assert(sun.mText === "+4.830", "Sun at 10 pc " + sun.mText);
assert(sun.wrongText === "10.000 pc", "no dust, inferred distance stays 10 pc");
assert(sun.av === 0, "Sun preset has no extinction");

var gc = X.solve(X.presetById("gc"));
assert(gc.mText === "+44.563", "example star at the center " + gc.mText);
assert(gc.factorText === "1.000 × 10^6", "thirty magnitudes of distance " + gc.factorText);
assert(X.formatFactor(X.fluxFactor(30)) === "1.000 × 10^12", "visible flux factor");
assert(gc.gcAkText === "3.406", "CCM89 K at A_V = 30 " + gc.gcAkText);
assert(gc.planeText === "14.720", "1.8 times 8.178 kpc " + gc.planeText);
assert(near(gc.planeTimesGc, 1.8 * 8.178, 1e-12), "plane product is the cited figures");
assert(!X.solve({ M: 0, dPc: 0, av: 1, rv: 3.1, bv0: 0 }).ok, "distance must be positive");
assert(!X.solve({ M: 0, dPc: 100, av: -1, rv: 3.1, bv0: 0 }).ok, "negative extinction stays out");
assert(!X.presetById("nope"), "unknown preset");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
[
  "Educational approximation. Not for research or safety use.",
  "subnav-desk",
  "subnav-phone",
  "subnav-desk{display:none}",
  "id=\"ex-help\"",
  "id=\"mod-canvas\"",
  "id=\"law-canvas\"",
  "Sections · Extinction",
  "aria-current=\"page\">Extinction",
  "+6.000",
  "158.489 pc",
  "158.5 pc",
  "3.1",
  "0.113522",
  "1.8",
  "8178",
  "30 mag",
  "{% include nav.html %}",
  "{% include head-layout.html %}",
  "{% include footer.html %}",
  "https://ui.adsabs.harvard.edu/abs/1989ApJ...345..245C/abstract",
  "https://articles.adsabs.harvard.edu/pdf/1989ApJ...345..245C",
  "https://doi.org/10.1086/162827",
  "https://ned.ipac.caltech.edu/level5/Sept05/Li/Li2.html",
  "https://doi.org/10.1051/0004-6361/201425112",
  "https://doi.org/10.1017/S0074180900125094",
  "https://arxiv.org/abs/astro-ph/0406154",
  "https://www.aanda.org/articles/aa/full_html/2019/05/aa35656-19/aa35656-19.html",
  "https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html",
  "not a measured sightline",
  "more uncertain",
  "classroom hue"
].forEach(function (bit) {
  assert(html.indexOf(bit) !== -1, "page has " + bit);
});
assert(html.indexOf("G-2QSEBDSWKL") === -1, "measurement id stays in the nav include");
assert(html.indexOf("googletagmanager") === -1, "ga lives in the nav include");
assert(html.indexOf("fetch(") === -1, "no fetch in the page");

var pageJs = fs.readFileSync(path.join(__dirname, "extinction-page.js"), "utf8");
assert(pageJs.indexOf("fetch(") === -1, "page script does not fetch");
assert(pageJs.indexOf("phone.innerHTML = desk.innerHTML") !== -1, "phone menu copies the desktop menu");
assert(pageJs.indexOf("ex-help") !== -1, "help button is wired");

var hub = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert(hub.indexOf("/science/astronomy/extinction/") !== -1, "hub links the desk");
assert(hub.indexOf(">Extinction</a>") !== -1, "hub menu");
assert(hub.indexOf("<h3>Extinction</h3>") !== -1, "hub card");
var science = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
assert(science.indexOf("/science/astronomy/extinction/") !== -1, "science index links the desk");
assert(science.indexOf("<h2>Extinction</h2>") !== -1, "science card");
var sitemap = fs.readFileSync(path.join(__dirname, "../../../sitemap.xml"), "utf8");
assert(sitemap.indexOf("https://stevenphilley.com/science/astronomy/extinction/") !== -1, "sitemap");
var search = fs.readFileSync(path.join(__dirname, "../../../search/index.json"), "utf8");
assert(search.indexOf("/science/astronomy/extinction/") !== -1, "search index");
var searchJson = JSON.parse(search);
assert(searchJson.count === searchJson.pages.length, "search count matches pages");
var siteHtml = fs.readFileSync(path.join(__dirname, "../../../sitemap.html"), "utf8");
assert(siteHtml.indexOf("science/astronomy/extinction/") !== -1, "html sitemap");
var news = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../whats-new/entries.json"), "utf8"));
var found = false;
news.forEach(function (day) {
  (day.entries || []).forEach(function (entry) {
    if (entry.href === "/science/astronomy/extinction/") found = true;
  });
});
assert(found, "whats-new lists the desk");
["magnitude", "distance-ladder"].forEach(function (name) {
  var page = fs.readFileSync(path.join(__dirname, "../" + name + "/index.html"), "utf8");
  assert(page.indexOf("/science/astronomy/extinction/") !== -1, name + " links back");
});
var nav = fs.readFileSync(path.join(__dirname, "../../../_includes/nav.html"), "utf8");
assert(nav.indexOf("G-2QSEBDSWKL") !== -1, "GA4 id");

console.log("extinction.test.js: ok");
console.log("worked check", open.mText, open.wrongText, "factor", open.factorText);
console.log("Galactic center example", gc.mText, "K ratio", open.kText, "A_K", gc.gcAkText);
console.log("Sun at 10 pc", sun.mText);
