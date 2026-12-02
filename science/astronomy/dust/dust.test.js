/* Radiation pressure and Poynting–Robertson drag.
   β = 3 L Q_pr / (16 π G M c ρ s).
   t_PR = c r² / (4 G M β).
   For the Sun, t ≈ 400 yr · (r/AU)² / β. The exact factor is computed.
   Run: node science/astronomy/dust/dust.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var D = require("./dust.js");

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL", msg);
    process.exit(1);
  }
}

function near(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

assert(D.C_M_S === 299792458, "exact c");
assert(D.AU_M === 149597870700, "exact au");
assert(D.L_SUN_W === 3.828e26, "IAU nominal luminosity");
assert(D.GM_SUN_M3_S2 === 1.3271244e20, "IAU nominal GM");
assert(D.G_CODATA_2014 === 6.67408e-11, "CODATA 2014 G, cited");
assert(D.YEAR_S === 365.25 * 86400, "Julian year");
assert(D.BLOWOUT_BETA === 0.5, "blowout at one half");

/* 1 µm, ρ = 2 g/cm³, Q_pr = 1, nominal Sun.
   Hand evaluation of 3 L / (16 π GM c ρ s), with ρ = 2000 kg/m³ and s = 1e-6 m. */
var sM = 1e-6;
var rho = 2000;
var betaHand = (3 * D.L_SUN_W) / (16 * Math.PI * D.GM_SUN_M3_S2 * D.C_M_S * rho * sM);
var open = D.model(D.opening());
assert(near(open.beta, betaHand, 0), "beta is the formula");
assert(near(open.beta, 0.28711838062116507, 1e-12), "opening beta digits");
assert(open.beta > 0.28 && open.beta < 0.29, "near 0.29, from the formula, not a stored hunch");
assert(D.formatBeta(open.beta) === "0.28712", "beta print " + D.formatBeta(open.beta));
assert(near(open.blowoutUm, open.sUm * open.beta / 0.5, 1e-12), "blowout scales as 1/s");
assert(near(D.betaOf(open.blowoutUm, 2, 1, 1, 1), 0.5, 1e-12), "blowout size is β = 0.5");
assert(D.formatUm(open.blowoutUm) === "0.57424 µm", "blowout print " + D.formatUm(open.blowoutUm));

/* Sanity: ≈400 yr·(r/AU)²/β for the Sun.
   Exact: c * AU² / (4 * GM_sun * Julian year) = 400.4939… Julian years.
   Burns, Lamy, and Soter 2014 print the round 400. 400 is not substituted. */
var factor = D.sunPrFactor();
assert(near(factor, 400, 0.5), "factor is about 400 years");
assert(near(factor, 400.49392668784685, 1e-9), "exact Sun factor");
assert(D.formatFactor(factor) === "400.494", "factor print " + D.formatFactor(factor));
assert(factor !== 400, "the round 400 is not the constant");
var tHand = (D.C_M_S * D.AU_M * D.AU_M) / (4 * D.GM_SUN_M3_S2 * open.beta) / D.YEAR_S;
assert(near(open.prYears, tHand, 1e-9), "time is c r² / (4 GM β)");
assert(near(open.prYears, factor / open.beta, 1e-9), "time is the factor over β at 1 AU");
assert(D.formatYears(open.prYears) === "1,394.9 yr", "year print " + D.formatYears(open.prYears));

var far = D.model({ sUm: 1, rho: 2, q: 1, lum: 1, mass: 1, au: 40 });
assert(far.beta === open.beta, "β does not depend on distance");
assert(near(far.prYears / open.prYears, 1600, 1e-9), "time scales as r squared");
assert(D.formatYears(far.prYears) === "2.232×10⁶ yr", "40 AU print " + D.formatYears(far.prYears));

var belt = D.model({ sUm: 1, rho: 2, q: 1, lum: 1, mass: 1, au: 2.5 });
assert(near(belt.prYears, open.prYears * 6.25, 1e-9), "2.5 AU is 6.25 times the 1 AU time");
assert(D.formatYears(belt.prYears) === "8,718 yr", "belt print " + D.formatYears(belt.prYears));

