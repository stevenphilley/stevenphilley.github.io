/* Transmission-spectra desk checks.
   Run: node science/astronomy/transmission-spectra/transmission-spectra.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var Ts = require("./transmission-spectra.js");
var Transit = require("../transit/transit.js");

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL", msg);
    process.exit(1);
  }
}

function near(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

assert(Ts.K === 1.380649e-23, "exact k");
assert(Ts.U === 1.66053906892e-27, "2022 CODATA u");
assert(Ts.GM_EARTH === Transit.GM_EARTH, "same Earth GM as the transit desk");
assert(Ts.GM_JUPITER === Transit.GM_JUPITER, "same Jupiter GM as the transit desk");
assert(Ts.R_SUN_M === Transit.R_SUN_M, "same solar radius");
assert(Ts.R_EARTH_M === Transit.R_EARTH_M, "same Earth radius");
assert(Ts.R_JUPITER_M === Transit.R_JUPITER_M, "same Jupiter radius");
assert(Ts.AU_M === Transit.AU_M, "same au");
assert(Ts.N_DEFAULT === 5, "opens at five scale heights");
assert(Ts.MU_HHE === 2.3, "H/He mean weight");
assert(Ts.MU_N2 === 28.0134, "NIST nitrogen");
assert(Ts.MU_CO2 === 44.0095, "NIST carbon dioxide");
assert(Ts.MU_H2O === 18.0153, "NIST water");
assert(Ts.MU_EARTH === 28.97, "Earth sheet air");
assert(Ts.formatFactor(Ts.MU_CO2 / Ts.MU_HHE) === "19.1346", "CO2 over H/He");
assert(Ts.formatFactor(Ts.MU_N2 / Ts.MU_HHE) === "12.1797", "N2 over H/He");
assert(Ts.DISCLAIMER.indexOf("not a retrieval and not a spectrum") !== -1, "disclaimer");

/* H doubles with T and halves with μ or g. ΔD doubles with n. */
var g0 = Ts.gravity(0.281, "jupiter", 1.279);
var h0 = Ts.scaleHeightM(1166, 2.3, g0);
assert(near(Ts.scaleHeightM(2332, 2.3, g0) / h0, 2, 1e-12), "temperature doubles H");
assert(near(Ts.scaleHeightM(1166, 4.6, g0) / h0, 0.5, 1e-12), "mass halves H");
assert(near(Ts.scaleHeightM(1166, 2.3, g0 * 2) / h0, 0.5, 1e-12), "gravity halves H");
var rs = 0.939 * Ts.R_SUN_M;
var rp = 1.279 * Ts.R_JUPITER_M;
var a1 = Ts.signalApprox(1, h0, rp, rs);
var a5 = Ts.signalApprox(5, h0, rp, rs);
assert(near(a5 / a1, 5, 1e-12), "n scales the approximation");
var exact = Ts.signalExact(5, h0, rp, rs);
assert(near(exact - a5, (5 * h0) * (5 * h0) / (rs * rs), 1e-9), "the square term is the gap");
assert(near(a5 / Ts.depthFraction(rp, rs), 2 * 5 * h0 / rp, 1e-12), "ΔD/depth is 2 n H / Rp");

/* Sing’s equilibrium temperature. */
var teq = Ts.equilibriumTemperature(Ts.TRAPPIST_TEFF, Ts.TRAPPIST_RSTAR, Ts.TRAPPIST_AXIS);
assert(near(teq, Ts.TRAPPIST_T, 0), "TRAPPIST temperature is the formula");
var rM = Ts.TRAPPIST_RSTAR * Ts.R_SUN_M;
var aM = Ts.TRAPPIST_AXIS * Ts.AU_M;
assert(near(teq, Math.pow(0.25, 0.25) * 2566 * Math.sqrt(rM / aM), 0), "Sing equation 4");
assert(Ts.formatT(teq) === "249.784", "TRAPPIST print " + Ts.formatT(teq));
assert(Ts.formatT(teq) !== "250", "250 is not substituted");

var earthDepth = Transit.depthFraction(Transit.R_EARTH_M, Transit.R_SUN_M);
assert(Ts.formatPpm(earthDepth) === "83.86", "Earth depth matches the transit desk print");

