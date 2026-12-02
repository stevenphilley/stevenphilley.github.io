/* Direct imaging: reflected contrast, angular separation, inner working angle.
   C = A_g Φ(α) (R_p/a)². Φ is the Lambert phase function.
   θ in arcsec = a in AU / d in pc. θ_IWA = n λ/D.
   Run: node science/astronomy/direct-imaging/direct-imaging.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var D = require("./direct-imaging.js");

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL", msg);
    process.exit(1);
  }
}

function near(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

assert(D.AU_M === 149597870700, "exact au");
assert(D.AU_KM === 149597870.7, "au in km");
assert(near(D.ARCSEC_PER_RAD, 648000 / Math.PI, 0), "parsec factor");
assert(D.R_EARTH_KM === 6371, "Earth volumetric radius");
assert(D.R_JUP_KM === 69911, "Jupiter volumetric radius");
assert(D.R_SUN_KM === 695700, "solar radius");
assert(D.AG_EARTH === 0.434, "Earth geometric albedo");
assert(D.AG_JUP === 0.538, "Jupiter geometric albedo");
assert(D.A_EARTH_AU === 1.00000011, "Earth J2000 axis");
assert(D.A_JUP_AU === 5.20336301, "Jupiter J2000 axis");
assert(D.T_EARTH_BB_K === 254, "Earth black-body temperature");
assert(D.T_JUP_BB_K === 109.9, "Jupiter black-body temperature");
assert(D.T_SUN_K === 5772, "solar effective temperature");
assert(D.H_J_S === 6.62607015e-34, "exact h");
assert(D.C_M_S === 299792458, "exact c");
assert(D.K_J_K === 1.380649e-23, "exact k");
assert(near(D.lambertPhi(0), 1, 1e-15), "full phase is 1");
assert(near(D.lambertPhi(Math.PI), 0, 1e-15), "new phase is 0");
assert(near(D.lambertPhi(Math.PI / 2), 1 / Math.PI, 1e-15), "quadrature is 1/π");

/* Earth-twin at quadrature. Hand evaluation, not a stored hunch. */
var earthRkm = D.R_EARTH_KM;
var earthAkm = D.A_EARTH_AU * D.AU_KM;
var earthRatio = earthRkm / earthAkm;
var earthHand = D.AG_EARTH * (1 / Math.PI) * earthRatio * earthRatio;
var earth = D.model(D.opening());
assert(near(earth.contrast, earthHand, 0), "Earth contrast is the formula");
assert(earth.contrast > 1e-10 && earth.contrast < 1e-9, "Earth-twin is order 1e-10");
assert(D.formatContrast(earth.contrast) === "2.506×10⁻¹⁰", "Earth print " + D.formatContrast(earth.contrast));
assert(D.formatMag(earth.deltaMag) === "24.003", "Earth magnitude " + D.formatMag(earth.deltaMag));
assert(near(earth.deltaMag, -2.5 * Math.log(earth.contrast) / Math.LN10, 1e-12), "Δm = −2.5 log10 C");
assert(D.formatArcsec(earth.sep) === "0.1000″", "Earth angle " + D.formatArcsec(earth.sep));
assert(D.formatMas(earth.sep) === "100.00 mas", "Earth mas " + D.formatMas(earth.sep));
assert(near(earth.sep, D.A_EARTH_AU / 10, 0), "arcsec is AU per pc");
assert(earth.flag === "outside", "Earth-twin is outside the opening IWA");

/* λ/D at 3.3 m and 400 nm is the ExEP page’s 25 mas.
   n = 3 is three of those widths, not 25 mas. */
var oneWidth = D.iwaArcsec(1, 400e-9, 3.3);
assert(D.formatMas(oneWidth) === "25.00 mas", "single width " + D.formatMas(oneWidth));
assert(near(oneWidth * 1000, 25, 0.01), "25 mas is λ/D");
assert(D.formatMas(earth.iwa) === "75.01 mas", "three widths " + D.formatMas(earth.iwa));
assert(near(earth.iwa, 3 * oneWidth, 1e-15), "IWA is n times λ/D");
assert(earth.iwa * 1000 !== 25, "25 mas is not the inner working angle");

var full = D.model({
  id: "earth-twin",
  mode: "reflected",
  ag: D.AG_EARTH,
  radius: 1,
  unit: "earth",
  au: D.A_EARTH_AU,
  alphaDeg: 0,
  pc: 10,
  n: 3,
  diameterM: 3.3,
  lambdaNm: 400,
  thermalOn: false
});
assert(near(full.contrast / earth.contrast, Math.PI, 1e-12), "full phase is π times quadrature");
assert(full.phi === 1, "full-phase function");

