/* Atmospheric entry: β = m/(Cd A), Allen–Eggers, Sutton–Graves.
   g0 = 9.80665 m/s² exactly.
   Run: node science/astronomy/entry/entry.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var E = require("./entry.js");

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL", msg);
    process.exit(1);
  }
}

function near(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

assert(E.G0 === 9.80665, "g0");
assert(E.K_EARTH === 1.74153e-4, "earth k");
assert(E.K_MARS === 1.9027e-4, "mars k");
assert(E.planetById("earth").H === 8500, "earth H");
assert(E.planetById("earth").rho0 === 1.217, "earth rho");
assert(E.planetById("mars").H === 11000, "mars H");
assert(E.planetById("mars").rho0 === 0.016, "mars rho center");
assert(E.planetById("venus").H === 15900, "venus H");
assert(E.planetById("venus").rho0 === 65, "venus rho");
assert(E.planetById("venus").k === null, "venus has no k");
assert(E.planetById("titan") === null, "titan omitted");

var parts = E.ballisticCoefficient(500, 1.2, 2);
assert(near(parts.area, Math.PI, 1e-12), "area of a 2 m diameter");
assert(near(parts.beta, 500 / (1.2 * Math.PI), 1e-12), "beta from parts");
assert(E.formatBeta(parts.beta) === "132.63 kg/m²", "parts beta " + E.formatBeta(parts.beta));
assert(E.formatArea(parts.area) === "3.1416 m²", "parts area");

var earth = E.planetById("earth");
var open = E.solve(E.opening());
var s = Math.sin(1.5 * Math.PI / 180);
var aExpect = (7800 * 7800 * s) / (2 * Math.E * 8500);
assert(near(open.aMax, aExpect, 1e-6), "a_max formula");
assert(near(open.aMaxG, aExpect / 9.80665, 1e-12), "g is a/g0");
assert(near(open.rhoA, 300 * s / 8500, 1e-12), "rho peak");
assert(near(open.hA, 8500 * Math.log(1.217 / open.rhoA), 1e-6), "altitude");
assert(near(open.vA, 7800 / Math.sqrt(Math.E), 1e-9), "speed at peak");
assert(open.below === false, "peak is in the air");
var atPeak = E.stateAt(open.hA, 7800, -1.5, 300, earth, 1);
assert(near(atPeak.a, open.aMax, 1e-6), "trajectory hits a_max");
assert(near(atPeak.v, open.vA, 1e-6), "trajectory speed at the g peak");
assert(E.formatAccel(open.aMax) === "34.46 m/s²", "open accel " + E.formatAccel(open.aMax));
assert(E.formatG(open.aMaxG) === "3.514 g", "open g " + E.formatG(open.aMaxG));
assert(E.formatKm(open.hA) === "61.06 km", "open altitude");
assert(E.formatKms(open.vA) === "4.731 km/s", "open peak speed");
assert(open.aMaxG > 2 && open.aMaxG < 6, "a few g, as a shallow Earth entry should be");

var heavier = E.evaluate(7800, -1.5, 900, earth, 1);
assert(near(heavier.aMax, open.aMax, 0), "a_max does not contain beta");
assert(heavier.hA < open.hA, "heavier peaks lower");

var steep = E.evaluate(7800, -6, 300, earth, 1);
assert(steep.aMax > open.aMax * 3, "steeper pulls more g");

assert(open.heat, "earth has a heat peak");
assert(near(open.heat.rho, open.rhoA / 3, 1e-12), "heat peaks at one third the density");
assert(near(open.heat.h - open.hA, 8500 * Math.log(3), 1e-6), "heat peak is H ln 3 higher");
assert(near(open.heat.v, 7800 * Math.exp(-1 / 6), 1e-9), "heat-peak speed");
var qAt = E.stateAt(open.heat.h, 7800, -1.5, 300, earth, 1);
assert(near(qAt.q, open.heat.q, 1e-4), "trajectory hits q_max");
assert(E.formatWcm2(open.heat.q) === "87.97 W/cm²", "open flux " + E.formatWcm2(open.heat.q));
assert(E.formatKm(open.heat.h) === "70.40 km", "open heat altitude");

var q1 = E.K_EARTH * Math.sqrt(1e-4 / 1) * Math.pow(7000, 3);
var q2 = E.K_EARTH * Math.sqrt(1e-4 / 1) * Math.pow(14000, 3);
assert(near(q2 / q1, 8, 1e-12), "heat scales as V cubed");
var qWide = E.K_EARTH * Math.sqrt(1e-4 / 4) * Math.pow(7000, 3);
assert(near(q1 / qWide, 2, 1e-12), "doubling nose radius divides flux by sqrt 4, which is 2");

var venus = E.evaluate(7800, -1.5, 300, E.planetById("venus"), 1);
assert(venus.heat === null, "venus heat withheld");
assert(venus.aMax < open.aMax, "taller scale height, gentler peak");

var apollo = E.presetById("apollo4");
assert(apollo.v === 10730 && apollo.gamma === -7.19 && apollo.beta === 340 && apollo.rn === 4.66, "apollo loaded pair");
assert(apollo.vHeld === 11140 && apollo.gammaHeld === -6.93 && apollo.rnHeld === 3, "apollo held figures");
var apolloRow = E.evaluate(apollo.v, apollo.gamma, apollo.beta, earth, apollo.rn);
assert(E.formatG(apolloRow.aMaxG) === "31.80 g", "apollo model g " + E.formatG(apolloRow.aMaxG));
assert(E.formatG(apolloRow.aMaxG) !== "8.79 g", "guide g not substituted");
assert(apolloRow.aMaxG !== apollo.guideG, "31.80 is not 8.79");

var dust = E.presetById("stardust");
assert(dust.v === 12450 && dust.beta === 60 && dust.rn === 0.23 && dust.vHeld === 12800, "stardust loaded");
assert(dust.betaHeld === 60.4, "ablated beta held back");
var dustRow = E.evaluate(dust.v, dust.gamma, dust.beta, earth, dust.rn);
assert(E.formatG(dustRow.aMaxG) === "48.96 g", "stardust g " + E.formatG(dustRow.aMaxG));
assert(E.formatWcm2(dustRow.heat.q) === "780.1 W/cm²", "stardust flux " + E.formatWcm2(dustRow.heat.q));
assert(E.formatWcm2(dustRow.heat.q) !== "817 W/cm²", "guide flux not substituted");

var pf = E.presetById("pathfinder");
var mars = E.planetById("mars");
assert(pf.v === 7260 && pf.gamma === -14.06 && pf.beta === 61.5 && pf.rn === 0.66, "pathfinder inertial pair");
assert(pf.vHeld === 7480, "relative speed not loaded");
var pfRow = E.evaluate(pf.v, pf.gamma, pf.beta, mars, pf.rn);
assert(E.formatG(pfRow.aMaxG) === "21.83 g", "pathfinder g " + E.formatG(pfRow.aMaxG));
assert(E.formatKm(pfRow.hA) === "27.13 km", "pathfinder altitude");
assert(E.formatKm(pfRow.band.hLo) === "21.96 km", "mars low density end");
assert(E.formatKm(pfRow.band.hHi) === "30.63 km", "mars high density end");
assert(pfRow.aMaxG !== pf.guideG, "16 g not substituted");

var msl = E.presetById("msl");
assert(msl.v === 5800 && msl.gamma === -16 && msl.beta === 146 && msl.rn === 1.125, "msl loaded");
assert(msl.vHeld === 6080 && msl.betaBracket === true && msl.lift === true, "msl caveats");
var mslRow = E.evaluate(msl.v, msl.gamma, msl.beta, mars, msl.rn);
assert(E.formatG(mslRow.aMaxG) === "15.81 g", "msl g " + E.formatG(mslRow.aMaxG));
assert(mslRow.aMaxG !== msl.guideG, "9.7 g not substituted");

assert(E.solve({ mode: "beta", beta: 0.5, v: 7800, gamma: -1.5, planetId: "earth", rn: 1 }) === null, "beta floor");
assert(E.solve({ mode: "beta", beta: 300, v: 7800, gamma: 1.5, planetId: "earth", rn: 1 }) === null, "climb rejected");
assert(E.solve({ mode: "parts", m: 500, cd: 1.2, d: 2, v: 7800, gamma: -1.5, planetId: "earth", rn: 1 }).beta === parts.beta, "parts drive beta");

var samples = E.samples(open, 241);
var maxA = 0;
var i;
for (i = 0; i < samples.length; i++) if (samples[i].a > maxA) maxA = samples[i].a;
assert(maxA <= open.aMax * 1.001, "sample does not exceed the closed form");
assert(maxA > open.aMax * 0.98, "sample reaches the peak");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
assert(html.indexOf("{% include head-layout.html %}") !== -1, "head layout");
assert(html.indexOf("{% include nav.html %}") !== -1, "nav include");
assert(html.indexOf("{% include footer.html %}") !== -1, "footer include");
assert(html.indexOf('class="subnav subnav-desk"') !== -1, "desktop nav");
assert(html.indexOf('class="subnav-phone"') !== -1, "phone nav");
assert(html.indexOf('aria-current="page"') !== -1, "current section");
assert(html.indexOf("/science/astronomy/entry/") !== -1, "self link");
assert(html.indexOf("G-2QSEBDSWKL") === -1, "tag lives in the nav include");
var nav = fs.readFileSync(path.join(__dirname, "../../../_includes/nav.html"), "utf8");
assert(nav.indexOf("G-2QSEBDSWKL") !== -1, "GA4 id");
assert(html.indexOf('id="entry-help"') !== -1, "help button");
assert(html.indexOf("Simplified model for learning, not for mission design") !== -1, "disclaimer");
assert(html.indexOf("ignores lift, gravity, and curvature") !== -1, "left out");
assert(html.indexOf("3.514") !== -1, "opening g");
assert(html.indexOf("61.06 km") !== -1, "opening altitude");
assert(html.indexOf("34.46") !== -1, "opening accel");
assert(html.indexOf("87.97") !== -1, "opening flux");
assert(html.indexOf("132.63") !== -1, "parts beta");
assert(html.indexOf("31.80 g") !== -1, "apollo model");
assert(html.indexOf("8.79") !== -1, "apollo guide g mentioned");
assert(html.indexOf("48.96 g") !== -1, "stardust model");
assert(html.indexOf("21.83 g") !== -1, "pathfinder model");
assert(html.indexOf("15.81 g") !== -1, "msl model");
assert(html.indexOf("not substituted") !== -1, "substitution refused");
assert(html.indexOf("9.80665") !== -1, "g0");
assert(html.indexOf("1.74153") !== -1, "earth k digits");
assert(html.indexOf("1.9027") !== -1, "mars k digits");
assert(html.indexOf("1.7415×10") !== -1, "shorter k mentioned");
assert(html.indexOf("Huygens is therefore not a button") !== -1, "huygens omitted");
assert(html.indexOf("34.5–37.5") !== -1, "huygens range not averaged");
assert(html.indexOf("https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html") !== -1, "earth sheet");
assert(html.indexOf("https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html") !== -1, "mars sheet");
assert(html.indexOf("https://nssdc.gsfc.nasa.gov/planetary/factsheet/venusfact.html") !== -1, "venus sheet");
assert(html.indexOf("https://nssdc.gsfc.nasa.gov/planetary/factsheet/saturniansatfact.html") !== -1, "titan sheet");
assert(html.indexOf("https://ntrs.nasa.gov/citations/19930091020") !== -1, "allen eggers");
assert(html.indexOf("https://ntrs.nasa.gov/citations/19720003329") !== -1, "sutton graves");
assert(html.indexOf("https://ntrs.nasa.gov/citations/20060004824") !== -1, "dec braun");
assert(html.indexOf("https://physics.nist.gov/cgi-bin/cuu/Value?gn") !== -1, "nist g0");
assert(html.indexOf("https://www.nasa.gov/wp-content/uploads/2023/08/final-planetary-mission-entry-vehicles-quick-reference-guide-v4.1-.pdf") !== -1, "entry guide");
assert(html.indexOf('id="chart"') !== -1, "chart");
assert(html.indexOf('for="b-num"') !== -1, "beta label");
assert(html.indexOf('for="m-num"') !== -1, "mass label");
assert(html.indexOf('for="cd-num"') !== -1, "cd label");
assert(html.indexOf('for="d-num"') !== -1, "diameter label");
assert(html.indexOf('for="v-num"') !== -1, "speed label");
assert(html.indexOf('for="fpa-num"') !== -1, "angle label");
assert(html.indexOf('for="rn-num"') !== -1, "nose label");
assert(html.indexOf("/science/astronomy/scale-height/") !== -1, "scale height link");
assert(html.indexOf("/science/astronomy/rocket/") !== -1, "rocket link");
assert(html.indexOf("/science/astronomy/escape/") !== -1, "escape link");

var hub = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert(hub.indexOf("/science/astronomy/entry/") !== -1, "hub links the desk");
assert(hub.indexOf("<h3>Atmospheric entry</h3>") !== -1, "hub card");

var science = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
assert(science.indexOf("/science/astronomy/entry/") !== -1, "science index links the desk");
assert(science.indexOf("<h2>Atmospheric entry</h2>") !== -1, "science card");

var sitemap = fs.readFileSync(path.join(__dirname, "../../../sitemap.xml"), "utf8");
assert(sitemap.indexOf("https://stevenphilley.com/science/astronomy/entry/") !== -1, "sitemap");
var search = fs.readFileSync(path.join(__dirname, "../../../search/index.json"), "utf8");
assert(search.indexOf("/science/astronomy/entry/") !== -1, "search index");
var searchJson = JSON.parse(search);
assert(searchJson.count === searchJson.pages.length, "search count matches pages");
var siteHtml = fs.readFileSync(path.join(__dirname, "../../../sitemap.html"), "utf8");
assert(siteHtml.indexOf("science/astronomy/entry/") !== -1, "html sitemap");

var news = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../whats-new/entries.json"), "utf8"));
var found = false;
news.forEach(function (day) {
  (day.entries || []).forEach(function (entry) {
    if (entry.href === "/science/astronomy/entry/") found = true;
  });
});
assert(found, "whats-new lists the desk");

["scale-height", "rocket", "atmospheric-escape"].forEach(function (name) {
  var page = fs.readFileSync(path.join(__dirname, "../" + name + "/index.html"), "utf8");
  assert(page.indexOf("/science/astronomy/entry/") !== -1, name + " links here");
});

console.log("entry.test.js ok");
console.log("open", E.formatG(open.aMaxG), E.formatKm(open.hA), E.formatWcm2(open.heat.q));
console.log("apollo", E.formatG(apolloRow.aMaxG), "stardust", E.formatG(dustRow.aMaxG));
console.log("pathfinder", E.formatG(pfRow.aMaxG), "msl", E.formatG(mslRow.aMaxG));
