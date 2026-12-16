/*! Interstellar extinction and reddening.
    Educational approximation. Not for research or safety use.
    Distance modulus with extinction:
      m − M = 5 log10(d / 10 pc) + A_V.
    Ignoring A_V inflates the distance by 10^(A_V / 5).
    A_V = R_V · E(B−V). CCM89’s diffuse-ISM value is R_V = 3.1.
    The curve is Cardelli, Clayton & Mathis 1989, ApJ 345, 245,
    their equations (2)–(5), not a measured sightline.
    1 pc ≈ 3.2616 ly is the magnitude desk’s four-decimal rounding
    of the IAU parsec divided by a Julian-year light-year. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.Extinction = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* IAU 2012 Resolution B2: the astronomical unit is exactly this many metres.
     The parsec is (648000/π) AU. A Julian year is 365.25 days of 86400 s.
     c is the defined SI speed. The page prints 3.2616 ly per pc, the same
     four-decimal rounding the magnitude desk uses. */
  var AU_M = 149597870700;
  var AU_PER_PC = 648000 / Math.PI;
  var C_M_S = 299792458;
  var JULIAN_YEAR_S = 365.25 * 86400;
  var PC_M = AU_PER_PC * AU_M;
  var LY_M = C_M_S * JULIAN_YEAR_S;
  var LY_PER_PC_EXACT = PC_M / LY_M;
  var LY_PER_PC = 3.2616;

  /* Cardelli, Clayton & Mathis 1989: R_V ≈ 3.1 is the value in the diffuse ISM.
     The paper also evaluates R_V = 5 for some dense clouds. The slider’s
     2-to-6 span is a classroom window around those two, not a limit they print. */
  var RV_DIFFUSE = 3.1;
  var RV_DENSE_EXAMPLE = 5;
  var RV_MIN = 2;
  var RV_MAX = 6;

  /* NASA Sun Fact Sheet absolute visual magnitude. A_V = 0 is the modulus
     with no dust, the same case as the magnitude desk. */
  var SUN_M = 4.83;

  /* Aitken 1989, quoting Lebofsky & Rieke 1987: mean A_V = 30 mag to the
     central stellar population. Moultaka et al. 2004: estimates 20 to 50,
     median around 30. GRAVITY Collaboration 2019: R_0 = 8178 pc.
     M_V = 0 on that preset is an example absolute magnitude, not a catalog star. */
  var GC_AV = 30;
  var GC_PC = 8178;
  var GC_EXAMPLE_M = 0;

  /* Li 2005, quoting Whittet 2003: about 1.8 mag kpc^−1 for sightlines close
     to the Galactic plane within a few kpc of the Sun. Juvela et al. 2015
     call ∼1.8 the canonical value and say it includes dense clouds. */
  var PLANE_AV_PER_KPC = 1.8;

  /* CCM89 equation ranges. x is inverse wavelength in μm^−1.
     Infrared 0.3 ≤ x < 1.1, optical/NIR 1.1 ≤ x < 3.3, ultraviolet 3.3 ≤ x ≤ 8,
     far-UV 8 < x ≤ 10. The abstract’s interval is 3.5 μm to 0.125 μm.
     The far-UV piece is the paper’s more uncertain extension toward 0.10 μm. */
  var X_MIN = 0.3;
  var X_OPT = 1.1;
  var X_UV = 3.3;
  var X_FUV = 8;
  var X_MAX = 10;
  var X_V = 1.82;

  var DISCLAIMER = "Educational approximation. Not for research or safety use.";

  function lyFromPc(dPc) {
    return dPc * LY_PER_PC;
  }

  function pcFromLy(ly) {
    return ly / LY_PER_PC;
  }

  function apparentMag(absMag, dPc, av) {
    return absMag + 5 * Math.log10(dPc / 10) + av;
  }

  function distanceIgnoringExtinction(appMag, absMag) {
    return 10 * Math.pow(10, (appMag - absMag) / 5);
  }

  function distanceFactor(av) {
    return Math.pow(10, av / 5);
  }

  function fluxFactor(av) {
    return Math.pow(10, 0.4 * av);
  }

  function colorExcess(av, rv) {
    return av / rv;
  }

  function avFromExcess(ebv, rv) {
    return rv * ebv;
  }

  /* Cardelli, Clayton & Mathis 1989, equations (2a), (2b), (3a), (3b), (4), (5).
     Returns A(x)/A(V), or null outside 0.3 ≤ x ≤ 10. */
  function ccm89Ratio(x, rv) {
    if (!(x >= X_MIN && x <= X_MAX) || !(rv > 0)) return null;
    var a;
    var b;
    var y;
    if (x < X_OPT) {
      y = Math.pow(x, 1.61);
      a = 0.574 * y;
      b = -0.527 * y;
    } else if (x < X_UV) {
      y = x - X_V;
      a = 1 + 0.17699 * y - 0.50447 * y * y - 0.02427 * y * y * y
        + 0.72085 * Math.pow(y, 4) + 0.01979 * Math.pow(y, 5)
        - 0.77530 * Math.pow(y, 6) + 0.32999 * Math.pow(y, 7);
      b = 1.41338 * y + 2.28305 * y * y + 1.07233 * Math.pow(y, 3)
        - 5.38434 * Math.pow(y, 4) - 0.62251 * Math.pow(y, 5)
        + 5.30260 * Math.pow(y, 6) - 2.09002 * Math.pow(y, 7);
    } else if (x <= X_FUV) {
      a = 1.752 - 0.316 * x - 0.104 / ((x - 4.67) * (x - 4.67) + 0.341);
      b = -3.090 + 1.825 * x + 1.206 / ((x - 4.62) * (x - 4.62) + 0.263);
      if (x >= 5.9) {
        y = x - 5.9;
        a += -0.04473 * y * y - 0.009779 * y * y * y;
        b += 0.2130 * y * y + 0.1207 * y * y * y;
      }
    } else {
      y = x - 8;
      a = -1.073 - 0.628 * y + 0.137 * y * y - 0.070 * y * y * y;
      b = 13.670 + 4.257 * y - 0.420 * y * y + 0.374 * y * y * y;
    }
    return a + b / rv;
  }

  function xFromMicron(micron) {
    return 1 / micron;
  }

  /* Classroom hue from B−V. Not a spectrum and not a flux-calibrated color.
     Warmth (red minus blue) rises from the blue stop to the red stop. */
  var COLOR_STOPS = [
    { bv: -0.4, rgb: [70, 130, 255] },
    { bv: 0.0, rgb: [240, 240, 236] },
    { bv: 0.7, rgb: [255, 180, 70] },
    { bv: 1.8, rgb: [230, 50, 30] }
  ];

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function schematicRgb(bv) {
    var stops = COLOR_STOPS;
    var lo = stops[0];
    var hi = stops[stops.length - 1];
    var i;
    if (bv <= lo.bv) {
      return packRgb(lo.rgb[0], lo.rgb[1], lo.rgb[2]);
    }
    if (bv >= hi.bv) {
      return packRgb(hi.rgb[0], hi.rgb[1], hi.rgb[2]);
    }
    for (i = 0; i < stops.length - 1; i++) {
      if (bv <= stops[i + 1].bv) {
        var span = stops[i + 1].bv - stops[i].bv;
        var t = (bv - stops[i].bv) / span;
        return packRgb(
          Math.round(lerp(stops[i].rgb[0], stops[i + 1].rgb[0], t)),
          Math.round(lerp(stops[i].rgb[1], stops[i + 1].rgb[1], t)),
          Math.round(lerp(stops[i].rgb[2], stops[i + 1].rgb[2], t))
        );
      }
    }
    return packRgb(hi.rgb[0], hi.rgb[1], hi.rgb[2]);
  }

  function packRgb(r, g, b) {
    return {
      r: r,
      g: g,
      b: b,
      warmth: r - b,
      css: "rgb(" + r + ", " + g + ", " + b + ")"
    };
  }

  function formatFixed(n, digits) {
    if (!isFinite(n)) return "—";
    var s = n.toFixed(digits);
    if (s[0] === "-") s = "−" + s.slice(1);
    return s;
  }

  function formatMag(n) {
    if (!isFinite(n)) return "—";
    var s = formatFixed(Math.abs(n), 3);
    if (n < 0) return "−" + s;
    if (n > 0) return "+" + s;
    return "0.000";
  }

  function groupInt(s) {
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function formatPlain(n, digits) {
    if (!isFinite(n)) return "—";
    var d = digits === undefined ? 3 : digits;
    var sign = n < 0 ? "−" : "";
    var body = Math.abs(n).toFixed(d);
    var parts = body.split(".");
    parts[0] = groupInt(parts[0]);
    return sign + parts.join(".");
  }

  function formatSci(n) {
    if (!isFinite(n) || n === 0) return formatPlain(n, 3);
    var exp = Math.floor(Math.log10(Math.abs(n)));
    var mant = n / Math.pow(10, exp);
    return formatFixed(mant, 3) + " × 10^" + exp;
  }

  function formatFactor(n) {
    if (!(n > 0) || !isFinite(n)) return "—";
    if (n >= 10000 || n < 0.001) return formatSci(n);
    return formatPlain(n, 6);
  }

  function formatPc(dPc) {
    if (!(dPc > 0) || !isFinite(dPc)) return "—";
    if (dPc >= 1e7) return formatSci(dPc) + " pc";
    if (dPc >= 100000) return formatPlain(dPc / 1e6, 3) + " Mpc";
    if (dPc >= 10000) return formatPlain(dPc / 1000, 3) + " kpc";
    return formatPlain(dPc, 3) + " pc";
  }

  function formatLy(dPc) {
    return formatPlain(lyFromPc(dPc), 3) + " ly";
  }

  function inRange(n, lo, hi) {
    return typeof n === "number" && isFinite(n) && n >= lo && n <= hi;
  }

  function solve(opts) {
    var o = opts || {};
    var M = o.M;
    var dPc = o.dPc;
    var av = o.av;
    var rv = o.rv;
    var bv0 = o.bv0;
    if (!inRange(M, -30, 30)) return { ok: false, field: "M", message: "Absolute magnitude from −30 to 30." };
    if (!(dPc > 0) || dPc > 1e7) return { ok: false, field: "distance", message: "Distance from just above 0 to 10 million pc." };
    if (!inRange(av, 0, 40)) return { ok: false, field: "av", message: "A_V from 0 to 40. Empty is not zero; type 0." };
    if (!inRange(rv, RV_MIN, RV_MAX)) return { ok: false, field: "rv", message: "R_V from 2 to 6. The diffuse value on this page is 3.1." };
    if (!inRange(bv0, -1, 3)) return { ok: false, field: "bv", message: "Intrinsic B−V from −1 to 3. That range is the control, not a catalog." };
    var m = apparentMag(M, dPc, av);
    var dWrong = distanceIgnoringExtinction(m, M);
    var factor = distanceFactor(av);
    var faint = fluxFactor(av);
    var ebv = colorExcess(av, rv);
    var bvObs = bv0 + ebv;
    var kRatio = ccm89Ratio(xFromMicron(2.2), rv);
    var vRatio = ccm89Ratio(X_V, rv);
    var gcK = ccm89Ratio(xFromMicron(2.2), rv);
    return {
      ok: true,
      M: M,
      dPc: dPc,
      av: av,
      rv: rv,
      bv0: bv0,
      m: m,
      dWrong: dWrong,
      factor: factor,
      faint: faint,
      ebv: ebv,
      bvObs: bvObs,
      kRatio: kRatio,
      vRatio: vRatio,
      gcK: gcK,
      gcAk: gcK * GC_AV,
      gcKFaint: fluxFactor(gcK * GC_AV),
      planeTimesGc: PLANE_AV_PER_KPC * (GC_PC / 1000),
      chip0: schematicRgb(bv0),
      chipObs: schematicRgb(bvObs),
      mText: formatMag(m),
      dText: formatPc(dPc),
      lyText: formatLy(dPc),
      wrongText: formatPc(dWrong),
      factorText: formatFactor(factor),
      faintText: formatFactor(faint),
      ebvText: formatFixed(ebv, 6),
      bv0Text: formatFixed(bv0, 3),
      bvObsText: formatFixed(bvObs, 3),
      kText: formatFixed(kRatio, 6),
      vText: formatFixed(vRatio, 6),
      gcAkText: formatFixed(gcK * GC_AV, 3),
      gcKFaintText: formatFactor(fluxFactor(gcK * GC_AV)),
      planeText: formatFixed(PLANE_AV_PER_KPC * (GC_PC / 1000), 3),
      why: whyText(M, dPc, av, m, dWrong, factor, faint)
    };
  }

  function whyText(M, dPc, av, m, dWrong, factor, faint) {
    return "m − M = 5 log10(d / 10 pc) + A_V. M = " + formatMag(M)
      + ", d = " + formatPc(dPc) + ", A_V = " + formatFixed(av, 3)
      + ". The apparent magnitude is " + formatMag(m)
      + ". Ignoring extinction returns " + formatPc(dWrong)
      + ", which is the true distance times " + formatFactor(factor)
      + ". One magnitude of extinction is a factor 10^(0.2). "
      + "The star is fainter by " + formatFactor(faint)
      + ", from 10^(0.4 A_V). " + DISCLAIMER;
  }

  function presetById(id) {
    if (id === "example") {
      return { id: id, M: 0, dPc: 100, av: 1, rv: RV_DIFFUSE, bv0: 0 };
    }
    if (id === "sun") {
      return { id: id, M: SUN_M, dPc: 10, av: 0, rv: RV_DIFFUSE, bv0: 0 };
    }
    if (id === "gc") {
      return { id: id, M: GC_EXAMPLE_M, dPc: GC_PC, av: GC_AV, rv: RV_DIFFUSE, bv0: 0 };
    }
    return null;
  }

  function opening() {
    return solve(presetById("example"));
  }

  return {
    LY_PER_PC: LY_PER_PC,
    LY_PER_PC_EXACT: LY_PER_PC_EXACT,
    RV_DIFFUSE: RV_DIFFUSE,
    RV_DENSE_EXAMPLE: RV_DENSE_EXAMPLE,
    RV_MIN: RV_MIN,
    RV_MAX: RV_MAX,
    SUN_M: SUN_M,
    GC_AV: GC_AV,
    GC_PC: GC_PC,
    GC_EXAMPLE_M: GC_EXAMPLE_M,
    PLANE_AV_PER_KPC: PLANE_AV_PER_KPC,
    X_MIN: X_MIN,
    X_OPT: X_OPT,
    X_UV: X_UV,
    X_FUV: X_FUV,
    X_MAX: X_MAX,
    X_V: X_V,
    DISCLAIMER: DISCLAIMER,
    lyFromPc: lyFromPc,
    pcFromLy: pcFromLy,
    apparentMag: apparentMag,
    distanceIgnoringExtinction: distanceIgnoringExtinction,
    distanceFactor: distanceFactor,
    fluxFactor: fluxFactor,
    colorExcess: colorExcess,
    avFromExcess: avFromExcess,
    ccm89Ratio: ccm89Ratio,
    xFromMicron: xFromMicron,
    schematicRgb: schematicRgb,
    formatMag: formatMag,
    formatPc: formatPc,
    formatLy: formatLy,
    formatFactor: formatFactor,
    formatFixed: formatFixed,
    solve: solve,
    presetById: presetById,
    opening: opening
  };
});
