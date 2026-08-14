/* render.js: a canvas 2D painter's-algorithm renderer.
 *
 * One sorted list of everything with a ground footprint, painted back to
 * front by x + y. Layers, in order: sky, ground, district washes, roads, THE
 * SORTED PASS, then screen-space labels with the world transform removed.
 */
(function (global) {
  'use strict';

  var Iso = global.Iso, World = global.World, Sim = global.Sim, GC = global.GC;
  var P = Iso.project;

  var cam = null, ctx = null, t = 0;
  var labels = [];
  var showLabels = true;
  var C = World.palette;

  /* ------------------------------------------------------------------ sky */

  function drawSky(w, h) {
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#eef3f6');
    g.addColorStop(0.55, '#e9eef0');
    g.addColorStop(1, '#e3e6e2');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  /* --------------------------------------------------------------- ground */

  function plate(inset, z) {
    return [
      P(inset, inset, z), P(World.GW - inset, inset, z),
      P(World.GW - inset, World.GH - inset, z), P(inset, World.GH - inset, z)
    ];
  }

  var GRASS = ['#8aa96a', '#93b073', '#83a463', '#9ab77c'];

  function drawGround() {
    ctx.fillStyle = 'rgba(120,124,110,0.30)';
    Iso.poly(ctx, plate(-0.9, -0.35));

    ctx.fillStyle = '#93b073';
    Iso.poly(ctx, plate(0, 0));

    for (var gx = 1; gx < World.GW; gx += 2) {
      for (var gy = 1; gy < World.GH; gy += 2) {
        var n = Iso.hash2(gx, gy, 17);
        if (n < 0.45) continue;
        ctx.fillStyle = GRASS[(n * 4) | 0];
        Iso.disc(ctx, gx + n, gy + (1 - n), 0, 0.7 + n * 0.5);
      }
    }

    ctx.strokeStyle = 'rgba(74,69,64,0.28)';
    ctx.lineWidth = 1.4;
    Iso.polyLine(ctx, plate(0, 0), true);
  }

  function drawZones(activeId) {
    for (var i = 0; i < World.districts.length; i++) {
      var d = World.districts[i];
      var on = d.id === activeId;
      ctx.fillStyle = Iso.rgba(d.color, on ? 0.16 : 0.055);
      Iso.disc(ctx, d.x, d.y, 0.01, d.r);
      if (on) {
        ctx.strokeStyle = Iso.rgba(d.color, 0.5);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        var p = P(d.x, d.y, 0.01);
        ctx.ellipse(p.x, p.y, d.r * Iso.TW * 1.41421, d.r * Iso.TH * 1.41421, 0, 0, 6.2832);
        ctx.stroke();
      }
    }
  }

  /* ---------------------------------------------------------------- roads */

  function roadQuad(a, b, width, dz) {
    var dx = b.x - a.x, dy = b.y - a.y;
    var len = Math.hypot(dx, dy) || 1;
    var nx = -dy / len * width / 2, ny = dx / len * width / 2;
    var za = (a.z || 0) + (dz || 0), zb = (b.z || 0) + (dz || 0);
    Iso.poly(ctx, [
      P(a.x + nx, a.y + ny, za), P(b.x + nx, b.y + ny, zb),
      P(b.x - nx, b.y - ny, zb), P(a.x - nx, a.y - ny, za)
    ]);
  }

  function drawRoute(route, opts) {
    var width = opts.width, i, s;

    ctx.fillStyle = opts.shoulder || C.road;
    for (i = 0; i < route.segs.length; i++) {
      s = route.segs[i];
      roadQuad(s.a, s.b, width + 0.5, 0);
      Iso.disc(ctx, s.a.x, s.a.y, s.a.z || 0, (width + 0.5) / 2);
    }
    var last = route.pts[route.pts.length - 1];
    Iso.disc(ctx, last.x, last.y, last.z || 0, (width + 0.5) / 2);

    ctx.fillStyle = opts.surface || C.roadTop;
    for (i = 0; i < route.segs.length; i++) {
      s = route.segs[i];
      roadQuad(s.a, s.b, width, 0.005);
      Iso.disc(ctx, s.a.x, s.a.y, (s.a.z || 0) + 0.005, width / 2);
    }
    Iso.disc(ctx, last.x, last.y, (last.z || 0) + 0.005, width / 2);

    ctx.strokeStyle = opts.dash || 'rgba(96,90,78,0.35)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([6, 7]);
    ctx.beginPath();
    for (i = 0; i < route.pts.length; i++) {
      var p = P(route.pts[i].x, route.pts[i].y, (route.pts[i].z || 0) + 0.01);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /* A flat ground decal, not a `put()` building — the Bank Silo pad has to
     sit UNDER the drums drawn on top of it, and a thin box's sort key would
     otherwise place it after (and covering) drums standing well within its
     own footprint. Flat, non-occluding layers are drawn before the sorted
     pass for exactly this reason. */
  function drawBankPad() {
    var pad = World.bankPad;
    ctx.fillStyle = 'rgba(120,124,110,0.20)';
    Iso.poly(ctx, [
      P(pad.x - 0.15, pad.y - 0.15, 0), P(pad.x + pad.w + 0.15, pad.y - 0.15, 0),
      P(pad.x + pad.w + 0.15, pad.y + pad.d + 0.15, 0), P(pad.x - 0.15, pad.y + pad.d + 0.15, 0)
    ]);
    ctx.fillStyle = '#c9c2ac';
    Iso.poly(ctx, [
      P(pad.x, pad.y, 0.02), P(pad.x + pad.w, pad.y, 0.02),
      P(pad.x + pad.w, pad.y + pad.d, 0.02), P(pad.x, pad.y + pad.d, 0.02)
    ]);
    ctx.strokeStyle = 'rgba(74,69,64,0.25)';
    ctx.lineWidth = 1.2;
    Iso.polyLine(ctx, [
      P(pad.x, pad.y, 0.02), P(pad.x + pad.w, pad.y, 0.02),
      P(pad.x + pad.w, pad.y + pad.d, 0.02), P(pad.x, pad.y + pad.d, 0.02)
    ], true);
  }

  function drawRoads() {
    drawRoute(World.routes.toLedger, { width: 2.6 });
    drawRoute(World.routes.matchRedeem, { width: 2.6 });
    drawRoute(World.routes.home, { width: 2.6 });
    drawRoute(World.routes.exchange, { width: 1.9, surface: '#e2d2d8', dash: 'rgba(176,84,112,0.45)' });
    drawRoute(World.routes.bank, { width: 1.9, surface: '#d9e2d3', dash: 'rgba(95,138,82,0.45)' });
    drawRoute(World.routes.residual, { width: 1.9, surface: '#e6d6cd', dash: 'rgba(168,90,68,0.45)' });
  }

  /* ----------------------------------------------------------- landmarks  */

  var FACE_ANG = Math.atan2(Iso.TH, Iso.TW);
  var FACE_U = Math.hypot(Iso.TW, Iso.TH);

  /* -- Meter Row: solar panels tilted toward the sun, a turbine row beside -- */

  function drawSolarPanels(b) {
    Iso.box(ctx, { x: b.x - 0.4, y: b.y - 0.4, z: 0, w: 4.6, d: 2.6, h: 0.15, color: '#c9c2ac' });
    var glow = Sim.state.station === 'meter' ? 0.14 : 0;
    for (var r = 0; r < 2; r++) {
      for (var col = 0; col < 3; col++) {
        var px = b.x + 0.15 + col * 1.5, py = b.y + 0.15 + r * 1.15;
        /* a low panel with a darker glass top, tilted only by shading (the
           projection has no true 3D rotation, so "tilt" here is a colour cue,
           not a geometric one) */
        Iso.box(ctx, { x: px, y: py, z: 0.15, w: 1.2, d: 0.9, h: 0.12, color: '#3f5570', topShade: 1.05 + glow });
        ctx.fillStyle = Iso.rgba(b.color, 0.5 + glow);
        var p0 = P(px + 0.15, py + 0.75, 0.28), p1 = P(px + 1.05, py + 0.15, 0.28);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineWidth = 3;
        ctx.strokeStyle = ctx.fillStyle;
        ctx.stroke();
      }
    }
  }

  function drawTurbine(b) {
    var n = Iso.hash2(b.x, b.y, b.seed || 1);
    var h = 3.2 + n * 0.6;
    Iso.cylinder(ctx, { x: b.x, y: b.y, z: 0, r: 0.16, h: h, color: '#cfc9ba' });
    Iso.box(ctx, { x: b.x - 0.28, y: b.y - 0.18, z: h, w: 0.56, d: 0.36, h: 0.3, color: '#b8b2a2' });

    /* Blades turn continuously, a little faster when this interval's wind is
       stronger — windShape(hour) read straight from the model, not guessed. */
    var wind = Sim.state.thisLap ? Sim.state.thisLap.windMW : 1;
    var spin = t * (0.6 + wind * 0.18) + (b.seed || 0);
    var hub = P(b.x, b.y, h + 0.15);
    ctx.save();
    ctx.translate(hub.x, hub.y);
    for (var i = 0; i < 3; i++) {
      var a = spin + i * (Math.PI * 2 / 3);
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = Iso.shade(b.color, 1.15);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(34, -6);
      ctx.lineTo(34, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#7a7364';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, 6.2832);
    ctx.fill();
    ctx.restore();
  }

  /* -- Issuance Office: a plate slides out when a certificate is minted ---- */

  function drawStampHouse(b) {
    Iso.box(ctx, { x: b.x, y: b.y, z: 0, w: 3.0, d: 2.2, h: 2.0, color: '#c4bedb', panels: { cols: 3, seed: 2, color: '#e2d5ea' } });
    var active = Sim.state.station === 'issuance';
    var slide = active ? Math.min(1, Sim.state.stationT * 1.4) : 0;
    var p = P(b.x + 3.0, b.y + 0.5 + slide * 0.9, 1.15);
    ctx.save();
    ctx.globalAlpha = active ? 1 : 0.55;
    ctx.fillStyle = '#f4f1e6';
    ctx.fillRect(p.x - 12, p.y - 8, 24, 16);
    ctx.strokeStyle = 'rgba(74,69,64,0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x - 12, p.y - 8, 24, 16);
    ctx.fillStyle = Iso.rgba(b.color, 0.6);
    ctx.fillRect(p.x - 8, p.y - 4, 16, 3);
    ctx.restore();
  }

  /* -- Ledger Vault: a strongroom with a spinning dial, recording forever -- */

  function drawLedgerVault(b) {
    Iso.box(ctx, { x: b.x, y: b.y, z: 0, w: 4.2, d: 3.0, h: 2.8, color: '#bcd0e0', panels: { cols: 5, seed: 4, color: '#dbe7ee' } });

    var p = P(b.x + 4.2, b.y + 1.5, 1.4);
    var rx = 1.05 * FACE_U, ry = 1.2 * Iso.TZ;
    ctx.fillStyle = Iso.shade(b.color, 0.9);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, FACE_ANG, 0, 6.2832);
    ctx.fill();
    ctx.strokeStyle = 'rgba(52,60,72,0.5)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    var spin = Sim.state.station === 'ledger' ? t * 1.3 : t * 0.05;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(FACE_ANG);
    ctx.strokeStyle = 'rgba(52,60,72,0.55)';
    ctx.lineWidth = 1.6;
    for (var i = 0; i < 4; i++) {
      var a = spin + i * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(a) * rx * 0.7, -Math.sin(a) * ry * 0.7);
      ctx.lineTo(Math.cos(a) * rx * 0.7, Math.sin(a) * ry * 0.7);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.2, ry * 0.2, 0, 0, 6.2832);
    ctx.fill();
    ctx.restore();
  }

  /* -- Trade Exchange: two pennants trade places when ownership changes --- */

  function drawKiosk(b) {
    Iso.box(ctx, { x: b.x, y: b.y, z: 0, w: 2.4, d: 1.8, h: 1.5, color: '#d9b6c4', roof: '#b05470', roofH: 0.55 });
    var active = Sim.state.station === 'exchange';
    var k = active ? clamp01(Sim.state.stationT * 1.1) : 0;
    var pole1 = P(b.x - 0.6, b.y + 0.9, 1.5), pole2 = P(b.x + 3.0, b.y + 0.9, 1.5);
    Iso.cylinder(ctx, { x: b.x - 0.6, y: b.y + 0.9, z: 0, r: 0.07, h: 2.6, color: '#8b8474' });
    Iso.cylinder(ctx, { x: b.x + 3.0, y: b.y + 0.9, z: 0, r: 0.07, h: 2.6, color: '#8b8474' });
    drawPennant(pole1.x, pole1.y - 2.6 * Iso.TZ, k, '#b05470', '#4a7a9b');
    drawPennant(pole2.x, pole2.y - 2.6 * Iso.TZ, 1 - k, '#4a7a9b', '#b05470');
  }
  function drawPennant(px, py, k, colorFrom, colorTo) {
    ctx.fillStyle = Iso.mix(colorFrom, colorTo, k);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + 16, py + 5);
    ctx.lineTo(px, py + 10);
    ctx.closePath();
    ctx.fill();
  }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  /* -- Matching Yard: a balance scale, tilted by the real supply/demand gap - */

  function drawScale(b) {
    var s = Sim.state;
    var supply = s.thisLap ? s.thisLap.solarMWh + s.thisLap.windMWh : 0;
    var cons = s.thisLap ? s.thisLap.consMWh : 0.001;
    var tilt = clamp(( (supply - cons) / Math.max(0.4, cons) ) * 0.32, -0.42, 0.42);

    Iso.cylinder(ctx, { x: b.x, y: b.y, z: 0, r: 0.16, h: 2.0, color: '#8b8474' });
    var top = P(b.x, b.y, 2.0);
    ctx.save();
    ctx.translate(top.x, top.y);
    ctx.rotate(tilt);
    ctx.strokeStyle = '#6d675c';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-32, 0);
    ctx.lineTo(32, 0);
    ctx.stroke();
    ctx.fillStyle = Iso.mix(C.solar, C.wind, 0.5);
    ctx.beginPath(); ctx.arc(-32, 8, 7, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#7d8b96';
    ctx.beginPath(); ctx.arc(32, 8, 7, 0, 6.2832); ctx.fill();
    ctx.restore();
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* -- Redemption Hall: the stamp comes down and does not lift again ------ */

  function drawStampHall(b) {
    Iso.box(ctx, { x: b.x, y: b.y, z: 0, w: 3.6, d: 2.6, h: 2.2, color: '#cbb6d3', panels: { cols: 4, seed: 8, color: '#e2d5ea' } });

    /* A small gantry on the roof, the stamp hanging from it — so the press
       reads as built rather than floating when it is at rest. */
    var gx = b.x + 1.8, gy = b.y - 0.9;
    Iso.box(ctx, { x: gx - 1.1, y: gy - 0.15, z: 2.2, w: 0.14, d: 0.3, h: 1.3, color: '#8b8474' });
    Iso.box(ctx, { x: gx + 0.96, y: gy - 0.15, z: 2.2, w: 0.14, d: 0.3, h: 1.3, color: '#8b8474' });
    Iso.box(ctx, { x: gx - 1.1, y: gy - 0.15, z: 3.5, w: 2.2, d: 0.3, h: 0.14, color: '#8b8474' });

    var active = Sim.state.station === 'redeem';
    var k = active ? Math.min(1, Sim.state.stationT * 2.2) : 0;
    var drop = Math.abs(Math.sin(k * Math.PI)) * 0.9;
    var p = P(gx, gy, 3.3 - drop);
    ctx.fillStyle = '#6d675c';
    ctx.fillRect(p.x - 3, p.y - 20, 6, 20);
    ctx.fillStyle = Iso.shade(b.color, 0.85);
    ctx.fillRect(p.x - 13, p.y - 6, 26, 8);
    ctx.strokeStyle = 'rgba(74,69,64,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x - 13, p.y - 6, 26, 8);
  }

  /* -- Bank Silo: one drum per lot actually in Sim.state.bank -------------- */

  function drawSiloLot(o) {
    var p = World.siloLotPos(o.i);
    /* freshness in [0,1]: 1 just deposited, 0 about to expire. Ages dim
       toward a dull grey rather than toward the ground colour, so a lot
       about to expire stays visible instead of vanishing into the pad. */
    var freshness = 1 - o.lot.age / Math.max(1, Sim.state.bankWindowLaps);
    var col = o.lot.region === 'A' ? C.solar : C.wind;
    Iso.cylinder(ctx, {
      x: p.x, y: p.y, z: 0, r: 0.46, h: 0.5 + Math.min(1.6, o.lot.vol * 0.35),
      color: Iso.mix('#726b5c', col, 0.4 + 0.6 * Math.max(0, freshness)), ring: 0.3
    });
  }

  /* -- Residual Depot: a duller plant, smoking whenever the gap is nonzero - */

  function drawResidualStack(b) {
    Iso.box(ctx, { x: b.x, y: b.y, z: 0, w: 3.0, d: 2.4, h: 1.6, color: '#a89b8f', panels: { cols: 4, seed: 11, color: '#c7bcae' } });
    Iso.cylinder(ctx, { x: b.x + 3.6, y: b.y + 1.2, z: 0, r: 0.5, h: 3.6, color: '#9a8f82' });
    var deficit = Sim.state.thisLap && Sim.state.lastMatch ? Sim.state.lastMatch.deficit : 0;
    var busy = Sim.state.station === 'residual' || deficit > 0.05;
    for (var i = 0; i < 4; i++) {
      var ph = (t * 0.3 + i * 0.25) % 1;
      var p = P(b.x + 3.6, b.y + 1.2, 3.6 + ph * 3.2);
      ctx.fillStyle = Iso.rgba('#8a8074', (busy ? 0.42 : 0.18) * (1 - ph));
      ctx.beginPath();
      ctx.arc(p.x - ph * 10, p.y, 5 + ph * 12, 0, 6.2832);
      ctx.fill();
    }
  }

  function drawRooftop(o) {
    var m = 0.5;
    Iso.box(ctx, {
      x: o.x + m, y: o.y + m, z: o.z + o.h, w: Math.max(0.8, o.w - m * 2),
      d: Math.max(0.8, o.d - m * 2), h: 0.4, color: Iso.mix(o.rooftop, '#ffffff', 0.35)
    });
  }

  var KIND = {
    solarPanels: drawSolarPanels, turbine: drawTurbine, stampHouse: drawStampHouse,
    ledgerVault: drawLedgerVault, kiosk: drawKiosk, scale: drawScale,
    stampHall: drawStampHall, residualStack: drawResidualStack
  };

  /* -------------------------------------------------------- small props  */

  function drawLamp(p) {
    Iso.cylinder(ctx, { x: p.x, y: p.y, z: 0, r: 0.13, h: 2.7, color: '#9c968a' });
    Iso.box(ctx, { x: p.x - 0.28, y: p.y - 0.22, z: 2.7, w: 0.56, d: 0.44, h: 0.18, color: '#c8c2b2' });
  }

  function drawTree(p) {
    var n = Iso.hash2(p.x, p.y, p.seed || 1);
    Iso.cylinder(ctx, { x: p.x, y: p.y, z: 0, r: 0.18, h: 0.9 + n * 0.4, color: '#8a7358' });
    var r = 0.85 + n * 0.5;
    ctx.fillStyle = n < 0.5 ? '#5f8a52' : '#6d9068';
    Iso.disc(ctx, p.x, p.y, 1.5 + n * 0.8, r);
    ctx.fillStyle = Iso.rgba('#ffffff', 0.16);
    Iso.disc(ctx, p.x - r * 0.25, p.y - r * 0.25, 1.62 + n * 0.8, r * 0.6);
  }

  /* --------------------------------------------------------------- the van
     What travels the road is the certificate itself. The flank bars are the
     real solar/wind split of this interval's issued volume; the crates are a
     real count of megawatt-hours aboard; the overhead readout is the real
     match result once the Matching Yard has computed one. */

  function drawVan(v) {
    var s = Sim.state;
    var hx = v.dx, hy = v.dy;
    var z = v.z || 0;
    var lap = s.thisLap || { solarMWh: 0, windMWh: 0, consMWh: 0.001 };

    ctx.fillStyle = 'rgba(80,76,66,0.22)';
    Iso.disc(ctx, v.x, v.y, z + 0.01, 1.05);

    Iso.orientedBox(ctx, { x: v.x, y: v.y, z: z + 0.16, hx: hx, hy: hy, len: 2.5, wid: 1.25, h: 0.34, color: '#5c6a72' });
    Iso.orientedBox(ctx, { x: v.x - hx * 0.35, y: v.y - hy * 0.35, z: z + 0.5, hx: hx, hy: hy, len: 1.7, wid: 1.2, h: 1.0, color: '#eae6da' });
    Iso.orientedBox(ctx, { x: v.x + hx * 0.85, y: v.y + hy * 0.85, z: z + 0.5, hx: hx, hy: hy, len: 0.85, wid: 1.1, h: 0.76, color: '#8a5a3c' });

    /* Flank: the real solar/wind split of this interval's issued volume. */
    var total = Math.max(0.001, lap.solarMWh + lap.windMWh);
    var solarFrac = lap.solarMWh / total;
    var px = -hy, py = hx;
    var side = (px + py) > 0 ? 1 : -1;
    var gx = v.x - hx * 0.35 + px * side * 0.63;
    var gy = v.y - hy * 0.35 + py * side * 0.63;
    var GLEN = 1.5;
    Iso.orientedBox(ctx, { x: gx, y: gy, z: z + 0.72, hx: hx, hy: hy, len: GLEN, wid: 0.03, h: 0.42, color: '#6d675c', edge: false });
    if (solarFrac > 0) {
      Iso.orientedBox(ctx, {
        x: gx - hx * (GLEN * (1 - solarFrac) / 2), y: gy - hy * (GLEN * (1 - solarFrac) / 2),
        z: z + 0.74, hx: hx, hy: hy, len: Math.max(0.05, GLEN * solarFrac - 0.03), wid: 0.05, h: 0.34,
        color: C.solar, edge: false
      });
    }
    if (solarFrac < 1) {
      var windFrac = 1 - solarFrac;
      Iso.orientedBox(ctx, {
        x: gx + hx * (GLEN * solarFrac / 2), y: gy + hy * (GLEN * solarFrac / 2),
        z: z + 0.74, hx: hx, hy: hy, len: Math.max(0.05, GLEN * windFrac - 0.03), wid: 0.05, h: 0.34,
        color: C.wind, edge: false
      });
    }

    /* Cargo: one crate per 0.5 MWh actually issued this interval. */
    var crates = Math.max(1, Math.min(8, Math.round(total / 0.5)));
    for (var i = 0; i < crates; i++) {
      var row = i % 2, col = (i / 2) | 0;
      var isWind = i / crates >= solarFrac;
      Iso.orientedBox(ctx, {
        x: v.x - hx * (0.9 - col * 0.42) + px * (row ? 0.28 : -0.28),
        y: v.y - hy * (0.9 - col * 0.42) + py * (row ? 0.28 : -0.28),
        z: z + 1.5, hx: hx, hy: hy, len: 0.38, wid: 0.4, h: 0.34,
        color: isWind ? C.wind : C.solar
      });
    }

    ctx.fillStyle = '#3f3a34';
    [[0.8, 0.5], [0.8, -0.5], [-0.8, 0.5], [-0.8, -0.5]].forEach(function (o) {
      Iso.disc(ctx, v.x + hx * o[0] + px * o[1], v.y + hy * o[0] + py * o[1], z + 0.14, 0.22);
    });
  }

  /* -------------------------------------------------------------- labels  */

  function drawLabels() {
    ctx.setTransform(cam.dpr, 0, 0, cam.dpr, 0, 0);
    ctx.textBaseline = 'middle';

    labels.sort(function (a, b) { return (b.pri || 0) - (a.pri || 0); });

    var placed = [];
    var i;
    for (i = 0; i < labels.length; i++) {
      var L = labels[i];
      var p = P(L.x, L.y, L.z);
      L.ax = p.x * cam.scale + cam.ox;
      L.ay = p.y * cam.scale + cam.oy;

      L.px = (L.size || 12) * Math.min(1.15, Math.max(0.92, cam.scale));
      ctx.font = (L.bold ? '600 ' : '') + L.px + 'px ' + fontOf(L);
      var wpx = ctx.measureText(L.text).width;
      var subw = L.sub ? ctx.measureText(L.sub).width * 0.85 : 0;
      L.boxW = Math.max(wpx, subw) + 16;
      L.boxH = L.sub ? L.px * 2.4 : L.px * 1.75;

      L.sy = L.lift ? L.ay - L.lift - L.boxH / 2 : L.ay;

      for (var tries = 0; tries < 10 && overlaps(L, placed); tries++) {
        L.sy -= L.boxH * 0.92;
      }
      placed.push(L);
    }

    for (i = 0; i < labels.length; i++) drawPlate(labels[i]);
  }

  function fontOf(L) {
    return L.mono
      ? 'ui-monospace, Menlo, Consolas, monospace'
      : '"Iowan Old Style", Palatino, "Palatino Linotype", Georgia, serif';
  }

  function overlaps(L, placed) {
    for (var i = 0; i < placed.length; i++) {
      var o = placed[i];
      if (Math.abs(L.ax - o.ax) < (L.boxW + o.boxW) / 2 + 2 &&
          Math.abs(L.sy - o.sy) < (L.boxH + o.boxH) / 2 + 2) return true;
    }
    return false;
  }

  function drawPlate(L) {
    var ax = L.ax, ay = L.ay, sy = L.sy, size = L.px;
    var boxW = L.boxW, boxH = L.boxH;
    ctx.textAlign = 'center';
    ctx.font = (L.bold ? '600 ' : '') + size + 'px ' + fontOf(L);

    if (L.lift) {
      ctx.strokeStyle = Iso.rgba(L.tint || '#6e6250', 0.6);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ax, sy + boxH / 2);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.fillStyle = Iso.rgba(L.tint || '#6e6250', 0.85);
      ctx.beginPath();
      ctx.arc(ax, ay, 2.4, 0, 6.2832);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(96,84,66,0.26)';
    roundRect(ax - boxW / 2 + 1, sy - boxH / 2 + 2.5, boxW, boxH, 5);
    ctx.fill();

    ctx.fillStyle = L.tint ? Iso.mix('#fffdf7', L.tint, 0.14) : '#fffdf7';
    roundRect(ax - boxW / 2, sy - boxH / 2, boxW, boxH, 5);
    ctx.fill();
    ctx.strokeStyle = Iso.rgba(L.tint || '#6e6250', 0.85);
    ctx.lineWidth = L.bold ? 1.7 : 1.2;
    roundRect(ax - boxW / 2, sy - boxH / 2, boxW, boxH, 5);
    ctx.stroke();

    ctx.fillStyle = L.color || '#3a352e';
    ctx.fillText(L.text, ax, sy + (L.sub ? -size * 0.42 : 0));
    if (L.sub) {
      ctx.font = (size * 0.85) + 'px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillStyle = 'rgba(88,80,68,0.75)';
      ctx.fillText(L.sub, ax, sy + size * 0.62);
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ---------------------------------------------------------------- draw  */

  function key(o) { return o.x + o.y + ((o.w || 0) + (o.d || 0)) * 0.5; }

  /* The label under each district, refreshed every frame from Sim.state —
     never a stored copy, so the plate and the panel can never disagree. */
  function districtSub(d, s) {
    var lap = s.thisLap;
    if (d.id === 'meter' && lap) return GC.fmtMWh(lap.solarMWh) + ' + ' + GC.fmtMWh(lap.windMWh);
    if (d.id === 'issuance' || d.id === 'ledger') return GC.fmtMWh(s.cumIssuedSolar + s.cumIssuedWind) + ' issued';
    if (d.id === 'exchange') return s.traded ? 'ownership transferred' : 'no trade this run';
    if (d.id === 'match' && s.lastMatch) return GC.fmtMWh(s.lastMatch.matchedTotal) + ' / ' + GC.fmtMWh(lap.consMWh);
    if (d.id === 'redeem') return GC.fmtPct(s.lastGranularScore) + ' granular';
    if (d.id === 'bank') return s.bank.length + ' lot' + (s.bank.length === 1 ? '' : 's') + ' banked';
    if (d.id === 'residual') return GC.fmtMWh(s.cumResidual) + ' to date';
    return null;
  }

  function draw(canvas, camera, time, activeDistrict, hoverDistrict) {
    ctx = canvas.getContext('2d');
    cam = camera;
    t = time;
    labels.length = 0;

    var w = canvas.width / cam.dpr, h = canvas.height / cam.dpr;
    ctx.setTransform(cam.dpr, 0, 0, cam.dpr, 0, 0);
    drawSky(w, h);

    ctx.setTransform(cam.scale * cam.dpr, 0, 0, cam.scale * cam.dpr,
                     cam.ox * cam.dpr, cam.oy * cam.dpr);

    drawGround();
    drawZones(activeDistrict);
    drawBankPad();
    drawRoads();

    var items = [];
    var i, s = Sim.state;

    for (i = 0; i < World.buildings.length; i++) {
      var b = World.buildings[i];
      if (b.kind && KIND[b.kind]) items.push({ k: b.x + b.y, f: KIND[b.kind], a: b });
      else items.push({ k: key(b), f: null, a: b });
    }
    for (i = 0; i < World.props.length; i++) {
      var pr = World.props[i];
      items.push({ k: pr.x + pr.y, f: pr.kind === 'tree' ? drawTree : drawLamp, a: pr });
    }
    for (i = 0; i < s.bank.length; i++) {
      var lp = World.siloLotPos(i);
      items.push({ k: lp.x + lp.y, f: drawSiloLot, a: { i: i, lot: s.bank[i] } });
    }
    var v = Sim.vanPosition();
    items.push({ k: v.x + v.y + 0.2, f: drawVan, a: v });

    items.sort(function (p, q) { return p.k - q.k; });
    for (i = 0; i < items.length; i++) {
      if (items[i].f) { items[i].f(items[i].a); continue; }
      var o = items[i].a;
      Iso.box(ctx, o);
      if (o.roof) {
        Iso.gableRoof(ctx, {
          x: o.x - 0.08, y: o.y - 0.08, z: o.z + o.h,
          w: o.w + 0.16, d: o.d + 0.16, h: o.roofH || 0.45, color: o.roof
        });
      } else if (o.rooftop) {
        drawRooftop(o);
      }
    }

    if (showLabels) {
      var declutter = cam.scale < 0.34;
      for (i = 0; i < World.districts.length; i++) {
        var d = World.districts[i];
        var isActive = d.id === activeDistrict || d.id === hoverDistrict;
        if (declutter && !isActive) continue;
        var sub = isActive ? d.tag : null;
        var live = districtSub(d, s);
        if (live != null) sub = live;
        labels.push({
          x: d.x, y: d.y, z: 0, lift: isActive ? 34 : 26,
          text: d.name, sub: sub,
          color: isActive ? d.color : '#3d3831',
          tint: d.color,
          size: isActive ? 16.5 : 14, bold: isActive,
          pri: isActive ? 2 : 1
        });
      }
    }

    if (s.running) {
      var lap = s.thisLap;
      var readout = s.lastMatch
        ? GC.fmtMWh(s.lastMatch.matchedTotal) + ' matched'
        : (lap ? GC.fmtMWh(lap.solarMWh + lap.windMWh) + ' issued' : '—');
      labels.push({
        x: v.x, y: v.y, z: (v.z || 0) + 2.4, lift: 8,
        text: s.intervalLabel || '',
        sub: readout,
        color: '#3d3831', tint: '#8a8272', size: 14, bold: true, mono: true,
        pri: 3
      });
    }

    drawLabels();
  }

  global.Renderer = {
    draw: draw,
    setLabels: function (v) { showLabels = v; }
  };
})(window);