var jupRkm = D.R_JUP_KM;
var jupAkm = D.A_JUP_AU * D.AU_KM;
var jupRatio = jupRkm / jupAkm;
var jupHand = D.AG_JUP * (1 / Math.PI) * jupRatio * jupRatio;
var jup = D.model(D.jupiterTwin());
assert(near(jup.contrast, jupHand, 0), "Jupiter contrast is the formula");
assert(D.formatContrast(jup.contrast) === "1.381×10⁻⁹", "Jupiter print " + D.formatContrast(jup.contrast));
assert(D.formatMag(jup.deltaMag) === "22.149", "Jupiter magnitude " + D.formatMag(jup.deltaMag));
assert(D.formatMas(jup.sep) === "520.34 mas", "Jupiter mas " + D.formatMas(jup.sep));
assert(jup.flag === "outside", "Jupiter-twin is outside the opening IWA");

/* Thermal approximation. Rayleigh–Jeans is not the Planck ratio here. */
assert(earth.thermal, "opening thermal is on");
var area = Math.pow(D.R_EARTH_KM / D.R_SUN_KM, 2);
var hcOverK = D.H_J_S * D.C_M_S / D.K_J_K;
var lam = 10e-6;
var xp = hcOverK / (lam * D.T_EARTH_BB_K);
var xs = hcOverK / (lam * D.T_SUN_K);
var planckHand = area * ((Math.exp(xs) - 1) / (Math.exp(xp) - 1));
var rjHand = area * (D.T_EARTH_BB_K / D.T_SUN_K);
assert(near(earth.thermal.planck, planckHand, 1e-18), "Planck ratio");
assert(near(earth.thermal.rj, rjHand, 1e-18), "Rayleigh–Jeans stand-in");
assert(earth.thermal.rj / earth.thermal.planck > 10, "RJ is not the Planck ratio at 10 µm");
assert(D.formatContrast(earth.thermal.planck) === "8.259×10⁻⁸", "Planck print " + D.formatContrast(earth.thermal.planck));
assert(D.formatContrast(earth.thermal.rj) === "3.690×10⁻⁶", "RJ print " + D.formatContrast(earth.thermal.rj));
assert(D.formatContrast(jup.thermal.planck) === "5.895×10⁻⁹", "Jupiter Planck " + D.formatContrast(jup.thermal.planck));

/* HR 8799 e. Measured Ks contrast. a/d is not 398 mas and not 0.368″. */
var hr = D.model(D.hr8799e());
var hrHand = Math.pow(10, -0.4 * 10.67);
assert(near(hr.measuredContrast, hrHand, 0), "magnitude converts to a flux ratio");
assert(D.formatContrast(hr.measuredContrast) === "5.395×10⁻⁵", "HR 8799 print " + D.formatContrast(hr.measuredContrast));
assert(near(hr.sep, 16.4 / 41.2441, 0), "HR 8799 angle is a/d");
assert(D.formatMas(hr.sep) === "397.63 mas", "HR 8799 mas " + D.formatMas(hr.sep));
assert(D.formatMas(hr.sep) !== "398.00 mas", "archive 398 mas is not substituted");
assert(hr.contrast === null, "reflected formula is not applied to HR 8799 e");
assert(hr.thermal === null, "no thermal model is loaded for HR 8799 e");
assert(hr.flag === "outside", "HR 8799 e is outside this IWA");

var eri = D.model(D.eri51());
assert(near(eri.sep, 10.4 / 29.7575, 0), "51 Eri angle is a/d");
assert(D.formatMas(eri.sep) === "349.49 mas", "51 Eri mas " + D.formatMas(eri.sep));
assert(D.formatMas(eri.sep) !== "349.00 mas", "archive 349 mas is not substituted");
assert(eri.contrast === null && eri.measuredContrast === null, "no invented 51 Eri contrast");

assert(D.model({ au: 0, pc: 10, n: 3, diameterM: 3.3, lambdaNm: 400, mode: "angle" }) === null, "zero axis");
assert(D.model({
  mode: "reflected", ag: 1.2, radius: 1, unit: "earth", au: 1, alphaDeg: 90, pc: 10,
  n: 3, diameterM: 3.3, lambdaNm: 400, thermalOn: false
}) === null, "albedo above 1");

