(function (global) {
  'use strict';

  const W = global.Woodland = global.Woodland || {};

  // Warm cozy pixel-art helper: draws onto a small integer grid offscreen canvas
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { c, ctx };
  }

  function px(ctx, x, y, col, w, h) {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w || 1), Math.round(h || 1));
  }

  // Automatic 1px warm dark outline around all non-transparent pixels
  function applyOutline(canvas, outlineColor) {
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d');
    const img = ctx.getImageData(0, 0, w, h);
    const data = img.data;
    const out = new Uint8ClampedArray(data);

    const hasAlpha = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return false;
      return data[(y * w + x) * 4 + 3] > 20;
    };

    const hex = outlineColor || '#261b18';
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (data[i + 3] > 20) continue;
        if (hasAlpha(x - 1, y) || hasAlpha(x + 1, y) || hasAlpha(x, y - 1) || hasAlpha(x, y + 1)) {
          out[i] = r;
          out[i + 1] = g;
          out[i + 2] = b;
          out[i + 3] = 255;
        }
      }
    }
    ctx.putImageData(new ImageData(out, w, h), 0, 0);
  }

  function flashCanvas(src) {
    const { c, ctx } = makeCanvas(src.width, src.height);
    ctx.drawImage(src, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#fff8e8';
    ctx.fillRect(0, 0, src.width, src.height);
    return c;
  }

  function flipCanvas(src) {
    const { c, ctx } = makeCanvas(src.width, src.height);
    ctx.translate(src.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(src, 0, 0);
    return c;
  }

  // ===== HERO SPRITES (28×28 crisp pixel art, 2 walk frames!) =====

  function drawKnight(ctx, frame) {
    const leg = frame === 1 ? 1 : 0;

    // Flowing terracotta cape (behind body)
    px(ctx, 5, 13, '#9c3a2b', 5, 9);
    px(ctx, 4, 15, '#c8543d', 4, 7);
    px(ctx, 3 + leg, 20, '#852e22', 4, 3);
    px(ctx, 5, 14, '#e07a5f', 2, 4);

    // Boots
    px(ctx, 9 + leg, 22, '#4a3328', 4, 3);
    px(ctx, 14 - leg, 22, '#3b271e', 4, 3);
    px(ctx, 10 + leg, 22, '#6e4c3b', 2, 1);

    // Armored tunic & skirt
    px(ctx, 9, 14, '#8d969e', 9, 8);
    px(ctx, 10, 15, '#bcc4c9', 7, 5);
    px(ctx, 11, 15, '#e3e8eb', 3, 2);
    // Belt + gold buckle
    px(ctx, 9, 19, '#5e3f2d', 9, 2);
    px(ctx, 13, 19, '#e8b34d', 2, 2);
    px(ctx, 13, 19, '#fff0b3', 1, 1);

    // Warm tabard trim
    px(ctx, 11, 15, '#c8543d', 1, 7);
    px(ctx, 15, 15, '#c8543d', 1, 7);

    // Cute round face (open-visor knight so NO cyclops look!)
    px(ctx, 10, 8, '#f5cea6', 8, 6);
    px(ctx, 10, 12, '#dfa97c', 8, 2);
    // Rosy cheek + two clear eyes
    px(ctx, 12, 10, '#2e201b', 1, 2);
    px(ctx, 16, 10, '#2e201b', 1, 2);
    px(ctx, 12, 10, '#fff7eb', 1, 1);
    px(ctx, 11, 12, '#eb9f8b', 2, 1);
    px(ctx, 16, 12, '#eb9f8b', 2, 1);

    // Steel helmet dome + plume
    px(ctx, 9, 5, '#9ea7ad', 10, 4);
    px(ctx, 10, 4, '#cfd6db', 8, 3);
    px(ctx, 11, 4, '#eef3f5', 4, 1);
    px(ctx, 10, 7, '#6f777d', 8, 1);
    // Helmet plume
    px(ctx, 11, 2, '#c8543d', 4, 2);
    px(ctx, 8, 3, '#e07a5f', 4, 2);
    px(ctx, 6, 4, '#9c3a2b', 3, 2);

    // Pauldron
    px(ctx, 8, 13, '#bcc4c9', 3, 3);
    px(ctx, 8, 13, '#eef3f5', 2, 1);

    // Wooden heater shield with gold cross (left side)
    px(ctx, 6, 15, '#4c6e91', 5, 6);
    px(ctx, 7, 16, '#658eb8', 3, 4);
    px(ctx, 8, 15, '#e8b34d', 1, 6);
    px(ctx, 6, 17, '#e8b34d', 5, 1);

    // Upright gleaming sword (right hand)
    px(ctx, 19, 17, '#e8b34d', 4, 1); // crossguard
    px(ctx, 20, 18, '#5e3f2d', 2, 2); // grip
    px(ctx, 20, 16, '#f5cea6', 2, 1); // hand
    px(ctx, 20, 7, '#cfd6db', 2, 9);  // blade
    px(ctx, 20, 6, '#eef3f5', 1, 9);  // edge highlight
    px(ctx, 21, 7, '#8d969e', 1, 8);
  }

  function drawArcher(ctx, frame) {
    const leg = frame === 1 ? 1 : 0;

    // Quiver with feathered arrows (back)
    px(ctx, 6, 11, '#7a5136', 3, 7);
    px(ctx, 6, 9, '#f2e8d5', 1, 2);
    px(ctx, 8, 9, '#e07a5f', 1, 2);

    // Boots
    px(ctx, 10 + leg, 22, '#5e3f2d', 3, 3);
    px(ctx, 14 - leg, 22, '#4a3122', 3, 3);

    // Sage green tunic
    px(ctx, 9, 14, '#4e7340', 8, 8);
    px(ctx, 10, 15, '#6d9959', 6, 5);
    px(ctx, 11, 15, '#8ebd75', 3, 2);
    // Leather sash & belt
    px(ctx, 9, 19, '#7a5136', 8, 2);
    px(ctx, 12, 19, '#e8b34d', 2, 1);

    // Flowing scarf
    px(ctx, 7, 13, '#d97a4a', 3, 2);
    px(ctx, 5 - leg, 14, '#c25e34', 3, 2);

    // Face
    px(ctx, 10, 8, '#f5cea6', 7, 6);
    px(ctx, 10, 12, '#dfa97c', 7, 2);
    px(ctx, 12, 10, '#2e201b', 1, 2);
    px(ctx, 15, 10, '#2e201b', 1, 2);
    px(ctx, 12, 10, '#fff7eb', 1, 1);
    px(ctx, 11, 12, '#eb9f8b', 1, 1);
    px(ctx, 15, 12, '#eb9f8b', 1, 1);

    // Hair tuft
    px(ctx, 9, 9, '#8c5a38', 2, 3);

    // Robin-hood cozy hood + golden feather
    px(ctx, 8, 5, '#3e5e32', 10, 4);
    px(ctx, 9, 4, '#5a8249', 8, 3);
    px(ctx, 7, 6, '#3e5e32', 2, 4);
    px(ctx, 11, 4, '#8ebd75', 4, 1);
    // Feather
    px(ctx, 16, 2, '#e8b34d', 2, 3);
    px(ctx, 17, 1, '#fff0b3', 1, 2);

    // Curved wooden bow & string
    px(ctx, 19, 8, '#8a5a36', 2, 2);
    px(ctx, 21, 10, '#8a5a36', 2, 7);
    px(ctx, 19, 17, '#8a5a36', 2, 2);
    px(ctx, 19, 10, '#e8dec8', 1, 7); // string
    px(ctx, 20, 13, '#f5cea6', 2, 1); // grip hand
    // Nocked arrow tip
    px(ctx, 21, 13, '#d9d3c5', 4, 1);
    px(ctx, 24, 12, '#b8c4cc', 1, 3);
  }

  function drawMage(ctx, frame) {
    const leg = frame === 1 ? 1 : 0;

    // Flowing robe + boots
    px(ctx, 10 + leg, 23, '#3b2b42', 3, 2);
    px(ctx, 14 - leg, 23, '#2d2033', 3, 2);
    px(ctx, 8, 14, '#3c5482', 10, 9);
    px(ctx, 9, 15, '#5373ab', 8, 7);
    px(ctx, 10, 15, '#7697cf', 4, 3);
    // Gold robe hem & stars
    px(ctx, 8, 22, '#e8b34d', 10, 1);
    px(ctx, 12, 18, '#f5d787', 1, 1);
    px(ctx, 15, 20, '#f5d787', 1, 1);
    // Cozy cream collar
    px(ctx, 9, 13, '#f2e8d5', 8, 2);

    // Face + fluffy white/silver hair
    px(ctx, 10, 9, '#f5cea6', 7, 5);
    px(ctx, 12, 11, '#2e201b', 1, 2);
    px(ctx, 15, 11, '#2e201b', 1, 2);
    px(ctx, 12, 11, '#fff7eb', 1, 1);
    px(ctx, 11, 13, '#eb9f8b', 1, 1);
    px(ctx, 15, 13, '#eb9f8b', 1, 1);
    px(ctx, 9, 10, '#dfd6c7', 2, 4);

    // Tall pointed witch/wizard hat with gold band
    px(ctx, 6, 8, '#5a4375', 14, 2);
    px(ctx, 7, 8, '#775a99', 12, 1);
    px(ctx, 9, 5, '#5a4375', 8, 3);
    px(ctx, 10, 3, '#775a99', 6, 3);
    px(ctx, 11, 1, '#5a4375', 3, 3);
    px(ctx, 9, 7, '#e8b34d', 8, 1);

    // Wooden staff + glowing amber orb
    px(ctx, 20, 10, '#784e32', 2, 14);
    px(ctx, 20, 10, '#a36f4a', 1, 12);
    px(ctx, 19, 6, '#e88b3a', 4, 4);
    px(ctx, 20, 7, '#ffcf66', 2, 2);
    px(ctx, 20, 7, '#fff8db', 1, 1);
  }

  function drawSlimePet(ctx, frame) {
    const sq = frame === 1 ? 1 : 0;
    // Translucent aqua-mint cozy slime pet with little sprout leaf on top!
    px(ctx, 13, 8 + sq, '#5e8c49', 2, 3);
    px(ctx, 14, 7 + sq, '#8ebd75', 3, 2);
    px(ctx, 11, 8 + sq, '#74a85b', 2, 1);

    px(ctx, 7 - sq, 15 + sq, 14 + sq * 2, 9 - sq, '#489e94');
    px(ctx, 8 - sq, 13 + sq, 12 + sq * 2, 10 - sq, '#6cc4ba');
    px(ctx, 10, 12 + sq, 8, 3, '#8fe0d6');
    px(ctx, 9, 13 + sq, 3, 2, '#d6f7f2'); // glossy highlight
    px(ctx, 8, 22, 12, 2, '#357a72'); // bottom shade

    // Cute expressive face
    px(ctx, 10, 17 + sq, '#233d3a', 2, 2);
    px(ctx, 16, 17 + sq, '#233d3a', 2, 2);
    px(ctx, 10, 17 + sq, '#ffffff', 1, 1);
    px(ctx, 16, 17 + sq, '#ffffff', 1, 1);
    px(ctx, 13, 19 + sq, '#357a72', 2, 1); // tiny smile
    px(ctx, 8, 19 + sq, '#f29e96', 2, 1);  // rosy cheeks
    px(ctx, 18, 19 + sq, '#f29e96', 2, 1);
  }

  // ===== ENEMY SPRITES (24×24 cozy woodland creatures) =====

  function drawEnemySlime(ctx, frame) {
    const sq = frame === 1 ? 1 : 0;
    px(ctx, 5 - sq, 13 + sq, 14 + sq * 2, 8 - sq, '#4c7a40');
    px(ctx, 6 - sq, 11 + sq, 12 + sq * 2, 9 - sq, '#6ea858');
    px(ctx, 8, 9 + sq, 8, 3, '#97cc74');
    px(ctx, 7, 10 + sq, 3, 2, '#d8f0c0');
    // Eyes
    px(ctx, 8, 14 + sq, '#24301f', 2, 2);
    px(ctx, 14, 14 + sq, '#24301f', 2, 2);
    px(ctx, 8, 14 + sq, '#ffffff', 1, 1);
    px(ctx, 14, 14 + sq, '#ffffff', 1, 1);
    px(ctx, 11, 16 + sq, '#395c2f', 2, 1);
  }

  function drawBeetle(ctx, frame) {
    const leg = frame === 1 ? 1 : 0;
    // Legs
    px(ctx, 6 + leg, 19, '#3b2c26', 2, 2);
    px(ctx, 11 - leg, 19, '#3b2c26', 2, 2);
    px(ctx, 16 + leg, 19, '#3b2c26', 2, 2);
    // Shell
    px(ctx, 5, 11, 14, 8, '#7d4425');
    px(ctx, 6, 9, 12, 8, '#b86635');
    px(ctx, 8, 8, 8, 3, '#d98a4e');
    px(ctx, 9, 9, 3, 2, '#f5c78e');
    // Little horn
    px(ctx, 18, 11, 3, 2, '#5e351e');
    px(ctx, 20, 9, 2, 3, '#7d4425');
    // Eye
    px(ctx, 16, 13, '#261b18', 2, 2);
    px(ctx, 16, 13, '#fff5e0', 1, 1);
  }

  function drawShroom(ctx, frame) {
    const sq = frame === 1 ? 1 : 0;
    // Feet
    px(ctx, 8 + sq, 19, '#c9b399', 3, 2);
    px(ctx, 13 - sq, 19, '#b09a80', 3, 2);
    // Stem
    px(ctx, 8, 13, 8, 6, '#e8dcc8');
    px(ctx, 9, 13, 6, 5, '#f5ede0');
    px(ctx, 10, 15, '#2e201b', 1, 2);
    px(ctx, 13, 15, '#2e201b', 1, 2);
    // Red spotted cap
    px(ctx, 4, 9, 16, 5, '#9e3828');
    px(ctx, 5, 6, 14, 6, '#c94c36');
    px(ctx, 7, 4, 10, 3, '#e0694f');
    px(ctx, 7, 7, 2, 2, '#f5ede0');
    px(ctx, 14, 6, 2, 2, '#f5ede0');
    px(ctx, 11, 10, 2, 2, '#f5ede0');
  }

  function drawFox(ctx, frame) {
    const leg = frame === 1 ? 1 : 0;
    // Fluffy tail
    px(ctx, 3, 12 + leg, 5, 5, '#c9622e');
    px(ctx, 2, 11 + leg, 3, 3, '#f5ede0');
    // Body & legs
    px(ctx, 7, 13, 10, 6, '#d96e34');
    px(ctx, 8 + leg, 19, 2, 3, '#4a3122');
    px(ctx, 14 - leg, 19, 2, 3, '#4a3122');
    // Head + ears
    px(ctx, 12, 8, 8, 7, '#e37e3d');
    px(ctx, 13, 5, 2, 3, '#c9622e');
    px(ctx, 17, 5, 2, 3, '#c9622e');
    px(ctx, 15, 12, 5, 3, '#f5ede0');
    px(ctx, 19, 12, 2, 1, '#261b18');
    px(ctx, 16, 10, '#261b18', 1, 2);
  }

  function drawBat(ctx, frame) {
    const flap = frame === 1 ? 2 : -1;
    // Wings
    px(ctx, 2, 8 + flap, 6, 5, '#4c3f5c');
    px(ctx, 16, 8 + flap, 6, 5, '#4c3f5c');
    px(ctx, 4, 10 + flap, 4, 3, '#6d5885');
    px(ctx, 16, 10 + flap, 4, 3, '#6d5885');
    // Body & ears
    px(ctx, 8, 9, 8, 8, '#3f344d');
    px(ctx, 9, 6, 2, 3, '#3f344d');
    px(ctx, 13, 6, 2, 3, '#3f344d');
    // Glowing cozy eyes
    px(ctx, 10, 11, '#f5c75d', 1, 2);
    px(ctx, 13, 11, '#f5c75d', 1, 2);
  }

  function drawWolf(ctx, frame) {
    const leg = frame === 1 ? 1 : 0;
    // Tail
    px(ctx, 3, 12, 5, 4, '#8aa6ba');
    // Body & legs
    px(ctx, 7, 13, 10, 6, '#718da1');
    px(ctx, 8, 12, 9, 3, '#b8d0de');
    px(ctx, 8 + leg, 19, 2, 3, '#4c6273');
    px(ctx, 14 - leg, 19, 2, 3, '#4c6273');
    // Head
    px(ctx, 12, 8, 8, 7, '#a5c0d1');
    px(ctx, 13, 5, 2, 3, '#718da1');
    px(ctx, 17, 5, 2, 3, '#718da1');
    px(ctx, 16, 10, '#23313d', 1, 2);
    px(ctx, 19, 12, 2, 1, '#23313d');
  }

  // ===== BOSS SPRITES (40×40 detailed woodland bosses) =====
  function drawBoss(ctx, biomeId, frame) {
    const bob = frame === 1 ? 1 : 0;
    const body = biomeId === 'meadow' ? '#4d733f' : biomeId === 'autumn' ? '#8c5332' : biomeId === 'cavern' ? '#58446b' : '#58788c';
    const mid = biomeId === 'meadow' ? '#6c9c57' : biomeId === 'autumn' ? '#bf7240' : biomeId === 'cavern' ? '#7b6196' : '#85abbf';
    const light = biomeId === 'meadow' ? '#a6d184' : biomeId === 'autumn' ? '#ebaa63' : biomeId === 'cavern' ? '#c2a4de' : '#d2e8f2';
    const eye = biomeId === 'cavern' ? '#ffe07a' : '#fff5d4';

    // Big heavy legs / roots
    px(ctx, 9, 30, 6, 7, '#3b2b22');
    px(ctx, 25, 30, 6, 7, '#3b2b22');

    // Massive silhouette torso
    px(ctx, 6, 12 + bob, 28, 20, body);
    px(ctx, 8, 9 + bob, 24, 18, mid);
    px(ctx, 11, 7 + bob, 18, 8, light);

    // Biome crown/antlers/ears
    if (biomeId === 'meadow') {
      // Mossback Boar tusks & grassy back crest
      px(ctx, 12, 4 + bob, 16, 4, '#6d9959');
      px(ctx, 14, 3 + bob, 4, 2, '#f5c75d'); // flower on back
      px(ctx, 32, 22 + bob, 4, 4, '#f5ede0'); // tusk
      px(ctx, 34, 18 + bob, 2, 4, '#f5ede0');
    } else if (biomeId === 'autumn') {
      // Acorn Treant leafy crown
      px(ctx, 7, 3 + bob, 26, 7, '#c95e2f');
      px(ctx, 10, 1 + bob, 20, 4, '#e69447');
    } else if (biomeId === 'cavern') {
      // Gloom Moth huge patterned wings
      px(ctx, 1, 8 + bob, 10, 16, '#6e528c');
      px(ctx, 29, 8 + bob, 10, 16, '#6e528c');
      px(ctx, 4, 12 + bob, 4, 4, '#f0b857');
      px(ctx, 32, 12 + bob, 4, 4, '#f0b857');
    } else {
      // Rime Stag frost antlers
      px(ctx, 8, 2 + bob, 3, 8, '#d8edf5');
      px(ctx, 5, 4 + bob, 4, 2, '#d8edf5');
      px(ctx, 29, 2 + bob, 3, 8, '#d8edf5');
      px(ctx, 31, 4 + bob, 4, 2, '#d8edf5');
    }

    // Expressive boss eyes + brow
    px(ctx, 13, 18 + bob, 4, 3, '#261b18');
    px(ctx, 23, 18 + bob, 4, 3, '#261b18');
    px(ctx, 14, 19 + bob, 2, 2, eye);
    px(ctx, 24, 19 + bob, 2, 2, eye);
    px(ctx, 12, 16 + bob, 6, 2, '#261b18');
    px(ctx, 22, 16 + bob, 6, 2, '#261b18');
  }

  // ===== CHEST / TEA POTION (20×20) =====
  function drawChestGold(ctx) {
    px(ctx, 3, 8, 14, 9, '#6e4529');
    px(ctx, 4, 9, 12, 7, '#a36a3d');
    px(ctx, 3, 7, 14, 3, '#825230');
    px(ctx, 3, 10, 14, 1, '#e8b34d');
    px(ctx, 8, 9, 4, 4, '#e8b34d');
    px(ctx, 9, 10, 2, 2, '#fff0b3');
  }

  function drawChestTea(ctx) {
    // Cozy steaming herbal teacup
    px(ctx, 5, 9, 10, 8, '#f2e8d5');
    px(ctx, 6, 10, 8, 6, '#dcebd1');
    px(ctx, 5, 9, 10, 2, '#6d9959'); // tea surface
    px(ctx, 15, 11, 2, 4, '#d9cdb8'); // handle
    px(ctx, 7, 5, 1, 3, '#fff7e8');   // steam
    px(ctx, 11, 4, 1, 4, '#fff7e8');
  }

  const BUILDERS = {
    knight: { size: 28, fn: drawKnight },
    archer: { size: 28, fn: drawArcher },
    mage: { size: 28, fn: drawMage },
    slime_pet: { size: 28, fn: drawSlimePet },
    slime: { size: 24, fn: drawEnemySlime },
    beetle: { size: 24, fn: drawBeetle },
    shroom: { size: 24, fn: drawShroom },
    fox: { size: 24, fn: drawFox },
    bat: { size: 24, fn: drawBat },
    wolf: { size: 24, fn: drawWolf },
    chest_gold: { size: 20, fn: drawChestGold },
    chest_tea: { size: 20, fn: drawChestTea }
  };

  const cache = {};

  function getSprite(name, flipX, flashWhite, frame) {
    const f = frame ? 1 : 0;
    const key = name + '_' + (flipX ? '1' : '0') + '_' + (flashWhite ? '1' : '0') + '_' + f;
    if (cache[key]) return cache[key];

    let built;
    if (name.startsWith('boss_')) {
      const biomeId = name.slice(5);
      const { c, ctx } = makeCanvas(40, 40);
      drawBoss(ctx, biomeId, f);
      applyOutline(c, '#261b18');
      built = c;
    } else {
      const def = BUILDERS[name] || BUILDERS.slime;
      const { c, ctx } = makeCanvas(def.size, def.size);
      def.fn(ctx, f);
      applyOutline(c, '#261b18');
      built = c;
    }

    if (flipX) built = flipCanvas(built);
    if (flashWhite) built = flashCanvas(built);
    cache[key] = built;
    return built;
  }

  W.Sprites = { getSprite };
})(window);