/* At fixed size and luminosity, GM β is independent of mass, so t_PR is too. */
var heavy = D.model({ sUm: 1, rho: 2, q: 1, lum: 1, mass: 2, au: 1 });
assert(near(heavy.beta, open.beta / 2, 1e-12), "double mass, half β");
assert(near(heavy.prYears, open.prYears, 1e-9), "double mass, same time");
assert(D.formatBeta(heavy.beta) === "0.14356", "half beta print");

/* CODATA 2014 G cancels if an SI mass is built as (GM)/G. */
var Mkg = D.GM_SUN_M3_S2 / D.G_CODATA_2014;
var viaG = (3 * D.L_SUN_W) / (16 * Math.PI * D.G_CODATA_2014 * Mkg * D.C_M_S * rho * sM);
assert(near(viaG, open.beta, 1e-12), "G times M is GM");

var mm = D.model({ sUm: 1000, rho: 2, q: 1, lum: 1, mass: 1, au: 1 });
assert(near(mm.beta, open.beta / 1000, 1e-15), "a millimetre is a thousand times smaller β");
assert(near(mm.prYears, open.prYears * 1000, 1e-6), "and a thousand times longer");
assert(D.formatBeta(mm.beta) === "2.8712×10⁻⁴", "millimetre beta " + D.formatBeta(mm.beta));
assert(D.formatYears(mm.prYears) === "1.395×10⁶ yr", "millimetre time");

var none = D.model({ sUm: 1, rho: 2, q: 0, lum: 1, mass: 1, au: 1 });
assert(none.beta === 0 && none.blowoutUm === 0 && none.prYears === null && none.bound === false, "Q_pr = 0");

var sir = D.starById("sirius-a");
assert(sir.lum === 24.74 && sir.mass === 2.063, "Sirius central values");
var sirius = D.model({ sUm: 1, rho: 2, q: 1, lum: sir.lum, mass: sir.mass, au: 1 });
assert(near(sirius.beta, open.beta * 24.74 / 2.063, 1e-12), "Sirius scales as L/M");
assert(sirius.blownOut === true && sirius.prYears === null, "1 µm at Sirius is unbound");
assert(D.formatBeta(sirius.beta) === "3.4432", "Sirius beta " + D.formatBeta(sirius.beta));
assert(D.formatUm(sirius.blowoutUm) === "6.886 µm", "Sirius blowout " + D.formatUm(sirius.blowoutUm));
var siriusBig = D.model({ sUm: 100, rho: 2, q: 1, lum: sir.lum, mass: sir.mass, au: 1 });
assert(siriusBig.bound === true, "100 µm at Sirius is bound");
assert(near(siriusBig.prYears, open.prYears * 100 / 24.74, 1e-6), "time scales as s/L, mass cancels");
assert(D.formatYears(siriusBig.prYears) === "5,638.1 yr", "Sirius 100 µm " + D.formatYears(siriusBig.prYears));

var vegaStar = D.starById("vega");
assert(vegaStar.lum === 44 && vegaStar.mass === 2.15, "Vega central values");
var vega = D.model({ sUm: 1, rho: 2, q: 1, lum: vegaStar.lum, mass: vegaStar.mass, au: 1 });
assert(vega.blownOut === true, "1 µm at Vega is unbound");
assert(D.formatBeta(vega.beta) === "5.8759", "Vega beta " + D.formatBeta(vega.beta));
assert(D.formatUm(vega.blowoutUm) === "11.75 µm", "Vega blowout " + D.formatUm(vega.blowoutUm));
var vegaBig = D.model({ sUm: 100, rho: 2, q: 1, lum: 44, mass: 2.15, au: 1 });
assert(D.formatYears(vegaBig.prYears) === "3,170.2 yr", "Vega 100 µm " + D.formatYears(vegaBig.prYears));

assert(D.model({ sUm: 0.009, rho: 2, q: 1, lum: 1, mass: 1, au: 1 }) === null, "below the size floor");
assert(D.model({ sUm: 1001, rho: 2, q: 1, lum: 1, mass: 1, au: 1 }) === null, "above the size ceiling");
assert(D.model({ sUm: 1, rho: 2, q: 2.01, lum: 1, mass: 1, au: 1 }) === null, "Q above 2");
assert(D.model({ sUm: 1, rho: 0, q: 1, lum: 1, mass: 1, au: 1 }) === null, "zero density");