var pts = D.curve(D.opening(), 25);
assert(pts.length === 25, "curve length");
assert(pts[0].sep < pts[pts.length - 1].sep, "separation grows with axis");
assert(pts[0].contrast > pts[pts.length - 1].contrast, "contrast falls as the axis grows");
var slope = Math.log(pts[10].contrast / pts[20].contrast) / Math.log(pts[10].sep / pts[20].sep);
assert(near(slope, -2, 1e-9), "log contrast versus log separation has slope −2");

assert(D.explain(earth).indexOf("2.506×10⁻¹⁰") !== -1, "explain names the contrast");
assert(D.explain(earth).indexOf("24.003") !== -1, "explain names the magnitude");
assert(D.explain(earth).indexOf("100.00 mas") !== -1, "explain names the angle");
assert(D.flagSentence(earth).indexOf("outside") !== -1, "flag");
assert(D.flagSentence(earth).indexOf("75.01 mas") !== -1, "flag names the IWA");
assert(D.explainThermal(earth).indexOf("8.259×10⁻⁸") !== -1, "thermal explain");
assert(D.explainThermal(earth).indexOf("not the Planck ratio") !== -1, "RJ labeled");
assert(D.explain(hr).indexOf("not this contrast") !== -1, "HR 8799 is not reflected");
assert(D.explain(hr).indexOf("398 is not substituted") !== -1, "398 refused");
assert(D.explain(hr).indexOf("0.368″") !== -1, "projected separation refused");
assert(D.explain(eri).indexOf("does not quote") !== -1, "51 Eri contrast withheld");
assert(D.explain(eri).indexOf("349 is not substituted") !== -1, "349 refused");
assert(D.explainExep().indexOf("25.00 mas") !== -1, "λ/D named");
assert(D.explainExep().indexOf("not substituted") !== -1, "25 mas refused as the IWA");
assert(D.whyHard().indexOf("10⁻¹⁰") !== -1, "why it is hard");
assert(D.whyTools().indexOf("starshade") !== -1 && D.whyTools().indexOf("coronagraph") !== -1, "both instruments");
assert(D.whyTools().indexOf("25 potentially habitable") !== -1, "HWO goal");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
assert(html.indexOf("{% include head-layout.html %}") !== -1, "head layout");
assert(html.indexOf("{% include nav.html %}") !== -1, "nav include");
assert(html.indexOf("{% include footer.html %}") !== -1, "footer include");
assert(html.indexOf('class="subnav subnav-desk"') !== -1, "desktop nav");
assert(html.indexOf('class="subnav-phone"') !== -1, "phone nav");
assert(html.indexOf('aria-current="page"') !== -1, "current section");
assert(html.indexOf("/science/astronomy/direct-imaging/") !== -1, "self link");
assert(html.indexOf("G-2QSEBDSWKL") === -1, "tag lives in the nav include");
var nav = fs.readFileSync(path.join(__dirname, "../../../_includes/nav.html"), "utf8");
assert(nav.indexOf("G-2QSEBDSWKL") !== -1, "GA4 id");
assert(html.indexOf('id="di-help"') !== -1, "help button");
assert(html.indexOf("Educational calculator") !== -1, "educational disclaimer");
assert(html.indexOf("not an exposure-time calculator and not for mission design") !== -1, "disclaimer");
assert(html.indexOf(D.explain(earth)) !== -1, "opening explanation");
assert(html.indexOf(D.flagSentence(earth)) !== -1, "opening flag");
assert(html.indexOf(D.explainThermal(earth)) !== -1, "opening thermal");
assert(html.indexOf(D.explain(jup)) !== -1, "Jupiter explanation");
assert(html.indexOf(D.explain(hr)) !== -1, "HR 8799 explanation");
assert(html.indexOf(D.explain(eri)) !== -1, "51 Eri explanation");
assert(html.indexOf(D.explainExep()) !== -1, "ExEP widths");
assert(html.indexOf(D.whyHard()) !== -1, "why paragraph");
assert(html.indexOf(D.whyTools()) !== -1, "instruments paragraph");
assert(html.indexOf("0.434") !== -1, "Earth albedo");
assert(html.indexOf("0.538") !== -1, "Jupiter albedo");
assert(html.indexOf("6,371.000") !== -1 || html.indexOf("6371.000") !== -1, "Earth radius");
assert(html.indexOf("69,911") !== -1, "Jupiter radius");
assert(html.indexOf("1.00000011") !== -1, "Earth axis");
assert(html.indexOf("5.20336301") !== -1, "Jupiter axis");
assert(html.indexOf("10.67") !== -1, "Ks magnitude");
assert(html.indexOf("16.4") !== -1, "HR 8799 axis");
assert(html.indexOf("41.2441") !== -1, "HR 8799 distance");
assert(html.indexOf("10.4") !== -1, "51 Eri axis");
assert(html.indexOf("29.7575") !== -1, "51 Eri distance");
assert(html.indexOf('id="contrast-plot"') !== -1, "plot");
assert(html.indexOf("data-case=\"earth-twin\"") !== -1, "Earth button");
assert(html.indexOf("data-case=\"jupiter-twin\"") !== -1, "Jupiter button");
assert(html.indexOf("data-case=\"hr8799e\"") !== -1, "HR 8799 button");
assert(html.indexOf("data-case=\"51eri\"") !== -1, "51 Eri button");
assert(html.indexOf("direct-imaging.js") !== -1 && html.indexOf("direct-imaging-page.js") !== -1, "scripts");
assert(html.indexOf("min-height:44px") !== -1, "touch target");
assert(html.indexOf("https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html") !== -1, "Earth fact sheet");
assert(html.indexOf("https://nssdc.gsfc.nasa.gov/planetary/factsheet/jupiterfact.html") !== -1, "Jupiter fact sheet");
assert(html.indexOf("https://arxiv.org/pdf/1510.07674") !== -1, "IAU 2015");
assert(html.indexOf("https://iopscience.iop.org/article/10.3847/PSJ/ae2ec6") !== -1, "Robinson 2026");
assert(html.indexOf("https://science.nasa.gov/mission/roman-space-telescope/coronagraph/") !== -1, "Roman page");
assert(html.indexOf("https://science.nasa.gov/astrophysics/programs/habitable-worlds-observatory/") !== -1, "HWO page");
assert(html.indexOf("https://science.nasa.gov/astrophysics/programs/exep/technology/") !== -1, "ExEP page");
assert(html.indexOf("https://exoplanetarchive.ipac.caltech.edu/overview/HR%208799") !== -1, "archive HR 8799");
assert(html.indexOf("https://ui.adsabs.harvard.edu/abs/2010Natur.468.1080M/abstract") !== -1, "Marois 2010");
assert(html.indexOf("https://arxiv.org/abs/1508.03084") !== -1, "Macintosh 2015");

