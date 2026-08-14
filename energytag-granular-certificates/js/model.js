/* model.js: the EnergyTag Granular Certificate lifecycle, computed for real.
 *
 * THIS IS THE LESSON. Every number the panel shows comes out of the functions
 * below; nothing here is a table of pre-baked results. Two generating meters
 * (a solar array and a wind turbine row) each produce a real MWh reading every
 * settlement interval; a certificate is minted against that reading with real
 * attributes (device, technology, location, time window, emissions factor);
 * and a temporal + locational matching algorithm — the actual mechanism the
 * EnergyTag Standard exists to make possible — decides how much of a buyer's
 * consumption that interval the certificate can legitimately cover.
 *
 * The honest boundary, restated in the About modal and the README:
 *
 *   Genuinely computed  generation and consumption from real (if synthetic)
 *                       daily curves; certificate issuance; interval-by-
 *                       interval matching, including the locational filter;
 *                       FIFO banking with expiry; the running granular score
 *                       versus the naive annual-style score.
 *   Scaled down         2 generators and 1 buyer instead of thousands; one
 *                       settlement interval sampled every 3 simulated hours
 *                       instead of every 30 real minutes; small MW capacities.
 *   Assumed              the shapes of the generation/demand curves; the grid
 *                       residual emissions factor; the certificate shelf life.
 *   Faked                nothing in the arithmetic — see the About modal for
 *                       what is scenery.
 */