var pts = D.curve(D.opening(), 41);
assert(pts.length === 41, "curve length");
assert(near(pts[0].beta * pts[0].sUm, pts[20].beta * pts[20].sUm, 1e-9), "β times radius is constant");
assert(pts[0].beta > pts[pts.length - 1].beta, "smaller grains have larger β");
var crossed = false;
var i;
for (i = 1; i < pts.length; i++) {
  if (pts[i - 1].beta >= 0.5 && pts[i].beta < 0.5) crossed = true;
}
assert(crossed, "the curve crosses β = 0.5");

assert(near(D.fromLogUnit(D.logUnit(1, D.S_MIN_UM, D.S_MAX_UM), D.S_MIN_UM, D.S_MAX_UM), 1, 1e-12), "size slider round trip");
assert(near(D.fromLogUnit(0, D.S_MIN_UM, D.S_MAX_UM), 0.01, 1e-12), "size floor");
assert(near(D.fromLogUnit(1000, D.S_MIN_UM, D.S_MAX_UM), 1000, 1e-6), "size ceiling");
assert(open.loss > 0 && open.loss < 0.01, "one orbit loses a small fraction of the radius");
assert(D.formatLoss(open.loss) === "0.0425%", "loss print " + D.formatLoss(open.loss));

var why = D.explainWhy();
assert(D.explain(open).indexOf("0.28712") !== -1, "explain names β");
assert(D.explain(open).indexOf("does not change with distance") !== -1, "explain names the cancellation");
assert(D.explain(open).indexOf("400.494") !== -1, "explain names the factor");
assert(D.explain(open).indexOf("not substituted") !== -1, "400 is refused");
assert(D.explain(sirius).indexOf("not bound") !== -1, "unbound grain");
assert(why.small.indexOf("0.5") !== -1, "small grains");
assert(why.large.indexOf("millimetre") !== -1 && why.large.indexOf("collisions") !== -1, "large grains and collisions");
assert(why.light.indexOf("zodiacal") !== -1 && why.light.indexOf("streams") !== -1, "zodiacal light and streams");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
assert(html.indexOf("{% include head-layout.html %}") !== -1, "head layout");
assert(html.indexOf("{% include nav.html %}") !== -1, "nav include");
assert(html.indexOf("{% include footer.html %}") !== -1, "footer include");
assert(html.indexOf('class="subnav subnav-desk"') !== -1, "desktop nav");
assert(html.indexOf('class="subnav-phone"') !== -1, "phone nav");
assert(html.indexOf('aria-current="page"') !== -1, "current section");
assert(html.indexOf("/science/astronomy/dust/") !== -1, "self link");
assert(html.indexOf("G-2QSEBDSWKL") === -1, "tag lives in the nav include");
var nav = fs.readFileSync(path.join(__dirname, "../../../_includes/nav.html"), "utf8");
assert(nav.indexOf("G-2QSEBDSWKL") !== -1, "GA4 id");
assert(html.indexOf('id="dust-help"') !== -1, "help button");
assert(html.indexOf("Educational calculator") !== -1, "educational disclaimer");
assert(html.indexOf("Simplified model for learning, not a trajectory and not for mission design") !== -1, "disclaimer");
assert(html.indexOf("0.28712") !== -1, "opening beta");
assert(html.indexOf("0.57424") !== -1, "opening blowout");
assert(html.indexOf("1,394.9") !== -1, "opening years");
assert(html.indexOf("400.494") !== -1, "exact factor");
assert(html.indexOf("not substituted") !== -1, "round 400 refused");
assert(html.indexOf("3.828") !== -1, "nominal luminosity");
assert(html.indexOf("1.3271244") !== -1, "GM");
assert(html.indexOf("299,792,458") !== -1, "c");
assert(html.indexOf("6.67408") !== -1, "CODATA G named");
assert(html.indexOf("does not divide") !== -1, "G is not used as a divisor");
assert(html.indexOf(D.explain(open)) !== -1, "opening explanation");
assert(html.indexOf(why.small) !== -1, "small-grain paragraph");
assert(html.indexOf(why.large) !== -1, "large-grain paragraph");
assert(html.indexOf(why.light) !== -1, "zodiacal paragraph");
assert(html.indexOf("3.4432") !== -1 && html.indexOf("6.886") !== -1, "Sirius figures");
assert(html.indexOf("5.8759") !== -1 && html.indexOf("11.75") !== -1, "Vega figures");
assert(html.indexOf("0.14356") !== -1, "mass cancellation");
assert(html.indexOf("2.501516") !== -1, "3:1 not substituted");
assert(html.indexOf("1.00000011") !== -1, "Earth axis not substituted");
assert(html.indexOf('id="beta-plot"') !== -1, "plot");
assert(html.indexOf('id="spiral-canvas"') !== -1, "spiral");
assert(html.indexOf('for="size-num"') !== -1, "size label");
assert(html.indexOf('for="rho-num"') !== -1, "density label");
assert(html.indexOf('for="q-num"') !== -1, "Q label");
assert(html.indexOf("data-star=\"sun\"") !== -1, "Sun button");
assert(html.indexOf("data-star=\"sirius-a\"") !== -1, "Sirius button");
assert(html.indexOf("data-star=\"vega\"") !== -1, "Vega button");
assert(html.indexOf("data-dist=\"earth\"") !== -1, "Earth distance");
assert(html.indexOf("data-dist=\"belt\"") !== -1, "belt distance");
assert(html.indexOf("data-dist=\"kuiper\"") !== -1, "Kuiper distance");
assert(html.indexOf("https://doi.org/10.1016/0019-1035(79)90050-2") !== -1, "Burns 1979");
assert(html.indexOf("https://doi.org/10.1086/145244") !== -1, "Wyatt and Whipple");
assert(html.indexOf("https://arxiv.org/pdf/1510.07674") !== -1, "IAU 2015");
assert(html.indexOf("https://ntrs.nasa.gov/citations/20110023041") !== -1, "zodiacal model");
assert(html.indexOf("https://doi.org/10.1016/j.icarus.2005.10.022") !== -1, "Nesvorny 2006");
assert(html.indexOf("https://science.nasa.gov/solar-system/kuiper-belt/facts/") !== -1, "NASA Kuiper");
assert(html.indexOf("https://physics.nist.gov/cgi-bin/cuu/Value?c") !== -1, "NIST c");
assert(html.indexOf("dust.js") !== -1 && html.indexOf("dust-page.js") !== -1, "scripts");
assert(html.indexOf("min-height:44px") !== -1, "touch target");

