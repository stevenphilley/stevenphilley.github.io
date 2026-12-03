/* Stellar and planetary occultations.
   Central duration = diameter / shadow speed.
   Chord at offset b = 2 √(R² − b²).
   Fresnel scale F = √(λ D / 2).
   Run: node science/astronomy/occultations/occultations.test.js */
"use strict";

var fs = require("fs");
var path = require("path");
var O = require("./occultations.js");

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL", msg);
    process.exit(1);
  }
}

function near(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

assert(O.AU_M === 149597870700, "exact au");
assert(O.AU_KM === 149597870.7, "au in km");
assert(near(O.ARCSEC_PER_RAD, 648000 / Math.PI, 0), "arcseconds per radian");
assert(O.LAMBDA_V_M === 549e-9, "V band 0.549 µm");
assert(O.MOON_RADIUS_KM === 1737.4, "Moon volumetric radius");
assert(O.MOON_SMA_KM === 384400, "Moon semimajor axis");
assert(O.MOON_SPEED_KM_S === 1.022, "Moon mean orbital speed");
assert(O.MOON_MAG === -12.74, "Moon mean-opposition magnitude");
assert(O.ALDEBARAN_MAS === 20.58, "limb-darkened Aldebaran");
assert(O.ALDEBARAN_MAS !== 19.96, "uniform-disk diameter is not the button");
assert(O.ALDEBARAN_V === 0.87, "Hipparcos V");
assert(O.JUPITER_RADIUS_KM === 69911, "Jupiter volumetric radius");
assert(O.JUPITER_RADIUS_KM !== 71492, "equatorial radius is not the diameter");
assert(O.EARTH_SPEED_ON_JUPITER_SHEET === 29.78, "Earth column on the Jupiter sheet");
assert(O.JUPITER_SPEED_KM_S === 13.06, "Jupiter mean orbital speed");
assert(O.PLUTO_RADIUS_KM === 1188, "Pluto radius");
assert(O.PLUTO_SPEED_KM_S === 4.64, "Pluto mean orbital speed");
assert(O.ARROKOTH_DIAMETER_KM === 30, "July 17 track diameter");
assert(O.ARROKOTH_SHORT_KM === 20, "shorter outline is recorded and not the diameter");
assert(O.ARROKOTH_SPEED_KM_S === 23.5, "July 17 shadow speed");
assert(O.ARROKOTH_AU === 43.3, "2017 heliocentric distance");

var moonSpec = O.moon();
assert(moonSpec.diameterKm === 2 * 1737.4, "Moon diameter is twice the radius");
assert(moonSpec.speedKmS === 1.022, "Moon speed is the fact-sheet velocity");
var moon = O.model(moonSpec);
var moonHandT = (2 * 1737.4) / 1.022;
assert(near(moon.centralS, moonHandT, 1e-9), "central duration is diameter over speed");
assert(near(moon.centralS, 3400, 1e-6), "3,400 s is the arithmetic");
assert(O.formatDuration(moon.centralS) === "3,400 s · 56 min 40 s", "Moon duration print " + O.formatDuration(moon.centralS));
assert(near(moon.chordKm, moon.diameterKm, 0), "centerline chord is the diameter");
assert(moon.miss === false, "centerline is not a miss");

var fresnelHand = Math.sqrt((549e-9 / 1000) * 384400 / 2);
assert(near(moon.fresnelKm, fresnelHand, 0), "Fresnel scale is √(λ D / 2)");
assert(moon.fresnelKm * 1000 > 5 && moon.fresnelKm * 1000 < 30, "lunar Fresnel scale is metres");
assert(O.formatLengthKm(moon.fresnelKm) === "10.27 m", "lunar Fresnel print " + O.formatLengthKm(moon.fresnelKm));

var projHand = (20.58 * 0.001) / O.ARCSEC_PER_RAD * 384400;
assert(near(moon.projectedKm, projHand, 0), "projected size is θ D");
assert(moon.projectedKm > moon.fresnelKm, "Aldebaran is the larger lunar blur");
assert(moon.smoothFrom === "star", "smoothing follows the star");
assert(O.formatLengthKm(moon.projectedKm) === "38.35 m", "Aldebaran print " + O.formatLengthKm(moon.projectedKm));
assert(near(moon.edgeS, moon.projectedKm / 1.022, 0), "edge time is the smoothing length over speed");

var fStar = Math.pow(10, -0.4 * 0.87);
var fMoon = Math.pow(10, -0.4 * -12.74);
var fracHand = fStar / (fStar + fMoon);
var dropHand = -2.5 * Math.log(fMoon / (fStar + fMoon)) / Math.LN10;
assert(moon.paired === true, "Moon and Aldebaran are one band pair");
assert(moon.starMid === 0, "a central lunar chord blocks the star");
assert(near(moon.fractionLost, fracHand, 1e-15), "fraction lost is the star’s share");
assert(near(moon.magDrop, dropHand, 1e-12), "magnitude drop is −2.5 log10 of the remainder");
assert(O.formatFraction(moon.fractionLost) === "3.597×10⁻⁶", "fraction print " + O.formatFraction(moon.fractionLost));
assert(O.formatMagDrop(moon.magDrop) === "3.906×10⁻⁶ mag", "drop print " + O.formatMagDrop(moon.magDrop));
assert(moon.fractionLost < 1e-5, "the Moon dominates the combined light");

var halfB = 1737.4 / 2;
var half = O.model(Object.assign({}, moonSpec, { id: "", offsetKm: halfB }));
var halfHand = 2 * Math.sqrt(Math.pow(1737.4, 2) - halfB * halfB);
assert(near(half.chordKm, halfHand, 1e-9), "half-radius chord is the circle");
assert(near(half.chordKm, 3474.8 * Math.sqrt(0.75), 1e-6), "half-radius chord is D √(3)/2");
assert(near(half.chordS, halfHand / 1.022, 1e-9), "half-radius duration");
assert(O.formatLengthKm(half.chordKm) === "3,009.3 km", "half chord print");
assert(O.formatDuration(half.chordS) === "2,944.5 s · 49 min 4.5 s", "half duration print " + O.formatDuration(half.chordS));

var miss = O.model(Object.assign({}, moonSpec, { offsetKm: 1737.4 + 1 }));
assert(miss.chordKm === 0 && miss.miss === true && miss.chordS === 0, "outside the radius there is no chord");

var jupSpec = O.jupiter();
assert(near(jupSpec.speedKmS, 29.78 - 13.06, 0), "Jupiter speed is the difference, not a stored shadow velocity");
assert(jupSpec.diameterKm === 2 * 69911, "Jupiter diameter is twice the volumetric radius");
assert(jupSpec.starMas === null && jupSpec.starMag === null && jupSpec.bodyMag === null, "no invented Jupiter star");
var jup = O.model(jupSpec);
assert(near(jup.centralS, 139822 / 16.72, 1e-6), "Jupiter duration is the formula");
assert(O.formatDuration(jup.centralS) === "8,362.6 s · 2.323 h", "Jupiter duration print " + O.formatDuration(jup.centralS));
assert(jup.fresnelKm * 1000 > 100 && jup.fresnelKm * 1000 < 1000, "Jupiter Fresnel scale is hundreds of metres");
assert(O.formatLengthKm(jup.fresnelKm) === "415.5 m", "Jupiter Fresnel print " + O.formatLengthKm(jup.fresnelKm));
assert(jup.paired === false && jup.magDrop === null, "Jupiter has no combined drop");
assert(jup.smoothFrom === "fresnel", "Jupiter smoothing is the Fresnel scale");

var plutoSpec = O.pluto();
assert(near(plutoSpec.speedKmS, 29.78 - 4.64, 0), "Pluto speed is the difference");
assert(plutoSpec.diameterKm === 2 * 1188, "Pluto diameter is twice the radius");
var pluto = O.model(plutoSpec);
assert(near(pluto.centralS, 2376 / 25.14, 1e-9), "Pluto duration is the formula");
assert(pluto.fresnelKm > 0.5 && pluto.fresnelKm < 5, "Pluto Fresnel scale is kilometres");
assert(O.formatLengthKm(pluto.fresnelKm) === "1.257 km", "Pluto Fresnel print " + O.formatLengthKm(pluto.fresnelKm));

var arrSpec = O.arrokoth();
assert(arrSpec.diameterKm === 30, "30 km is the button");
assert(arrSpec.diameterKm !== 20, "20 km is not substituted");
assert(near(arrSpec.distanceKm, 43.3 * O.AU_KM, 0), "distance is 43.3 AU, not a separate geocentric figure");
var arr = O.model(arrSpec);
assert(near(arr.centralS, 30 / 23.5, 0), "Arrokoth duration is 30 / 23.5");
assert(O.formatDuration(arr.centralS) === "1.277 s", "Arrokoth duration print " + O.formatDuration(arr.centralS));
assert(arr.fresnelKm > 0.5 && arr.fresnelKm < 5, "Arrokoth Fresnel scale is kilometres at visible wavelengths");
assert(O.formatLengthKm(arr.fresnelKm) === "1.333 km", "Arrokoth Fresnel print " + O.formatLengthKm(arr.fresnelKm));
var scale = O.skyScaleKmPerMas(arr.distanceKm);
assert(near(scale, 31.4, 0.05), "sky-plane scale is about the paper’s 31.4 km/mas");
assert(O.formatLengthKm(scale) === "31.40 km", "recomputed scale " + O.formatLengthKm(scale));
assert(O.formatLengthKm(scale) !== "31.4 km", "31.4 is not substituted");
var micro = 1000 / scale;
assert(near(micro, 32, 1), "one kilometre is about 32 µas");
assert(micro.toFixed(2) !== "32.00", "32 microarcsec is not substituted");
assert(arr.starMag === null && arr.bodyMag === null, "G and R are not combined");
assert(arr.paired === false, "no flux ratio from mixed bandpasses");

/* Changing the wavelength changes the Fresnel scale and not the chord. */
var red = O.model(Object.assign({}, arrSpec, { lambdaNm: 1000 }));
assert(near(red.centralS, arr.centralS, 0), "wavelength does not change the geometric duration");
assert(red.fresnelKm > arr.fresnelKm, "a longer wavelength is a larger Fresnel scale");

var roques = O.roquesScaleKm();
var roquesHand = Math.sqrt((0.4e-6 / 1000) * (40 * O.AU_KM) / 2);
assert(near(roques, roquesHand, 0), "40 AU and 0.4 µm is the formula");
assert(O.formatLengthKm(roques) === "1.094 km", "Roques inputs recompute 1.094 km");
assert(Math.abs(roques - 1.1) > 0.001, "1.1 km is not substituted");

assert(O.model({ diameterKm: 0, speedKmS: 1, distanceKm: 1e6, offsetKm: 0, lambdaNm: 549 }) === null, "zero diameter");
assert(O.model(Object.assign({}, moonSpec, { speedKmS: 0 })) === null, "zero speed");
assert(O.model(Object.assign({}, moonSpec, { starMas: 500 })) === null, "angular diameter above the desk");

var pts = O.curve(moonSpec, 81);
assert(pts.length === 81, "curve length");
assert(pts[0].star > 0.99 && pts[pts.length - 1].star > 0.99, "outside the shadow the star is uncovered");
var mid = pts[(pts.length - 1) / 2];
assert(mid.star < 0.01, "mid-event the lunar star is covered");
assert(mid.combined > 0.999, "combined lunar light barely moves");

assert(O.explain(moon).indexOf("3,400 s") !== -1, "explain names the duration");
assert(O.explain(moon).indexOf("10.27 m") !== -1, "explain names the Fresnel scale");
assert(O.explain(moon).indexOf("38.35 m") !== -1, "explain names Aldebaran");
assert(O.explain(moon).indexOf("3.906×10⁻⁶ mag") !== -1, "explain names the drop");
assert(O.explain(moon).indexOf("not for event prediction") !== -1, "disclaimer in the readout");
assert(O.explainCase(moon).indexOf("not substituted") !== -1, "19.96 and the other Moon figures are refused");
assert(O.explainCase(arr).indexOf("20 km is not substituted") !== -1, "20 km refused");
assert(O.explainCase(arr).indexOf("31.4 is not substituted") !== -1, "31.4 refused");
assert(O.explainCase(arr).indexOf("not combined") !== -1, "G and R stay apart");
assert(O.explainCase(jup).indexOf("not a published shadow velocity") !== -1, "Jupiter speed is labeled");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
var hub = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
assert(html.indexOf("{% include head-layout.html %}") !== -1, "head layout");
assert(html.indexOf("{% include nav.html %}") !== -1, "nav include");
assert(html.indexOf("{% include footer.html %}") !== -1, "footer include");
assert(html.indexOf('class="subnav subnav-desk"') !== -1, "desktop nav");
assert(html.indexOf('class="subnav-phone"') !== -1, "phone nav");
assert(html.indexOf('aria-current="page">Occultations') !== -1, "current section");
assert(html.indexOf("/science/astronomy/occultations/") !== -1, "self link");
assert(html.indexOf("G-2QSEBDSWKL") === -1, "tag lives in the nav include");
var nav = fs.readFileSync(path.join(__dirname, "../../../_includes/nav.html"), "utf8");
assert(nav.indexOf("G-2QSEBDSWKL") !== -1, "GA4 id");
assert(html.indexOf('id="occ-help"') !== -1, "help button");
assert(html.indexOf("Educational approximations, not for event prediction") !== -1, "educational disclaimer");
assert(html.indexOf(O.explain(moon)) !== -1, "opening explanation");
assert(html.indexOf(O.explainCase(moon)) !== -1, "Moon case");
assert(html.indexOf(O.explain(jup)) !== -1, "Jupiter explanation");
assert(html.indexOf(O.explainCase(jup)) !== -1, "Jupiter case");
assert(html.indexOf(O.explain(pluto)) !== -1, "Pluto explanation");
assert(html.indexOf(O.explainCase(pluto)) !== -1, "Pluto case");
assert(html.indexOf(O.explain(arr)) !== -1, "Arrokoth explanation");
assert(html.indexOf(O.explainCase(arr)) !== -1, "Arrokoth case");
assert(html.indexOf(O.explain(half)) !== -1, "half-radius chord");
assert(html.indexOf("1.094 km") !== -1, "Roques inputs recomputed");
assert(html.indexOf("1.1 is not substituted") !== -1 || html.indexOf("1.1 is their rounding") !== -1, "1.1 refused");
assert(html.indexOf("Idealized") !== -1, "light curve labeled idealized");
assert(html.indexOf('id="chord-plot"') !== -1, "shadow canvas");
assert(html.indexOf('id="light-plot"') !== -1, "light-curve canvas");
assert(hub.indexOf("/science/astronomy/occultations/") !== -1, "hub links the desk");
assert(hub.indexOf(">Occultations<") !== -1, "hub names the desk");
assert(hub.indexOf("3,400 s") !== -1, "hub card carries a computed duration");

console.log("occultations.test.js ok");
