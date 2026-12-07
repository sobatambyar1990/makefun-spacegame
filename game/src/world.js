// The Vela Drift — Starfall Salvage: the world.
// One job: the simulation — ship physics, asteroids, flares, scanning,
// docking, autopilot and win/lose. No DOM here, so Node can play-test it.

(function () {
  'use strict';

  var C = globalThis.VelaConfig;
  var TUNING = C.TUNING;

  // A sound sink that does nothing; the browser passes the real SoundBank.
  var silentSounds = {
    click: function () {}, pickup: function () {}, scan: function () {},
    scanDone: function () {}, dock: function () {}, bump: function () {},
    alarm: function () {}, win: function () {}, lose: function () {},
    thrust: function () {}
  };

  function dist(ax, ay, bx, by) {
    var dx = ax - bx;
    var dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function makeRocks(seed) {
    var rand = C.seededRandom(seed);
    var rocks = [];
    for (var i = 0; i < TUNING.rockCount; i++) {
      // Most rocks ride the Shatter Belt, a diagonal band across the map;
      // a few drift free so no route is ever quite safe.
      var inBelt = rand() < 0.7;
      var x, y;
      if (inBelt) {
        var t = rand();
        x = 280 + t * 380 + (rand() - 0.5) * 90;
        y = t * 800 + (rand() - 0.5) * 90;
      } else {
        x = 40 + rand() * (C.MAP_W - 80);
        y = 40 + rand() * (C.MAP_H - 80);
      }
      rocks.push({
        x: x, y: y,
        vx: (rand() - 0.5) * 12, vy: (rand() - 0.5) * 12,
        r: 8 + rand() * 12,
        rot: rand() * Math.PI * 2, vr: (rand() - 0.5) * 0.6,
        seed: rand() * 100
      });
    }
    return rocks;
  }

  function createWorld(seed, sounds) {
    var state = {
      seed: seed,
      time: 0,
      ship: { x: 150, y: 400, vx: 12, vy: 0, angle: 0 },
      fuel: TUNING.fuelMax,
      hull: TUNING.hullMax,
      lumina: 0,
      scanned: {},
      sitesCharted: 0,
      log: new globalThis.VelaLogbook.Logbook(),
      scan: null,           // { siteId, t } while a scan is running
      autopilot: null,      // { siteId } while the ship flies itself
      invuln: 0,
      hitFlash: 0,
      paused: false,
      over: null,           // 'won' | 'adrift' | 'wrecked'
      dialogueQueue: [],
      dialogue: '',
      warnedLowFuel: false,
      warnedFlare: false,
      flareWarnedCycle: -1,
      sounds: sounds || silentSounds,
      rocks: makeRocks(seed)
    };
    state.log.add('Departed Port Vela — survey of the Vela Drift begins.');
    say(state, C.ORIN_LINES.intro[0]);
    say(state, C.ORIN_LINES.intro[1]);
    return state;
  }

  function say(state, line) {
    if (!line) return;
    if (state.dialogue === line) return;
    if (state.dialogueQueue.indexOf(line) !== -1) return;
    state.dialogueQueue.push(line);
  }

  // Advance the dialogue queue: the current line is what the screen shows.
  function nextDialogue(state) {
    if (state.dialogueQueue.length > 0) {
      state.dialogue = state.dialogueQueue.shift();
      return state.dialogue;
    }
    return state.dialogue;
  }

  function flareCycleTime(state) {
    return state.time % TUNING.flareCycle;
  }

  function flareActive(state) {
    return flareCycleTime(state) >= TUNING.flareCycle - TUNING.flareDuration;
  }

  function flareWarning(state) {
    var t = flareCycleTime(state);
    return t >= TUNING.flareCycle - TUNING.flareDuration - 3 &&
      t < TUNING.flareCycle - TUNING.flareDuration;
  }

  function nearestSite(state, range) {
    var best = null;
    var bestD = range;
    for (var i = 0; i < C.SITES.length; i++) {
      var s = C.SITES[i];
      var d = dist(state.ship.x, state.ship.y, s.x, s.y);
      if (d <= bestD) { best = s; bestD = d; }
    }
    return best;
  }

  function startScan(state, site) {
    if (state.over || state.paused || state.scan) return false;
    if (!site || site.id === 'port') return false;
    if (state.scanned[site.id]) return false;
    if (dist(state.ship.x, state.ship.y, site.x, site.y) > TUNING.scanRange) return false;
    state.scan = { siteId: site.id, t: 0 };
    state.sounds.scan();
    return true;
  }

  function completeScan(state) {
    var site = C.siteById(state.scan.siteId);
    state.scan = null;
    state.scanned[site.id] = true;
    state.sitesCharted++;
    state.lumina += site.lumina;
    var fuelGain = TUNING.fuelSalvage + (site.id === 'sable' ? TUNING.fuelSableBonus : 0);
    state.fuel = Math.min(TUNING.fuelMax, state.fuel + fuelGain);
    state.log.add(site.name + ' charted — +' + site.lumina + ' Lumina, fuel cells salvaged.');
    say(state, C.ORIN_LINES.siteFound[site.id]);
    state.sounds.scanDone();
    state.sounds.pickup();
    if (state.sitesCharted >= 5) {
      say(state, C.ORIN_LINES.allScanned);
    }
  }

  function tryDock(state) {
    if (state.over || state.paused) return false;
    var port = C.siteById('port');
    if (dist(state.ship.x, state.ship.y, port.x, port.y) > TUNING.dockRange) return false;
    if (state.lumina >= C.GOAL_LUMINA) {
      state.over = 'won';
      state.log.add('Docked at Port Vela with 60 Lumina — survey complete.');
      say(state, C.ORIN_LINES.win);
      state.sounds.win();
      state.sounds.dock();
      return true;
    }
    state.fuel = TUNING.fuelMax;
    state.log.add('Docked at Port Vela — tanks refilled, free of charge.');
    say(state, C.ORIN_LINES.dockRefuel);
    state.sounds.dock();
    return true;
  }

  // The E key (or autopilot arrival): scan a site, or dock at Port Vela.
  function interact(state) {
    if (state.over || state.paused) return;
    var site = nearestSite(state, Math.max(TUNING.scanRange, TUNING.dockRange));
    if (!site) return;
    if (site.id === 'port') tryDock(state);
    else startScan(state, site);
  }

  function updateWorld(state, dt, input) {
    if (state.paused || state.over) {
      state.sounds.thrust(false);
      return;
    }
    if (dt > 0.05) dt = 0.05; // a hitching frame never jumps the sim
    state.time += dt;
    var ship = state.ship;
    var thrusting = false;

    // Autopilot steers toward its site; a thrust key cancels it.
    if (input && (input.up || input.down || input.left || input.right)) {
      state.autopilot = null;
    }
    if (state.autopilot) {
      var target = C.siteById(state.autopilot.siteId);
      if (target) {
        var dx = target.x - ship.x;
        var dy = target.y - ship.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        var arriveAt = target.id === 'port' ? TUNING.dockRange : TUNING.scanRange;
        if (d <= arriveAt) {
          state.autopilot = null;
          interact(state);
        } else {
          var sp = Math.min(TUNING.autopilotSpeed, d * 1.5);
          ship.vx += ((dx / d) * sp - ship.vx) * Math.min(1, 3 * dt);
          ship.vy += ((dy / d) * sp - ship.vy) * Math.min(1, 3 * dt);
          ship.angle = Math.atan2(dy, dx);
          thrusting = true;
          // The autopilot burns fuel too, at half the manual rate — flying
          // itself is convenient, never free.
          if (state.fuel > 0) {
            state.fuel = Math.max(0, state.fuel - TUNING.fuelBurn * 0.5 * dt);
          }
        }
      } else {
        state.autopilot = null;
      }
    } else if (input) {
      var tx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      var ty = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      if (tx !== 0 || ty !== 0) {
        var len = Math.sqrt(tx * tx + ty * ty);
        if (state.fuel > 0) {
          ship.vx += (tx / len) * TUNING.thrustAccel * dt;
          ship.vy += (ty / len) * TUNING.thrustAccel * dt;
          ship.angle = Math.atan2(ty, tx);
          state.fuel = Math.max(0, state.fuel - TUNING.fuelBurn * dt);
        }
        thrusting = true;
      }
    }

    // Drag, speed cap, integrate, and bounce softly off the map edges.
    var damp = Math.exp(-TUNING.drag * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    var speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (speed > TUNING.maxSpeed) {
      ship.vx = (ship.vx / speed) * TUNING.maxSpeed;
      ship.vy = (ship.vy / speed) * TUNING.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < 16) { ship.x = 16; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > C.MAP_W - 16) { ship.x = C.MAP_W - 16; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < 16) { ship.y = 16; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > C.MAP_H - 16) { ship.y = C.MAP_H - 16; ship.vy = -Math.abs(ship.vy) * 0.4; }
    state.sounds.thrust(thrusting && state.fuel > 0);

    // Low-fuel warning, once per dip below the line.
    if (state.fuel <= TUNING.fuelLowWarn && !state.warnedLowFuel) {
      state.warnedLowFuel = true;
      say(state, C.ORIN_LINES.lowFuel);
      state.sounds.alarm();
    } else if (state.fuel > TUNING.fuelLowWarn + 10) {
      state.warnedLowFuel = false;
    }

    // Asteroids drift, wrap, and hurt.
    if (state.invuln > 0) state.invuln -= dt;
    if (state.hitFlash > 0) state.hitFlash -= dt;
    for (var i = 0; i < state.rocks.length; i++) {
      var rock = state.rocks[i];
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.vr * dt;
      if (rock.x < -30) rock.x = C.MAP_W + 30;
      if (rock.x > C.MAP_W + 30) rock.x = -30;
      if (rock.y < -30) rock.y = C.MAP_H + 30;
      if (rock.y > C.MAP_H + 30) rock.y = -30;
      if (state.invuln <= 0 && dist(ship.x, ship.y, rock.x, rock.y) < rock.r + 10) {
        state.hull = Math.max(0, state.hull - TUNING.rockDamage);
        state.invuln = TUNING.rockInvuln;
        state.hitFlash = 0.35;
        state.log.add('Asteroid strike in the Shatter Belt — hull -' + TUNING.rockDamage + '.');
        say(state, C.ORIN_LINES.rockHit);
        state.sounds.bump();
      }
    }

    // Vela Prime flares: three seconds of warning, then six of burn.
    var cycle = Math.floor(state.time / TUNING.flareCycle);
    if (flareWarning(state) && state.flareWarnedCycle !== cycle) {
      state.flareWarnedCycle = cycle;
      say(state, C.ORIN_LINES.flareWarn);
    }
    if (flareActive(state)) {
      if (dist(ship.x, ship.y, C.STAR.x, C.STAR.y) < C.STAR.flareRadius) {
        state.hull = Math.max(0, state.hull - TUNING.flareBurn * dt);
        if (!state._flareShouted) {
          state._flareShouted = true;
          say(state, C.ORIN_LINES.flareHit);
        }
      }
    } else {
      state._flareShouted = false;
    }

    // A scan in progress: hold still, or it aborts.
    if (state.scan) {
      var site = C.siteById(state.scan.siteId);
      if (dist(ship.x, ship.y, site.x, site.y) > TUNING.scanAbortRange) {
        state.scan = null;
        say(state, C.ORIN_LINES.scanAbort);
      } else {
        state.scan.t += dt;
        if (state.scan.t >= TUNING.scanSeconds) completeScan(state);
      }
    }

    // The two ways to lose: hull gone, or tanks dry.
    if (state.hull <= 0) {
      state.over = 'wrecked';
      state.log.add('Hull failure — the Kestrel is coming apart.');
      say(state, C.ORIN_LINES.wrecked);
      state.sounds.lose();
      state.sounds.thrust(false);
    } else if (state.fuel <= 0) {
      state.over = 'adrift';
      state.log.add('Fuel exhausted — the Kestrel is adrift.');
      say(state, C.ORIN_LINES.adrift);
      state.sounds.lose();
      state.sounds.thrust(false);
    }
  }

  globalThis.VelaWorld = {
    createWorld: createWorld,
    updateWorld: updateWorld,
    startScan: startScan,
    tryDock: tryDock,
    interact: interact,
    say: say,
    nextDialogue: nextDialogue,
    nearestSite: nearestSite,
    flareActive: flareActive,
    flareWarning: flareWarning,
    dist: dist
  };
})();