var hub = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert(hub.indexOf("/science/astronomy/dust/") !== -1, "hub links the desk");
assert(hub.indexOf("<h3>Dust</h3>") !== -1, "hub card");

var science = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
assert(science.indexOf("/science/astronomy/dust/") !== -1, "science index links the desk");
assert(science.indexOf("<h2>Dust</h2>") !== -1, "science card");

var sitemap = fs.readFileSync(path.join(__dirname, "../../../sitemap.xml"), "utf8");
assert(sitemap.indexOf("https://stevenphilley.com/science/astronomy/dust/") !== -1, "sitemap");
var search = fs.readFileSync(path.join(__dirname, "../../../search/index.json"), "utf8");
assert(search.indexOf("/science/astronomy/dust/") !== -1, "search index");
var searchJson = JSON.parse(search);
assert(searchJson.count === searchJson.pages.length, "search count matches pages");
var siteHtml = fs.readFileSync(path.join(__dirname, "../../../sitemap.html"), "utf8");
assert(siteHtml.indexOf("science/astronomy/dust/") !== -1, "html sitemap");

var news = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../whats-new/entries.json"), "utf8"));
var found = false;
news.forEach(function (day) {
  (day.entries || []).forEach(function (entry) {
    if (entry.href === "/science/astronomy/dust/") found = true;
  });
});
assert(found, "whats-new lists the desk");

["solar-sail", "meteors", "comets"].forEach(function (name) {
  var page = fs.readFileSync(path.join(__dirname, "../" + name + "/index.html"), "utf8");
  assert(page.indexOf("/science/astronomy/dust/") !== -1, name + " links here");
});

console.log("dust.test.js ok");
console.log("open", D.formatBeta(open.beta), D.formatUm(open.blowoutUm), D.formatYears(open.prYears), "factor", D.formatFactor(factor));
