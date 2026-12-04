/* Superluminal motion and relativistic beaming.
   β_app = β sin θ / (1 − β cos θ).
   Maximum at cos θ = β, and that maximum is β Γ.
   Run: node science/astronomy/superluminal/superluminal.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var S = require("./superluminal.js");

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL", msg);
    process.exit(1);
  }
}

function near(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

assert(S.DEFAULT_ALPHA === 0.7, "opening alpha");
assert(S.M87_APP === 6, "HST-1 printed speed");
assert(S.WHITNEY_APP === 10, "Whitney's about ten, as the integer 10");

/* β = 0.99, θ = 8.1°. The maximum is essentially this angle. */
var beta = 0.99;
var theta = 8.1 * Math.PI / 180;
var gamma = 1 / Math.sqrt(1 - beta * beta);
var app = beta * Math.sin(theta) / (1 - beta * Math.cos(theta));
var appMax = beta * gamma;
assert(near(gamma, 7.088812050083354, 1e-12), "gamma " + gamma);
assert(near(app, 7.017918958611968, 1e-12), "beta_app " + app);
assert(near(appMax, 7.017923929582521, 1e-12), "beta gamma " + appMax);
assert(app > 6.9 && app < 7.1, "the 8.1 degree check is near 7");
assert(near(Math.acos(beta) * 180 / Math.PI, 8.109614455994183, 1e-9), "angle of the maximum");

var check = S.model({ beta: 0.99, thetaDeg: 8.1, alpha: 0.7 });
assert(near(check.gamma, gamma, 1e-12), "model gamma");
assert(near(check.betaApp, app, 1e-12), "model beta_app");
assert(near(check.betaAppMax, appMax, 1e-9), "model maximum");
assert(S.formatSpeed(check.betaApp) === "7.017919 c", "check print " + S.formatSpeed(check.betaApp));
assert(S.formatSpeed(check.betaAppMax) === "7.017924 c", "max print " + S.formatSpeed(check.betaAppMax));
assert(S.formatPlain(check.gamma) === "7.088812", "gamma print");
assert(S.formatPlain(check.delta) === "7.097165", "delta print " + S.formatPlain(check.delta));
assert(S.formatBoost(check.boostJet) === "198.5771", "continuous " + S.formatBoost(check.boostJet));
assert(S.formatBoost(check.boostBlob) === "1409.3347", "blob " + S.formatBoost(check.boostBlob));
assert(S.formatBoost(check.ratio) === "2.486261 × 10^5", "ratio " + S.formatBoost(check.ratio));

/* Hand Doppler and boosts. */
var delta = 1 / (gamma * (1 - beta * Math.cos(theta)));
assert(near(check.delta, delta, 1e-12), "doppler");
assert(near(check.boostJet, Math.pow(delta, 2.7), 1e-9), "continuous exponent 2+α");
assert(near(check.boostBlob, Math.pow(delta, 3.7), 1e-8), "blob exponent 3+α");
var ratio = Math.pow((1 + beta * Math.cos(theta)) / (1 - beta * Math.cos(theta)), 2.7);
assert(near(check.ratio, ratio, 1e-6), "counterjet ratio");

/* The maximum really is a maximum, and it equals β Γ. */
var at = S.model({ beta: 0.99, thetaDeg: Math.acos(0.99) * 180 / Math.PI, alpha: 0.7 });
assert(near(at.betaApp, at.betaAppMax, 1e-12), "at cos θ = β, β_app is β Γ");
assert(near(Math.cos(at.thetaRad), 0.99, 1e-12), "cos θ = β");
var left = S.betaApp(0.99, at.thetaRad - 0.01 * Math.PI / 180);
var right = S.betaApp(0.99, at.thetaRad + 0.01 * Math.PI / 180);
assert(at.betaApp > left && at.betaApp > right, "neighboring angles are slower");

/* Head-on and sideways limits. */
var head = S.doppler(0.99, 0);
assert(near(head, Math.sqrt((1.99) / 0.01), 1e-9), "head-on δ");
assert(near(S.betaApp(0.99, Math.PI / 2), 0.99, 1e-12), "θ = 90° is just β");
assert(near(S.doppler(0.99, Math.PI / 2), 1 / gamma, 1e-12), "θ = 90° is 1/Γ");

