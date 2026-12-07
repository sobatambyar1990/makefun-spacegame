// The Vela Drift — Starfall Salvage: configuration and tuning.
// One job: every number, place and line the rest of the game reads.

(function () {
  'use strict';

  // Stage the browser shows, and the flyable map inside it (the right-hand
  // panel is a DOM overlay, so the ship flies in the 952px-wide map area).
  var VIEW_W = 1280;
  var VIEW_H = 800;
  var MAP_W = 952;
  var MAP_H = 800;

  var GOAL_LUMINA = 60;

  // Survey sites: name, kind, position, Lumina paid on a completed scan.
  // The five survey sites pay 14 + 10 + 16 + 12 + 8 = 60 exactly.
  var SITES = [
    { id: 'port', name: 'Port Vela', kind: 'station', x: 100, y: 400, lumina: 0,
      blurb: 'Home station. Dock here to refuel — free, always.' },
    { id: 'emberis', name: 'Emberis', kind: 'lava', x: 470, y: 130, lumina: 14,
      blurb: 'A lava planet, still cooling. Its glow is worth 14 Lumina.' },
    { id: 'lunara', name: 'Lunara', kind: 'moon', x: 850, y: 120, lumina: 10,
      blurb: 'A tide-locked moon. One side always burns, one always freezes.' },
    { id: 'choir', name: 'The Hollow Choir', kind: 'derelict', x: 860, y: 610, lumina: 16,
      blurb: 'A derelict choir-ship, singing to no one. Richest salvage: 16.' },
    { id: 'reef', name: 'Glimmer Reef', kind: 'crystal', x: 450, y: 620, lumina: 12,
      blurb: 'A crystal field that hums when the light hits it. 12 Lumina.' },
    { id: 'sable', name: 'Sable Frost', kind: 'ice', x: 170, y: 150, lumina: 8,
      blurb: 'An ice world. Thin salvage (8), but its fuel cells are full.' }
  ];

  // Vela Prime, the system's star. Its flares are the map's second clock.
  var STAR = { x: 620, y: 400, radius: 26, flareRadius: 250 };

  var TUNING = {
    thrustAccel: 170,      // px/s^2 while a thrust key is held
    maxSpeed: 150,         // px/s
    drag: 0.45,            // velocity retained per second is (1 - drag*dt)
    turnRate: 0,           // the ship steers by thrust direction, not turning
    fuelMax: 100,
    fuelBurn: 1.7,         // fuel per second of thrust
    fuelSalvage: 6,        // fuel recovered from each completed scan
    fuelSableBonus: 22,    // extra fuel cells found on Sable Frost
    fuelLowWarn: 20,       // below this, the HUD flashes and ORIN warns
    hullMax: 100,
    rockDamage: 12,        // hull lost per asteroid hit
    rockInvuln: 1.2,       // seconds of grace after a hit
    flareCycle: 26,        // seconds between flare starts
    flareDuration: 6,      // seconds a flare burns
    flareBurn: 8,          // hull per second inside a live flare
    scanRange: 70,         // px: close enough to start a scan
    scanAbortRange: 95,    // px: drifting past this aborts the scan
    scanSeconds: 1.6,      // seconds a scan takes
    dockRange: 70,         // px: close enough to dock at Port Vela
    rockCount: 26,
    autopilotSpeed: 120    // px/s the autopilot cruises at
  };

  // What ORIN, the ship AI, says. Lines play in order per situation.
  var ORIN_LINES = {
    intro: [
      'ORIN: Good morning, Captain. The Vela Drift is ours to chart.',
      'ORIN: Five sites, 60 Lumina, then dock at Port Vela. Fuel and hull are the clocks — mind them both.'
    ],
    siteFound: {
      emberis: 'ORIN: Emberis charted. 14 Lumina. Its lava is still warm enough to read by.',
      lunara: 'ORIN: Lunara charted. 10 Lumina. Half fire, half ice — like most good decisions.',
      choir: 'ORIN: The Hollow Choir charted. 16 Lumina. It stopped singing when we arrived. Polite of it.',
      reef: 'ORIN: Glimmer Reef charted. 12 Lumina. The crystals are humming in key. I checked.',
      sable: 'ORIN: Sable Frost charted. 8 Lumina — and full fuel cells. The ice keeps its promises.'
    },
    allScanned: 'ORIN: That is all five. 60 Lumina in the hold. Bring us home to Port Vela, Captain.',
    dockRefuel: 'ORIN: Docked at Port Vela. Tanks full, on the house. The Drift is still out there.',
    lowFuel: 'ORIN: Captain — fuel under 20. Sable Frost has cells, Port Vela has a pump. Choose one soon.',
    flareWarn: 'ORIN: Solar flare building on Vela Prime. Clear the burn zone or brace for it.',
    flareHit: 'ORIN: Flare is on us. Hull is cooking — get clear!',
    rockHit: 'ORIN: Asteroid strike. Hull down. The Shatter Belt does not forgive twice.',
    scanAbort: 'ORIN: Scan aborted — we drifted out of range. Hold still next time.',
    win: 'ORIN: Docked with 60 Lumina. The Meridian route is charted, the Drift is mapped. Well flown, Captain.',
    adrift: 'ORIN: Fuel gone. We are adrift in the dark, Captain... and the dark is patient.',
    wrecked: 'ORIN: Hull failure... Kestrel is coming apart. It was a good run, Captain.',
    paused: 'ORIN: Holding position. Take your time, Captain — the Drift will wait.'
  };

  // Deterministic RNG (mulberry32) so screenshots and tests repeat exactly.
  function seededRandom(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Site lookup by id, shared by world, render and input.
  function siteById(id) {
    for (var i = 0; i < SITES.length; i++) {
      if (SITES[i].id === id) return SITES[i];
    }
    return null;
  }

  globalThis.VelaConfig = {
    VIEW_W: VIEW_W, VIEW_H: VIEW_H, MAP_W: MAP_W, MAP_H: MAP_H,
    GOAL_LUMINA: GOAL_LUMINA, SITES: SITES, STAR: STAR, TUNING: TUNING,
    ORIN_LINES: ORIN_LINES, seededRandom: seededRandom, siteById: siteById
  };
})();
