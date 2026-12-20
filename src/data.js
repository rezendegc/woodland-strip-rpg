(function (global) {
  'use strict';

  const W = global.Woodland = global.Woodland || {};

  const BIOMES = [
    {
      id: 'meadow',
      name: 'Sunny Meadow',
      bossName: 'Mossback Boar',
      skyTop: '#cbe6dc',
      skyBottom: '#f2e8cf',
      hillFar: '#a8c69f',
      hillNear: '#7ea470',
      groundTop: '#6d9458',
      groundMid: '#8a6b4f',
      groundDark: '#5e4735',
      path: '#d8be92',
      accent: '#e8a849',
      enemies: ['slime', 'beetle', 'shroom']
    },
    {
      id: 'autumn',
      name: 'Amber Autumn',
      bossName: 'Acorn Treant',
      skyTop: '#ebd5b8',
      skyBottom: '#f5e1c3',
      hillFar: '#c88d5c',
      hillNear: '#a86441',
      groundTop: '#b07442',
      groundMid: '#7c5338',
      groundDark: '#523424',
      path: '#dfbe95',
      accent: '#d95b38',
      enemies: ['fox', 'shroom', 'beetle']
    },
    {
      id: 'cavern',
      name: 'Lantern Cavern',
      bossName: 'Gloom Moth',
      skyTop: '#3e3d52',
      skyBottom: '#5c5468',
      hillFar: '#4c465a',
      hillNear: '#393545',
      groundTop: '#5b5668',
      groundMid: '#433e4f',
      groundDark: '#2e2a38',
      path: '#8d7f76',
      accent: '#f0b857',
      enemies: ['bat', 'slime', 'shroom']
    },
    {
      id: 'frost',
      name: 'Frosty Pine',
      bossName: 'Rime Stag',
      skyTop: '#bfd6e3',
      skyBottom: '#edf3f5',
      hillFar: '#8aa7ba',
      hillNear: '#5d7c8f',
      groundTop: '#dfe9ed',
      groundMid: '#708491',
      groundDark: '#4a5a66',
      path: '#c4cfd4',
      accent: '#68a4c7',
      enemies: ['wolf', 'bat', 'slime']
    }
  ];

  const HEROES = [
    {
      id: 'knight',
      name: 'Knight',
      role: 'Tank & Cleave',
      unlockCost: 0,
      baseUpgradeCost: 15,
      baseHp: 95,
      baseAtk: 9,
      atkInterval: 1.05,
      range: 26,
      skills: [
        { id: 'iron_will', name: 'Iron Will', desc: '+12% Max HP / pt', maxPts: 5 },
        { id: 'broad_slash', name: 'Broad Slash', desc: '+8% Cleave DMG / pt', maxPts: 5 },
        { id: 'warm_shield', name: 'Warm Shield', desc: '+4% DMG Red. / pt', maxPts: 5 }
      ]
    },
    {
      id: 'archer',
      name: 'Archer',
      role: 'Swift Crit DPS',
      unlockCost: 120,
      baseUpgradeCost: 35,
      baseHp: 58,
      baseAtk: 11,
      atkInterval: 0.85,
      range: 145,
      skills: [
        { id: 'keen_eye', name: 'Keen Eye', desc: '+5% Crit / pt', maxPts: 5 },
        { id: 'quick_draw', name: 'Quick Draw', desc: '+7% Haste / pt', maxPts: 5 },
        { id: 'double_shot', name: 'Double Shot', desc: '+10% 2nd Arrow / pt', maxPts: 5 }
      ]
    },
    {
      id: 'mage',
      name: 'Mage',
      role: 'AoE & Chill',
      unlockCost: 850,
      baseUpgradeCost: 95,
      baseHp: 52,
      baseAtk: 16,
      atkInterval: 1.35,
      range: 130,
      skills: [
        { id: 'cinder_arc', name: 'Cinder Arc', desc: '+10% AoE DMG / pt', maxPts: 5 },
        { id: 'frost_chill', name: 'Frost Chill', desc: '-6% Foe Spd / pt', maxPts: 5 },
        { id: 'wisdom', name: 'Wisdom', desc: '+8% Gold / pt', maxPts: 5 }
      ]
    },
    {
      id: 'slime',
      name: 'Slime Pet',
      role: 'Heal & Luck',
      unlockCost: 4200,
      baseUpgradeCost: 210,
      baseHp: 70,
      baseAtk: 6,
      atkInterval: 1.1,
      range: 64,
      skills: [
        { id: 'dewdrop', name: 'Dewdrop', desc: '+10% Heal / pt', maxPts: 5 },
        { id: 'lucky_goo', name: 'Lucky Goo', desc: '+8% Gold / pt', maxPts: 5 },
        { id: 'cozy_aura', name: 'Cozy Aura', desc: '+5% Party ATK / pt', maxPts: 5 }
      ]
    }
  ];

  const RARITIES = [
    { id: 'common', name: 'Common', color: '#9e9a8d', weight: 62, mult: 1.0, timber: 1, shards: 0 },
    { id: 'uncommon', name: 'Uncommon', color: '#6b9f6e', weight: 26, mult: 1.28, timber: 2, shards: 1 },
    { id: 'rare', name: 'Rare', color: '#5b8ec9', weight: 9, mult: 1.65, timber: 3, shards: 3 },
    { id: 'heirloom', name: 'Heirloom', color: '#d9953e', weight: 3, mult: 2.15, timber: 5, shards: 6 }
  ];

  const ITEM_NAMES = {
    weapon: ['Oak Blade', 'Pine Bow', 'Amber Wand', 'Moss Dagger', 'Iron Cleaver', 'Birch Staff'],
    armor: ['Wool Cloak', 'Bark Vest', 'Linen Tunic', 'Quilted Mail', 'Moss Mantle', 'Hearth Coat'],
    charm: ['Acorn Charm', 'Brass Bell', 'Tea Pebble', 'Dew Locket', 'Lantern Pin', 'Pine Ring']
  };

  const RELICS = [
    { id: 'hearthstone', name: 'Hearthstone', desc: '+20% Gold / lv', baseCost: 1, maxLvl: 10 },
    { id: 'whetstone', name: 'Whetstone', desc: '+18% ATK / lv', baseCost: 1, maxLvl: 10 },
    { id: 'soft_quilt', name: 'Soft Quilt', desc: '+22% HP / lv', baseCost: 1, maxLvl: 10 },
    { id: 'lantern_oil', name: 'Lantern Oil', desc: '+10% Offline / lv', baseCost: 2, maxLvl: 4 },
    { id: 'brass_compass', name: 'Brass Compass', desc: '+1 Start SP / lv', baseCost: 2, maxLvl: 4 }
  ];

  const CAPS = {
    BAG_SIZE: 16,
    MAX_FORGE_LEVEL: 10,
    MAX_CRIT: 0.60,
    MAX_HASTE: 0.55,
    MAX_DMG_REDUCTION: 0.35,
    MAX_SLOW: 0.30,
    MAX_GOLD_SKILL: 0.40,
    MAX_OFFLINE_SEC: 8 * 3600,
    MAX_OFFLINE_EFF: 0.90,
    BOSS_TIMER: 30,
    BOSS_RETRY_COOLDOWN: 12,
    MAX_SKILL_PTS_PER_NODE: 5
  };

  const ENEMY_DISPLAY = {
    slime: 'Dew Slime',
    beetle: 'Moss Beetle',
    shroom: 'Puff Shroom',
    fox: 'Twig Fox',
    bat: 'Cave Bat',
    wolf: 'Frost Pup'
  };

  W.Data = {
    BIOMES,
    HEROES,
    RARITIES,
    ITEM_NAMES,
    RELICS,
    CAPS,
    ENEMY_DISPLAY
  };
})(window);
