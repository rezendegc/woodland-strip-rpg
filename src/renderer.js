(function (global) {
  'use strict';

  const W = global.Woodland = global.Woodland || {};
  const D = W.Data;
  const E = W.Engine;

  // Lush compact horizontal strip (crisp high-detail Stardew/Eastward feel)
  const VW = 640;
  const VH = 240;
  const GROUND_Y = 204;
  const MAP_X = (ex) => Math.round(ex * (VW / 384));

  function loadImg(src) {
    const img = new Image();
    img.src = src;
    return img;
  }

  function createRenderer(canvas) {
    canvas.width = VW;
    canvas.height = VH;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const bgs = {
      meadow: loadImg('assets/bg_meadow.png'),
      autumn: loadImg('assets/bg_autumn.png'),
      cavern: loadImg('assets/bg_cavern.png'),
      frost: loadImg('assets/bg_frost.png')
    };

    const sprites = {
      knight: loadImg('assets/hero_knight.png'),
      archer: loadImg('assets/hero_archer.png'),
      mage: loadImg('assets/hero_mage.png'),
      slime_pet: loadImg('assets/hero_slime.png'),
      slime: loadImg('assets/enemy_slime.png'),
      shroom: loadImg('assets/enemy_shroom.png'),
      beetle: loadImg('assets/enemy_beetle.png'),
      fox: loadImg('assets/enemy_fox.png'),
      bat: loadImg('assets/enemy_bat.png'),
      wolf: loadImg('assets/enemy_wolf.png'),
      boss_meadow: loadImg('assets/boss_meadow.png'),
      boss_autumn: loadImg('assets/boss_autumn.png'),
      boss_cavern: loadImg('assets/boss_cavern.png'),
      boss_frost: loadImg('assets/boss_frost.png')
    };

    const floaters = [];
    const projs = [];
    const sparks = [];

    function consumeEvents(state) {
      while (state.events && state.events.length > 0) {
        const ev = state.events.shift();
        const ex = MAP_X(ev.x || 192);
        const ey = Math.round((ev.y || 55) * (VH / 112));
        if (ev.type === 'proj') {
          projs.push({ kind: ev.kind, x: ex, tx: MAP_X(ev.tx), y: GROUND_Y - 28, t: 0 });
        } else {
          if (ev.type === 'dmg' || ev.type === 'crit') {
            const count = ev.type === 'crit' ? 8 : 4;
            for (let i = 0; i < count; i++) {
              sparks.push({
                x: ex,
                y: GROUND_Y - 26,
                vx: (Math.random() - 0.5) * 95,
                vy: -35 - Math.random() * 55,
                ttl: 0.28 + Math.random() * 0.16,
                col: ev.type === 'crit' ? '#ffe07a' : '#fff8e8'
              });
            }
          }
          floaters.push({
            text: ev.text,
            x: ex,
            y: Math.min(GROUND_Y - 38, ey),
            vy: -28,
            ttl: ev.type === 'notice' ? 1.6 : 0.9,
            maxTtl: ev.type === 'notice' ? 1.6 : 0.9,
            type: ev.type
          });
        }
      }
    }

    function drawBackground(state, biome, t) {
      const bg = bgs[biome.id] || bgs.meadow;
      if (bg && bg.complete && bg.naturalWidth > 0) {
        // Mirror-tiled seamless horizontal scrolling strip
        const drawH = VH;
        const drawW = Math.round(bg.naturalWidth * (drawH / bg.naturalHeight));
        const scroll = ((Math.floor(state.marchScroll * 0.9) % (drawW * 2)) + (drawW * 2)) % (drawW * 2);

        for (let k = -1; k <= 2; k++) {
          const x = k * drawW - scroll;
          if (x + drawW < 0 || x > VW) continue;
          const mirror = Math.abs(k) % 2 === 1;
          ctx.save();
          if (mirror) {
            ctx.translate(x + drawW, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(bg, 0, 0, drawW, drawH);
          } else {
            ctx.drawImage(bg, x, 0, drawW, drawH);
          }
          ctx.restore();
        }
      } else {
        ctx.fillStyle = biome.skyTop;
        ctx.fillRect(0, 0, VW, VH);
      }

      // Soft warm golden vignette at very top & bottom for cozy depth
      const topFade = ctx.createLinearGradient(0, 0, 0, 26);
      topFade.addColorStop(0, 'rgba(38, 25, 16, 0.22)');
      topFade.addColorStop(1, 'rgba(38, 25, 16, 0)');
      ctx.fillStyle = topFade;
      ctx.fillRect(0, 0, VW, 26);

      // Ambient drifting fireflies / autumn leaves / snowflakes
      for (let i = 0; i < 14; i++) {
        const speed = biome.id === 'frost' ? 22 : biome.id === 'autumn' ? 16 : 9;
        const sx = (i * 49 + Math.floor(t * speed)) % VW;
        const sy = 26 + Math.floor(Math.sin(t * 2.0 + i * 1.6) * 18) + (i % 4) * 32;
        ctx.save();
        ctx.globalAlpha = 0.65 + Math.sin(t * 3 + i) * 0.3;
        ctx.fillStyle = biome.id === 'frost' ? '#ffffff' : biome.id === 'autumn' ? '#f0a64f' : '#fff0a8';
        ctx.beginPath();
        ctx.arc(sx, sy, biome.id === 'frost' ? 2 : 1.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    function drawBar(x, y, w, h, pct, fill) {
      ctx.fillStyle = 'rgba(32, 21, 16, 0.9)';
      ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
      ctx.fillStyle = '#4a382d';
      ctx.fillRect(x, y, w, h);
      const fw = Math.max(0, Math.min(w, Math.round(w * pct)));
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, fw, h);
      // Tiny cozy highlight strip
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(x, y, fw, 1);
    }

    function drawSpriteGrounded(img, cx, groundY, targetH, opts) {
      if (!img || !img.complete || img.naturalWidth === 0) return false;
      const ratio = img.naturalWidth / img.naturalHeight;
      const sx = opts.scaleX || 1;
      const sy = opts.scaleY || 1;
      const w = targetH * ratio * sx;
      const h = targetH * sy;
      ctx.save();
      if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
      if (opts.hitFlash) {
        ctx.filter = 'brightness(2.4) saturate(0.2)';
      }
      ctx.translate(cx, groundY - (opts.bob || 0));
      if (opts.tilt) ctx.rotate(opts.tilt);
      ctx.drawImage(img, -w / 2, -h, w, h);
      ctx.restore();
      return true;
    }

    function drawChestOrTea(cx, groundY, kind, nowSec) {
      const bob = Math.sin(nowSec * 4.5) * 2.5;
      // Warm golden glow halo
      const g = ctx.createRadialGradient(cx, groundY - 16 + bob, 2, cx, groundY - 16 + bob, 26);
      g.addColorStop(0, 'rgba(255, 232, 130, 0.55)');
      g.addColorStop(1, 'rgba(255, 232, 130, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, groundY - 16 + bob, 26, 0, Math.PI * 2);
      ctx.fill();

      // Ground shadow
      ctx.fillStyle = 'rgba(32, 21, 16, 0.35)';
      ctx.beginPath();
      ctx.ellipse(cx, groundY + 2, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      if (kind === 'tea') {
        ctx.fillStyle = '#3b2619';
        ctx.fillRect(cx - 10, groundY - 18 + bob, 20, 16);
        ctx.fillStyle = '#f5ead6';
        ctx.fillRect(cx - 9, groundY - 17 + bob, 18, 14);
        ctx.fillStyle = '#6da658';
        ctx.fillRect(cx - 8, groundY - 16 + bob, 16, 4);
        ctx.fillStyle = '#fff9eb';
        ctx.fillRect(cx - 4, groundY - 24 + bob, 2, 5);
        ctx.fillRect(cx + 2, groundY - 26 + bob, 2, 6);
      } else {
        ctx.fillStyle = '#3b2619';
        ctx.fillRect(cx - 12, groundY - 19 + bob, 24, 18);
        ctx.fillStyle = '#9c6234';
        ctx.fillRect(cx - 11, groundY - 18 + bob, 22, 16);
        ctx.fillStyle = '#734421';
        ctx.fillRect(cx - 11, groundY - 18 + bob, 22, 6);
        ctx.fillStyle = '#f0b849';
        ctx.fillRect(cx - 11, groundY - 12 + bob, 22, 2);
        ctx.fillRect(cx - 3, groundY - 14 + bob, 6, 6);
        ctx.fillStyle = '#fff3b8';
        ctx.fillRect(cx - 2, groundY - 13 + bob, 4, 3);
      }
    }

    function render(state, dt, nowSec) {
      consumeEvents(state);
      const { biome } = E.getBiomeForWave(state.wave);
      drawBackground(state, biome, nowSec);

      // Tappable chest / tea potion
      if (state.activeChest) {
        drawChestOrTea(MAP_X(state.activeChest.x), GROUND_Y + 4, state.activeChest.kind, nowSec);
      }

      // Draw party heroes left-to-right (Knight leads frontline)
      const order = ['knight', 'archer', 'mage', 'slime'];
      const heroHeights = { knight: 62, archer: 58, mage: 60, slime: 42 };
      order.forEach((id, idx) => {
        const h = state.heroes[id];
        if (!h || !h.unlocked) return;
        const baseX = MAP_X(116 - idx * 29);
        const phase = h.animPhase * 0.9;
        const bob = h.hp > 0 ? Math.abs(Math.sin(phase)) * 4.5 : 0;
        const squash = h.hp > 0 ? Math.cos(phase * 2) * 0.035 : 0;
        const lunge = h.attackAnim > 0 ? Math.sin(h.attackAnim * Math.PI) * 11 : 0;
        const x = baseX + lunge;
        const targetH = heroHeights[id];

        // Soft elliptical shadow grounded on the cobblestone road
        ctx.fillStyle = 'rgba(32, 21, 16, 0.34)';
        ctx.beginPath();
        ctx.ellipse(x, GROUND_Y + 2, id === 'slime' ? 18 : 19, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        const spName = id === 'slime' ? 'slime_pet' : id;
        drawSpriteGrounded(sprites[spName], x, GROUND_Y + 4, targetH, {
          bob,
          scaleX: 1 + squash,
          scaleY: 1 - squash,
          tilt: h.attackAnim > 0 ? Math.sin(h.attackAnim * Math.PI) * 0.1 : 0,
          alpha: h.hp <= 0 ? 0.38 : 1
        });

        // Knight crescent sword slash arc
        if (id === 'knight' && h.attackAnim > 0.32) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 248, 214, 0.9)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(x + 12, GROUND_Y - 26, 26, -0.9, 0.7);
          ctx.stroke();
          ctx.restore();
        }

        drawBar(x - 16, GROUND_Y - targetH - 10, 32, 4, h.maxHp > 0 ? h.hp / h.maxHp : 0, '#78c265');
      });

      // Draw enemies
      state.enemies.forEach((e) => {
        const phase = e.animPhase * 0.85;
        const targetH = e.isBoss ? 92 : 46;
        const x = MAP_X(e.x);
        const bob = Math.abs(Math.sin(phase)) * (e.isBoss ? 3 : 4);
        const squash = Math.cos(phase * 2) * 0.04;

        ctx.fillStyle = 'rgba(32, 21, 16, 0.36)';
        ctx.beginPath();
        ctx.ellipse(x, GROUND_Y + 2, e.isBoss ? 36 : 18, e.isBoss ? 7 : 5, 0, 0, Math.PI * 2);
        ctx.fill();

        const spName = e.isBoss ? 'boss_' + e.biomeId : e.kind;
        drawSpriteGrounded(sprites[spName], x, GROUND_Y + 5, targetH, {
          bob,
          scaleX: 1 + squash,
          scaleY: 1 - squash,
          hitFlash: e.hitFlash > 0
        });

        const bw = e.isBoss ? 68 : 28;
        drawBar(x - Math.floor(bw / 2), GROUND_Y - targetH - (e.isBoss ? 12 : 8), bw, e.isBoss ? 5 : 4, e.maxHp > 0 ? e.hp / e.maxHp : 0, e.isBoss ? '#e06448' : '#d66f58');
      });

      // Projectiles
      for (let i = projs.length - 1; i >= 0; i--) {
        const p = projs[i];
        p.t += dt * 4.8;
        if (p.t >= 1) {
          projs.splice(i, 1);
          continue;
        }
        const px = p.x + (p.tx - p.x) * p.t;
        const py = p.y - Math.sin(p.t * Math.PI) * 26;
        if (p.kind === 'arrow') {
          ctx.fillStyle = '#4a3324';
          ctx.fillRect(Math.round(px - 6), Math.round(py - 1), 13, 2);
          ctx.fillStyle = '#eef3f5';
          ctx.fillRect(Math.round(px + 6), Math.round(py - 2), 4, 4);
        } else {
          const g = ctx.createRadialGradient(px, py, 1, px, py, 11);
          g.addColorStop(0, '#fff7cc');
          g.addColorStop(0.5, '#ffad42');
          g.addColorStop(1, 'rgba(232, 108, 42, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(px, py, 11, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Hit sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 190 * dt;
        sp.ttl -= dt;
        if (sp.ttl <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.fillStyle = sp.col;
        ctx.fillRect(Math.round(sp.x), Math.round(sp.y), 3, 3);
      }

      // Floating numbers & notices
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      for (let i = floaters.length - 1; i >= 0; i--) {
        const f = floaters[i];
        f.y += f.vy * dt;
        f.vy *= 0.94;
        f.ttl -= dt;
        if (f.ttl <= 0) {
          floaters.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, f.ttl / (f.maxTtl * 0.6)));
        const col = f.type === 'crit' ? '#ffd95e'
          : f.type === 'gold' ? '#ffe07a'
            : f.type === 'heal' ? '#8ce08a'
              : f.type === 'hurt' ? '#f27c6b'
                : f.type === 'sp' ? '#92d1f7'
                  : f.type === 'loot' ? '#f2c480'
                    : '#fff7e6';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#261b18';
        ctx.strokeText(f.text, Math.round(f.x), Math.round(f.y));
        ctx.fillStyle = col;
        ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
        ctx.restore();
      }

      // Tea buff badge
      if (state.teaBuffTimer > 0) {
        ctx.fillStyle = 'rgba(38, 25, 16, 0.82)';
        ctx.fillRect(10, 10, 108, 20);
        ctx.strokeStyle = '#e8b34d';
        ctx.lineWidth = 1;
        ctx.strokeRect(10, 10, 108, 20);
        ctx.fillStyle = '#a7e094';
        ctx.textAlign = 'left';
        ctx.font = 'bold 11px monospace';
        ctx.fillText('TEA +15% ' + Math.ceil(state.teaBuffTimer) + 's', 18, 24);
      }

      // Boss timer bar at top center
      if (state.wave % 10 === 0 && state.bossTimer > 0) {
        const pct = state.bossTimer / D.CAPS.BOSS_TIMER;
        drawBar(VW / 2 - 96, 10, 192, 8, pct, '#e68c45');
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#261b18';
        const label = 'BOSS: ' + biome.bossName.toUpperCase() + '  ' + Math.ceil(state.bossTimer) + 's';
        ctx.strokeText(label, VW / 2, 33);
        ctx.fillStyle = '#fff5d4';
        ctx.fillText(label, VW / 2, 33);
      }
    }

    return { render, VW, VH, GROUND_Y };
  }

  W.Renderer = { createRenderer };
})(window);