(function (global) {
  'use strict';

  /* ---- the settlement clock -----------------------------------------------
     A real EnergyTag settlement interval is commonly 30 minutes. Watching all
     48 of them in one day would be tedious, so this town samples one interval
     every 3 simulated hours — 8 laps stand in for a full day. INTERVAL_H is
     the real duration each sampled interval represents. */
  var HOURS = [0, 3, 6, 9, 12, 15, 18, 21];       // hour-of-day sampled each lap
  var INTERVAL_H = 0.5;                            // hours per settlement interval (mandated by common practice)

  /* ---- emissions factors --------------------------------------------------
     ASSUMED. A real certificate carries its generator's own emissions factor;
     these are indicative lifecycle figures, not measurements of any specific
     plant. The grid figure is adjustable — it stands for "the residual mix"
     an unmatched interval falls back to. */
  var EF = {
    solar: 30,   // gCO2/kWh, ASSUMED indicative lifecycle factor for solar PV
    wind: 11,    // gCO2/kWh, ASSUMED indicative lifecycle factor for wind
    gridDefault: 429 // gCO2/kWh, ASSUMED representative grid-average residual mix
  };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---- generation and demand shapes ----------------------------------------
     ASSUMED. Deterministic functions of hour-of-day, not measured data — but
     real trigonometric shapes, computed live, not a lookup table. */

  function solarShape(h) {
    if (h < 6 || h > 18) return 0;
    return Math.max(0, Math.sin(Math.PI * (h - 6) / 12));
  }
  function windShape(h) {
    return clamp(0.42 + 0.34 * Math.sin((h / 24) * 2 * Math.PI + 2.3), 0.05, 1);
  }
  function loadShape(h) {
    return clamp(0.82 + 0.22 * Math.sin(Math.PI * (h - 10) / 14), 0.55, 1.18);
  }

  /* p = { solarCapMW, windCapMW, loadCapMW }. Real arithmetic: capacity times
     the hour's point on the shape curve, times the interval length. */
  function meterReading(h, p) {
    var solarMW = p.solarCapMW * solarShape(h);
    var windMW = p.windCapMW * windShape(h);
    var loadMW = p.loadCapMW * loadShape(h);
    return {
      h: h,
      solarMW: solarMW, windMW: windMW, loadMW: loadMW,
      solarMWh: solarMW * INTERVAL_H,
      windMWh: windMW * INTERVAL_H,
      consMWh: loadMW * INTERVAL_H
    };
  }

  /* ---- the matching algorithm ----------------------------------------------
     This is the mechanism the whole standard exists for: does a certificate's
     interval and location actually line up with the interval and location of
     the consumption it is meant to cover? Solar is matched first (arbitrary
     but deterministic — not a coin flip), then wind, then the bank, oldest lot
     first. Nothing here mutates its inputs; it returns a new bank so a slider
     drag mid-run cannot retroactively rewrite a lap already charged.

     q = { solarMWh, windMWh, consMWh, bank, locational }
     bank = [{ vol, age, region }], region 'A' = the solar farm's grid node
     (the buyer's own node), region 'B' = the wind farm's, one node over. */
  function matchInterval(q) {
    var matchedSolar = Math.min(q.solarMWh, q.consMWh);
    var afterSolar = q.consMWh - matchedSolar;
    var matchedWind = q.locational ? 0 : Math.min(q.windMWh, afterSolar);
    var stillNeeded = afterSolar - matchedWind;

    var bank = q.bank.map(function (l) { return { vol: l.vol, age: l.age, region: l.region }; });
    var bankUsed = 0, bankUsedByRegion = { A: 0, B: 0 };
    for (var i = 0; i < bank.length && stillNeeded > 1e-9; i++) {
      var lot = bank[i];
      if (q.locational && lot.region !== 'A') continue;
      var take = Math.min(lot.vol, stillNeeded);
      lot.vol -= take;
      bankUsed += take;
      bankUsedByRegion[lot.region] += take;
      stillNeeded -= take;
    }
    bank = bank.filter(function (l) { return l.vol > 1e-9; });

    var deficit = Math.max(0, stillNeeded);

    /* Whatever new supply the consumption did not absorb is deposited as a
       fresh lot — including generation the locational filter ruled out of
       this interval's match, which still has to go somewhere. */
    var depositSolar = q.solarMWh - matchedSolar;
    var depositWind = q.windMWh - matchedWind;
    if (depositSolar > 1e-9) bank.push({ vol: depositSolar, age: 0, region: 'A' });
    if (depositWind > 1e-9) bank.push({ vol: depositWind, age: 0, region: 'B' });

    return {
      matchedSolar: matchedSolar, matchedWind: matchedWind,
      bankUsed: bankUsed, bankUsedByRegion: bankUsedByRegion,
      matchedTotal: matchedSolar + matchedWind + bankUsed,
      deficit: deficit,
      depositSolar: depositSolar, depositWind: depositWind,
      depositTotal: depositSolar + depositWind,
      bank: bank
    };
  }

  /* Ages every lot by one lap and drops anything past its shelf life. Called
     once per lap, after matching, so a lot deposited this lap survives at
     least until the next. windowLaps stands in for a scheme's certificate
     validity period, compressed from months to a handful of laps. */
  function ageBank(bank, windowLaps) {
    var out = [], expired = 0;
    for (var i = 0; i < bank.length; i++) {
      var l = bank[i];
      var age = l.age + 1;
      if (age > windowLaps) { expired += l.vol; continue; }
      out.push({ vol: l.vol, age: age, region: l.region });
    }
    return { bank: out, expiredVol: expired };
  }

  /* The blended carbon intensity of this interval's consumption: matched MWh
     carry their generator's own factor, unmatched MWh carry the grid's. This
     is the number a granular, interval-honest 24/7 claim actually has to
     report — as opposed to a single annual average. */
  function blendedEF(r, consMWh, gridEF) {
    if (consMWh <= 1e-9) return 0;
    var num = r.matchedSolar * EF.solar + r.matchedWind * EF.wind +
      r.bankUsedByRegion.A * EF.solar + r.bankUsedByRegion.B * EF.wind +
      r.deficit * gridEF;
    return num / consMWh;
  }

  function fmtMWh(v) {
    if (v >= 100) return Math.round(v) + ' MWh';
    return (Math.round(v * 100) / 100).toFixed(2) + ' MWh';
  }
  function fmtPct(v) { return Math.round(clamp(v, 0, 1) * 1000) / 10 + '%'; }
  function fmtGco2(v) { return Math.round(v) + ' gCO₂/kWh'; }

  /* Interval start/end, for the certificate's stamped time window. Lap is
     which of the 8 sampled intervals this is, in [0, HOURS.length). */
  function intervalLabel(h) {
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var endH = (h + Math.floor(INTERVAL_H)) % 24;
    var endM = (INTERVAL_H % 1) * 60;
    return pad(h) + ':00–' + pad(endH) + ':' + pad(endM);
  }

  global.GC = {
    HOURS: HOURS,
    INTERVAL_H: INTERVAL_H,
    EF: EF,
    solarShape: solarShape, windShape: windShape, loadShape: loadShape,
    meterReading: meterReading,
    matchInterval: matchInterval,
    ageBank: ageBank,
    blendedEF: blendedEF,
    intervalLabel: intervalLabel,
    fmtMWh: fmtMWh, fmtPct: fmtPct, fmtGco2: fmtGco2
  };
})(window);
