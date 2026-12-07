// The Vela Drift — Starfall Salvage: boot, loop and DOM.
// One job: run the game — frame loop, HUD sync, dialogue, presets, restart.

(function () {
  'use strict';

  var C = globalThis.VelaConfig;
  var W = globalThis.VelaWorld;

  function $(id) { return document.getElementById(id); }

  function boot() {
    var params = new URLSearchParams(window.location.search);
    var seed = parseInt(params.get('seed') || '1', 10) || 1;
    var shot = params.get('shot') || '';

    var sounds = new globalThis.VelaAudio.SoundBank();
    var state = W.createWorld(seed, sounds);
    var canvas = $('game-canvas');
    var ctx = canvas.getContext('2d');

    var frozen = false; // ?shot= presets freeze the sim for a clean picture
    var typing = { text: '', shown: 0, doneAt: 0 };
    var lastLogCount = -1;
    var lastCharted = -1;

    var inputApi = globalThis.VelaInput.createInput(function () { return state; }, {
      onAdvanceDialogue: advanceDialogue,
      onToggleMute: toggleMute,
      onTogglePause: togglePause,
      onRestart: restart
    });
    var input = inputApi.input;
    inputApi.attach(canvas);

    function setDialogue(line) {
      typing.text = line || '';
      typing.shown = 0;
      typing.doneAt = 0;
      $('orin-text').textContent = '';
    }

    function advanceDialogue() {
      if (typing.shown < typing.text.length) {
        // First press: finish the line at once.
        typing.shown = typing.text.length;
        $('orin-text').textContent = typing.text;
        return;
      }
      var next = W.nextDialogue(state);
      if (next) setDialogue(next);
    }

    function toggleMute() {
      var muted = sounds.toggleMute();
      $('mute-btn').textContent = muted ? '🔇 Sound: off (M)' : '🔊 Sound: on (M)';
    }

    function togglePause() {
      if (state.over) return;
      state.paused = !state.paused;
      $('paused-banner').style.display = state.paused ? 'block' : 'none';
      if (state.paused) setDialogue(C.ORIN_LINES.paused);
    }

    function restart() {
      // Fresh world; the input listeners stay put — they read the live
      // state through the getter, so no stale handlers survive.
      state = W.createWorld(seed, sounds);
      frozen = false;
      lastLogCount = -1;
      lastCharted = -1;
      $('banner').style.display = 'none';
      $('paused-banner').style.display = 'none';
      setDialogue(W.nextDialogue(state));
    }

    // ---- ?shot= presets: frozen, real states of the game ----
    function applyPreset(name) {
      frozen = true;
      // A frozen preset shows one line only: drop the queued intro lines,
      // or the typewriter would swap lines mid-screenshot.
      state.dialogueQueue.length = 0;
      if (name === 'start') {
        setDialogue(C.ORIN_LINES.intro[0]);
      } else if (name === 'play') {
        // Three sites charted (36 Lumina), mid-scan on the Hollow Choir.
        var done = ['emberis', 'lunara', 'reef'];
        done.forEach(function (id) {
          var s = C.siteById(id);
          state.scanned[id] = true;
          state.lumina += s.lumina;
          state.log.add(s.name + ' charted — +' + s.lumina + ' Lumina, fuel cells salvaged.');
        });
        state.sitesCharted = 3;
        state.ship.x = 818; state.ship.y = 596;
        state.ship.vx = 0; state.ship.vy = 0;
        state.fuel = 71;
        state.scan = { siteId: 'choir', t: 0.9 }; // 56% through the scan
        setDialogue('ORIN: The Hollow Choir is the big one — 16 Lumina. Hold her steady...');
      } else if (name === 'hazard') {
        // In the Shatter Belt, mid-flare, hull 64, fuel 41.
        state.time = 20.5; // inside the flare window of the 26s cycle
        state.ship.x = 480; state.ship.y = 400;
        state.ship.vx = 0; state.ship.vy = 0;
        state.hull = 64;
        state.fuel = 41;
        state.scanned.emberis = true;
        state.lumina = 14;
        state.sitesCharted = 1;
        state.log.add('Emberis charted — +14 Lumina, fuel cells salvaged.');
        state.log.add('Asteroid strike in the Shatter Belt — hull -12.');
        setDialogue(C.ORIN_LINES.flareHit);
      } else if (name === 'end') {
        // Won: 60 Lumina, docked at Port Vela, log full, win banner.
        C.SITES.forEach(function (s) {
          if (s.id !== 'port') {
            state.scanned[s.id] = true;
            state.lumina += s.lumina;
            state.log.add(s.name + ' charted — +' + s.lumina + ' Lumina, fuel cells salvaged.');
          }
        });
        state.sitesCharted = 5;
        state.ship.x = 100; state.ship.y = 400;
        state.ship.vx = 0; state.ship.vy = 0;
        state.fuel = 100;
        state.over = 'won';
        state.log.add('Docked at Port Vela — tanks refilled, free of charge.');
        state.log.add('Docked at Port Vela with 60 Lumina — survey complete.');
        setDialogue(C.ORIN_LINES.win);
      }
      syncHud();
    }

    // ---- HUD ----
    function syncHud() {
      $('hud-lumina').textContent = '✦ Lumina ' + state.lumina + ' / ' + C.GOAL_LUMINA;
      $('hud-fuel-bar').style.width = state.fuel + '%';
      $('hud-fuel-text').textContent = 'Fuel ' + Math.round(state.fuel);
      $('hud-fuel-bar').classList.toggle('low', state.fuel <= C.TUNING.fuelLowWarn);
      $('hud-hull-bar').style.width = state.hull + '%';
      $('hud-hull-text').textContent = 'Hull ' + Math.round(state.hull) + '%';
      $('hud-sites').textContent = 'Sites ' + state.sitesCharted + ' / 6';
      var obj = state.over === 'won'
        ? 'Survey complete — the Drift is mapped.'
        : 'Chart 5 sites · collect 60 Lumina · dock at Port Vela';
      $('objective').textContent = obj;

      if (state.log.count() !== lastLogCount) {
        lastLogCount = state.log.count();
        $('log-list').innerHTML = state.log.all()
          .map(function (e) { return '<li>' + escapeHtml(e.text) + '</li>'; })
          .join('');
      }
      if (state.sitesCharted !== lastCharted) {
        lastCharted = state.sitesCharted;
        $('checklist').innerHTML = C.SITES.map(function (s) {
          if (s.id === 'port') return '<li>⛽ Port Vela — dock to refuel</li>';
          var mark = state.scanned[s.id] ? '✅' : '⬜';
          return '<li>' + mark + ' ' + s.name + ' (+' + s.lumina + ')</li>';
        }).join('');
      }

      // Tooltip: hovered site name, or the nearest site in range.
      var hover = input.hoverSiteId;
      var near = hover ? C.siteById(hover) : W.nearestSite(state, C.TUNING.scanRange);
      var tip = $('tooltip');
      if (hover && near) {
        tip.style.display = 'block';
        tip.textContent = near.name + ' — ' + near.blurb + ' (click: autopilot)';
      } else if (near && near.id !== 'port') {
        tip.style.display = 'block';
        tip.textContent = near.name + ' in range — press E to scan';
      } else if (near && near.id === 'port') {
        tip.style.display = 'block';
        tip.textContent = state.lumina >= C.GOAL_LUMINA
          ? 'Port Vela in range — press E to dock and win'
          : 'Port Vela in range — press E to dock and refuel';
      } else {
        tip.style.display = 'none';
      }

      // Win / lose banner.
      var banner = $('banner');
      if (state.over === 'won') {
        banner.style.display = 'block';
        banner.className = 'banner win';
        banner.innerHTML = '<strong>SURVEY COMPLETE</strong><br>60 Lumina home at Port Vela. The Drift is mapped.<br><span>Press R to fly again</span>';
      } else if (state.over === 'adrift') {
        banner.style.display = 'block';
        banner.className = 'banner lose';
        banner.innerHTML = '<strong>ADRIFT</strong><br>Fuel gone. The Kestrel drifts in the dark.<br><span>Press R to try again</span>';
      } else if (state.over === 'wrecked') {
        banner.style.display = 'block';
        banner.className = 'banner lose';
        banner.innerHTML = '<strong>WRECKED</strong><br>Hull failure in the Shatter Belt.<br><span>Press R to try again</span>';
      } else {
        banner.style.display = 'none';
      }
    }

    function escapeHtml(s) {
      return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    // ---- resize: scale the 1280×800 stage to the window ----
    function fitStage() {
      var scale = Math.min(window.innerWidth / C.VIEW_W, window.innerHeight / C.VIEW_H);
      var stage = $('stage');
      stage.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
    }
    window.addEventListener('resize', fitStage);
    fitStage();

    $('mute-btn').addEventListener('click', toggleMute);

    // ---- frame loop ----
    var last = performance.now();
    function frame(now) {
      var dt = (now - last) / 1000;
      last = now;
      if (!frozen) {
        W.updateWorld(state, dt, input);
      }
      // Typewriter: two characters per frame at 60fps reads calmly.
      // A finished line gives way to the next queued one after 2.5s.
      if (typing.shown < typing.text.length) {
        typing.shown = Math.min(typing.text.length, typing.shown + 2);
        $('orin-text').textContent = typing.text.slice(0, typing.shown);
        typing.doneAt = 0;
      } else if (!frozen && state.dialogueQueue.length > 0) {
        if (!typing.doneAt) typing.doneAt = now;
        else if (now - typing.doneAt > 2500) setDialogue(W.nextDialogue(state));
      }
      globalThis.VelaRender.drawWorld(ctx, state, input.hoverSiteId);
      syncHud();
      requestAnimationFrame(frame);
    }

    // First line up front, then the loop.
    setDialogue(W.nextDialogue(state));
    if (shot) applyPreset(shot);
    requestAnimationFrame(frame);

    // For headless tests and screenshots.
    window.game = {
      restart: restart,
      getState: function () { return state; },
      getInput: function () { return input; }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
