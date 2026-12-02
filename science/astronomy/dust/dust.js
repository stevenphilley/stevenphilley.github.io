/*! Radiation pressure and Poynting–Robertson drag on a spherical grain.

    β = F_rad / F_grav = 3 L Q_pr / (16 π G M c ρ s)
    for a sphere. Both forces fall as 1/r², so β does not depend on
    distance. Burns, Lamy, and Soter 1979, Icarus 40, 1.

    A grain released from a parent on a circular orbit is unbound when
    β ≥ 0.5. The specific energy changes because the central parameter
    becomes GM(1−β) while the speed is still the parent's circular
    speed. Burns, Lamy, and Soter 1979.

    From a circular orbit the time to spiral into the star under
    Poynting–Robertson drag, ignoring planets, collisions, and the
    solar wind, is
      t_PR = c r² / (4 G M β)
    Wyatt and Whipple 1950 derived it for a perfectly absorbing grain.
    Burns, Lamy, and Soter 1979 keep the same time with Q_pr inside β.

    For the nominal Sun,
      t_years = SUN_PR_AU2_YR × (r/AU)² / β
    SUN_PR_AU2_YR = c × (1 au)² / (4 × (GM)☉^N × Julian year)
    evaluates to 400.4939… Julian years. Burns, Lamy, and Soter 2014,
    Icarus 232, 263, print the round figure 400 R²/β years. 400 is not
    substituted.

    L☉^N = 3.828 × 10^26 W and (GM)☉^N = 1.3271244 × 10^20 m³ s⁻² are
    the IAU 2015 Resolution B3 nominal conversion constants. c is
    299,792,458 m/s exactly. 1 au is 149,597,870,700 m exactly, IAU
    2012 Resolution B2. A Julian year is 365.25 × 86,400 s. It is not
    an orbital period.

    The formula uses the product GM. IAU 2015 Resolution B3 says that
    if an SI mass is required, divide (GM) by a stated G. The value
    that resolution names is the CODATA 2014
    G = 6.67408 × 10^−11 m³ kg⁻¹ s⁻². This page does not divide.
    G × (GM/G) is the same product.

    Q_pr is an input. It is not a Mie calculation. Nesvorný et al. 2006
    set Q_pr = 1 for the geometrical-optics limit, grains much larger
    than the wavelength. Real Q_pr depends on size, composition, and
    shape. Burns, Lamy, and Soter 1979. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.Dust = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* Exact SI speed of light. NIST CODATA, defined. */
  var C_M_S = 299792458;

  /* IAU 2012 Resolution B2. The astronomical unit is exactly this many metres. */
  var AU_M = 149597870700;

  /* IAU 2015 Resolution B3, nominal solar luminosity.
     1 L^N_☉ = 3.828 × 10^26 W. A conversion constant. */
  var L_SUN_W = 3.828e26;

  /* IAU 2015 Resolution B3, nominal solar mass parameter.
     1 (GM)^N_☉ = 1.3271244 × 10^20 m³ s⁻². */
  var GM_SUN_M3_S2 = 1.3271244e20;

  /* CODATA 2014 Newtonian constant, the value Prša et al. 2016 name
     when an SI mass is required. Cited. Not used in β. The product
     G × M with M = (GM)^N_☉ / G is (GM)^N_☉. */
  var G_CODATA_2014 = 6.67408e-11;

  /* A day is 86400 SI seconds. The year is 365.25 of those days,
     a Julian span, not an orbit. Same span as the solar-sail desk. */
  var DAY_S = 86400;
  var YEAR_S = 365.25 * DAY_S;

  /* Grains released from a circular orbit. β = 0.5 is the parabola.
     β > 0.5 is a hyperbola. Burns, Lamy, and Soter 1979. */
  var BLOWOUT_BETA = 0.5;

  var S_MIN_UM = 0.01;
  var S_MAX_UM = 1000;
  var RHO_MIN = 0.1;
  var RHO_MAX = 10;
  var Q_MIN = 0;
  var Q_MAX = 2;
  var L_MIN = 1e-4;
  var L_MAX = 1e6;
  var M_MIN = 0.01;
  var M_MAX = 150;
  var AU_MIN = 0.1;
  var AU_MAX = 100;

  /* Luminosities and masses are the cited central values. Uncertainties
     are not folded into β. The Sun is the nominal unit, not a measurement. */
  var STARS = [
    {
      id: "sun",
      name: "Sun",
      lum: 1,
      mass: 1
    },
    {
      id: "sirius-a",
      name: "Sirius A",
      /* Bond et al. 2017, ApJ 840, 70. Dynamical mass 2.063 ± 0.023 M☉.
         Luminosity 24.74 ± 0.70 L☉, adopted from Davis et al. 2011
         adjusted to their parallax. */
      lum: 24.74,
      mass: 2.063
    },
    {
      id: "vega",
      name: "Vega",
      /* Two papers, the same split as the stellar-lifetime desk.
         Hill, Gulliver, and Adelman 2010, ApJ 712, 250: 44 ± 2 L☉.
         Monnier et al. 2012, ApJL 761, L3: mass 2.15 M☉, uncertainties
         +0.10 and −0.15, from rotating Geneva tracks. Not a dynamical mass. */
      lum: 44,
      mass: 2.15
    }
  ];

  /* Earth is 1 AU, the unit, not the Earth Fact Sheet semimajor axis
     1.00000011. The belt button is a round 2.5 AU. The resonances desk’s
     3:1 is 2.501516 AU and is not substituted. The Kuiper button is 40 AU,
     the inner figure of NASA Science’s “between about 40 and 50 AU” for
     classical KBOs. The same page’s wider inner edge, about 30 AU, is
     not the button. */
  var DISTANCES = [
    { id: "earth", name: "Earth", au: 1 },
    { id: "belt", name: "Asteroid belt", au: 2.5 },
    { id: "kuiper", name: "Kuiper belt", au: 40 }
  ];

  var SUP = {
    "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
    "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
    "-": "⁻", "+": "⁺"
  };

  function log10(x) {
    return Math.log(x) / Math.LN10;
  }

  function clamp(x, lo, hi) {
    if (x < lo) return lo;
    if (x > hi) return hi;
    return x;
  }

  function finitePositive(x) {
    return typeof x === "number" && isFinite(x) && x > 0;
  }

  function inRange(x, lo, hi) {
    return typeof x === "number" && isFinite(x) && x >= lo && x <= hi;
  }

  function starById(id) {
    var i;
    for (i = 0; i < STARS.length; i++) if (STARS[i].id === id) return STARS[i];
    return null;
  }

  function distanceById(id) {
    var i;
    for (i = 0; i < DISTANCES.length; i++) if (DISTANCES[i].id === id) return DISTANCES[i];
    return null;
  }

  function opening() {
    return { sUm: 1, rho: 2, q: 1, lum: 1, mass: 1, au: 1 };
  }

  /* β = 3 L Q_pr / (16 π (GM) c ρ s), with ρ in kg m⁻³ and s in metres.
     L = (L/L☉^N) × L^N_☉. GM = (M/M☉^N) × (GM)^N_☉. */
  function betaOf(sUm, rhoGcc, q, lum, mass) {
    var sM = sUm * 1e-6;
    var rho = rhoGcc * 1000;
    var L = lum * L_SUN_W;
    var GM = mass * GM_SUN_M3_S2;
    return (3 * L * q) / (16 * Math.PI * GM * C_M_S * rho * sM);
  }

  /* s at β = 0.5, in µm. Zero when Q_pr is zero: nothing is blown out. */
  function blowoutUm(rhoGcc, q, lum, mass) {
    if (!(q > 0)) return 0;
    var rho = rhoGcc * 1000;
    var L = lum * L_SUN_W;
    var GM = mass * GM_SUN_M3_S2;
    var sM = (3 * L * q) / (16 * Math.PI * GM * C_M_S * rho * BLOWOUT_BETA);
    return sM * 1e6;
  }

  /* c × (1 au)² / (4 × (GM)☉^N × Julian year). About 400. */
  function sunPrFactor() {
    return (C_M_S * AU_M * AU_M) / (4 * GM_SUN_M3_S2 * YEAR_S);
  }

  function prSeconds(au, beta, mass) {
    var r = au * AU_M;
    var GM = mass * GM_SUN_M3_S2;
    return (C_M_S * r * r) / (4 * GM * beta);
  }

  /* Fractional radius lost in one circular orbit at the current a.
     da/dt = −(2 β GM) / (c a), so |Δa|/a ≈ P / (2 t_PR).
     Uses the reduced gravity GM(1−β) for the period. */
  function radiusLossPerOrbit(au, beta, mass) {
    if (!(beta > 0) || !(beta < BLOWOUT_BETA)) return null;
    var a = au * AU_M;
    var GM = mass * GM_SUN_M3_S2;
    var geff = GM * (1 - beta);
    var period = 2 * Math.PI * Math.sqrt((a * a * a) / geff);
    var dadt = -(2 * beta * GM) / (C_M_S * a);
    return (-dadt * period) / a;
  }

  function model(input) {
    if (!input) return null;
    if (!inRange(input.sUm, S_MIN_UM, S_MAX_UM)) return null;
    if (!inRange(input.rho, RHO_MIN, RHO_MAX)) return null;
    if (!inRange(input.q, Q_MIN, Q_MAX)) return null;
    if (!inRange(input.lum, L_MIN, L_MAX)) return null;
    if (!inRange(input.mass, M_MIN, M_MAX)) return null;
    if (!inRange(input.au, AU_MIN, AU_MAX)) return null;
    var beta = input.q === 0 ? 0 : betaOf(input.sUm, input.rho, input.q, input.lum, input.mass);
    if (!isFinite(beta) || beta < 0) return null;
    var blow = blowoutUm(input.rho, input.q, input.lum, input.mass);
    var bound = beta > 0 && beta < BLOWOUT_BETA;
    var years = null;
    if (beta > 0 && bound) years = prSeconds(input.au, beta, input.mass) / YEAR_S;
    return {
      sUm: input.sUm,
      rho: input.rho,
      q: input.q,
      lum: input.lum,
      mass: input.mass,
      au: input.au,
      beta: beta,
      blowoutUm: blow,
      blownOut: beta >= BLOWOUT_BETA,
      bound: bound,
      prYears: years,
      loss: bound ? radiusLossPerOrbit(input.au, beta, input.mass) : null
    };
  }

  /* Log-spaced β(s) at fixed density, Q_pr, and star. */
  function curve(input, n) {
    var count = n || 241;
    var out = [];
    var i;
    var spec = {
      rho: input.rho,
      q: input.q,
      lum: input.lum,
      mass: input.mass,
      au: input.au || 1
    };
    for (i = 0; i < count; i++) {
      var t = count === 1 ? 0 : i / (count - 1);
      var sUm = S_MIN_UM * Math.pow(S_MAX_UM / S_MIN_UM, t);
      spec.sUm = sUm;
      var row = model(spec);
      if (!row) return null;
      out.push({ sUm: sUm, beta: row.beta });
    }
    return out;
  }

  function logUnit(x, lo, hi, steps) {
    var span = steps == null ? 1000 : steps;
    var t = Math.log(x / lo) / Math.log(hi / lo);
    return clamp(t, 0, 1) * span;
  }

  function fromLogUnit(u, lo, hi, steps) {
    var span = steps == null ? 1000 : steps;
    var t = clamp(u, 0, span) / span;
    return lo * Math.pow(hi / lo, t);
  }

  function linUnit(x, lo, hi, steps) {
    var span = steps == null ? 1000 : steps;
    return clamp((x - lo) / (hi - lo), 0, 1) * span;
  }

  function fromLinUnit(u, lo, hi, steps) {
    var span = steps == null ? 1000 : steps;
    var t = clamp(u, 0, span) / span;
    return lo + t * (hi - lo);
  }

  function formatSup(exp) {
    var s = String(exp);
    var out = "";
    var k;
    for (k = 0; k < s.length; k++) out += SUP[s.charAt(k)] || s.charAt(k);
    return out;
  }

  function formatSci(x, sig) {
    if (typeof x !== "number" || !isFinite(x)) return "—";
    var sign = x < 0 ? "−" : "";
    var ax = Math.abs(x);
    if (ax === 0) return "0";
    var exp = Math.floor(log10(ax));
    var mant = ax / Math.pow(10, exp);
    var mantNum = Number(mant.toPrecision(sig));
    if (mantNum >= 10) {
      mantNum = mantNum / 10;
      exp += 1;
    }
    var mantStr = String(Number(mantNum.toPrecision(sig)));
    return sign + mantStr + "×10" + formatSup(exp);
  }

  function groupInt(s) {
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function formatFixed(x, digits) {
    var neg = x < 0;
    var s = Math.abs(x).toFixed(digits);
    var parts = s.split(".");
    return (neg ? "−" : "") + groupInt(parts[0]) + (parts.length > 1 ? "." + parts[1] : "");
  }

  function formatBeta(b) {
    if (typeof b !== "number" || !isFinite(b)) return "—";
    if (b === 0) return "0";
    var ax = Math.abs(b);
    if (ax >= 1000 || ax < 0.0001) return formatSci(b, 5);
    if (ax >= 100) return formatFixed(b, 2);
    if (ax >= 10) return formatFixed(b, 3);
    if (ax >= 1) return formatFixed(b, 4);
    if (ax >= 0.001) return formatFixed(b, 5);
    return formatSci(b, 5);
  }

  function formatUm(s) {
    if (typeof s !== "number" || !isFinite(s)) return "—";
    if (s === 0) return "0 µm";
    var ax = Math.abs(s);
    var body;
    if (ax >= 1 && ax <= 1000 && Math.abs(s - Math.round(s)) < 1e-9) body = formatFixed(Math.round(s), 0);
    else if (ax >= 1000 || ax < 0.001) body = formatSci(s, 4);
    else if (ax >= 100) body = formatFixed(s, 1);
    else if (ax >= 10) body = formatFixed(s, 2);
    else if (ax >= 1) body = formatFixed(s, 3);
    else body = formatFixed(s, 5);
    return body + " µm";
  }

  function formatYears(y) {
    if (typeof y !== "number" || !isFinite(y) || y < 0) return "—";
    if (y === 0) return "0 yr";
    if (y >= 1e6 || y < 0.01) return formatSci(y, 4) + " yr";
    if (y >= 100) {
      var digits = y >= 10000 ? 0 : 1;
      var s = formatFixed(y, digits);
      if (digits === 1 && s.slice(-2) === ".0") s = s.slice(0, -2);
      return s + " yr";
    }
    if (y >= 10) return formatFixed(y, 2) + " yr";
    return formatFixed(y, 3) + " yr";
  }

  function formatPlain(x) {
    if (typeof x !== "number" || !isFinite(x)) return "—";
    var s = String(x);
    if (s.indexOf("e") !== -1 || s.indexOf("E") !== -1) return formatSci(x, 5);
    return s;
  }

  function formatFactor(y) {
    if (typeof y !== "number" || !isFinite(y)) return "—";
    return formatFixed(y, 3);
  }

  function formatAu(au) {
    if (au === 1) return "1 AU";
    if (au === 2.5) return "2.5 AU";
    if (au === 40) return "40 AU";
    if (au >= 10) return formatFixed(au, 2) + " AU";
    if (au >= 1) return formatFixed(au, 3) + " AU";
    return formatFixed(au, 4) + " AU";
  }

  function formatLoss(frac) {
    if (typeof frac !== "number" || !isFinite(frac)) return "—";
    if (frac === 0) return "0";
    if (frac < 0.0001) return formatSci(frac * 100, 3) + "%";
    if (frac < 0.01) return formatFixed(frac * 100, 4) + "%";
    return formatFixed(frac * 100, 3) + "%";
  }

  function formatRho(rho) {
    return formatFixed(rho, rho >= 10 ? 1 : 2) + " g/cm³";
  }

  function formatQ(q) {
    return formatFixed(q, 2);
  }

  function explain(m) {
    if (!m) return "";
    var head = "β = " + formatBeta(m.beta) + " for a " + formatUm(m.sUm) +
      " sphere at " + formatPlain(m.rho) + " g/cm³, Q_pr = " + formatPlain(m.q) +
      ", L/L☉ = " + formatPlain(m.lum) + ", M/M☉ = " + formatPlain(m.mass) +
      ". β does not change with distance. Both forces fall as 1/r².";
    if (m.q === 0) {
      return head + " Q_pr is zero, so there is no radiation-pressure force and no Poynting–Robertson time.";
    }
    var blow = " Blowout, β = 0.5, is " + formatUm(m.blowoutUm) + ".";
    if (m.blownOut) {
      return head + blow + " This grain is at or above 0.5, so a copy released from a circular orbit is not bound. The inspiral time is for a bound circular orbit, and it is not shown.";
    }
    return head + blow + " From a circular orbit at " + formatAu(m.au) +
      " the Poynting–Robertson time is " + formatYears(m.prYears) +
      ". For the nominal Sun the factor is " + formatFactor(sunPrFactor()) +
      " Julian years times (r/AU)² / β. The round 400 is not substituted.";
  }

  function explainWhy() {
    return {
      small: "With Q_pr held fixed, β is inversely proportional to the radius. A sub-micrometre grain has a lot of area for its mass, so radiation pressure is a large fraction of gravity. Released from a circular orbit, the grain is unbound once β reaches 0.5. The opening case, 1 µm at 2 g/cm³ and Q_pr = 1 around the nominal Sun, is under that line. The blowout size on that line is smaller than 1 µm.",
      large: "A millimetre grain is a thousand times larger than that 1 µm sphere, so β is a thousand times smaller and the Poynting–Robertson time is a thousand times longer. Millimetre and centimetre grains stay bound. They lose angular momentum slowly. Nesvorný, Janches, Vokrouhlický, Pokorný, Bottke, and Jenniskens, in the dynamical model filed as NASA NTRS 20110023041, say millimetre particles can be destroyed by collisions before that drag finishes the inspiral. This page does not compute a collision time.",
      light: "The same paper calls the zodiacal cloud a circumsolar disk of debris from asteroids and comets, and it separates meteoroid streams — grains still on similar orbits, released by a comet in the last few thousand years — from sporadic meteors, grains that have evolved away from the parent. Burns, Lamy, and Soter 1979 discuss Doppler shifts of the zodiacal light, sunlight scattered by the dust. The meteors desk is the shower rate. This page is the grain."
    };
  }

  return {
    C_M_S: C_M_S,
    AU_M: AU_M,
    L_SUN_W: L_SUN_W,
    GM_SUN_M3_S2: GM_SUN_M3_S2,
    G_CODATA_2014: G_CODATA_2014,
    DAY_S: DAY_S,
    YEAR_S: YEAR_S,
    BLOWOUT_BETA: BLOWOUT_BETA,
    S_MIN_UM: S_MIN_UM,
    S_MAX_UM: S_MAX_UM,
    RHO_MIN: RHO_MIN,
    RHO_MAX: RHO_MAX,
    Q_MIN: Q_MIN,
    Q_MAX: Q_MAX,
    L_MIN: L_MIN,
    L_MAX: L_MAX,
    M_MIN: M_MIN,
    M_MAX: M_MAX,
    AU_MIN: AU_MIN,
    AU_MAX: AU_MAX,
    STARS: STARS,
    DISTANCES: DISTANCES,
    starById: starById,
    distanceById: distanceById,
    opening: opening,
    betaOf: betaOf,
    blowoutUm: blowoutUm,
    sunPrFactor: sunPrFactor,
    prSeconds: prSeconds,
    radiusLossPerOrbit: radiusLossPerOrbit,
    model: model,
    curve: curve,
    logUnit: logUnit,
    fromLogUnit: fromLogUnit,
    linUnit: linUnit,
    fromLinUnit: fromLinUnit,
    formatBeta: formatBeta,
    formatUm: formatUm,
    formatYears: formatYears,
    formatFactor: formatFactor,
    formatAu: formatAu,
    formatLoss: formatLoss,
    formatRho: formatRho,
    formatQ: formatQ,
    formatPlain: formatPlain,
    explain: explain,
    explainWhy: explainWhy,
    finitePositive: finitePositive
  };
});
