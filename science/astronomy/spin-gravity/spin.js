/*! Spin gravity in a rotating ring or drum.

    Centripetal acceleration a = ω² r.
    Rim speed v = ω r.
    Period T = 2π / ω.
    ω = rpm · 2π / 60.

    g0 = 9.80665 m/s² exactly, standard gravity, the same conventional
    value as the rocket desk. NIST: gn = 9.80665 m/s² exact.
    It is not the Earth Fact Sheet mean surface gravity, 9.820 m/s².

    A person of height h standing on the rim has feet at radius r and
    head at r − h. The head-to-foot ratio of the accelerations is
    (r − h) / r. The fractional drop from foot to head is h / r.

    Walking along the rim at speed u, spinward or antispinward, the
    inertial angular speed is ω ± u/r. The centripetal acceleration is
    (ω ± u/r)² r = ω² r ± 2 ω u + u²/r.
    The middle term is the Coriolis acceleration 2 ω u.
    Hall, Journal of the British Interplanetary Society, writes the
    same pair for motion prograde or retrograde.
    The ratio of that Coriolis term to the at-rest spin gravity is
    2 u / (ω r).

    Preset radii and rates are the cited design numbers. Accelerations
    are computed. A published “1 g” or “0.0005 g” is not substituted.

    Comfort bands are published guideline ranges, not hard limits.
    Not a habitat design. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.Spin = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var G0 = 9.80665;
  var FT_M = 0.3048;

  /* Typed example. Not a named habitat. */
  var OPEN_R_M = 100;
  var OPEN_RPM = 2;
  var OPEN_H_M = 1.8;
  var OPEN_WALK_MS = 1;

  var R_MIN = 1;
  var R_MAX = 20000;
  var RPM_MIN = 0.01;
  var RPM_MAX = 20;
  var G_MIN = 1e-6;
  var G_MAX = 2;
  var H_MIN = 0.5;
  var H_MAX = 2.2;
  var WALK_MIN = 0;
  var WALK_MAX = 3;

  /* Hall, ICES-2016-194: the comfort charts he reviews agree that
     2 rpm is comfortable, and several put the upper estimate as high
     as 6 rpm. Guideline ranges for the chart shade. Not a cutoff. */
  var AGREE_RPM = 2;
  var UPPER_RPM = 6;

  /* Chart window. The shade is drawn inside it. The point may widen it. */
  var CHART_RPM_MIN = 0.05;
  var CHART_RPM_MAX = 12;

  function finite(n) {
    return typeof n === "number" && isFinite(n);
  }

  function inRange(n, lo, hi) {
    return finite(n) && n >= lo && n <= hi;
  }

  function omegaFromRpm(rpm) {
    return rpm * 2 * Math.PI / 60;
  }

  function rpmFromOmega(omega) {
    return omega * 60 / (2 * Math.PI);
  }

  function groupDigits(n, digits) {
    var neg = n < 0;
    var s = Math.abs(n).toFixed(digits);
    var parts = s.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    var out = parts.length > 1 ? parts[0] + "." + parts[1] : parts[0];
    return (neg ? "\u2212" : "") + out;
  }

  function formatMeters(n) {
    if (!finite(n)) return "\u2014";
    var abs = Math.abs(n);
    var digits = abs >= 100 ? 1 : 3;
    var s = groupDigits(n, digits);
    if (digits === 1 && /\.0$/.test(s)) s = s.slice(0, -2);
    if (digits === 3) s = s.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
    return s + " m";
  }

  /* Number only. 2 stays 2. 0.15 stays 0.15. 60/114 stays 0.5263. */
  function formatRpm(n) {
    if (!finite(n)) return "\u2014";
    var neg = n < 0 ? "\u2212" : "";
    var abs = Math.abs(n);
    if (Math.abs(n - Math.round(n)) < 1e-9) return neg + String(Math.round(abs));
    var raw = abs.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
    return neg + raw;
  }

  function formatPeriod(n) {
    if (!finite(n)) return "\u2014";
    var rounded = Math.round(n * 1000) / 1000;
    if (Math.abs(rounded - Math.round(rounded)) < 1e-9) {
      return groupDigits(Math.round(rounded), 0) + " s";
    }
    return groupDigits(rounded, 3).replace(/0+$/, "").replace(/\.$/, "") + " s";
  }

  function formatAccel(n) {
    if (!finite(n)) return "\u2014";
    var abs = Math.abs(n);
    var digits = abs >= 0.1 ? 4 : 6;
    return groupDigits(n, digits) + " m/s\u00b2";
  }

  function formatG(n) {
    if (!finite(n)) return "\u2014";
    var abs = Math.abs(n);
    var digits = abs >= 0.001 ? 4 : 6;
    return groupDigits(n, digits) + " g";
  }

  function formatSpeed(n) {
    if (!finite(n)) return "\u2014";
    var abs = Math.abs(n);
    var digits = abs >= 1 ? 3 : 4;
    return groupDigits(n, digits) + " m/s";
  }

  function formatRatio(n) {
    if (!finite(n)) return "\u2014";
    return groupDigits(n, 4);
  }

  function formatFraction(n) {
    if (!finite(n)) return "\u2014";
    if (n >= 1) return groupDigits(n, 3) + "\u00d7";
    return groupDigits(n * 100, 2) + "%";
  }

  function formatPercentDrop(n) {
    if (!finite(n)) return "\u2014";
    var pct = n * 100;
    var digits = pct >= 1 ? 2 : 3;
    return groupDigits(pct, digits) + "%";
  }

  function evaluate(r, rpm, h, walk) {
    var omega = omegaFromRpm(rpm);
    var a = omega * omega * r;
    var v = omega * r;
    var period = omega > 0 ? (2 * Math.PI / omega) : Infinity;
    var headR = r - h;
    var ratio = r > 0 ? headR / r : NaN;
    var drop = r > 0 ? h / r : NaN;
    var aHead = omega * omega * headR;
    var coriolis = 2 * omega * walk;
    var own = r > 0 ? (walk * walk / r) : NaN;
    var spinward = a + coriolis + own;
    var antispin = a - coriolis + own;
    var frac = a > 0 ? coriolis / a : NaN;
    return {
      r: r,
      rpm: rpm,
      h: h,
      walk: walk,
      omega: omega,
      a: a,
      g: a / G0,
      v: v,
      period: period,
      headR: headR,
      ratio: ratio,
      drop: drop,
      aHead: aHead,
      gHead: aHead / G0,
      coriolis: coriolis,
      coriolisG: coriolis / G0,
      fraction: frac,
      own: own,
      spinward: spinward,
      antispin: antispin,
      spinwardG: spinward / G0,
      antispinG: antispin / G0,
      walkFasterThanRim: walk > v,
      headPastAxis: headR < 0
    };
  }

  function fromRadiusG(r, g, h, walk) {
    var a = g * G0;
    var omega = Math.sqrt(a / r);
    return evaluate(r, rpmFromOmega(omega), h, walk);
  }

  function radiusFor(g, rpm) {
    var omega = omegaFromRpm(rpm);
    return (g * G0) / (omega * omega);
  }

  function solve(spec) {
    if (!spec) return null;
    var h = spec.h;
    var walk = spec.walk;
    if (!inRange(h, H_MIN, H_MAX)) return null;
    if (!inRange(walk, WALK_MIN, WALK_MAX)) return null;
    if (!inRange(spec.r, R_MIN, R_MAX)) return null;
    if (spec.mode === "g") {
      if (!inRange(spec.g, G_MIN, G_MAX)) return null;
      var out = fromRadiusG(spec.r, spec.g, h, walk);
      if (!inRange(out.rpm, RPM_MIN, RPM_MAX)) return null;
      return out;
    }
    if (!inRange(spec.rpm, RPM_MIN, RPM_MAX)) return null;
    return evaluate(spec.r, spec.rpm, h, walk);
  }

  function opening() {
    return {
      r: OPEN_R_M,
      rpm: OPEN_RPM,
      g: evaluate(OPEN_R_M, OPEN_RPM, OPEN_H_M, OPEN_WALK_MS).g,
      h: OPEN_H_M,
      walk: OPEN_WALK_MS,
      mode: "rpm"
    };
  }

  var PRESETS = [
    {
      id: "example",
      label: "100 m · 2 rpm",
      kind: "example",
      r: OPEN_R_M,
      rpm: OPEN_RPM,
      note: "A typed example. Not a habitat."
    },
    {
      id: "stanford",
      label: "Stanford torus",
      kind: "concept",
      r: 895,
      rpm: 1,
      note: "NASA SP-413 design concept. Wheel diameter 1790 m, so the outer radius is 895 m, at 1 rpm. The tube centerline, major radius 830 m, is not substituted."
    },
    {
      id: "oneill",
      label: "O\u2019Neill Model 4",
      kind: "concept",
      r: 3200,
      rpm: 60 / 114,
      periodS: 114,
      note: "O\u2019Neill, Physics Today, 1974, Table 1, Model 4. Radius 3200 m, period 114 s. A design concept. The prose \u201ctwo minutes\u201d is not substituted."
    },
    {
      id: "clarke",
      label: "Clarke carousel",
      kind: "fiction",
      r: 35 * FT_M / 2,
      rpm: 6,
      periodS: 10,
      note: "Fiction. Clarke, 2001: A Space Odyssey (1968): thirty-five feet in diameter, one revolution every ten seconds. The international foot is 0.3048 m."
    },
    {
      id: "gemini",
      label: "Gemini 11",
      kind: "flight",
      r: 19,
      rpm: 0.15,
      note: "Cl\u00e9ment, Bukley, and Paloski: about 19 m from the center and about 0.15 rpm. Those two approximations are what this button loads. Their stated 0.0005 g is not substituted. NASA\u2019s 30 m tether and about 0.00015 g are not substituted."
    }
  ];

  function presetById(id) {
    var i;
    for (i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].id === id) return PRESETS[i];
    }
    return null;
  }

  function matchedPreset(r, rpm) {
    var i;
    for (i = 0; i < PRESETS.length; i++) {
      var p = PRESETS[i];
      if (Math.abs(p.r - r) <= 1e-9 && Math.abs(p.rpm - rpm) <= 1e-9) return p;
    }
    return null;
  }

  function chartRpmWindow(rpm) {
    var lo = CHART_RPM_MIN;
    var hi = CHART_RPM_MAX;
    if (finite(rpm) && rpm > 0 && rpm < lo) lo = rpm / 1.25;
    if (finite(rpm) && rpm > hi) hi = rpm * 1.25;
    return { min: lo, max: hi };
  }

  function visualTimes(period) {
    if (!finite(period) || period <= 0) return { visualPeriod: 24, times: 1 };
    var vis = period;
    if (vis < 8) vis = 8;
    if (vis > 24) vis = 24;
    return { visualPeriod: vis, times: period / vis };
  }

  return {
    G0: G0,
    FT_M: FT_M,
    OPEN_R_M: OPEN_R_M,
    OPEN_RPM: OPEN_RPM,
    OPEN_H_M: OPEN_H_M,
    OPEN_WALK_MS: OPEN_WALK_MS,
    R_MIN: R_MIN,
    R_MAX: R_MAX,
    RPM_MIN: RPM_MIN,
    RPM_MAX: RPM_MAX,
    G_MIN: G_MIN,
    G_MAX: G_MAX,
    H_MIN: H_MIN,
    H_MAX: H_MAX,
    WALK_MIN: WALK_MIN,
    WALK_MAX: WALK_MAX,
    AGREE_RPM: AGREE_RPM,
    UPPER_RPM: UPPER_RPM,
    CHART_RPM_MIN: CHART_RPM_MIN,
    CHART_RPM_MAX: CHART_RPM_MAX,
    PRESETS: PRESETS,
    omegaFromRpm: omegaFromRpm,
    rpmFromOmega: rpmFromOmega,
    evaluate: evaluate,
    fromRadiusG: fromRadiusG,
    radiusFor: radiusFor,
    solve: solve,
    opening: opening,
    presetById: presetById,
    matchedPreset: matchedPreset,
    chartRpmWindow: chartRpmWindow,
    visualTimes: visualTimes,
    formatMeters: formatMeters,
    formatRpm: formatRpm,
    formatPeriod: formatPeriod,
    formatAccel: formatAccel,
    formatG: formatG,
    formatSpeed: formatSpeed,
    formatRatio: formatRatio,
    formatFraction: formatFraction,
    formatPercentDrop: formatPercentDrop
  };
});
