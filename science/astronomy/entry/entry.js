/*! Atmospheric entry, Allen–Eggers, and Sutton–Graves.

    Ballistic coefficient β = m / (Cd · A), with A = π d² / 4
    the reference area of a circular diameter d.

    Exponential atmosphere ρ = ρ0 exp(−h/H).
    Scale height and surface density are the NSSDCA fact-sheet
    figures. Mars prints ~0.016 ± 0.006 kg/m³. Venus prints ~65 kg/m³.
    The tildes stay. Titan’s satellite sheet prints neither number,
    so Titan is not a planet on this desk.

    Allen–Eggers, constant flight-path angle, gravity and lift and
    planetary curvature left out. γ is negative below the local
    horizontal. The closed forms use s = sin|γ|.

      V(h) = Ve exp( −ρ(h) H / (2 β s) )
      a(h) = ρ V² / (2 β)
      a_max = Ve² s / (2 e H)
      ρ at that peak = β s / H
      h = H ln(ρ0 / ρ)
      speed there = Ve / √e

    a_max does not contain β. A heavier craft peaks lower, in thicker
    air, at the same deceleration, until the peak would fall below the
    surface reference.

    Sutton–Graves, as Dec and Braun print it for a cold wall:
      q = k √(ρ / rn) V³
    q in W/m², ρ in kg/m³, rn in m, V in m/s.
    k = 1.74153×10^−4 for Earth, 1.9027×10^−4 for Mars.
    No cited k for Venus. Along the same trajectory the heat-flux
    peak is at ρ = β s / (3 H), one factor of 3 thinner than the
    deceleration peak, and the speed there is Ve · e^(−1/6).

    “g” is a / g0 with g0 = 9.80665 m/s² exactly. Not the fact-sheet
    surface gravity.

    Not a mission design. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.Entry = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var G0 = 9.80665;
  var K_EARTH = 1.74153e-4;
  var K_MARS = 1.9027e-4;

  var M_MIN = 1;
  var M_MAX = 20000;
  var CD_MIN = 0.1;
  var CD_MAX = 3;
  var D_MIN = 0.1;
  var D_MAX = 20;
  var BETA_MIN = 1;
  var BETA_MAX = 20000;
  var V_MIN = 500;
  var V_MAX = 20000;
  var G_MIN = -90;
  var G_MAX = -0.05;
  var RN_MIN = 0.05;
  var RN_MAX = 20;

  /* Typed parts example. Not a capsule. A = π (1 m)². */
  var PARTS_M = 500;
  var PARTS_CD = 1.2;
  var PARTS_D = 2;

  var PLANETS = [
    {
      id: "earth",
      name: "Earth",
      H: 8500,
      rho0: 1.217,
      rhoPrinted: "1.217",
      hPrinted: "8.5",
      k: K_EARTH,
      gas: "Earth air"
    },
    {
      id: "mars",
      name: "Mars",
      H: 11000,
      rho0: 0.016,
      rhoPrinted: "~0.016 \u00b1 0.006",
      hPrinted: "11.0",
      k: K_MARS,
      gas: "Mars CO\u2082",
      rhoLo: 0.01,
      rhoHi: 0.022
    },
    {
      id: "venus",
      name: "Venus",
      H: 15900,
      rho0: 65,
      rhoPrinted: "~65",
      hPrinted: "15.9",
      k: null,
      gas: "Venus CO\u2082"
    }
  ];

  /* Guide numbers are loaded as printed. A companion figure that is
     not loaded stays on the preset so a test can see it was refused.
     Speeds are m/s. Angles are degrees, negative below the horizontal. */
  var PRESETS = [
    {
      id: "example",
      name: "Typed example",
      cited: false,
      planet: "earth",
      v: 7800,
      gamma: -1.5,
      beta: 300,
      rn: 1
    },
    {
      id: "apollo4",
      name: "Apollo 4",
      cited: true,
      planet: "earth",
      v: 10730,
      gamma: -7.19,
      beta: 340,
      betaApprox: true,
      rn: 4.66,
      vHeld: 11140,
      gammaHeld: -6.93,
      rnHeld: 3,
      guideG: 8.79,
      lift: true
    },
    {
      id: "stardust",
      name: "Stardust",
      cited: true,
      planet: "earth",
      v: 12450,
      gamma: -8.23,
      beta: 60,
      rn: 0.23,
      vHeld: 12800,
      betaHeld: 60.4,
      guideG: 32.89,
      lift: false,
      angleUnlabeled: true
    },
    {
      id: "pathfinder",
      name: "Pathfinder",
      cited: true,
      planet: "mars",
      v: 7260,
      gamma: -14.06,
      beta: 61.5,
      betaApprox: true,
      rn: 0.66,
      vHeld: 7480,
      guideG: 16,
      lift: false
    },
    {
      id: "msl",
      name: "MSL",
      cited: true,
      planet: "mars",
      v: 5800,
      gamma: -16,
      beta: 146,
      betaBracket: true,
      rn: 1.125,
      vHeld: 6080,
      guideG: 9.7,
      guideGApprox: true,
      lift: true,
      angleUnlabeled: true
    }
  ];

  function finite(n) {
    return typeof n === "number" && isFinite(n);
  }

  function inRange(n, lo, hi) {
    return finite(n) && n >= lo && n <= hi;
  }

  function planetById(id) {
    var i;
    for (i = 0; i < PLANETS.length; i++) {
      if (PLANETS[i].id === id) return PLANETS[i];
    }
    return null;
  }

  function presetById(id) {
    var i;
    for (i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].id === id) return PRESETS[i];
    }
    return null;
  }

  function groupDigits(n, digits) {
    var neg = n < 0;
    var s = Math.abs(n).toFixed(digits);
    var parts = s.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    var out = parts.length > 1 ? parts[0] + "." + parts[1] : parts[0];
    return (neg ? "\u2212" : "") + out;
  }

  function stripZeros(s) {
    return s.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
  }

  function formatDeg(n) {
    if (!finite(n)) return "\u2014";
    var neg = n < 0;
    var abs = Math.abs(n);
    var body;
    if (Math.abs(abs - Math.round(abs)) < 1e-9) body = String(Math.round(abs));
    else body = stripZeros(abs.toFixed(2));
    return (neg ? "\u2212" : "") + body + "\u00b0";
  }

  function formatKms(v) {
    if (!finite(v)) return "\u2014";
    if (v < 1) return "< 0.001 km/s";
    return groupDigits(v / 1000, 3) + " km/s";
  }

  function formatKm(m) {
    if (!finite(m)) return "\u2014";
    var km = m / 1000;
    var digits = Math.abs(km) >= 100 ? 1 : 2;
    return groupDigits(km, digits) + " km";
  }

  function formatG(n) {
    if (!finite(n)) return "\u2014";
    if (n === 0) return "0 g";
    var abs = Math.abs(n);
    if (abs < 0.001) return (n < 0 ? "\u2212" : "") + "< 0.001 g";
    var digits = abs >= 100 ? 1 : abs >= 10 ? 2 : abs >= 0.01 ? 3 : 4;
    return groupDigits(n, digits) + " g";
  }

  function formatAccel(n) {
    if (!finite(n)) return "\u2014";
    var abs = Math.abs(n);
    var digits = abs >= 100 ? 1 : 2;
    return groupDigits(n, digits) + " m/s\u00b2";
  }

  function formatBeta(n) {
    if (!finite(n)) return "\u2014";
    if (Math.abs(n - Math.round(n)) < 1e-6) return groupDigits(Math.round(n), 0) + " kg/m\u00b2";
    return stripZeros(groupDigits(n, 2)) + " kg/m\u00b2";
  }

  function formatMeters(n) {
    if (!finite(n)) return "\u2014";
    if (Math.abs(n - Math.round(n)) < 1e-9) return groupDigits(n, 0) + " m";
    return stripZeros(groupDigits(n, 3)) + " m";
  }

  function formatArea(n) {
    if (!finite(n)) return "\u2014";
    return stripZeros(groupDigits(n, 4)) + " m\u00b2";
  }

  var SUP = { "-": "\u207b", "0": "\u2070", "1": "\u00b9", "2": "\u00b2", "3": "\u00b3", "4": "\u2074", "5": "\u2075", "6": "\u2076", "7": "\u2077", "8": "\u2078", "9": "\u2079" };

  function superscript(n) {
    var s = String(n);
    var out = "";
    var i;
    for (i = 0; i < s.length; i++) out += SUP[s.charAt(i)] || s.charAt(i);
    return out;
  }

  function formatDensity(n) {
    if (!finite(n)) return "\u2014";
    var abs = Math.abs(n);
    if (abs >= 1) return stripZeros(groupDigits(n, 3)) + " kg/m\u00b3";
    var exp = abs.toExponential(3).split("e");
    var power = Number(exp[1]);
    return (n < 0 ? "\u2212" : "") + exp[0] + "\u00d710" + superscript(power) + " kg/m\u00b3";
  }

  function formatMass(n) {
    if (!finite(n)) return "\u2014";
    if (Math.abs(n - Math.round(n)) < 1e-6) return groupDigits(Math.round(n), 0) + " kg";
    return stripZeros(groupDigits(n, 1)) + " kg";
  }

  function formatCd(n) {
    if (!finite(n)) return "\u2014";
    return stripZeros(groupDigits(n, 2));
  }

  function formatWm2(q) {
    if (!finite(q)) return "\u2014";
    if (q >= 1e6) return stripZeros(groupDigits(q / 1e6, 3)) + " MW/m\u00b2";
    if (q >= 100) return groupDigits(q, 0) + " W/m\u00b2";
    return stripZeros(groupDigits(q, 2)) + " W/m\u00b2";
  }

  function formatWcm2(q) {
    if (!finite(q)) return "\u2014";
    var w = q / 10000;
    var digits = w >= 100 ? 1 : w >= 1 ? 2 : 3;
    return stripZeros(groupDigits(w, digits)) + " W/cm\u00b2";
  }

  function referenceArea(d) {
    return Math.PI * (d / 2) * (d / 2);
  }

  function ballisticCoefficient(m, cd, d) {
    var area = referenceArea(d);
    return { m: m, cd: cd, d: d, area: area, beta: m / (cd * area) };
  }

  function sinMag(gammaDeg) {
    return Math.sin(Math.abs(gammaDeg) * Math.PI / 180);
  }

  function density(planet, h) {
    return planet.rho0 * Math.exp(-h / planet.H);
  }

  function speedAt(Ve, rho, H, beta, s) {
    return Ve * Math.exp(-rho * H / (2 * beta * s));
  }

  function decelAt(rho, v, beta) {
    return rho * v * v / (2 * beta);
  }

  function heatAt(k, rho, rn, v) {
    if (!(k > 0) || !(rn > 0)) return null;
    return k * Math.sqrt(rho / rn) * v * v * v;
  }

  function stateAt(h, Ve, gammaDeg, beta, planet, rn) {
    var s = sinMag(gammaDeg);
    var rho = density(planet, h);
    var v = speedAt(Ve, rho, planet.H, beta, s);
    var a = decelAt(rho, v, beta);
    return {
      h: h,
      rho: rho,
      v: v,
      a: a,
      g: a / G0,
      q: heatAt(planet.k, rho, rn, v)
    };
  }

  function evaluate(Ve, gammaDeg, beta, planet, rn) {
    var s = sinMag(gammaDeg);
    var H = planet.H;
    var aMax = (Ve * Ve * s) / (2 * Math.E * H);
    var rhoA = (beta * s) / H;
    var hA = H * Math.log(planet.rho0 / rhoA);
    var vA = Ve / Math.sqrt(Math.E);
    var surface = stateAt(0, Ve, gammaDeg, beta, planet, rn);
    var heat = null;
    if (planet.k > 0 && rn > 0) {
      var rhoQ = (beta * s) / (3 * H);
      var hQ = H * Math.log(planet.rho0 / rhoQ);
      var vQ = Ve * Math.exp(-1 / 6);
      var qMax = heatAt(planet.k, rhoQ, rn, vQ);
      heat = {
        rho: rhoQ,
        h: hQ,
        below: hQ < 0,
        v: vQ,
        q: qMax
      };
    }
    var band = null;
    if (finite(planet.rhoLo) && finite(planet.rhoHi)) {
      band = {
        hLo: hA + H * Math.log(planet.rhoLo / planet.rho0),
        hHi: hA + H * Math.log(planet.rhoHi / planet.rho0)
      };
    }
    return {
      v: Ve,
      gamma: gammaDeg,
      beta: beta,
      rn: rn,
      planet: planet,
      s: s,
      aMax: aMax,
      aMaxG: aMax / G0,
      rhoA: rhoA,
      hA: hA,
      below: hA < 0,
      vA: vA,
      surface: surface,
      heat: heat,
      band: band
    };
  }

  function chartTop(row) {
    var top = row.planet.H * 8;
    if (!row.below) top = Math.max(top, row.hA + row.planet.H);
    if (row.heat && !row.heat.below) top = Math.max(top, row.heat.h + row.planet.H);
    return top;
  }

  function samples(row, n) {
    var top = chartTop(row);
    var count = n || 241;
    var out = [];
    var i;
    for (i = 0; i < count; i++) {
      var h = top * (1 - i / (count - 1));
      out.push(stateAt(h, row.v, row.gamma, row.beta, row.planet, row.rn));
    }
    return out;
  }

  function opening() {
    return {
      mode: "beta",
      m: PARTS_M,
      cd: PARTS_CD,
      d: PARTS_D,
      beta: 300,
      v: 7800,
      gamma: -1.5,
      planetId: "earth",
      rn: 1
    };
  }

  function solve(input) {
    if (!input) return null;
    var planet = planetById(input.planetId);
    if (!planet) return null;
    if (!inRange(input.v, V_MIN, V_MAX)) return null;
    if (!inRange(input.gamma, G_MIN, G_MAX)) return null;
    if (!inRange(input.rn, RN_MIN, RN_MAX)) return null;
    var parts = null;
    var beta;
    if (input.mode === "parts") {
      if (!inRange(input.m, M_MIN, M_MAX)) return null;
      if (!inRange(input.cd, CD_MIN, CD_MAX)) return null;
      if (!inRange(input.d, D_MIN, D_MAX)) return null;
      parts = ballisticCoefficient(input.m, input.cd, input.d);
      beta = parts.beta;
      if (!inRange(beta, BETA_MIN, BETA_MAX)) return null;
    } else {
      if (!inRange(input.beta, BETA_MIN, BETA_MAX)) return null;
      beta = input.beta;
      if (inRange(input.m, M_MIN, M_MAX) && inRange(input.cd, CD_MIN, CD_MAX) && inRange(input.d, D_MIN, D_MAX)) {
        parts = ballisticCoefficient(input.m, input.cd, input.d);
      }
    }
    var row = evaluate(input.v, input.gamma, beta, planet, input.rn);
    row.mode = input.mode === "parts" ? "parts" : "beta";
    row.parts = parts;
    row.drivingBeta = beta;
    return row;
  }

  function near(a, b, tol) {
    return Math.abs(a - b) <= tol;
  }

  function matchedPreset(v, gamma, beta, planetId, rn) {
    var i;
    for (i = 0; i < PRESETS.length; i++) {
      var p = PRESETS[i];
      if (p.planet === planetId && near(p.v, v, 0.01) && near(p.gamma, gamma, 1e-6) && near(p.beta, beta, 1e-6) && near(p.rn, rn, 1e-6)) {
        return p;
      }
    }
    return null;
  }

  return {
    G0: G0,
    K_EARTH: K_EARTH,
    K_MARS: K_MARS,
    M_MIN: M_MIN,
    M_MAX: M_MAX,
    CD_MIN: CD_MIN,
    CD_MAX: CD_MAX,
    D_MIN: D_MIN,
    D_MAX: D_MAX,
    BETA_MIN: BETA_MIN,
    BETA_MAX: BETA_MAX,
    V_MIN: V_MIN,
    V_MAX: V_MAX,
    G_MIN: G_MIN,
    G_MAX: G_MAX,
    RN_MIN: RN_MIN,
    RN_MAX: RN_MAX,
    PARTS_M: PARTS_M,
    PARTS_CD: PARTS_CD,
    PARTS_D: PARTS_D,
    PLANETS: PLANETS,
    PRESETS: PRESETS,
    planetById: planetById,
    presetById: presetById,
    referenceArea: referenceArea,
    ballisticCoefficient: ballisticCoefficient,
    sinMag: sinMag,
    stateAt: stateAt,
    evaluate: evaluate,
    chartTop: chartTop,
    samples: samples,
    opening: opening,
    solve: solve,
    matchedPreset: matchedPreset,
    formatDeg: formatDeg,
    formatKms: formatKms,
    formatKm: formatKm,
    formatG: formatG,
    formatAccel: formatAccel,
    formatBeta: formatBeta,
    formatMeters: formatMeters,
    formatArea: formatArea,
    formatDensity: formatDensity,
    formatMass: formatMass,
    formatCd: formatCd,
    formatWm2: formatWm2,
    formatWcm2: formatWcm2
  };
});