/* M87: β_app = 6 at the angle of the maximum. γ ≥ 6 is not substituted. */
var m87b = 6 / Math.sqrt(37);
var m87 = S.model({ beta: m87b, thetaDeg: Math.acos(m87b) * 180 / Math.PI, alpha: 0.7 });
assert(near(m87.gamma, Math.sqrt(37), 1e-12), "minimum gamma is √37");
assert(m87.gamma > 6, "√37 is not the paper's γ ≥ 6");
assert(near(m87.betaApp, 6, 1e-12), "HST-1 arithmetic is 6");
assert(near(m87.betaAppMax, 6, 1e-12), "maximum is 6");
assert(near(S.thetaLimitDeg(6), 2 * Math.atan(1 / 6) * 180 / Math.PI, 1e-12), "19° limit");
assert(S.formatAngle(S.thetaLimitDeg(6)) === "18.924644°", "19° is their rounding " + S.formatAngle(S.thetaLimitDeg(6)));
assert(S.opening().betaAppText === "6.000000 c", "opening print");
assert(S.opening().boostJetText === "130.9400", "opening continuous");
assert(S.opening().ratioText === "1.073919 × 10^5", "opening ratio");

/* Whitney: 10, not a recomputed proper motion. */
var w = S.presetById("3c279-1971");
var whitney = S.model({ beta: w.beta, thetaDeg: w.thetaDeg, alpha: 0.7 });
assert(near(whitney.betaApp, 10, 1e-9), "about ten loads as 10");
assert(near(whitney.betaApp, whitney.betaAppMax, 1e-9), "Whitney is at the maximum");
assert(S.formatBoost(whitney.ratio) === "1.654357 × 10^6", "Whitney ratio");

/* Fields round-trip to the printed apparent speed. */
var parsed = S.model({
  beta: Number(S.opening().betaField),
  thetaDeg: Number(S.opening().thetaField),
  alpha: 0.7
});
assert(S.formatSpeed(parsed.betaApp) === "6.000000 c", "rounded HST-1 fields");
var parsedCheck = S.model({
  beta: Number(S.checkScene().betaField),
  thetaDeg: Number(S.checkScene().thetaField),
  alpha: 0.7
});
assert(S.formatSpeed(parsedCheck.betaApp) === "7.017919 c", "rounded check fields");

assert(S.model({ beta: 1, thetaDeg: 10, alpha: 0.7 }) === null, "β = 1 is not a speed on this page");
assert(S.model({ beta: -0.1, thetaDeg: 10, alpha: 0.7 }) === null, "negative β");
assert(S.model({ beta: 0.5, thetaDeg: 91, alpha: 0.7 }) === null, "θ past 90");
assert(S.presetById("mojave") === null, "no typical MOJAVE button");

var rows = S.curve(0.99, 0.7, 91);
assert(rows.length === 91, "curve length");
var peak = rows[0].betaApp;
var i;
for (i = 1; i < rows.length; i++) if (rows[i].betaApp > peak) peak = rows[i].betaApp;
assert(near(peak, appMax, 0.02), "sampled curve reaches the maximum");

