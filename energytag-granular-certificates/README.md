# GranuleWorks

An isometric town that runs the **EnergyTag Granular Certificate (GC) Standard**
in real time. One circuit of the road is one settlement interval: a solar array
and a wind farm meter their own output at Meter Row, the Issuance Office mints a
certificate for each device's reading, the Ledger Vault records it, it
optionally changes hands at the Trade Exchange, the Matching Yard compares it
against a buyer's metered consumption for that same interval (and, with
locational matching on, that same grid node), Redemption Hall retires whatever
matched, and whatever is left over either banks at the Silo or falls back to
the grid at the Residual Depot. Then the road closes the loop and the next
interval begins.

Eight settlement intervals run in a row, sampling one simulated day at
three-hour steps. By the end you can compare two numbers that a real
certificate scheme has to keep honestly separate: the **naive annual-style
score** (did total generation cover total consumption?) and the **granular
score** (did a certificate from the *same interval* actually cover it?). The
gap between them is the entire reason granular certificates exist.

Pure static site. No build step, no dependencies, no network calls.

> **Built from the `isometric-explainer` skill**, using its reference example
> (`PacketPost`) as a template. `js/iso.js`, `js/sim.js` and `js/main.js` are
> the skill's engine, copied nearly unchanged; `js/model.js`, `js/world.js`,
> the landmark functions in `js/render.js` and the panels in `js/ui.js` are
> specific to this subject.

## Run it

Open `index.html` in a browser. That's it.

If you'd rather serve it:

```
python -m http.server 8000
# → http://localhost:8000
```

## Controls

| | |
|---|---|
| **Space** | play / pause (holds a reading stop indefinitely) |
| **S** | advance exactly one station |
| **R** | reset and replay the slow tour |
| **F** | toggle camera follow |
| **L** | toggle labels |
| drag | pan · scroll: zoom · double-click: fit the whole town |
| **+ − ⤢** | zoom controls on the left edge; **⤢** shows the whole town |
| click a station | pin its write-up (click empty ground to resume) |

The view starts zoomed in on the van and follows it. Zooming out to the whole
town is deliberate: the **⤢** button, a double-click, or the scroll wheel.
Turning off **Follow** lets you pan around independently.

The sliders change **speed** (0.4×–8×), **solar capacity** (0–12 MW), **wind
capacity** (0–10 MW), **buyer load** (1–8 MW), **bank window** (1–6 laps) and
**grid EF** (150–800 gCO₂/kWh). The **Locational matching** and **Traded via
exchange** toggles change the route the van takes and which certificates are
eligible to match. Everything feeds the real model, so the coverage bars and
the running score move because the arithmetic moved.

## Pacing

The first time the van reaches a station it stops for 9–26 seconds, scaled to
the length of that station's write-up, and a progress bar under the panel text
shows how much of the stop is left. Because the Bank Silo and Residual Depot
are alternatives — only one is visited per interval, depending on whether that
interval ran a surplus or a shortfall — the guided tour can take two or three
laps to reach every station at least once. Once it has, the town switches to a
watchable pace instead of a readable one. The HUD always says which mode you
are in. The Speed slider scales everything, reading stops included; **Reset**
(⟲) replays the slow tour, while **Run** keeps what you have already read.

## The stations

| Station | Step |
|---|---|
| Meter Row | solar and wind meters read this interval's real generation |
| Issuance Office | one certificate minted per device, per interval |
| Ledger Vault | the certificate is recorded, with an identity that can be spent once |
| Trade Exchange | ownership optionally changes hands (only when Traded via exchange is on) |
| Matching Yard | supply (fresh + banked) is compared against this interval's consumption |
| Redemption Hall | the matched volume is cancelled, permanently |
| Bank Silo | leftover supply is deposited, oldest lot drawn down first (taken when this interval ran a surplus) |
| Residual Depot | whatever neither supply nor the bank could cover falls to the grid mix (taken when this interval ran a shortfall) |

## How much of it is real

