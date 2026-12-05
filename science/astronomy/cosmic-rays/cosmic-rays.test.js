/* Cosmic-ray muon desk checks.
   Run: node science/astronomy/cosmic-rays/cosmic-rays.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var C = require("./cosmic-rays.js");

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL", msg);
    process.exit(1);
  }
}

function near(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

assert(C.C_M_S === 299792458, "exact c");
assert(C.TAU_S === 2.1969811e-6, "PDG lifetime");
assert(C.MU_MEV === 105.6583755, "PDG muon mass");
assert(C.I0 === 70, "PDG vertical intensity");
assert(C.NUCLEON_NORM === 1.8e4, "PDG nucleon norm");
assert(C.FRISCH_M === 1907, "CLEA descent");
assert(C.FRISCH_BETA_LOW === 0.9950 && C.FRISCH_BETA_HIGH === 0.9954, "abstract window");
assert(C.FRISCH_OBSERVED === 8.8 && C.FRISCH_GEOMETRY === 8.4, "printed factors stay cited");
assert(C.OMG_EV === 3.2e20, "Bird central energy");
assert(C.AMATERASU_EV === 2.44e20, "244 EeV");
assert(C.ANKLE_EV === 5e18, "around 5 EeV");
assert(C.GZK_EV === 5e19, "around 50 EeV");
assert(C.KNEE_EV === 3e15, "schematic few-PeV marker");
assert(C.SECOND_KNEE_EV === 1e17, "100 PeV");

var c = 299792458;
var tau = 2.1969811e-6;
var mGeV = 105.6583755 / 1000;

function hand(L, beta) {
  var g = 1 / Math.sqrt(1 - beta * beta);
  var t = L / (beta * c);
  return {
    g: g,
    t: t,
    classical: Math.exp(-t / tau),
    rel: Math.exp(-t / (g * tau)),
    Lmuon: L / g,
    proper: t / g,
    E: g * mGeV
  };
}

var low = C.modelPreset("frisch-low");
var lowHand = hand(1907, 0.9950);
assert(near(low.gamma, lowHand.g, 0), "Frisch low gamma");
assert(near(low.survClassical, lowHand.classical, 0), "Frisch low classical");
assert(near(low.survRel, lowHand.rel, 0), "Frisch low dilated");
assert(near(low.tEarthS, lowHand.t, 0), "Frisch low time");
assert(near(low.lengthMuonM, lowHand.Lmuon, 0), "Frisch low contracted path");
assert(near(low.tProperS, low.tEarthS / low.gamma, 0), "proper time is t/γ");
assert(near(low.survRel, Math.exp(-low.tProperS / tau), 1e-12), "length contraction matches dilation");
assert(C.formatGamma(low.gamma) === "10.012523", "gamma print " + C.formatGamma(low.gamma));
assert(C.formatUs(low.tEarthS) === "6.393032 µs", "time print " + C.formatUs(low.tEarthS));
assert(C.formatSurvival(low.survClassical) === "0.054480", "classical print " + C.formatSurvival(low.survClassical));
assert(C.formatSurvival(low.survRel) === "0.747794", "dilated print " + C.formatSurvival(low.survRel));
assert(low.gamma !== 8.8 && low.gamma !== 8.4, "cited factors are not substituted");

var high = C.modelPreset("frisch-high");
var highHand = hand(1907, 0.9954);
assert(near(high.gamma, highHand.g, 0), "Frisch high gamma");
assert(C.formatGamma(high.gamma) === "10.437731", "high gamma print " + C.formatGamma(high.gamma));
assert(C.formatSurvival(high.survRel) === "0.756785", "high dilated " + C.formatSurvival(high.survRel));

var open = C.opening();
var g4 = 4 / mGeV;
var b4 = Math.sqrt(1 - 1 / (g4 * g4));
var openHand = hand(15000, b4);
assert(near(open.gamma, g4, 1e-9), "4 GeV gamma");
assert(near(open.beta, b4, 1e-12), "4 GeV beta");
assert(near(open.survRel, openHand.rel, 1e-12), "4 GeV dilated");
assert(near(open.survClassical, openHand.classical, 1e-18), "4 GeV classical");
assert(C.formatGamma(open.gamma) === "37.857860", "open gamma " + C.formatGamma(open.gamma));
assert(C.formatBeta(open.beta) === "0.999651", "open beta " + C.formatBeta(open.beta));
assert(C.formatUs(open.tEarthS) === "50.052079 µs", "open time " + C.formatUs(open.tEarthS));
assert(C.formatSurvival(open.survRel) === "0.547834", "open dilated " + C.formatSurvival(open.survRel));
assert(C.formatSurvival(open.survClassical) === "1.275890 × 10^−10", "open classical " + C.formatSurvival(open.survClassical));
assert(open.why ? false : true, "opening is a model, not a why");
var why = C.whySurvival(open, C.presetById("ground"));
assert(why.indexOf("Educational approximation. Not for research or safety use.") !== -1, "disclaimer");
assert(why.indexOf("37.857860") !== -1, "why quotes gamma");
assert(why.indexOf("0.547834") !== -1, "why quotes dilation");
assert(why.indexOf("not integrated") !== -1, "2 GeV loss stays out of the integral");

var ex = C.modelPreset("pdg-2.4");
var g24 = 2.4 / mGeV;
var labPath = Math.sqrt(1 - 1 / (g24 * g24)) * c * g24 * tau;
var labPath1 = c * g24 * tau;
assert(near(C.decayLengthM(2.4), labPath, 0), "γβcτ");
assert(near(C.decayLengthBeta1M(2.4), labPath1, 0), "γcτ");
assert(C.formatKm(labPath) === "14.9463 km", "path print " + C.formatKm(labPath));
assert(C.formatKm(labPath1) === "14.9608 km", "beta1 print " + C.formatKm(labPath1));
assert(ex.distanceM === 15000, "15 km is not replaced by the computed path");
assert(C.formatKm(path) !== "15.0000 km", "computed path is not their round 15");

var hemi = Math.PI / 2 * 70;
var cm2 = hemi * 1e-4 * 60;
var fx = C.fluxModel(1e-4, 0);
assert(near(fx.hemiPerMin, cm2, 1e-12), "1 cm² hemisphere");
assert(C.formatRate(fx.cm2PerMin) === "0.659734", "cm2 print " + C.formatRate(fx.cm2PerMin));
assert(C.formatRate(fx.palmPerS) === "1.099557", "palm " + C.formatRate(fx.palmPerS));
assert(C.formatRate(fx.bodyPerS) === "54.977871", "body " + C.formatRate(fx.bodyPerS));
assert(near(fx.palmPerS, hemi * 0.01, 0), "palm is the assumed area");
assert(near(fx.intensity, 70, 0), "vertical intensity");
var fx60 = C.fluxModel(1, 60);
assert(near(fx60.intensity, 17.5, 1e-12), "60° is 70 cos²");
assert(near(fx60.perSrPerMin, 17.5 * 0.5 * 60, 1e-9), "projected cos at 60°");
var whyF = C.whyFlux(fx);
assert(whyF.indexOf("not substituted") !== -1, "the round 1 per cm² is not the integral");
assert(whyF.indexOf("Not a dose") !== -1, "flux disclaimer");

assert(near(C.spectrumAtEv(1e9), 1.8e4, 1e-9), "anchor is the nucleon formula");
assert(C.formatSpectrum(C.spectrumAtEv(1e9)) === "1.8000 × 10^4", "anchor print");
var knee = C.spectrumAtEv(C.KNEE_EV);
var justAbove = C.spectrumAtEv(C.KNEE_EV * 1.0000001);
assert(near(knee, justAbove, knee * 1e-5), "continuous at the knee");
var second = C.spectrumAtEv(C.SECOND_KNEE_EV);
var ankle = C.spectrumAtEv(C.ANKLE_EV);
assert(second < knee && ankle < second, "the schematic falls");
assert(C.spectrumAtEv(C.OMG_EV) > 0 && C.spectrumAtEv(C.AMATERASU_EV) > 0, "events sit on the energy axis");
assert(C.spectrumMarks().length === 7, "marks");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
[
  "Educational approximation. Not for research or safety use.",
  "subnav-desk",
  "subnav-phone",
  "subnav-desk{display:none}",
  "id=\"surv-canvas\"",
  "id=\"flux-canvas\"",
  "id=\"spec-canvas\"",
  "id=\"cr-help\"",
  "Sections · Cosmic rays",
  "2.1969811",
  "0.9950",
  "0.9954",
  "1907",
  "8.8",
  "8.4",
  "3.2",
  "244",
  "{% include nav.html %}",
  "{% include head-layout.html %}",
  "{% include footer.html %}",
  "aria-current=\"page\">Cosmic rays",
  "https://pdg.lbl.gov/2024/reviews/rpp2024-rev-cosmic-rays.pdf",
  "https://pdg.lbl.gov/2022/reviews/rpp2022-rev-cosmic-rays.pdf",
  "https://doi.org/10.1119/1.1969508",
  "https://doi.org/10.1086/175344",
  "https://doi.org/10.1126/science.abo5095",
  "https://pdglive.lbl.gov/Particle.action?node=S004"
].forEach(function (bit) {
  assert(html.indexOf(bit) !== -1, "page has " + bit);
});
assert(html.indexOf("G-2QSEBDSWKL") === -1, "measurement id stays in the nav include");
assert(html.indexOf("googletagmanager") === -1, "ga lives in the nav include");
assert(html.indexOf("fetch(") === -1, "no fetch in the page");

var hub = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert(hub.indexOf("/science/astronomy/cosmic-rays/") !== -1, "hub links the desk");
assert(hub.indexOf(">Cosmic rays</a>") !== -1, "hub menu");
assert(hub.indexOf("<h3>Cosmic rays</h3>") !== -1, "hub card");
var science = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
assert(science.indexOf("/science/astronomy/cosmic-rays/") !== -1, "science index links the desk");
assert(science.indexOf("<h2>Cosmic rays</h2>") !== -1, "science card");
var sitemap = fs.readFileSync(path.join(__dirname, "../../../sitemap.xml"), "utf8");
assert(sitemap.indexOf("https://stevenphilley.com/science/astronomy/cosmic-rays/") !== -1, "sitemap");
var search = fs.readFileSync(path.join(__dirname, "../../../search/index.json"), "utf8");
assert(search.indexOf("/science/astronomy/cosmic-rays/") !== -1, "search index");
var searchJson = JSON.parse(search);
assert(searchJson.count === searchJson.pages.length, "search count matches pages");
var siteHtml = fs.readFileSync(path.join(__dirname, "../../../sitemap.html"), "utf8");
assert(siteHtml.indexOf("science/astronomy/cosmic-rays/") !== -1, "html sitemap");
var news = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../whats-new/entries.json"), "utf8"));
var found = false;
news.forEach(function (day) {
  (day.entries || []).forEach(function (entry) {
    if (entry.href === "/science/astronomy/cosmic-rays/") found = true;
  });
});
assert(found, "whats-new lists the desk");
["neutrinos", "time-dilation"].forEach(function (name) {
  var page = fs.readFileSync(path.join(__dirname, "../" + name + "/index.html"), "utf8");
  assert(page.indexOf("/science/astronomy/cosmic-rays/") !== -1, name + " links back");
});
var nav = fs.readFileSync(path.join(__dirname, "../../../_includes/nav.html"), "utf8");
assert(nav.indexOf("G-2QSEBDSWKL") !== -1, "GA4 id");

var pageJs = fs.readFileSync(path.join(__dirname, "cosmic-rays-page.js"), "utf8");
assert(pageJs.indexOf("fetch(") === -1, "page script does not fetch");
assert(pageJs.indexOf("phone.innerHTML = desk.innerHTML") !== -1, "phone menu copies the desktop menu");

console.log("cosmic-rays.test.js: ok");
console.log("Frisch 0.9950c", C.formatGamma(low.gamma), C.formatUs(low.tEarthS), "classical", C.formatSurvival(low.survClassical), "dilated", C.formatSurvival(low.survRel));
console.log("4 GeV 15 km", C.formatGamma(open.gamma), "classical", C.formatSurvival(open.survClassical), "dilated", C.formatSurvival(open.survRel));
console.log("1 cm² hemisphere", C.formatRate(fx.cm2PerMin), "per minute; palm", C.formatRate(fx.palmPerS), "per second");
