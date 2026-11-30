/* Spin gravity: a = ω²r, v = ωr, Coriolis 2ωu.
   g0 = 9.80665 m/s² exactly.
   Run: node science/astronomy/spin-gravity/spin.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var S = require("./spin.js");

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL", msg);
    process.exit(1);
  }
}

function near(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

assert(S.G0 === 9.80665, "g0");
assert(S.FT_M === 0.3048, "international foot");
assert(S.AGREE_RPM === 2, "agree rpm");
assert(S.UPPER_RPM === 6, "upper rpm");

var open = S.evaluate(100, 2, 1.8, 1);
assert(near(open.omega, 2 * Math.PI / 30, 1e-12), "omega");
assert(near(open.a, open.omega * open.omega * 100, 0), "a = ω²r");
assert(near(open.v, open.omega * 100, 0), "v = ωr");
assert(near(open.period, 30, 1e-12), "period 30 s");
assert(near(open.g, open.a / 9.80665, 0), "g");
assert(near(open.ratio, 98.2 / 100, 1e-12), "head/foot");
assert(near(open.drop, 1.8 / 100, 1e-12), "drop");
assert(near(open.coriolis, 2 * open.omega * 1, 0), "coriolis 2ωu");
assert(near(open.fraction, 2 * 1 / open.v, 1e-12), "fraction 2u/v");
assert(near(open.spinward, open.a + open.coriolis + 1 / 100, 1e-12), "spinward");
assert(near(open.antispin, open.a - open.coriolis + 1 / 100, 1e-12), "antispin");
assert(S.formatAccel(open.a) === "4.3865 m/s²", "open accel " + S.formatAccel(open.a));
assert(S.formatG(open.g) === "0.4473 g", "open g " + S.formatG(open.g));
assert(S.formatSpeed(open.v) === "20.944 m/s", "open rim " + S.formatSpeed(open.v));
assert(S.formatRatio(open.ratio) === "0.9820", "open ratio");
assert(S.formatFraction(open.fraction) === "9.55%", "open coriolis fraction");
assert(S.formatG(open.spinwardG) === "0.4910 g", "spinward g");
assert(S.formatG(open.antispinG) === "0.4056 g", "antispin g");

var stan = S.presetById("stanford");
assert(stan.r === 895 && stan.rpm === 1, "stanford geometry");
var stanRow = S.evaluate(stan.r, stan.rpm, 1.8, 1);
assert(S.formatG(stanRow.g) === "1.0008 g", "stanford g is computed " + S.formatG(stanRow.g));
assert(S.formatG(stanRow.g) !== "1 g" && S.formatG(stanRow.g) !== "1.0000 g", "1 g not substituted");

var oneill = S.presetById("oneill");
assert(oneill.r === 3200, "oneill radius");
assert(near(oneill.rpm, 60 / 114, 0), "oneill rpm from 114 s");
var oneillRow = S.evaluate(oneill.r, oneill.rpm, 1.8, 1);
assert(near(oneillRow.period, 114, 1e-9), "oneill period");
assert(S.formatG(oneillRow.g) === "0.9912 g", "oneill g " + S.formatG(oneillRow.g));
assert(S.formatRpm(oneillRow.rpm) === "0.5263", "oneill rpm prints 0.5263");

var clarke = S.presetById("clarke");
assert(near(clarke.r, 35 * 0.3048 / 2, 0), "clarke radius from 35 ft");
assert(clarke.rpm === 6, "clarke 10 s is 6 rpm");
var clarkeRow = S.evaluate(clarke.r, clarke.rpm, 1.8, 1);
assert(S.formatMeters(clarkeRow.r) === "5.334 m", "clarke meters");
assert(S.formatG(clarkeRow.g) === "0.2147 g", "clarke g " + S.formatG(clarkeRow.g));
assert(S.formatPercentDrop(clarkeRow.drop) === "33.75%", "clarke drop");

var gem = S.presetById("gemini");
assert(gem.r === 19 && gem.rpm === 0.15, "gemini loaded pair");
var gemRow = S.evaluate(gem.r, gem.rpm, 1.8, 1);
assert(S.formatG(gemRow.g) === "0.000478 g", "gemini computed g " + S.formatG(gemRow.g));
assert(gemRow.g < 0.0005 && gemRow.g > 0.00015, "neither published round g is the result");
assert(gemRow.walkFasterThanRim === true, "1 m/s exceeds the Gemini rim");
assert(S.formatFraction(gemRow.fraction) === "6.701×", "gemini coriolis ratio");

var gMode = S.fromRadiusG(100, open.g, 1.8, 1);
assert(near(gMode.rpm, 2, 1e-9), "inverting g returns 2 rpm");
assert(near(S.radiusFor(open.g, 2), 100, 1e-6), "radius for that g");

assert(S.solve({ r: 0.5, rpm: 2, h: 1.8, walk: 1, mode: "rpm" }) === null, "radius floor");
assert(S.solve({ r: 100, rpm: 2, h: 1.8, walk: 1, mode: "rpm" }).a === open.a, "solve rpm");
var solvedG = S.solve({ r: 100, g: open.g, h: 1.8, walk: 1, mode: "g" });
assert(near(solvedG.rpm, 2, 1e-9), "solve g");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
assert(html.indexOf("{% include head-layout.html %}") !== -1, "head layout");
assert(html.indexOf("{% include nav.html %}") !== -1, "nav include");
assert(html.indexOf("{% include footer.html %}") !== -1, "footer include");
assert(html.indexOf('class="subnav subnav-desk"') !== -1, "desktop nav");
assert(html.indexOf('class="subnav-phone"') !== -1, "phone nav");
assert(html.indexOf('aria-current="page"') !== -1, "current section");
assert(html.indexOf("/science/astronomy/spin-gravity/") !== -1, "self link");
assert(html.indexOf("G-2QSEBDSWKL") === -1, "tag lives in the nav include, as on the other desks");
var nav = fs.readFileSync(path.join(__dirname, "../../../_includes/nav.html"), "utf8");
assert(nav.indexOf("G-2QSEBDSWKL") !== -1, "GA4 id");
assert(html.indexOf('id="spin-help"') !== -1, "help button");
assert(html.indexOf("Not a habitat design") !== -1, "disclaimer");
assert(html.indexOf("guideline") !== -1, "guidelines named");
assert(html.indexOf("4.3865") !== -1, "opening accel");
assert(html.indexOf("0.4473") !== -1, "opening g");
assert(html.indexOf("0.9820") !== -1, "opening ratio");
assert(html.indexOf("9.55%") !== -1, "opening coriolis fraction");
assert(html.indexOf("1.0008") !== -1, "stanford computed g");
assert(html.indexOf("0.9912") !== -1, "oneill computed g");
assert(html.indexOf("0.2147") !== -1, "clarke computed g");
assert(html.indexOf("0.000478") !== -1, "gemini computed g");
assert(html.indexOf("0.0005") !== -1, "clement round g is mentioned");
assert(html.indexOf("0.00015") !== -1, "nasa caption g is mentioned");
assert(html.indexOf("not substituted") !== -1, "substitution refused");
assert(html.indexOf("9.80665") !== -1, "g0");
assert(html.indexOf("https://physics.nist.gov/cgi-bin/cuu/Value?gn") !== -1, "nist g0");
assert(html.indexOf("https://ntrs.nasa.gov/citations/20070001009") !== -1, "clement history");
assert(html.indexOf("https://spacearchitect.org/pubs/ICES-2016-194.pdf") !== -1, "hall 2016");
assert(html.indexOf("https://www.artificial-gravity.com/sw/SpinCalc/") !== -1, "spincalc");
assert(html.indexOf("https://www.nasa.gov/mission/gemini-xi/") !== -1, "gemini mission");
assert(html.indexOf("https://www.nasa.gov/image-article/sept-14-1966-gemini-xi-artificial-gravity-experiment/") !== -1, "gemini caption");
assert(html.indexOf("design concept") !== -1, "concepts labeled");
assert(html.indexOf("Fiction") !== -1, "clarke labeled fiction");
assert(html.indexOf('for="r-num"') !== -1, "radius label");
assert(html.indexOf('for="rpm-num"') !== -1, "rpm label");
assert(html.indexOf('for="g-num"') !== -1, "gravity label");
assert(html.indexOf('id="ring"') !== -1, "ring canvas");
assert(html.indexOf('id="chart"') !== -1, "chart canvas");
assert(html.indexOf("/science/astronomy/satellites/") !== -1, "satellites link");
assert(html.indexOf("/science/astronomy/foucault/") !== -1, "foucault link");
assert(html.indexOf("/science/gravity/") !== -1, "gravity desk link");

var hub = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert(hub.indexOf("/science/astronomy/spin-gravity/") !== -1, "hub links the desk");
assert(hub.indexOf("<h3>Spin gravity</h3>") !== -1, "hub card");

var science = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
assert(science.indexOf("/science/astronomy/spin-gravity/") !== -1, "science index links the desk");
assert(science.indexOf("<h2>Spin gravity</h2>") !== -1, "science card");

var sitemap = fs.readFileSync(path.join(__dirname, "../../../sitemap.xml"), "utf8");
assert(sitemap.indexOf("https://stevenphilley.com/science/astronomy/spin-gravity/") !== -1, "sitemap");
var search = fs.readFileSync(path.join(__dirname, "../../../search/index.json"), "utf8");
assert(search.indexOf("/science/astronomy/spin-gravity/") !== -1, "search index");
var searchJson = JSON.parse(search);
assert(searchJson.count === searchJson.pages.length, "search count matches pages");
var siteHtml = fs.readFileSync(path.join(__dirname, "../../../sitemap.html"), "utf8");
assert(siteHtml.indexOf("science/astronomy/spin-gravity/") !== -1, "html sitemap");

var news = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../whats-new/entries.json"), "utf8"));
var found = false;
news.forEach(function (day) {
  (day.entries || []).forEach(function (entry) {
    if (entry.href === "/science/astronomy/spin-gravity/") found = true;
  });
});
assert(found, "whats-new lists the desk");

["satellites", "foucault"].forEach(function (name) {
  var page = fs.readFileSync(path.join(__dirname, "../" + name + "/index.html"), "utf8");
  assert(page.indexOf("/science/astronomy/spin-gravity/") !== -1, name + " links here");
});

console.log("spin.test.js ok");
console.log("100 m at 2 rpm", S.formatAccel(open.a), S.formatG(open.g));
console.log("Stanford", S.formatG(stanRow.g), "O'Neill", S.formatG(oneillRow.g));
console.log("Clarke", S.formatG(clarkeRow.g), "Gemini", S.formatG(gemRow.g));
