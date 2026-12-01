/* Sun-synchronous orbits: first-order J2 rates.
   R_E, GM, J2, and the tropical year are the NASA Earth Fact Sheet.
   Run: node science/astronomy/sun-synchronous/sso.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var S = require("./sso.js");

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL", msg);
    process.exit(1);
  }
}

function near(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

assert(S.RE_KM === 6378.137, "equatorial radius");
assert(S.GM_KM3_S2 === 0.39860 * 1e6, "GM");
assert(S.J2 === 1082.63e-6, "J2");
assert(S.TROPICAL_DAYS === 365.242, "tropical year");
assert(S.DAY_SECONDS === 86400, "mean solar day");
assert(near(S.targetDegPerDay(), 360 / 365.242, 0), "target is 360/365.242");
assert(S.formatRate(S.targetDegPerDay()) === "0.9856°/day", "target prints 0.9856");
assert(near(S.targetRadPerSec(), 2 * Math.PI / (365.242 * 86400), 0), "target rad/s");

var a705 = 6378.137 + 705;
var iSso = S.ssoInclinationDeg(a705, 0);
assert(iSso > 98.1 && iSso < 98.3, "705 km SSO inclination near 98.2, got " + iSso);
assert(S.formatDeg(iSso) === "98.208°", "705 km prints 98.208, got " + S.formatDeg(iSso));
var matched = S.evaluate(a705, 0, iSso);
assert(S.formatRate(matched.nodal) === "0.9856°/day", "SSO nodal rate prints the target");
assert(Math.abs(matched.nodal - S.targetDegPerDay()) < 1e-9, "SSO nodal rate matches");
assert(matched.i > 90, "SSO inclination is retrograde");

var open = S.solve(S.opening());
assert(open.altitudeKm === 705 && open.e === 0 && open.i === 98.2, "opens on Landsat inputs");
assert(S.formatRate(open.nodal) === "0.9847°/day", "Landsat stated i nodal " + S.formatRate(open.nodal));
assert(S.formatRate(open.apsidal) === "−3.1007°/day", "Landsat apsidal " + S.formatRate(open.apsidal));
assert(S.formatPeriod(open.period) === "98.88 min", "Landsat period " + S.formatPeriod(open.period));
assert(S.formatWalk(S.yearWalk(open.nodal).minutes) === "−1.46 min", "Landsat walk");
assert(near(S.apsidalDegPerDay(a705, 0, 98.2), S.apsidalSineForm(a705, 0, 98.2), 1e-12), "cosine and sine apsidal forms agree");

var crit = S.criticalInclinationDeg();
assert(S.formatDeg(crit) === "63.435°", "critical inclination " + S.formatDeg(crit));
assert(S.formatDeg(180 - crit) === "116.565°", "retrograde critical");
assert(Math.abs(S.apsidalDegPerDay(a705, 0, crit)) < 1e-12, "apsidal rate is zero at the critical root");
assert(Math.abs(5 * Math.cos(crit * Math.PI / 180) ** 2 - 1) < 1e-12, "5 cos² i − 1 is zero");

var sentinel = S.solve(S.applyPreset(S.presetById("sentinel")));
assert(sentinel.altitudeKm === 786 && sentinel.i === 98.6 && sentinel.e === 0, "Sentinel inputs");
assert(S.formatDeg(sentinel.ssoI) === "98.544°", "Sentinel SSO i " + S.formatDeg(sentinel.ssoI));
assert(S.formatPeriod(sentinel.period) === "100.58 min", "Sentinel period");

var iss = S.solve(S.applyPreset(S.presetById("iss")));
assert(iss.altitudeKm === 420 && iss.i === 51.6, "ISS inputs");
assert(iss.nodal < 0, "ISS node regresses");
assert(S.formatRate(iss.nodal) === "−4.9510°/day", "ISS nodal " + S.formatRate(iss.nodal));
assert(S.formatPeriod(iss.period) === "92.97 min", "ISS period matches the satellites circle");
assert(S.formatDeg(iss.ssoI) === "97.103°", "SSO i at 420 km");

var mol = S.solve(S.applyPreset(S.presetById("molniya")));
assert(mol.e === 0.722 && mol.i === 63.4, "Molniya stated e and i");
assert(S.formatPeriod(mol.period) === "12 h", "Molniya period is the stated 12 h");
assert(near(mol.a, S.radiusForPeriod(12 * 3600), 1e-6), "Molniya axis from the period");
assert(S.formatKm(mol.a) === "26,610.2 km", "Molniya axis text");
assert(S.formatKm(mol.perigeeAltitudeKm) === "1,019.5 km", "Molniya perigee");
assert(S.formatKm(mol.apogeeAltitudeKm) === "39,444.6 km", "Molniya apogee");
assert(mol.ssoI === null, "Molniya semi-latus rectum has no SSO inclination");
assert(S.formatRate(mol.apsidal) === "0.000358°/day", "63.4° is not exactly critical " + S.formatRate(mol.apsidal));

assert(S.formatDeg(S.ssoInclinationDeg(6378.137 + 100, 0)) === "95.996°", "100 km illustration");
assert(S.diagnose({ mode: "altitude", altitudeKm: 200, e: 0.99, i: 50 }) === "range", "e above the slider");
assert(S.diagnose({ mode: "altitude", altitudeKm: 200, e: 0.99, i: 50 }) !== "ok", "rejected");
assert(S.solve({ mode: "altitude", altitudeKm: 300, e: 0.9, i: 50 }) === null, "perigee inside Earth");
assert(S.diagnose({ mode: "altitude", altitudeKm: 300, e: 0.9, i: 50 }) === "intersects", "intersects named");
assert(S.localHours(153, 0) === 22.2, "day-0 ascending node is 22.2 h");
assert(S.formatClock(S.localHours(153 + 180, 0)) === "10:12 a.m.", "day-0 descending node");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
assert(html.indexOf("{% include head-layout.html %}") !== -1, "head layout");
assert(html.indexOf("{% include nav.html %}") !== -1, "nav include");
assert(html.indexOf("{% include footer.html %}") !== -1, "footer include");
assert(html.indexOf('class="subnav subnav-desk"') !== -1, "desktop nav");
assert(html.indexOf('class="subnav-phone"') !== -1, "phone nav");
assert(html.indexOf('aria-current="page"') !== -1, "current section");
assert(html.indexOf("/science/astronomy/sun-synchronous/") !== -1, "self link");
assert(html.indexOf("G-2QSEBDSWKL") === -1, "tag lives in the nav include");
var nav = fs.readFileSync(path.join(__dirname, "../../../_includes/nav.html"), "utf8");
assert(nav.indexOf("G-2QSEBDSWKL") !== -1, "GA4 id");
assert(html.indexOf('id="sso-help"') !== -1, "help button");
assert(html.indexOf("Not a mission") !== -1, "disclaimer");
assert(html.indexOf("98.208") !== -1, "computed SSO inclination");
assert(html.indexOf("0.9847") !== -1, "stated Landsat nodal rate");
assert(html.indexOf("0.9856") !== -1, "mean Sun rate");
assert(html.indexOf("98.88 min") !== -1, "computed Landsat period");
assert(html.indexOf("63.435") !== -1, "critical inclination");
assert(html.indexOf("1,082.63") !== -1, "fact-sheet J2");
assert(html.indexOf("6,378.137") !== -1, "fact-sheet radius");
assert(html.indexOf("0.39860") !== -1, "fact-sheet GM");
assert(html.indexOf("365.242") !== -1, "tropical year");
assert(html.indexOf("not substituted") !== -1, "substitution refused");
assert(html.indexOf("https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html") !== -1, "fact sheet");
assert(html.indexOf("https://control.asu.edu/Classes/MAE462/462Lecture13.pdf") !== -1, "Peet lecture");
assert(html.indexOf("https://www.usgs.gov/landsat-missions/landsat-8") !== -1, "Landsat 8");
assert(html.indexOf("https://www.usgs.gov/landsat-missions/landsat-9") !== -1, "Landsat 9");
assert(html.indexOf("https://www.eoportal.org/satellite-missions/copernicus-sentinel-2") !== -1, "eoPortal");
assert(html.indexOf("https://science.nasa.gov/earth/earth-observatory/catalog-of-earth-satellite-orbits/") !== -1, "Earth Observatory");
assert(html.indexOf('id="orbit"') !== -1, "canvas");
assert(html.indexOf('id="play"') !== -1, "play control");
assert(html.indexOf('for="alt-num"') !== -1, "altitude label");
assert(html.indexOf('for="i-num"') !== -1, "inclination label");
assert(html.indexOf('for="e-num"') !== -1, "eccentricity label");
assert(html.indexOf("/science/astronomy/satellites/") !== -1, "satellites link");
assert(html.indexOf("/science/astronomy/precession/") !== -1, "axial precession link");

var hub = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert(hub.indexOf("/science/astronomy/sun-synchronous/") !== -1, "hub links the desk");
assert(hub.indexOf("<h3>Sun-synchronous</h3>") !== -1, "hub card");

var science = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
assert(science.indexOf("/science/astronomy/sun-synchronous/") !== -1, "science index links the desk");
assert(science.indexOf("<h2>Sun-synchronous</h2>") !== -1, "science card");

var sitemap = fs.readFileSync(path.join(__dirname, "../../../sitemap.xml"), "utf8");
assert(sitemap.indexOf("https://stevenphilley.com/science/astronomy/sun-synchronous/") !== -1, "sitemap");
var search = fs.readFileSync(path.join(__dirname, "../../../search/index.json"), "utf8");
assert(search.indexOf("/science/astronomy/sun-synchronous/") !== -1, "search index");
var searchJson = JSON.parse(search);
assert(searchJson.count === searchJson.pages.length, "search count matches pages");
var siteHtml = fs.readFileSync(path.join(__dirname, "../../../sitemap.html"), "utf8");
assert(siteHtml.indexOf("science/astronomy/sun-synchronous/") !== -1, "html sitemap");

var news = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../whats-new/entries.json"), "utf8"));
var found = false;
news.forEach(function (day) {
  (day.entries || []).forEach(function (entry) {
    if (entry.href === "/science/astronomy/sun-synchronous/") found = true;
  });
});
assert(found, "whats-new lists the desk");

var satellites = fs.readFileSync(path.join(__dirname, "../satellites/index.html"), "utf8");
assert(satellites.indexOf("/science/astronomy/sun-synchronous/") !== -1, "satellites links here");

console.log("sso.test.js ok");
console.log("705 km SSO", S.formatDeg(iSso), "Landsat stated", S.formatRate(open.nodal), S.formatPeriod(open.period));
console.log("ISS", S.formatRate(iss.nodal), "Molniya apsidal", S.formatRate(mol.apsidal));
