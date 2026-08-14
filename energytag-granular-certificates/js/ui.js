/* ui.js: DOM panels, controls, narration.
 *
 * The canvas shows the mechanism; this file shows the numbers. Every widget
 * here reads Sim.state or calls GC directly — nothing is stored twice, so the
 * panel can never disagree with the map.
 */
(function (global) {
  'use strict';

  var Sim = global.Sim, World = global.World, GC = global.GC;

  var $ = function (id) { return document.getElementById(id); };

  var el = {};
  var activeDistrict = null;
  var pinnedDistrict = null;
  var lastPaint = 0;
  var flyTo = null;
  var sheetOpen = false;

  var STATION_LABEL = {
    meter: 'metered', issuance: 'issued', ledger: 'ledgered', exchange: 'traded',
    match: 'matched', redeem: 'redeemed', bank: 'banked', residual: 'residual',
    done: 'done'
  };

  /* ------------------------------------------------------------------ init */

  function init() {
    [
      'stage-chip', 'stage-tag', 'stage-name', 'stage-short', 'stage-body',
      'dwell', 'dwell-bar', 'dwell-hint',
      'wf-list', 'wf-hint', 'sum-matched', 'sum-deficit', 'sum-granular', 'sum-naive',
      'sum-note', 'district-chips',
      'hud-phase', 'hud-interval', 'hud-granular', 'hud-bank', 'hud-note',
      'inspector', 'btn-run', 'btn-play', 'play-glyph', 'btn-step', 'btn-reset',
      'speed', 'solar', 'wind', 'load', 'bankw', 'gridef',
      'v-speed', 'v-solar', 'v-wind', 'v-load', 'v-bankw', 'v-gridef',
      'locational', 'traded', 'follow', 'labels',
      'btn-about', 'about', 'about-close', 'btn-panel', 'tooltip',
      'sheet-handle', 'btn-tune', 'dock', 'dock-tune'
    ].forEach(function (id) { el[id] = $(id); });

    buildChips();
    wire();
    applyResponsiveLabels();

    Sim.on(function (name, payload) {
      if (name === 'station') onStation(payload);
      if (name === 'reset') { pinnedDistrict = null; paint(true); }
    });
  }

  function buildChips() {
    World.districts.forEach(function (d) {
      var b = document.createElement('button');
      b.textContent = d.name;
      b.dataset.id = d.id;
      b.addEventListener('click', function () {
        showDistrict(d, true);
        flyTo = { x: d.x, y: d.y };
      });
      el['district-chips'].appendChild(b);
    });
  }

  function wire() {
    el['btn-run'].addEventListener('click', function () { Sim.run(); paint(true); });
    el['btn-play'].addEventListener('click', function () { Sim.toggle(); paint(true); });
    el['btn-step'].addEventListener('click', function () { Sim.step(); });
    el['btn-reset'].addEventListener('click', function () { Sim.replayTour(); Sim.run(); paint(true); });

    bindRange('speed', 'v-speed', function (v) { Sim.state.speed = v; return v.toFixed(2) + '×'; });
    bindRange('solar', 'v-solar', function (v) { Sim.state.solarCapMW = v; return v + ' MW'; });
    bindRange('wind', 'v-wind', function (v) { Sim.state.windCapMW = v; return v + ' MW'; });
    bindRange('load', 'v-load', function (v) { Sim.state.loadCapMW = v; return v + ' MW'; });
    bindRange('bankw', 'v-bankw', function (v) { Sim.state.bankWindowLaps = v | 0; return (v | 0) + ' laps'; });
    bindRange('gridef', 'v-gridef', function (v) { Sim.state.gridEF = v | 0; return (v | 0) + ' g'; });

    el.locational.addEventListener('change', function () { Sim.state.locational = el.locational.checked; paint(true); });
    el.traded.addEventListener('change', function () { Sim.state.traded = el.traded.checked; paint(true); });
    el.labels.addEventListener('change', function () { global.Renderer.setLabels(el.labels.checked); });

    el['btn-about'].addEventListener('click', function () { el.about.hidden = false; });
    el['about-close'].addEventListener('click', function () { el.about.hidden = true; });
    el.about.addEventListener('click', function (e) { if (e.target === el.about) el.about.hidden = true; });

    el['btn-panel'].addEventListener('click', function () {
      var hidden = el.inspector.classList.toggle('hidden');
      el['btn-panel'].setAttribute('aria-expanded', String(!hidden));
      applyResponsiveLabels();
    });
    window.addEventListener('resize', applyResponsiveLabels);

    el['sheet-handle'].addEventListener('click', function () { setSheet(!sheetOpen); });

    el['btn-tune'].addEventListener('click', function () {
      var open = el.dock.classList.toggle('tune-open');
      el['btn-tune'].setAttribute('aria-expanded', String(open));
      el['btn-tune'].title = open ? 'Hide settings' : 'Show settings';
    });
  }

  function isMobile() { return window.matchMedia('(max-width: 900px)').matches; }

  function applyResponsiveLabels() {
    var hidden = el.inspector.classList.contains('hidden');
    var narrow = isMobile();
    el['btn-panel'].textContent = narrow ? (hidden ? 'Panel' : 'Hide')
                                         : (hidden ? 'Show panel' : 'Hide panel');
    el['btn-about'].textContent = narrow ? 'About' : 'About & accuracy';
    el['dwell-hint'].innerHTML = narrow
      ? 'reading stop: tap <b>❚❚</b> below to hold it here'
      : 'reading stop: press <kbd>Space</kbd> to hold it here';
  }

  function setSheet(open) {
    sheetOpen = open;
    el.inspector.classList.toggle('open', open);
    el['sheet-handle'].setAttribute('aria-expanded', String(open));
    if (open) el.inspector.scrollTop = 0;
  }

  function bindRange(id, out, fn) {
    var input = el[id];
    var apply = function () { el[out].textContent = fn(parseFloat(input.value)); };
    input.addEventListener('input', apply);
    apply();
  }

  /* -------------------------------------------------------------- narration */

  function onStation(station) {
    var id = station === 'done' ? null : (World.stationToDistrict[station] || station);
    activeDistrict = id;
    if (!pinnedDistrict && id) {
      var d = World.districtById[id];
      if (d) writeCard(d, station);
    }
    if (station === 'done') writeDone();
    paint(true);
  }

  function writeCard(d, station) {
    el['stage-chip'].textContent = STATION_LABEL[station] || d.id;
    el['stage-chip'].style.color = d.color;
    el['stage-chip'].style.background = global.Iso.rgba(d.color, 0.14);
    el['stage-chip'].style.borderColor = global.Iso.rgba(d.color, 0.3);
    el['stage-tag'].textContent = d.tag;
    el['stage-name'].textContent = d.name;
    el['stage-short'].textContent = d.short;
    el['stage-body'].textContent = d.body;
  }

  function writeDone() {
    var s = Sim.state;
    var granular = GC.fmtPct(s.lastGranularScore);
    var naive = GC.fmtPct(Math.min(1, s.cumGen / Math.max(0.001, s.cumCons)));
    el['stage-chip'].textContent = 'done';
    el['stage-tag'].textContent = s.lapsDone + ' settlement intervals';
    el['stage-name'].textContent = 'One simulated day, settled';
    el['stage-short'].textContent = 'Interval by interval, ' + granular + ' of consumption was actually covered by a matching certificate.';
    el['stage-body'].textContent = 'Across the day, ' + GC.fmtMWh(s.cumGen) + ' were generated against ' +
      GC.fmtMWh(s.cumCons) + ' consumed — enough, in total, for a ' + naive + ' annual-style match. ' +
      'But the granular score only reached ' + granular + ', because generation and consumption did not happen at the ' +
      'same time. ' + GC.fmtMWh(s.cumResidual) + ' fell back to the grid mix, and ' + GC.fmtMWh(s.cumExpired) +
      ' expired in the silo unused. Nothing about the totals changed between those two percentages — only when the power flowed.';
  }

  function showDistrict(d, pin) {
    pinnedDistrict = pin ? d.id : null;
    writeCard(d, Sim.state.station);
    if (pin) {
      el['stage-chip'].textContent = 'pinned';
      el['stage-tag'].textContent = d.tag + ' · tap empty ground to resume';
      if (isMobile()) setSheet(true);
    }
    updateChips();
  }

  function updateChips() {
    var kids = el['district-chips'].children;
    for (var i = 0; i < kids.length; i++) {
      kids[i].classList.toggle('on', kids[i].dataset.id === (pinnedDistrict || activeDistrict));
    }
  }

  /* ------------------------------------------------------------------ paint */

  function paint(force) {
    var now = performance.now();
    if (!force && now - lastPaint < 90) return;
    lastPaint = now;

    var s = Sim.state;

    el['play-glyph'].textContent = s.paused || s.finished ? '▶' : '❚❚';

    el['hud-phase'].textContent = s.station ? (STATION_LABEL[s.station] || s.station) : 'idle';
    el['hud-interval'].textContent = Math.min(s.lapsDone + (s.finished ? 0 : 1), s.maxLaps) +
      ' / ' + s.maxLaps + (s.intervalLabel ? ' · ' + s.intervalLabel : '');
    el['hud-granular'].textContent = GC.fmtPct(s.lastGranularScore);
    el['hud-bank'].textContent = s.bank.length + ' lot' + (s.bank.length === 1 ? '' : 's');
    el['hud-note'].textContent = hudNote(s);

    var showing = s.reading && s.dwellTotal > 0 && s.dwellLeft > 0;
    el.dwell.hidden = !showing;
    if (showing) {
      el['dwell-bar'].style.width = (s.dwellLeft / s.dwellTotal * 100).toFixed(1) + '%';
    }

    paintCoverage(s);
    paintSummary(s);
    updateChips();
  }

  function hudNote(s) {
    if (s.finished) return '';
    if (s.reading) return '⏸ holding here so you can read the panel';
    if (!s.running) return 'Press Run to settle a full day, one interval at a time.';
    if (s.station === 'match' && s.lastMatch && s.lastMatch.deficit > 0.05 && s.locational)
      return '↩ locational matching is on: nearby wind cannot cover this shortfall';
    if (s.fastForward) return '⏩ later interval: the road runs at speed until something new needs reading';
    if (s.tourDone) return '⏩ every station explained, running the rest of the day at speed';
    return '';
  }

  function paintCoverage(s) {
    var lap = s.thisLap;
    var m = s.lastMatch;
    var cons = lap ? lap.consMWh : 0;
    var rows = [
      { id: 'msol', label: 'Solar, direct', v: m ? m.matchedSolar : 0, note: 'matched from this interval’s solar meter' },
      { id: 'mwin', label: 'Wind, direct', v: m ? m.matchedWind : 0, note: 'matched from this interval’s wind meter' },
      { id: 'mbnk', label: 'From the bank', v: m ? m.bankUsed : 0, note: 'drawn from certificates banked in earlier intervals' },
      { id: 'mres', label: 'Residual mix', v: m ? m.deficit : 0, note: 'no certificate reached it — grid-average fallback' }
    ];
    var max = Math.max(0.2, cons);

    el['wf-hint'].textContent = m ? 'this interval, settled' : 'awaiting the Matching Yard';

    el['wf-list'].innerHTML = rows.map(function (r) {
      var live = s.station === 'match' || s.station === 'redeem';
      var paid = m != null;
      var zero = r.v < 0.02;
      return '<div class="bar' + (paid ? ' paid' : '') + (live ? ' live' : '') + (zero ? ' cut' : '') + '"' +
        ' title="' + r.note + '">' +
        '<span class="lbl">' + r.label + '</span>' +
        '<span class="track"><span class="fill" style="width:' +
        (r.v / max * 100).toFixed(1) + '%"></span></span>' +
        '<span class="val">' + (zero ? '—' : GC.fmtMWh(r.v)) + '</span></div>';
    }).join('');
  }

  function paintSummary(s) {
    var m = s.lastMatch;
    el['sum-matched'].textContent = m ? GC.fmtMWh(m.matchedTotal) : '—';
    el['sum-deficit'].textContent = m ? GC.fmtMWh(m.deficit) : '—';
    el['sum-granular'].textContent = GC.fmtPct(s.lastGranularScore);
    var naive = s.cumCons > 0 ? Math.min(1, s.cumGen / s.cumCons) : 0;
    el['sum-naive'].textContent = GC.fmtPct(naive);

    var note;
    if (!m) {
      note = 'The Matching Yard has not run this interval yet — the certificate is still on its way there.';
    } else if (s.locational && m.deficit > 0.05 && (s.thisLap.windMWh - m.matchedWind) > 0.05) {
      note = 'Locational matching is on: ' + GC.fmtMWh(s.thisLap.windMWh) + ' of wind generated this interval, ' +
        'but it sits in another grid node, so it cannot reach this shortfall. ' + GC.fmtMWh(m.deficit) +
        ' of consumption falls back to the grid mix at ' + GC.fmtGco2(s.gridEF) + '.';
    } else if (m.deficit > 0.05) {
      note = GC.fmtMWh(m.deficit) + ' of this interval’s consumption had no certificate to cover it — supply and bank ' +
        'combined fell short, so it is attributed to the grid mix at ' + GC.fmtGco2(s.gridEF) + '.';
    } else if (m.depositTotal > 0.05) {
      note = GC.fmtMWh(m.depositTotal) + ' more was generated than consumed this interval; it is now banked, ' +
        'oldest lot drawn first the next time there is a shortfall.';
    } else {
      note = 'Supply and consumption landed almost exactly together this interval — the rare case a certificate does not need the bank at all.';
    }
    el['sum-note'].textContent = note;
  }

  /* ---------------------------------------------------------------- exports */

  global.UI = {
    init: init,
    paint: paint,
    run: function () { Sim.run(); paint(true); },
    resetAll: function () { Sim.replayTour(); Sim.run(); paint(true); },
    showDistrict: showDistrict,
    unpin: function () { pinnedDistrict = null; updateChips(); },
    activeDistrict: function () { return pinnedDistrict || activeDistrict; },
    takeFlyTo: function () { var f = flyTo; flyTo = null; return f; },
    el: el
  };
})(window);