var wasp = Ts.solve({ preset: "wasp-39b" });
assert(wasp.ok, "wasp");
assert(wasp.gLong === "4.452524", "wasp g " + wasp.gLong);
assert(wasp.gText === "4.453", "wasp g print");
assert(wasp.hText === "946.670", "wasp H " + wasp.hText);
assert(wasp.depthPpm === "18,735.14", "wasp depth " + wasp.depthPpm);
assert(wasp.signalPpm === "1,983.53", "wasp ΔD " + wasp.signalPpm);
assert(wasp.exactPpm === "2,036.03", "wasp area " + wasp.exactPpm);
assert(wasp.quadPpm === "52.50", "wasp dropped term " + wasp.quadPpm);
assert(wasp.ratioText === "0.105872", "wasp ratio");
assert(wasp.why.indexOf("4.26") !== -1, "Mancini g stays cited");
assert(wasp.why.indexOf("does not round to 4.26") !== -1, "4.26 is not substituted");
assert(wasp.why.indexOf("1,170") !== -1 && wasp.why.indexOf("not substituted") !== -1, "Nature rounding stays out");
assert(wasp.why.indexOf("not a spectrum") !== -1, "wasp disclaimer");
assert(wasp.why.indexOf("applied once") !== -1, "u is not applied twice");

var hd = Ts.solve({ preset: "hd-209458-b" });
assert(hd.gLong === "9.613747", "hd g " + hd.gLong);
assert(hd.hText === "544.856", "hd H");
assert(hd.depthPpm === "13,980.48", "hd depth");
assert(hd.signalPpm === "801.75", "hd ΔD " + hd.signalPpm);
assert(hd.why.indexOf("0.682") !== -1, "Bonomo mass stays cited");
assert(hd.why.indexOf("not substituted") !== -1, "0.682 is not substituted");
assert(hd.why.indexOf("does not paste") !== -1, "sodium depth is not pasted");

var tr = Ts.solve({ preset: "trappist-1-e" });
assert(tr.tText === "249.784", "trappist T");
assert(tr.gText === "8.029", "trappist g");
assert(tr.hText === "9.234", "trappist H " + tr.hText);
assert(tr.depthPpm === "4,995.68", "trappist depth");
assert(tr.signalPpm === "78.70", "trappist ΔD " + tr.signalPpm);
assert(tr.why.indexOf("not a detection of nitrogen") !== -1, "N2 is an assumption");
assert(tr.why.indexOf("not rounded to 250") !== -1, "250 stays out");

var earth = Ts.solve({ preset: "earth" });
assert(earth.tText === "254.0", "earth tenth");
assert(earth.gLong === "9.820240", "earth g " + earth.gLong);
assert(earth.gText === "9.820", "earth prints the sheet gravity");
assert(earth.hText === "7.423", "earth H " + earth.hText);
assert(earth.depthPpm === "83.86", "earth depth");
assert(earth.signalPpm === "0.977", "earth ΔD " + earth.signalPpm);
assert(earth.why.indexOf("255.1") !== -1 && earth.why.indexOf("not substituted") !== -1, "temperatures desk stays out");
assert(earth.why.indexOf("8.417") !== -1, "scale-height desk stays beside");
assert(earth.why.indexOf("288") !== -1, "average temperature is not this input");

/* A heavier gas shrinks H by the μ ratio. */
var co2 = Ts.solve({ preset: "wasp-39b", mu: Ts.MU_CO2 });
assert(co2.preset && co2.preset.id === "wasp-39b", "radii still name the planet");
assert(near(wasp.hKm / co2.hKm, Ts.MU_CO2 / Ts.MU_HHE, 1e-9), "H scales as 1/μ");
assert(!Ts.solve({ preset: "nope" }).ok, "unknown preset");
assert(!Ts.solve({ rStar: 0, rp: 1, mp: 1, T: 300, mu: 2.3, n: 5 }).ok, "star radius required");
assert(!Ts.solve({ rStar: 1, rp: 1, mp: 1, T: 300, mu: 2.3, n: 0.5 }).ok, "n stays in 1 to 10");

