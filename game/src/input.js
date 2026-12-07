// The Vela Drift — Starfall Salvage: input.
// One job: keyboard and mouse — thrust keys, actions, hover, autopilot.

(function () {
  'use strict';

  var C = globalThis.VelaConfig;
  var W = globalThis.VelaWorld;

  // getState is a function returning the live world state, so a restart
  // (which swaps the state object) needs no new listeners.
  function createInput(getState, hooks) {
    // hooks: { onAdvanceDialogue(), onToggleMute(), onTogglePause(), onRestart() }
    var input = {
      up: false, down: false, left: false, right: false,
      hoverSiteId: null,
      mouse: { x: 0, y: 0, inside: false }
    };

    var keyMap = {
      KeyW: 'up', ArrowUp: 'up',
      KeyS: 'down', ArrowDown: 'down',
      KeyA: 'left', ArrowLeft: 'left',
      KeyD: 'right', ArrowRight: 'right'
    };

    function onKeyDown(e) {
      var dir = keyMap[e.code];
      if (dir) {
        input[dir] = true;
        e.preventDefault();
        return;
      }
      if (e.code === 'KeyE') { W.interact(getState()); e.preventDefault(); }
      else if (e.code === 'KeyM') { if (hooks.onToggleMute) hooks.onToggleMute(); }
      else if (e.code === 'KeyP') { if (hooks.onTogglePause) hooks.onTogglePause(); }
      else if (e.code === 'KeyR') { if (hooks.onRestart) hooks.onRestart(); }
      else if (e.code === 'Enter' || e.code === 'Space') {
        if (hooks.onAdvanceDialogue) hooks.onAdvanceDialogue();
        e.preventDefault();
      }
    }

    function onKeyUp(e) {
      var dir = keyMap[e.code];
      if (dir) input[dir] = false;
    }

    // Pointer position in stage coordinates: the stage is scaled with a CSS
    // transform, so client pixels are divided by the live scale main.js sets.
    function toStage(e, canvas) {
      var rect = canvas.getBoundingClientRect();
      var scale = rect.width / C.VIEW_W;
      return {
        x: (e.clientX - rect.left) / scale,
        y: (e.clientY - rect.top) / scale
      };
    }

    function siteNear(x, y) {
      var best = null;
      var bestD = 40;
      for (var i = 0; i < C.SITES.length; i++) {
        var s = C.SITES[i];
        var d = W.dist(x, y, s.x, s.y);
        if (d <= bestD) { best = s; bestD = d; }
      }
      return best;
    }

    function attach(canvas) {
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      canvas.addEventListener('pointermove', function (e) {
        var p = toStage(e, canvas);
        input.mouse.x = p.x;
        input.mouse.y = p.y;
        input.mouse.inside = true;
        var site = siteNear(p.x, p.y);
        input.hoverSiteId = site ? site.id : null;
        canvas.style.cursor = site ? 'pointer' : 'default';
      });
      canvas.addEventListener('pointerleave', function () {
        input.mouse.inside = false;
        input.hoverSiteId = null;
      });
      canvas.addEventListener('click', function (e) {
        var state = getState();
        if (state.over || state.paused) return;
        var p = toStage(e, canvas);
        var site = siteNear(p.x, p.y);
        if (!site) return;
        // Click a site: the autopilot flies there and scans (or docks).
        state.autopilot = { siteId: site.id };
        state.sounds.click();
      });
    }

    return { input: input, attach: attach };
  }

  globalThis.VelaInput = { createInput: createInput };
})();
