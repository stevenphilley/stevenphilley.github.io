/*! First-order J2 precession of an Earth orbit, and the
    sun-synchronous inclination that matches the mean Sun.

    Nodal rate:
      dΩ/dt = −(3/2) n J2 (R_E / p)^2 cos i
    Apsidal rate:
      dω/dt = (3/4) n J2 (R_E / p)^2 (5 cos² i − 1)
    p = a (1 − e²), n = √(μ / a³).

    The apsidal factor equals (3/2) (2 − (5/2) sin² i), because
    5 cos² i − 1 = 4 − 5 sin² i. Peet’s lecture prints that sine form
    and the nodal formula above. This file evaluates the cosine form.

    R_E, μ, and J2 are the NASA Earth Fact Sheet:
      equatorial radius 6,378.137 km
      GM 0.39860 × 10^6 km³/s²
      J2 1,082.63 × 10^−6
    The sun-synchronous target is 360° divided by the sheet’s tropical
    orbit period, 365.242 days. A day in the rate conversion is the
    sheet’s 24.0000-hour mean solar day, 86,400 seconds.

    Preset altitudes and inclinations are the cited figures. Periods,
    rates, and the sun-synchronous inclination are computed. A published
    “98.2°” or “99 minutes” is not substituted for a result.

    First-order J2 only. No drag, no third body, no higher zonal. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.Sso = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* NASA NSSDCA Earth Fact Sheet. Same GM and equatorial radius as the
     satellites desk. J2 is that sheet’s 1082.63 × 10^−6. */
  var RE_KM = 6378.137;
  var GM_KM3_S2 = 0.39860 * 1e6;
  var J2 = 1082.63 * 1e-6;
  var TROPICAL_DAYS = 365.242;
  var DAY_SECONDS = 86400;

  var ALT_MIN_KM = 100;
  var ALT_MAX_KM = 60000;
  var E_MIN = 0;
  var E_MAX = 0.95;
  var I_MIN = 0;
  var I_MAX = 180;

  /* Chosen drawing angle, not a measured right ascension.
     Descending-node mean local time 10:12 is 10.2 h.
     LTAN is 12 h away, 22.2 h, so Ω − α_sun = 15° × (22.2 − 12) = 153°. */
  var NODE0_DEG = 153;

  function finite(n) {
    return typeof n === "number" && isFinite(n);
  }

  function inRange(n, lo, hi) {
    return finite(n) && n >= lo && n <= hi;
  }

  function smaMin() {
    return RE_KM + ALT_MIN_KM;
  }

  function smaMax() {
    return RE_KM + ALT_MAX_KM;
  }

  function meanMotion(aKm) {
    return Math.sqrt(GM_KM3_S2 / (aKm * aKm * aKm));
  }

  function semiLatus(aKm, e) {
    return aKm * (1 - e * e);
  }

  function periodSeconds(aKm) {
    return 2 * Math.PI * Math.sqrt((aKm * aKm * aKm) / GM_KM3_S2);
  }

  function radiusForPeriod(seconds) {
    return Math.cbrt(GM_KM3_S2 * seconds * seconds / (4 * Math.PI * Math.PI));
  }

  function radPerSecToDegPerDay(radPerSec) {
    return radPerSec * (180 / Math.PI) * DAY_SECONDS;
  }

  function targetDegPerDay() {
    return 360 / TROPICAL_DAYS;
  }

  function targetRadPerSec() {
    return (2 * Math.PI) / (TROPICAL_DAYS * DAY_SECONDS);
  }

  /* (3/2) n J2 (R_E/p)^2, in rad/s. Nodal rate is −this × cos i. */
  function nodalFactor(aKm, e) {
    var p = semiLatus(aKm, e);
    return 1.5 * meanMotion(aKm) * J2 * Math.pow(RE_KM / p, 2);
  }

  function nodalDegPerDay(aKm, e, iDeg) {
    var c = Math.cos(iDeg * Math.PI / 180);
    return radPerSecToDegPerDay(-nodalFactor(aKm, e) * c);
  }

  function apsidalDegPerDay(aKm, e, iDeg) {
    var c = Math.cos(iDeg * Math.PI / 180);
    var factor = 0.5 * nodalFactor(aKm, e);
    return radPerSecToDegPerDay(factor * (5 * c * c - 1));
  }

  /* Same apsidal rate written as (3/2) n J2 (R/p)^2 (2 − (5/2) sin² i). */
  function apsidalSineForm(aKm, e, iDeg) {
    var s = Math.sin(iDeg * Math.PI / 180);
    return radPerSecToDegPerDay(nodalFactor(aKm, e) * (2 - 2.5 * s * s));
  }

  function ssoInclinationDeg(aKm, e) {
    var factor = nodalFactor(aKm, e);
    if (!(factor > 0)) return null;
    var cosI = -targetRadPerSec() / factor;
    if (cosI < -1 || cosI > 1) return null;
    return Math.acos(cosI) * (180 / Math.PI);
  }

  function criticalInclinationDeg() {
    return Math.asin(Math.sqrt(0.8)) * (180 / Math.PI);
  }

  function perigeeRadius(aKm, e) {
    return aKm * (1 - e);
  }

  function apogeeRadius(aKm, e) {
    return aKm * (1 + e);
  }

  function geometry(mode, altitudeKm, smaKm) {
    if (mode === "sma") {
      return { a: smaKm, altitudeKm: smaKm - RE_KM };
    }
    return { a: RE_KM + altitudeKm, altitudeKm: altitudeKm };
  }

  function diagnose(spec) {
    if (!spec) return "empty";
    var e = spec.e;
    var iDeg = spec.i;
    if (!inRange(e, E_MIN, E_MAX)) return "range";
    if (!inRange(iDeg, I_MIN, I_MAX)) return "range";
    var geo = geometry(spec.mode, spec.altitudeKm, spec.smaKm);
    if (spec.mode === "sma") {
      if (!inRange(geo.a, smaMin(), smaMax())) return "range";
    } else if (!inRange(geo.altitudeKm, ALT_MIN_KM, ALT_MAX_KM)) {
      return "range";
    }
    if (!(geo.a > RE_KM)) return "range";
    if (perigeeRadius(geo.a, e) <= RE_KM) return "intersects";
    return "ok";
  }

  function evaluate(aKm, e, iDeg) {
    var p = semiLatus(aKm, e);
    var n = meanMotion(aKm);
    var period = periodSeconds(aKm);
    var nodal = nodalDegPerDay(aKm, e, iDeg);
    var apsidal = apsidalDegPerDay(aKm, e, iDeg);
    var sso = ssoInclinationDeg(aKm, e);
    var target = targetDegPerDay();
    var rp = perigeeRadius(aKm, e);
    var ra = apogeeRadius(aKm, e);
    return {
      a: aKm,
      e: e,
      i: iDeg,
      altitudeKm: aKm - RE_KM,
      p: p,
      n: n,
      period: period,
      perigeeAltitudeKm: rp - RE_KM,
      apogeeAltitudeKm: ra - RE_KM,
      nodal: nodal,
      apsidal: apsidal,
      ssoI: sso,
      target: target,
      shortfall: target - nodal,
      critI: criticalInclinationDeg(),
      critRetro: 180 - criticalInclinationDeg()
    };
  }

  function solve(spec) {
    if (diagnose(spec) !== "ok") return null;
    var geo = geometry(spec.mode, spec.altitudeKm, spec.smaKm);
    return evaluate(geo.a, spec.e, spec.i);
  }

  var MOLNIYA_PERIOD_S = 12 * 3600;
  var MOLNIYA_A_KM = radiusForPeriod(MOLNIYA_PERIOD_S);

  var PRESETS = [
    {
      id: "landsat",
      label: "Landsat 8/9",
      mode: "altitude",
      altitudeKm: 705,
      e: 0,
      i: 98.2
    },
    {
      id: "sentinel",
      label: "Sentinel-2",
      mode: "altitude",
      altitudeKm: 786,
      e: 0,
      i: 98.6
    },
    {
      id: "iss",
      label: "ISS",
      mode: "altitude",
      altitudeKm: 420,
      e: 0,
      i: 51.6
    },
    {
      id: "molniya",
      label: "Molniya",
      mode: "sma",
      smaKm: MOLNIYA_A_KM,
      e: 0.722,
      i: 63.4,
      periodHours: 12
    }
  ];

  function presetById(id) {
    var i;
    for (i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].id === id) return PRESETS[i];
    }
    return null;
  }

  function applyPreset(preset) {
    var sma = preset.mode === "sma" ? preset.smaKm : RE_KM + preset.altitudeKm;
    return {
      mode: preset.mode,
      altitudeKm: sma - RE_KM,
      smaKm: sma,
      e: preset.e,
      i: preset.i
    };
  }

  function opening() {
    return applyPreset(presetById("landsat"));
  }

  function matchedPreset(state) {
    if (!state) return null;
    var i;
    for (i = 0; i < PRESETS.length; i++) {
      var p = PRESETS[i];
      var sameE = Math.abs(p.e - state.e) <= 1e-12;
      var sameI = Math.abs(p.i - state.i) <= 1e-12;
      var sameA = p.mode === "sma"
        ? Math.abs(p.smaKm - state.smaKm) <= 1e-6
        : Math.abs(p.altitudeKm - state.altitudeKm) <= 1e-9;
      if (sameE && sameI && sameA && state.mode === p.mode) return p;
    }
    return null;
  }

  function yearWalk(nodal) {
    var nodeDeg = nodal * TROPICAL_DAYS;
    var deltaDeg = nodeDeg - 360;
    return {
      nodeDeg: nodeDeg,
      sunDeg: 360,
      deltaDeg: deltaDeg,
      minutes: (deltaDeg / 15) * 60
    };
  }

  /* Mean local solar time of the ascending node, hours.
     α_sun = 360° × day / tropical year, from a day-0 origin.
     LTAN = 12 h + (Ω − α_sun) / 15, wrapped to [0, 24).
     The descending node is half an orbit, 12 h, away. */
  function localHours(nodeDeg, sunDeg) {
    var h = 12 + (nodeDeg - sunDeg) / 15;
    h = h % 24;
    if (h < 0) h += 24;
    return h;
  }

  function nodeAngle(rateDegPerDay, day) {
    return NODE0_DEG + rateDegPerDay * day;
  }

  function sunAngle(day) {
    return 360 * day / TROPICAL_DAYS;
  }

  function groupDigits(n, digits) {
    var neg = n < 0;
    var s = Math.abs(n).toFixed(digits);
    var parts = s.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    var out = parts.length > 1 ? parts[0] + "." + parts[1] : parts[0];
    return (neg ? "\u2212" : "") + out;
  }

  function formatKm(n) {
    if (!finite(n)) return "\u2014";
    var abs = Math.abs(n);
    var digits = abs >= 100 ? 1 : 3;
    var s = groupDigits(n, digits);
    if (digits === 1 && /\.0$/.test(s)) s = s.slice(0, -2);
    if (digits === 3) s = s.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
    return s + " km";
  }

  function formatDeg(n) {
    if (!finite(n)) return "\u2014";
    return groupDigits(n, 3) + "\u00b0";
  }

  function formatInputDeg(n) {
    if (!finite(n)) return "\u2014";
    var abs = Math.abs(n);
    var raw = abs.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
    return (n < 0 ? "\u2212" : "") + raw + "\u00b0";
  }

  function formatEcc(n) {
    if (!finite(n)) return "\u2014";
    if (Math.abs(n) < 5e-13) return "0";
    return Math.abs(n).toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  }

  function formatRate(n) {
    if (!finite(n)) return "\u2014";
    if (Math.abs(n) < 5e-7) return "0\u00b0/day";
    var digits = Math.abs(n) >= 0.001 ? 4 : 6;
    return groupDigits(n, digits) + "\u00b0/day";
  }

  function formatPeriod(seconds) {
    if (!finite(seconds) || seconds <= 0) return "\u2014";
    var hours = seconds / 3600;
    if (hours >= 3) {
      if (Math.abs(hours - Math.round(hours)) < 1e-6) return String(Math.round(hours)) + " h";
      return groupDigits(hours, 3).replace(/0+$/, "").replace(/\.$/, "") + " h";
    }
    return groupDigits(seconds / 60, 2) + " min";
  }

  function formatMinutesWalk(n) {
    if (!finite(n)) return "\u2014";
    var sign = n < 0 ? "\u2212" : "";
    return sign + Math.abs(n).toFixed(2) + " min";
  }

  /* Minutes of mean-local-time walk over one tropical year.
     Under three hours the unit stays minutes. Then hours, then days. */
  function formatWalk(minutes) {
    if (!finite(minutes)) return "\u2014";
    var abs = Math.abs(minutes);
    if (abs < 180) return formatMinutesWalk(minutes);
    var hours = minutes / 60;
    if (Math.abs(hours) < 72) return groupDigits(hours, 2) + " h";
    return groupDigits(hours / 24, 2) + " d";
  }

  function whyText(row) {
    if (!row) return "";
    var bits = [];
    bits.push("At " + formatKm(row.altitudeKm) + " mean altitude, e = " + formatEcc(row.e) + ", i = " + formatInputDeg(row.i) + ", the node moves " + formatRate(row.nodal) + ". The mean Sun moves " + formatRate(row.target) + ", which is 360\u00b0 divided by the fact sheet\u2019s 365.242-day tropical orbit period.");
    if (row.ssoI === null) {
      bits.push("No inclination makes this semi-latus rectum sun-synchronous. Even a due-retrograde orbit does not turn the node east as fast as the mean Sun.");
    } else {
      bits.push("The inclination that matches the mean Sun, at this semi-major axis and eccentricity, is " + formatDeg(row.ssoI) + ".");
    }
    var walk = yearWalk(row.nodal);
    if (Math.abs(walk.minutes) < 0.05) {
      bits.push("Over one tropical year the node keeps pace with the mean Sun, so the mean local time of the ascending node does not walk.");
    } else if (walk.minutes < 0) {
      bits.push("Over one tropical year the mean local time of the ascending node is " + formatWalk(Math.abs(walk.minutes)) + " earlier.");
    } else {
      bits.push("Over one tropical year the mean local time of the ascending node is " + formatWalk(walk.minutes) + " later.");
    }
    if (row.i > 90) {
      bits.push("Inclination is past 90\u00b0, so cos i is negative and the nodal rate is eastward, the direction the mean Sun travels.");
    } else if (row.i < 90) {
      bits.push("Inclination is below 90\u00b0, so cos i is positive and the nodal rate is westward. A sun-synchronous orbit has to be retrograde.");
    } else {
      bits.push("At 90\u00b0 the factor cos i is zero, so this first-order nodal rate is zero.");
    }
    if (Math.abs(row.i - row.critI) < 0.01 || Math.abs(row.i - row.critRetro) < 0.01) {
      bits.push("This inclination sits on the critical value, where 5 cos\u00b2 i \u2212 1 = 0 and the apsidal rate vanishes. A Molniya orbit uses that so apogee stays over one hemisphere.");
    } else {
      bits.push("The apsidal rate is zero at " + formatDeg(row.critI) + " and " + formatDeg(row.critRetro) + ", where 5 cos\u00b2 i \u2212 1 = 0. The familiar 63.4\u00b0 is a round figure for the prograde root. It is not substituted.");
    }
    return bits.join(" ");
  }

  function formatClock(hours) {
    if (!finite(hours)) return "\u2014";
    var h = hours % 24;
    if (h < 0) h += 24;
    var hh = Math.floor(h);
    var mm = Math.round((h - hh) * 60);
    if (mm === 60) {
      hh = (hh + 1) % 24;
      mm = 0;
    }
    var ap = hh >= 12 ? "p.m." : "a.m.";
    var h12 = hh % 12;
    if (h12 === 0) h12 = 12;
    var mms = mm < 10 ? "0" + mm : String(mm);
    return h12 + ":" + mms + " " + ap;
  }

  return {
    RE_KM: RE_KM,
    GM_KM3_S2: GM_KM3_S2,
    J2: J2,
    TROPICAL_DAYS: TROPICAL_DAYS,
    DAY_SECONDS: DAY_SECONDS,
    ALT_MIN_KM: ALT_MIN_KM,
    ALT_MAX_KM: ALT_MAX_KM,
    E_MIN: E_MIN,
    E_MAX: E_MAX,
    I_MIN: I_MIN,
    I_MAX: I_MAX,
    NODE0_DEG: NODE0_DEG,
    MOLNIYA_PERIOD_S: MOLNIYA_PERIOD_S,
    MOLNIYA_A_KM: MOLNIYA_A_KM,
    PRESETS: PRESETS,
    smaMin: smaMin,
    smaMax: smaMax,
    meanMotion: meanMotion,
    semiLatus: semiLatus,
    periodSeconds: periodSeconds,
    radiusForPeriod: radiusForPeriod,
    targetDegPerDay: targetDegPerDay,
    targetRadPerSec: targetRadPerSec,
    nodalFactor: nodalFactor,
    nodalDegPerDay: nodalDegPerDay,
    apsidalDegPerDay: apsidalDegPerDay,
    apsidalSineForm: apsidalSineForm,
    ssoInclinationDeg: ssoInclinationDeg,
    criticalInclinationDeg: criticalInclinationDeg,
    perigeeRadius: perigeeRadius,
    diagnose: diagnose,
    evaluate: evaluate,
    solve: solve,
    presetById: presetById,
    applyPreset: applyPreset,
    opening: opening,
    matchedPreset: matchedPreset,
    yearWalk: yearWalk,
    localHours: localHours,
    nodeAngle: nodeAngle,
    sunAngle: sunAngle,
    formatKm: formatKm,
    formatDeg: formatDeg,
    formatInputDeg: formatInputDeg,
    formatEcc: formatEcc,
    formatRate: formatRate,
    formatPeriod: formatPeriod,
    formatMinutesWalk: formatMinutesWalk,
    formatWalk: formatWalk,
    whyText: whyText,
    formatClock: formatClock
  };
});