**Genuinely computed, live, in the browser:** generation and consumption for
every interval, from real trigonometric curves driven by the capacity sliders;
certificate issuance; the full matching algorithm, including the locational
filter that can make a certificate ineligible even though it exists; FIFO
banking with a real age-based expiry; the running granular score (cumulative
matched MWh over cumulative consumed MWh); and the naive annual-style score
it's compared against (cumulative generated MWh over cumulative consumed MWh,
capped at 100%). Nothing interpolates between pre-baked results — drag a
slider and every interval not yet settled recomputes from scratch. It lives in
`js/model.js`, well under 200 lines, and is worth reading on its own.

**Scaled down:** two generating devices and one buyer, not thousands of meters
and accounts; one settlement interval sampled every three simulated hours
instead of every real 30 minutes, so a full day fits in eight laps instead of
forty-eight; small MW capacities so the numbers stay legible; a certificate
shelf life of a handful of laps standing in for a real scheme's month-scale
validity window.

**Assumed:** the shapes of the solar, wind and demand curves (illustrative,
not measured data — `solarShape`, `windShape`, `loadShape` in `js/model.js`);
each technology's emissions factor (indicative lifecycle figures: 30 gCO₂/kWh
solar, 11 gCO₂/kWh wind); the grid's residual emissions factor (a
representative constant, adjustable by the Grid EF slider).

**Scenery:** the buildings, the trees, the spinning turbine blades, and the
stamp that comes down in Redemption Hall. They are there so the mechanism has
somewhere to happen. Treat the town as an illustration and the numbers in the
panel as the lesson.

## Layout

```
index.html          markup, controls, the About modal with the fidelity ledger
css/styles.css       light, print-like UI
js/iso.js            isometric projection, solid primitives, route helpers
js/model.js          the settlement model: generation, matching, banking, expiry
js/world.js          routes, stations, districts, buildings, props
js/sim.js            the state machine that walks one interval through the town, lap after lap
js/render.js         canvas 2D painter's-algorithm renderer
js/ui.js             panels, narration, controls
js/main.js           camera, input, frame loop
```

`World.routes` holds the polylines the van drives and `World.stations` maps
distances along them to station ids. `Sim` fires a station handler when the
van arrives, which is where the model is charged for that step. The van's
flank bars are the real solar/wind split of this interval's issued volume; the
crates in its bed are a real count of the megawatt-hours aboard.

Two branches live in this town, both resolved in `Sim.advanceRoute()`:

1. **Trade Exchange** — a spur taken only when `state.traded` is on. The
   certificate's attributes are untouched; only the owning account changes.
2. **Bank Silo vs Residual Depot** — after Redemption Hall, the van turns
   toward whichever side of the interval's balance is the more instructive one
   to walk past: the Residual Depot if this interval ran a shortfall, the Bank
   Silo if it ran a surplus. (A locational mismatch can make *both* true in the
   same lap — wind depositing to the silo while the buyer still runs short —
   in which case the van visits the depot and the deposit still lands, silently,
   in the silo behind it.)

One layout rule is worth knowing before moving anything: in this projection a
building standing at `(mx, my)` hides the road point at `(mx, by)` when half
its footprint, `(w + d) / 2`, exceeds its setback `my - by`. That is why the
landmark halls stand well back from the road. The Bank Silo's pad is drawn as
a flat ground decal rather than a `put()` building for a related reason: a
thin box's sort key would otherwise place it after (and covering) the drums
standing on top of it.

## Verifying a change

```
# One file at a time: `node --check js/*.js` only checks the first one.
for f in js/*.js; do node --check "$f" || echo "FAIL $f"; done

# Then serve it and run the skill's smoke test against the URL.
python -m http.server 8000 &
node path/to/isometric-explainer/scripts/smoke.mjs http://localhost:8000/
```

The smoke test fails on any console error, steps the van through every
station, and writes a screenshot. Look at the screenshot: occlusion and label
collisions do not raise errors. It needs Playwright
(`npm i -D playwright && npx playwright install chromium`); without it, just
open `index.html` and watch a full run.
