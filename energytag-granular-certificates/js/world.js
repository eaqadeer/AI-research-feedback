/* world.js: the static place — routes, stations, districts, buildings, props.
 *
 * The loop is the mechanism: one circuit of the road is one EnergyTag
 * settlement interval. A generator meters real output, a certificate is
 * minted and recorded, it optionally changes hands, it is matched against a
 * buyer's consumption for that same interval (and, if locational matching is
 * on, that same grid node), it is redeemed, and whatever is left over either
 * banks for later or falls back to the grid. Then the road closes the loop
 * and the next interval begins.
 *
 * Two branches live in this town, both resolved in Sim.advanceRoute():
 *   1. Trade Exchange — a spur taken only when a certificate changes hands.
 *   2. Bank Silo vs Residual Depot — which side of the interval's balance
 *      (surplus or shortfall) is the more instructive one to walk past.
 */
(function (global) {
  'use strict';

  var Iso = global.Iso;
  var makeRoute = Iso.makeRoute;

  /* ---- routes -------------------------------------------------------------
     A rectangle: top road (meter → issuance → ledger), right side (matching),
     bottom road (redemption, back toward the start), left side (the empty
     return leg). Two spurs poke off it — Trade Exchange to the north, Bank
     Silo and Residual Depot into and below the south side. */

  var TO_LEDGER = makeRoute([
    [6, 10],       // 0 meter row — a fresh interval begins here
    [18, 10],      // 1 issuance office
    [30, 10],      // 2 ledger vault
    [36, 10]       // 3 junction: exchange spur leaves from here
  ]);

  var EXCHANGE = makeRoute([
    [36, 10],
    [36, 4],       // 1 trade exchange, out and back
    [36, 10]
  ]);

  var MATCH_REDEEM = makeRoute([
    [36, 10],
    [44, 10],      // 1 corner
    [44, 22],      // 2 matching yard
    [44, 30],      // 3 corner
    [34, 30],      // 4 redemption hall
    [24, 30]       // 5 junction: bank / residual spurs leave from here
  ]);

  var BANK_SPUR = makeRoute([
    [24, 30],
    [24, 21],      // 1 bank silo, out and back
    [24, 30]
  ]);

  var RESIDUAL_SPUR = makeRoute([
    [24, 30],
    [24, 39],      // 1 residual depot, out and back
    [24, 30]
  ]);

  var HOME = makeRoute([
    [24, 30],
    [6, 30],       // 1 corner
    [6, 10]        // 2 back at meter row — the loop closes
  ]);

  function station(route, idx, id, dwell) {
    return { dist: route.cum[idx], id: id, dwell: dwell == null ? 0.8 : dwell };
  }

  var STATIONS = {
    toLedger: [
      station(TO_LEDGER, 0, 'meter', 1.2),
      station(TO_LEDGER, 1, 'issuance', 1.3),
      station(TO_LEDGER, 2, 'ledger', 1.3)
    ],
    exchange: [
      station(EXCHANGE, 1, 'exchange', 1.4)
    ],
    matchRedeem: [
      station(MATCH_REDEEM, 2, 'match', 1.6),
      station(MATCH_REDEEM, 4, 'redeem', 1.5)
    ],
    bank: [
      station(BANK_SPUR, 1, 'bank', 1.3)
    ],
    residual: [
      station(RESIDUAL_SPUR, 1, 'residual', 1.3)
    ],
    home: []
  };

  var STATION_TO_DISTRICT = {
    meter: 'meter', issuance: 'issuance', ledger: 'ledger', exchange: 'exchange',
    match: 'match', redeem: 'redeem', bank: 'bank', residual: 'residual'
  };

  /* ---- palette -------------------------------------------------------------
     Solar and wind keep distinct hues throughout — on the meter, the ledger,
     the van's flank and the bank lots — so a reader can trace one technology
     through the whole town without reading a label. */
  var C = {
    solar: '#c2913c',
    wind: '#3f8a86',
    issuance: '#6f63a8',
    ledger: '#4a7a9b',
    exchange: '#b05470',
    match: '#7d8b96',
    redeem: '#8b5f96',
    bank: '#5f8a52',
    residual: '#a85a44',
    ink: '#4a4540',
    paper: '#e5e1d5',
    road: '#c9c4b6',
    roadTop: '#d8d3c6'
  };

  /* ---- districts ------------------------------------------------------- */

  var DISTRICTS = [
    {
      id: 'meter', name: 'Meter Row', x: 6, y: 10, r: 6.0, color: C.solar,
      tag: 'MW → MWh, metered',
      short: 'Every granular certificate starts at a physical meter, reading actual generation, not an estimate.',
      body: 'The EnergyTag Standard requires each certificate to be backed by metered production from an identified device, not a modelled or contracted estimate. A solar array and a row of wind turbines each report their own output for this settlement interval, in real megawatt-hours, at the 30-minute granularity the Standard treats as the practical floor for matching a claim to reality. Solar swings from zero at night to a full midday curve; wind is steadier but far from flat — that mismatch, not the totals, is why granular certificates exist.'
    },
    {
      id: 'issuance', name: 'Issuance Office', x: 18, y: 10, r: 4.4, color: C.issuance,
      tag: 'Meter reading → certificate',
      short: 'One certificate per device, per interval — stamped with exactly what was measured, nothing more.',
      body: "The registry mints a certificate for each device's metered volume this interval, carrying attributes a coarser scheme would discard: the device's ID, its technology, its grid connection point, the interval's exact start and end, and that device's own emissions factor. None of this is inferred later — it is fixed at issuance. A certificate reading “2.1 MWh, solar, Region A, 09:00–09:30” is a specific, checkable claim, which is the point: it can be traced back to the meter it came from."
    },
    {
      id: 'ledger', name: 'Ledger Vault', x: 30, y: 10, r: 4.4, color: C.ledger,
      tag: 'Recorded, immutable',
      short: "Once on the registry ledger, a certificate's attributes cannot be quietly edited.",
      body: 'The certificate is written to the issuing account’s ledger and given an identity that can be spent exactly once. This is what makes double counting structurally hard rather than merely against the rules: every later transfer, match or cancellation references this one record, and any registry can check that it has not already been used somewhere else. The number on the vault door is the running total of every megawatt-hour this town has issued so far today.'
    },
    {
      id: 'exchange', name: 'Trade Exchange', x: 36, y: 4, r: 3.8, color: C.exchange,
      tag: 'Ownership, not physics, changes',
      short: 'A certificate can change hands before it is ever matched to anything — this one just did.',
      body: 'The Standard separates who generated the electricity from who ultimately claims it: a generator can sell its certificates to a trader or straight into a buyer’s account without moving a single electron. This certificate’s volume, technology and timestamp are untouched by the stop — only the owning account on the ledger changes. Switch Traded via exchange off and watch this stop vanish from the road entirely: the same certificate then goes straight from the vault to matching, redeemed by whoever generated it.'
    },
    {
      id: 'match', name: 'Matching Yard', x: 44, y: 22, r: 5.0, color: C.match,
      tag: 'Same interval, same place',
      short: "A certificate only counts if its interval, and its location, line up with the demand it is covering.",
      body: "This is where a granular claim is actually made or missed. The yard compares this interval's available supply — freshly issued plus anything still in the bank — against the buyer's metered consumption for that same interval, and covers as much of it as it legitimately can. With Locational matching on, only certificates from the buyer's own grid node are eligible; the wind farm's output one node over is real and fully issued, but it cannot cover a shortfall here. Toggle it and watch the Residual Depot fill even on a windy night."
    },
    {
      id: 'redeem', name: 'Redemption Hall', x: 34, y: 30, r: 4.6, color: C.redeem,
      tag: 'Cancelled, permanently',
      short: 'A matched certificate is retired here and can never be counted again, anywhere.',
      body: 'Redemption is the act that turns a match into a claim: the certificate is marked spent on the registry and withdrawn from circulation, the mechanism that stops one megawatt-hour being claimed by two different buyers. It is a one-way door — nothing leaves this hall unredeemed and comes back later. The running figure behind the hall is the town’s actual interval-matched score: cumulative matched megawatt-hours over cumulative consumption, recomputed after every interval.'
    },
    {
      id: 'bank', name: 'Bank Silo', x: 24, y: 21, r: 4.4, color: C.bank,
      tag: 'Surplus, held, expiring',
      short: 'Generation nobody needed yet does not vanish — it waits, for a while.',
      body: "When supply beats demand this interval, the leftover certificate is deposited here instead of wasted, oldest lot drawn down first the next time there is a shortfall. It does not wait forever: this model gives it a shelf life of a few laps, standing in for the validity window a real scheme sets in months rather than settlement periods. Drag Bank window down and watch lots expire on the silo floor before a deficit interval ever gets the chance to use them."
    },
    {
      id: 'residual', name: 'Residual Depot', x: 24, y: 39, r: 4.6, color: C.residual,
      tag: 'The uncovered gap',
      short: 'Whatever no certificate could reach falls back to the grid average — and that is the honest number.',
      body: 'When neither this interval’s supply nor the bank can cover consumption, the shortfall is attributed to the residual grid mix at the emissions factor set by the Grid EF slider. This is the gap an annual-matching scheme never has to show, because it only checks whether yearly totals balance. What accumulates here is the difference between “we bought enough renewable energy this year” and “our electricity was actually clean at 3 a.m.” — the claim the Standard exists to make honest.'
    }
  ];

  var DISTRICT_BY_ID = {};
  DISTRICTS.forEach(function (d) { DISTRICT_BY_ID[d.id] = d; });

  function readSeconds(stationId) {
    var d = DISTRICT_BY_ID[STATION_TO_DISTRICT[stationId] || stationId];
    if (!d) return 9;
    var words = (d.short + ' ' + d.body).split(/\s+/).length;
    return Math.min(26, Math.max(9, words / 3.8 + 3.5));
  }

  /* ---- buildings and props ------------------------------------------------
     x, y on a `put()` record is the BACK corner (min x, min y); a box extends
     toward +x, +y from there, per Iso.box(). */

  var buildings = [];
  var props = [];

  function put(o) { buildings.push(o); return o; }

  function block(x, y, o) {
    put({
      x: x, y: y, z: 0, w: o.w, d: o.d, h: o.h, color: o.color,
      roof: o.roof, roofH: o.roofH,
      windows: { cols: o.cols || 3, seed: Math.round(x * 7 + y * 13), color: o.lit }
    });
  }

  function distToRoutes(x, y) {
    var best = 1e9;
    [TO_LEDGER, EXCHANGE, MATCH_REDEEM, BANK_SPUR, RESIDUAL_SPUR, HOME].forEach(function (r) {
      r.segs.forEach(function (s) {
        var vx = s.b.x - s.a.x, vy = s.b.y - s.a.y;
        var t = ((x - s.a.x) * vx + (y - s.a.y) * vy) / (vx * vx + vy * vy);
        t = Math.max(0, Math.min(1, t));
        var d = Math.hypot(x - (s.a.x + vx * t), y - (s.a.y + vy * t));
        if (d < best) best = d;
      });
    });
    return best;
  }

  /* Bank silo lots, laid out on the floor by index — used by render.js so the
     drum count on screen is always exactly Sim.state.bank.length. */
  var SILO_COLS = 3;
  function siloLotPos(i) {
    var col = i % SILO_COLS, row = (i / SILO_COLS) | 0;
    return { x: 20.6 + col * 1.35, y: 15.6 + row * 1.35 };
  }

  function build() {
    if (buildings.length) return;

    /* -- Meter Row: solar panels west, a turbine row east, both north of the
       road (y < 10), well clear of the vertical return leg at x = 6. ------- */
    put({ kind: 'solarPanels', x: 1.4, y: 3.6, color: C.solar });
    put({ kind: 'turbine', x: 8.4, y: 3.0, color: C.wind, seed: 1 });
    put({ kind: 'turbine', x: 10.6, y: 4.4, color: C.wind, seed: 2 });
    block(3.6, 8.0, { w: 2.2, d: 1.6, h: 1.6, color: '#ddc79a', cols: 2, lit: C.solar });

    /* -- Issuance Office: a small print house with a plate coming out ------ */
    put({ kind: 'stampHouse', x: 16.2, y: 3.4, color: C.issuance });
    block(20.8, 6.0, { w: 2.2, d: 1.8, h: 1.6, color: '#cec9e0', cols: 2, lit: C.issuance });

    /* -- Ledger Vault: a strongroom with a spinning dial, as in a registry -- */
    put({ kind: 'ledgerVault', x: 27.6, y: 2.6, color: C.ledger });
    block(32.2, 6.4, { w: 2.4, d: 1.8, h: 1.8, color: '#c4d0dc', cols: 2, lit: C.ledger });

    /* -- Trade Exchange: a small kiosk at the tip of the spur --------------- */
    put({ kind: 'kiosk', x: 34.2, y: 0.6, color: C.exchange });

    /* -- Matching Yard: a hall with a balance scale, set well east of the
       vertical road at x = 44, plus the buyer's own consumption meter. ----- */
    put({
      x: 48.0, y: 19.6, z: 0, w: 4.6, d: 3.2, h: 2.6, color: '#c7ccce',
      panels: { cols: 5, seed: 6, color: '#dfe3e2' }, rooftop: C.match
    });
    put({ kind: 'scale', x: 46.6, y: 24.6, color: C.match });
    block(49.4, 25.6, { w: 2.4, d: 2.0, h: 1.8, color: '#cfd3d2', cols: 2, lit: C.match });

    /* -- Redemption Hall: the stamp comes down here, permanently ----------- */
    put({ kind: 'stampHall', x: 31.6, y: 33.4, color: C.redeem });
    block(37.0, 32.4, { w: 2.4, d: 2.0, h: 1.8, color: '#d5c3da', cols: 2, lit: C.redeem });

    /* -- Bank Silo: a concrete yard, with one drum per lot currently banked
       drawn on top of it in render.js from Sim.state.bank — so the yard
       reads as a place even on the first lap, before anything is stored.
       The pad itself is a flat ground decal (see render.js drawBankPad),
       not a `put()` building — a box that thin would sort ahead of the
       drums standing on it and hide them. */
    block(17.0, 17.4, { w: 2.2, d: 1.8, h: 1.6, color: '#c3d4bd', cols: 2, lit: C.bank });

    /* -- Residual Depot: the grid-mix plant, deliberately duller ----------- */
    put({ kind: 'residualStack', x: 21.6, y: 41.0, color: C.residual });
    block(27.4, 40.6, { w: 2.2, d: 1.8, h: 1.6, color: '#d0c4bb', cols: 2, lit: C.residual });

    /* -- scenery ------------------------------------------------------------ */
    var spots = [
      [12, 4], [24, 4], [40, 6], [12, 16], [16, 24], [30, 16], [38, 16],
      [30, 24], [38, 26], [40, 34], [16, 34], [12, 24], [30, 39], [44, 36],
      [8, 20], [40, 2], [46, 30], [3, 24], [16, 30], [40, 39]
    ];
    spots.forEach(function (s, i) {
      if (distToRoutes(s[0], s[1]) < 2.4) return;
      var n = Iso.hash2(s[0], s[1], 3);
      if (n < 0.32) {
        block(s[0], s[1], {
          w: 1.8 + n * 1.6, d: 1.6 + n, h: 1.4 + n * 1.6,
          color: n < 0.16 ? '#d8cfbe' : '#cfc7b6', cols: 2, lit: '#8b9aa4',
          roof: '#b09a86', roofH: 0.5
        });
      } else {
        props.push({ kind: n < 0.72 ? 'tree' : 'lamp', x: s[0], y: s[1], seed: i });
      }
    });
    for (var k = 0; k < 5; k++) {
      var lx = 8 + k * 8;
      props.push({ kind: 'lamp', x: lx, y: k % 2 ? 8.1 : 11.9, seed: lx });
    }
  }

  var BANK_PAD = { x: 19.8, y: 14.8, w: 3.6, d: 3.0 };

  global.World = {
    GW: 58, GH: 48,
    bankPad: BANK_PAD,
    routes: { toLedger: TO_LEDGER, exchange: EXCHANGE, matchRedeem: MATCH_REDEEM, bank: BANK_SPUR, residual: RESIDUAL_SPUR, home: HOME },
    stations: STATIONS,
    districts: DISTRICTS,
    districtById: DISTRICT_BY_ID,
    stationToDistrict: STATION_TO_DISTRICT,
    readSeconds: readSeconds,
    buildings: buildings,
    props: props,
    palette: C,
    siloLotPos: siloLotPos, SILO_COLS: SILO_COLS,
    distToRoutes: distToRoutes,
    build: build
  };
})(window);
