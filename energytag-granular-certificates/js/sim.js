/* sim.js: the state machine that walks one certificate through one interval,
 * lap after lap.
 *
 * The pacing mechanics below are the engine, copied from the skill template
 * nearly unchanged: a first-time station stops for as long as its write-up
 * takes to read, later visits get a short beat, and `tour.seen` survives a
 * reset. What is new to this project is entirely in OPS (what each station
 * computes) and advanceRoute() (the two branches: trade or no trade, bank or
 * residual).
 */
(function (global) {
  'use strict';

  var GC = global.GC;
  var World = global.World;
  var Iso = global.Iso;

  var BASE_SPEED = 6;         // grid units / second at 1x

  var tour = { seen: Object.create(null), done: false };

  var ALL_DISTRICT_IDS = World.districts.map(function (d) { return d.id; });

  var state = {
    running: false,
    paused: true,
    finished: false,

    station: null,
    stationT: 0,
    stepMode: false,
    speed: 1,

    /* ---- model inputs, wired to the sliders in ui.js ---- */
    solarCapMW: 6,
    windCapMW: 4,
    loadCapMW: 4,
    bankWindowLaps: 3,
    gridEF: 429,
    locational: false,
    traded: true,
    maxLaps: GC.HOURS.length,

    /* ---- what the town has learned as it runs (persists across a run) ---- */
    bank: [],                // [{vol, age, region}]
    lapIndex: 0,

    /* ---- this lap's numbers ---- */
    thisLap: null,           // meterReading() output
    lastMatch: null,         // matchInterval() output
    lastExpired: 0,
    intervalLabel: '',

    /* ---- running totals, the actual lesson ---- */
    cumIssuedSolar: 0, cumIssuedWind: 0,
    cumMatched: 0, cumCons: 0, cumGen: 0,
    cumBanked: 0, cumExpired: 0, cumResidual: 0,
    cumBlendedNum: 0,        // sum of blendedEF * consMWh, for a running average

    lapsDone: 0,
    lastGranularScore: 0,

    /* ---- pacing ---- */
    reading: false,
    dwellLeft: 0,
    dwellTotal: 0,
    fastForward: false,
    tourDone: false
  };

  var van = {
    routeName: 'toLedger',
    dist: 0,
    dwell: 0,
    stationIdx: 0
  };

  var listeners = [];
  function emit(name, payload) {
    for (var i = 0; i < listeners.length; i++) listeners[i](name, payload);
  }

  /* ---- lifecycle ----------------------------------------------------------- */

  function beginLap() {
    var h = GC.HOURS[state.lapIndex];
    /* A placeholder so the van has something to draw before the meter
       station fires (which happens within the first frame); OPS.meter
       recomputes this for real, from whatever the sliders read at that
       instant, so a drag mid-run is honoured immediately. */
    state.thisLap = GC.meterReading(h, state);
    state.intervalLabel = GC.intervalLabel(h);
    state.lastMatch = null;
    state.station = null;
    van.routeName = 'toLedger';
    van.dist = 0;
    van.stationIdx = 0;
    van.dwell = 0;
  }

  function reset() {
    state.finished = false;
    state.lapIndex = 0;
    state.lapsDone = 0;
    state.bank = [];
    state.cumIssuedSolar = 0; state.cumIssuedWind = 0;
    state.cumMatched = 0; state.cumCons = 0; state.cumGen = 0;
    state.cumBanked = 0; state.cumExpired = 0; state.cumResidual = 0;
    state.cumBlendedNum = 0;
    state.lastGranularScore = 0;
    state.tourDone = tour.done;
    state.reading = false;
    state.dwellLeft = 0;
    state.dwellTotal = 0;
    beginLap();
  }

  function run() {
    reset();
    state.running = true;
    state.paused = false;
    emit('reset');
  }

  /* ---- per-station work ------------------------------------------------- */

  var OPS = {
    /* The meter reading is the ground truth for the whole interval: real
       generation and consumption, computed from the current sliders and the
       hour this lap represents. Nothing downstream can change these numbers,
       only what happens to them. */
    meter: function () {
      state.fastForward = state.lapsDone > 0;
      var h = GC.HOURS[state.lapIndex];
      state.thisLap = GC.meterReading(h, state);
    },

    /* Mint one certificate per device for this interval's metered volume. */
    issuance: function () {
      state.cumIssuedSolar += state.thisLap.solarMWh;
      state.cumIssuedWind += state.thisLap.windMWh;
    },

    /* Recorded to the registry ledger. Nothing numeric changes here — the
       running total shown on the door is simply cumIssuedSolar + Wind. */
    ledger: function () {},

    /* Ownership moves to a buyer or trading account. Only reachable when
       state.traded is on; the certificate's volume and attributes do not
       change, only the account that holds it. */
    exchange: function () {},

    /* Compare this interval's supply — fresh plus banked — against this
       interval's metered consumption. Real arithmetic, in js/model.js. */
    match: function () {
      var m = state.thisLap;
      state.lastMatch = GC.matchInterval({
        solarMWh: m.solarMWh, windMWh: m.windMWh, consMWh: m.consMWh,
        bank: state.bank, locational: state.locational
      });
    },

    /* Retire the matched volume, permanently, and finalise the bank for this
       lap: age every lot by one, drop anything past its shelf life, and file
       the leftovers (deposit or shortfall) into the running totals. This is
       also where the interval-matched score is recomputed. */
    redeem: function () {
      var r = state.lastMatch, m = state.thisLap;

      state.cumMatched += r.matchedTotal;
      state.cumCons += m.consMWh;
      state.cumGen += m.solarMWh + m.windMWh;
      state.cumResidual += r.deficit;
      state.cumBanked += r.depositTotal;
      state.cumBlendedNum += GC.blendedEF(r, m.consMWh, state.gridEF) * m.consMWh;
      state.lastGranularScore = state.cumCons > 0 ? state.cumMatched / state.cumCons : 0;

      var aged = GC.ageBank(r.bank, state.bankWindowLaps);
      state.bank = aged.bank;
      state.lastExpired = aged.expiredVol;
      state.cumExpired += aged.expiredVol;
    },

    /* Narrative-only stops: the numbers behind both were already finalised at
       redeem(), because a locational mismatch can put certificates in the
       silo in the very same lap a shortfall sends the van to the depot. */
    bank: function () {},
    residual: function () {}
  };

  /* ---- update --------------------------------------------------------- */

  function routeOf(name) { return World.routes[name]; }

  function travelBoost() {
    return (state.fastForward ? 2.4 : 1) * (state.tourDone ? 3.0 : 1);
  }
  function dwellBoost() {
    return (state.fastForward ? 2.2 : 1) * (state.tourDone ? 1.4 : 1);
  }

  function fire(st) {
    state.station = st.id;
    state.stationT = 0;
    var op = OPS[st.id];
    if (op) op();
    emit('station', st.id);
  }

  /* The two branches in this town. Both decisions are made from numbers the
     model already computed — advanceRoute() only chooses which road to take,
     never recomputes anything. */
  function advanceRoute() {
    if (van.routeName === 'toLedger') {
      van.routeName = state.traded ? 'exchange' : 'matchRedeem';
      van.dist = 0; van.stationIdx = 0; van.dwell = 0.3;
    } else if (van.routeName === 'exchange') {
      van.routeName = 'matchRedeem';
      van.dist = 0; van.stationIdx = 0; van.dwell = 0.3;
    } else if (van.routeName === 'matchRedeem') {
      var r = state.lastMatch;
      if (r.deficit > 1e-9) van.routeName = 'residual';
      else if (r.depositTotal > 1e-9) van.routeName = 'bank';
      else van.routeName = 'home';
      van.dist = 0; van.stationIdx = 0; van.dwell = 0.3;
    } else if (van.routeName === 'bank' || van.routeName === 'residual') {
      van.routeName = 'home';
      van.dist = 0; van.stationIdx = 0; van.dwell = 0.3;
    } else if (van.routeName === 'home') {
      state.lapsDone++;
      state.lapIndex++;
      if (ALL_DISTRICT_IDS.every(function (id) { return tour.seen[id]; })) {
        tour.done = true;
        state.tourDone = true;
      }
      if (state.lapIndex >= state.maxLaps) {
        state.finished = true;
        state.paused = true;
        state.station = 'done';
        emit('station', 'done');
        return;
      }
      beginLap();
    }
  }

  function update(dt) {
    state.stationT += dt;
    if (!state.running || state.paused || state.finished) return;

    var sdt = dt * state.speed * travelBoost();

    if (van.dwell > 0) {
      van.dwell -= dt * state.speed;
      state.dwellLeft = Math.max(0, van.dwell);
      if (van.dwell <= 0) { state.reading = false; state.dwellTotal = 0; }
      return;
    }

    var route = routeOf(van.routeName);
    van.dist += BASE_SPEED * sdt;

    var sts = World.stations[van.routeName];
    if (van.stationIdx < sts.length) {
      var st = sts[van.stationIdx];
      if (van.dist >= st.dist) {
        van.dist = st.dist;
        van.stationIdx++;
        var topic = World.stationToDistrict[st.id] || st.id;
        var firstTime = !tour.seen[topic];
        fire(st);
        tour.seen[topic] = true;
        van.dwell = firstTime ? World.readSeconds(st.id) : st.dwell / dwellBoost();
        state.reading = firstTime;
        state.dwellTotal = van.dwell;
        state.dwellLeft = van.dwell;
        if (state.stepMode) { state.paused = true; state.stepMode = false; }
        return;
      }
    }

    if (van.dist >= route.total) advanceRoute();
  }

  /* ---- queries used by the renderer and the camera ----------------------- */

  function vanPosition() {
    return Iso.smoothAt(routeOf(van.routeName), van.dist, 0.8);
  }

  global.Sim = {
    state: state,
    van: van,
    run: run,
    reset: function () { reset(); emit('reset'); },
    replayTour: function () { tour.seen = Object.create(null); tour.done = false; },
    update: update,
    vanPosition: vanPosition,
    on: function (fn) { listeners.push(fn); },
    play: function () { if (!state.finished) { state.paused = false; state.running = true; } },
    pause: function () { state.paused = true; },
    toggle: function () { if (state.paused) this.play(); else this.pause(); },
    step: function () {
      if (state.finished) return;
      state.running = true;
      state.stepMode = true;
      state.paused = false;
      if (van.dwell > 0) van.dwell = 0;
    }
  };
})(window);
