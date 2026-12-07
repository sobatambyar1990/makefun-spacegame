// The Vela Drift — Starfall Salvage: rendering.
// One job: paint the map on the canvas — space, star, sites, rocks, ship.

(function () {
  'use strict';

  var C = globalThis.VelaConfig;
  var W = globalThis.VelaWorld;

  function drawWorld(ctx, state, hoverSiteId) {
    var w = C.MAP_W;
    var h = C.MAP_H;

    // Deep space.
    var bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#070b1d');
    bg.addColorStop(0.55, '#0b1030');
    bg.addColorStop(1, '#12082a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Nebulae: three soft radial washes, seeded so they never move.
    var rand = C.seededRandom(state.seed + 77);
    var nebulae = [
      { x: 200, y: 180, r: 260, c: 'rgba(80, 60, 160, 0.20)' },
      { x: 760, y: 620, r: 300, c: 'rgba(30, 120, 140, 0.16)' },
      { x: 620, y: 120, r: 200, c: 'rgba(160, 60, 90, 0.14)' }
    ];
    for (var n = 0; n < nebulae.length; n++) {
      var nb = nebulae[n];
      var g = ctx.createRadialGradient(nb.x, nb.y, 0, nb.x, nb.y, nb.r);
      g.addColorStop(0, nb.c);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(nb.x - nb.r, nb.y - nb.r, nb.r * 2, nb.r * 2);
    }

    // Starfield.
    ctx.fillStyle = '#ffffff';
    for (var s = 0; s < 140; s++) {
      var sx = rand() * w;
      var sy = rand() * h;
      var sr = rand() * 1.4 + 0.4;
      ctx.globalAlpha = 0.35 + rand() * 0.65;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawBelt(ctx, state);
    drawStar(ctx, state);
    drawSites(ctx, state, hoverSiteId);
    drawRocks(ctx, state);
    drawShip(ctx, state);

    // Red flash on a fresh asteroid hit.
    if (state.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255, 40, 40, ' + (state.hitFlash * 0.5).toFixed(3) + ')';
      ctx.fillRect(0, 0, w, h);
    }
  }

  // The Shatter Belt: a faint diagonal band of dust the rocks ride.
  function drawBelt(ctx, state) {
    ctx.save();
    ctx.strokeStyle = 'rgba(150, 150, 170, 0.13)';
    ctx.lineWidth = 70;
    ctx.beginPath();
    ctx.moveTo(280, -40);
    ctx.lineTo(660, C.MAP_H + 40);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(190, 190, 210, 0.20)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 9]);
    ctx.beginPath();
    ctx.moveTo(280, -40);
    ctx.lineTo(660, C.MAP_H + 40);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(200, 200, 220, 0.55)';
    ctx.font = '11px monospace';
    ctx.fillText('SHATTER BELT', 330, 60);
  }

  function drawStar(ctx, state) {
    var star = C.STAR;
    var active = W.flareActive(state);
    var warning = W.flareWarning(state);
    if (active || warning) {
      ctx.save();
      ctx.strokeStyle = active ? 'rgba(255, 120, 40, 0.85)' : 'rgba(255, 190, 80, 0.6)';
      ctx.lineWidth = active ? 3 : 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.flareRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = active ? '#ff8833' : '#ffcc66';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        active ? 'SOLAR FLARE — CLEAR THE ZONE' : 'FLARE WARNING',
        star.x, star.y + star.radius + 38
      );
      ctx.textAlign = 'left';
    }
    var glow = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, 90);
    glow.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
    glow.addColorStop(0.35, 'rgba(255, 160, 60, 0.5)');
    glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(star.x, star.y, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.arc(star.x - 6, star.y - 6, star.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(220, 220, 240, 0.8)';
    ctx.font = '12px monospace';
    ctx.fillText('VELA PRIME', star.x + 34, star.y - 18);
  }

  function drawSites(ctx, state, hoverSiteId) {
    for (var i = 0; i < C.SITES.length; i++) {
      var site = C.SITES[i];
      var done = !!state.scanned[site.id];
      var hovered = hoverSiteId === site.id;
      var inRange = W.dist(state.ship.x, state.ship.y, site.x, site.y) <= C.TUNING.scanRange;

      if (hovered || inRange) {
        ctx.save();
        ctx.strokeStyle = hovered ? '#ffd76a' : 'rgba(255, 215, 106, 0.5)';
        ctx.lineWidth = hovered ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.arc(site.x, site.y, 34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (site.kind === 'station') drawStation(ctx, site);
      else if (site.kind === 'lava') drawPlanet(ctx, site, '#ff7a3c', '#7a1e05', true);
      else if (site.kind === 'moon') drawPlanet(ctx, site, '#cfd6e4', '#5a6274', false);
      else if (site.kind === 'derelict') drawDerelict(ctx, site);
      else if (site.kind === 'crystal') drawReef(ctx, site);
      else if (site.kind === 'ice') drawPlanet(ctx, site, '#bfe8ff', '#2e6f9e', false);

      // Name, Lumina value, and a check once charted.
      ctx.fillStyle = done ? '#8fe388' : '#e8ecff';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      var label = site.name + (done ? ' ✓' : '');
      ctx.fillText(label, site.x, site.y + 48);
      ctx.fillStyle = done ? '#8fe388' : '#ffd76a';
      ctx.font = '11px monospace';
      var sub = site.id === 'port'
        ? 'HOME — dock to refuel'
        : '+' + site.lumina + ' Lumina' + (site.id === 'sable' ? ' · +22 fuel' : '');
      ctx.fillText(sub, site.x, site.y + 63);
      ctx.textAlign = 'left';

      // Scan progress ring.
      if (state.scan && state.scan.siteId === site.id) {
        var p = state.scan.t / C.TUNING.scanSeconds;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 215, 106, 0.35)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(site.x, site.y, 44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffd76a';
        ctx.beginPath();
        ctx.arc(site.x, site.y, 44, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd76a';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('SCANNING ' + Math.floor(p * 100) + '%', site.x, site.y - 52);
        ctx.restore();
        ctx.textAlign = 'left';
      }
    }
  }

  function drawStation(ctx, site) {
    ctx.save();
    ctx.translate(site.x, site.y);
    ctx.strokeStyle = '#9fd8ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#2a4a6b';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9fd8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-20, 0); ctx.lineTo(-30, 0);
    ctx.moveTo(20, 0); ctx.lineTo(30, 0);
    ctx.moveTo(0, -20); ctx.lineTo(0, -30);
    ctx.moveTo(0, 20); ctx.lineTo(0, 30);
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlanet(ctx, site, light, dark, lava) {
    ctx.save();
    ctx.translate(site.x, site.y);
    var g = ctx.createRadialGradient(-7, -8, 2, 0, 0, 24);
    g.addColorStop(0, light);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    if (lava) {
      ctx.strokeStyle = 'rgba(255, 220, 120, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-14, 4); ctx.quadraticCurveTo(-4, -6, 8, 2);
      ctx.moveTo(-10, 12); ctx.quadraticCurveTo(2, 4, 14, 10);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.arc(6, 5, 5, 0, Math.PI * 2);
      ctx.arc(-8, 8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDerelict(ctx, site) {
    ctx.save();
    ctx.translate(site.x, site.y);
    ctx.rotate(-0.5);
    ctx.fillStyle = '#4a4a58';
    ctx.fillRect(-26, -7, 52, 14);
    ctx.fillStyle = '#6a6a7a';
    ctx.fillRect(-18, -13, 22, 8);
    ctx.fillStyle = '#2c2c38';
    ctx.beginPath();
    ctx.moveTo(26, -7); ctx.lineTo(36, 0); ctx.lineTo(26, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    for (var i = 0; i < 4; i++) {
      ctx.fillRect(-20 + i * 11, -2, 4, 4);
    }
    ctx.restore();
  }

  function drawReef(ctx, site) {
    ctx.save();
    ctx.translate(site.x, site.y);
    var shards = [[-16, 6, 10, 22], [-4, 10, 12, 30], [10, 4, 9, 20], [18, 10, 7, 14]];
    for (var i = 0; i < shards.length; i++) {
      var s = shards[i];
      ctx.fillStyle = i % 2 ? 'rgba(140, 220, 255, 0.85)' : 'rgba(190, 160, 255, 0.85)';
      ctx.beginPath();
      ctx.moveTo(s[0], s[1]);
      ctx.lineTo(s[0] + s[2] / 2, s[1] - s[3]);
      ctx.lineTo(s[0] + s[2], s[1]);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRocks(ctx, state) {
    for (var i = 0; i < state.rocks.length; i++) {
      var rock = state.rocks[i];
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.rot);
      ctx.fillStyle = '#8a8a96';
      ctx.strokeStyle = '#5c5c68';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      var points = 7;
      for (var p = 0; p <= points; p++) {
        var a = (p / points) * Math.PI * 2;
        var rr = rock.r * (0.75 + 0.25 * Math.sin(rock.seed + p * 2.4));
        var px = Math.cos(a) * rr;
        var py = Math.sin(a) * rr;
        if (p === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawShip(ctx, state) {
    var ship = state.ship;
    // Blink while invulnerable after a hit.
    if (state.invuln > 0 && Math.floor(state.time * 12) % 2 === 0) return;

    // Autopilot path: a dashed line to the target site.
    if (state.autopilot) {
      var target = C.siteById(state.autopilot.siteId);
      if (target) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 215, 106, 0.6)';
        ctx.setLineDash([5, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ship.x, ship.y);
        ctx.lineTo(target.x, target.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    // Engine flame, sized by speed.
    var speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (speed > 8) {
      var flame = 8 + Math.min(14, speed * 0.1);
      ctx.fillStyle = 'rgba(255, 170, 60, 0.9)';
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.lineTo(-10 - flame, 0);
      ctx.lineTo(-10, 4);
      ctx.closePath();
      ctx.fill();
    }
    // The Kestrel: a dart hull with swept wings.
    ctx.fillStyle = '#e8ecff';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -9);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5ec8e8';
    ctx.beginPath();
    ctx.arc(4, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  globalThis.VelaRender = { drawWorld: drawWorld };
})();