assert(S.opening().why.indexOf("Educational approximation. Not a jet model.") !== -1, "disclaimer");
assert(S.opening().why.indexOf("Nothing in the jet travels faster than light.") !== -1, "plain language");
assert(S.opening().why.indexOf("not a button") !== -1, "MOJAVE stays unloaded");
assert(S.checkScene().why.indexOf("7.017919 c") !== -1, "check names the speed");
assert(S.checkScene().why.indexOf("7.017924 c") !== -1, "check names β Γ");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
function has(bit) {
  assert(html.indexOf(bit) !== -1, "html missing " + bit);
}
[
  S.opening().why,
  S.checkScene().why,
  "7.017919",
  "7.017924",
  "7.088812",
  "7.097165",
  "198.5771",
  "1409.3347",
  "2.486261 × 10^5",
  "6.000000 c",
  "6.082763",
  "130.9400",
  "1.073919 × 10^5",
  "10.000000 c",
  "10.049876",
  "507.9651",
  "1.654357 × 10^6",
  "18.924644",
  "Educational approximation. Not a jet model.",
  "Nothing in the jet travels faster than light.",
  "subnav-desk",
  "subnav-phone",
  "subnav-desk{display:none}",
  "id=\"superluminal-canvas\"",
  "id=\"superluminal-help\"",
  "id=\"beta\"",
  "id=\"gamma\"",
  "id=\"theta\"",
  "id=\"alpha\"",
  "Sections · Superluminal",
  "/science/astronomy/time-dilation/",
  "/science/astronomy/black-holes/",
  "/science/astronomy/accretion/",
  "https://ui.adsabs.harvard.edu/abs/1999ApJ...520..621B/abstract",
  "https://www.science.org/doi/10.1126/science.173.3993.225",
  "https://arxiv.org/abs/astro-ph/9506063",
  "https://arxiv.org/abs/1902.09591",
  "{% include nav.html %}",
  "{% include head-layout.html %}",
  "{% include footer.html %}",
  "aria-current=\"page\">Superluminal"
].forEach(has);
assert(html.indexOf("G-2QSEBDSWKL") === -1, "measurement id stays in the nav include");
assert(html.indexOf("googletagmanager") === -1, "ga lives in the nav include");

var hub = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert(hub.indexOf("/science/astronomy/superluminal/") !== -1, "hub links the desk");
assert(hub.indexOf(">Superluminal</a>") !== -1, "hub menu");
assert(hub.indexOf("<h3>Superluminal</h3>") !== -1, "hub card");
assert(hub.indexOf("7.017919") !== -1, "hub states the check");
var science = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
assert(science.indexOf("/science/astronomy/superluminal/") !== -1, "science index links the desk");
assert(science.indexOf("<h2>Superluminal</h2>") !== -1, "science card");
var sitemap = fs.readFileSync(path.join(__dirname, "../../../sitemap.xml"), "utf8");
assert(sitemap.indexOf("https://stevenphilley.com/science/astronomy/superluminal/") !== -1, "sitemap");
var search = fs.readFileSync(path.join(__dirname, "../../../search/index.json"), "utf8");
assert(search.indexOf("/science/astronomy/superluminal/") !== -1, "search index");
JSON.parse(search);
var siteHtml = fs.readFileSync(path.join(__dirname, "../../../sitemap.html"), "utf8");
assert(siteHtml.indexOf("science/astronomy/superluminal/") !== -1, "html sitemap");
var news = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../whats-new/entries.json"), "utf8"));
var found = false;
news.forEach(function (day) {
  (day.entries || []).forEach(function (entry) {
    if (entry.href === "/science/astronomy/superluminal/") found = true;
  });
});
assert(found, "whats-new lists the desk");
["black-holes", "accretion", "time-dilation"].forEach(function (name) {
  var page = fs.readFileSync(path.join(__dirname, "../" + name + "/index.html"), "utf8");
  assert(page.indexOf("/science/astronomy/superluminal/") !== -1, name + " links back");
});
var nav = fs.readFileSync(path.join(__dirname, "../../../_includes/nav.html"), "utf8");
assert(nav.indexOf("G-2QSEBDSWKL") !== -1, "GA4 id");

console.log("superluminal.test.js: ok");
console.log("check β=0.99 θ=8.1°", S.checkScene().gammaText, S.checkScene().betaAppText, "βΓ", S.checkScene().betaAppMaxText, "δ", S.checkScene().deltaText);
console.log("boosts", S.checkScene().boostJetText, S.checkScene().boostBlobText, "R", S.checkScene().ratioText);
console.log("M87", S.opening().betaText, S.opening().thetaText, S.opening().betaAppText, S.opening().gammaText, "R", S.opening().ratioText);
console.log("3C 279", S.formatSpeed(whitney.betaApp), S.formatPlain(whitney.gamma), "R", S.formatBoost(whitney.ratio));