var hub = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert(hub.indexOf("/science/astronomy/direct-imaging/") !== -1, "hub links the desk");
assert(hub.indexOf("<h3>Direct imaging</h3>") !== -1, "hub card");
assert(hub.indexOf("2.506×10⁻¹⁰") !== -1, "hub card uses the computed contrast");

var science = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
assert(science.indexOf("/science/astronomy/direct-imaging/") !== -1, "science index links the desk");
assert(science.indexOf("<h2>Direct imaging</h2>") !== -1, "science card");

var sitemap = fs.readFileSync(path.join(__dirname, "../../../sitemap.xml"), "utf8");
assert(sitemap.indexOf("https://stevenphilley.com/science/astronomy/direct-imaging/") !== -1, "sitemap");
var search = fs.readFileSync(path.join(__dirname, "../../../search/index.json"), "utf8");
assert(search.indexOf("/science/astronomy/direct-imaging/") !== -1, "search index");
var searchJson = JSON.parse(search);
assert(searchJson.count === searchJson.pages.length, "search count matches pages");
var siteHtml = fs.readFileSync(path.join(__dirname, "../../../sitemap.html"), "utf8");
assert(siteHtml.indexOf("science/astronomy/direct-imaging/") !== -1, "html sitemap");

var news = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../whats-new/entries.json"), "utf8"));
var found = false;
news.forEach(function (day) {
  (day.entries || []).forEach(function (entry) {
    if (entry.href === "/science/astronomy/direct-imaging/") found = true;
  });
});
assert(found, "whats-new lists the desk");

["exoplanets", "telescope", "habitable-zone"].forEach(function (name) {
  var page = fs.readFileSync(path.join(__dirname, "../" + name + "/index.html"), "utf8");
  assert(page.indexOf("/science/astronomy/direct-imaging/") !== -1, name + " links here");
});

console.log("direct-imaging.test.js ok");
console.log("earth", D.formatContrast(earth.contrast), D.formatMag(earth.deltaMag), D.formatMas(earth.sep));
console.log("jupiter", D.formatContrast(jup.contrast), D.formatMas(jup.sep));
console.log("hr8799e", D.formatContrast(hr.measuredContrast), D.formatMas(hr.sep));