var pageJs = fs.readFileSync(path.join(__dirname, "transmission-spectra-page.js"), "utf8");
assert(pageJs.indexOf("fetch(") === -1, "page script does not fetch");
assert(pageJs.indexOf("phone.innerHTML = desk.innerHTML") !== -1, "phone menu copies the desktop menu");
assert(pageJs.indexOf("Schematic") === -1 || pageJs.indexOf("not a spectrum") !== -1 || pageJs.indexOf("drawing") !== -1, "the curve is labeled a drawing");
assert(pageJs.indexOf("bumpWidth") !== -1, "bump widths live in the drawing");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
[
  "Classroom annulus estimate, not a retrieval and not a spectrum.",
  "subnav-desk",
  "subnav-phone",
  "subnav-desk{display:none}",
  "id=\"spec-canvas\"",
  "id=\"limb-canvas\"",
  "id=\"ts-help\"",
  "Sections · Transmission spectra",
  "aria-current=\"page\">Transmission spectra",
  "946.670",
  "1,983.53",
  "18,735.14",
  "2,036.03",
  "4.452524",
  "4.26",
  "does not round to 4.26",
  "544.856",
  "801.75",
  "13,980.48",
  "0.682",
  "249.784",
  "9.234",
  "78.70",
  "4,995.68",
  "7.423",
  "0.977",
  "83.86",
  "9.820240",
  "254.0",
  "28.97",
  "8.417",
  "255.1",
  "19.1346",
  "Schematic",
  "not a spectrum",
  "not a detection of nitrogen",
  "{% include nav.html %}",
  "{% include head-layout.html %}",
  "{% include footer.html %}",
  "https://arxiv.org/abs/1804.07357",
  "https://arxiv.org/abs/1709.05941",
  "https://doi.org/10.1038/s41586-022-05269-w",
  "https://www.aanda.org/articles/aa/full_html/2018/05/aa32234-17/aa32234-17.html",
  "https://exoplanetarchive.ipac.caltech.edu/overview/HD%20209458",
  "https://arxiv.org/pdf/2010.01074",
  "https://webbook.nist.gov/cgi/cbook.cgi?ID=C7727379",
  "https://webbook.nist.gov/cgi/cbook.cgi?ID=C124389",
  "https://webbook.nist.gov/cgi/cbook.cgi?ID=C7732185",
  "https://physics.nist.gov/cgi-bin/cuu/Value?k",
  "https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html",
  "/science/astronomy/transit/",
  "/science/astronomy/scale-height/"
].forEach(function (bit) {
  assert(html.indexOf(bit) !== -1, "html missing " + bit);
});
assert(html.indexOf("googletagmanager") === -1, "ga lives in the nav include");
assert(html.indexOf("G-2QSEBDSWKL") === -1, "measurement id stays in the nav include");
assert(html.indexOf("fetch(") === -1, "no fetch in the page");

var hub = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert(hub.indexOf("/science/astronomy/transmission-spectra/") !== -1, "hub links the desk");
assert(hub.indexOf(">Transmission spectra</a>") !== -1, "hub menu");
assert(hub.indexOf("<h3>Transmission spectra</h3>") !== -1, "hub card");
var science = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
assert(science.indexOf("/science/astronomy/transmission-spectra/") !== -1, "science index links the desk");
assert(science.indexOf("<h2>Transmission spectra</h2>") !== -1, "science card");
var sitemap = fs.readFileSync(path.join(__dirname, "../../../sitemap.xml"), "utf8");
assert(sitemap.indexOf("https://stevenphilley.com/science/astronomy/transmission-spectra/") !== -1, "sitemap");
var search = fs.readFileSync(path.join(__dirname, "../../../search/index.json"), "utf8");
assert(search.indexOf("/science/astronomy/transmission-spectra/") !== -1, "search index");
var searchJson = JSON.parse(search);
assert(searchJson.count === searchJson.pages.length, "search count matches pages");
var siteHtml = fs.readFileSync(path.join(__dirname, "../../../sitemap.html"), "utf8");
assert(siteHtml.indexOf("science/astronomy/transmission-spectra/") !== -1, "html sitemap");
var news = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../whats-new/entries.json"), "utf8"));
var found = false;
news.forEach(function (day) {
  (day.entries || []).forEach(function (entry) {
    if (entry.href === "/science/astronomy/transmission-spectra/") found = true;
  });
});
assert(found, "whats-new lists the desk");
var transit = fs.readFileSync(path.join(__dirname, "../transit/index.html"), "utf8");
assert(transit.indexOf("/science/astronomy/transmission-spectra/") !== -1, "transit links here");
var scale = fs.readFileSync(path.join(__dirname, "../scale-height/index.html"), "utf8");
assert(scale.indexOf("/science/astronomy/transmission-spectra/") !== -1, "scale height links here");
var nav = fs.readFileSync(path.join(__dirname, "../../../_includes/nav.html"), "utf8");
assert(nav.indexOf("G-2QSEBDSWKL") !== -1, "GA4 id");

console.log("transmission-spectra.test.js: ok");
console.log("WASP-39 b H", wasp.hText, "km  ΔD", wasp.signalPpm, "ppm  depth", wasp.depthPpm, "ppm");
console.log("HD 209458 b H", hd.hText, "km  ΔD", hd.signalPpm, "ppm");
console.log("TRAPPIST-1 e Teq", tr.tText, "K  H", tr.hText, "km  ΔD", tr.signalPpm, "ppm");
console.log("Earth–Sun H", earth.hText, "km  ΔD", earth.signalPpm, "ppm  depth", earth.depthPpm, "ppm");
