// Pure matchmaking and slot logic, shared by game and tests.
export const MAX_TEAMS = 8;
export const COLORS = ['red','blue','green','yellow','pink','cyan','orange','purple'];
export function roomCode(rand = Math.random) {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({length:6}, () => chars[Math.floor(rand()*chars.length)]).join('');
}
export function pickHost(peerIds) {
  if (!peerIds.length) return null;
  return [...peerIds].sort()[0];
}
// Queue entries: {peerId, nick, mode}. Group by mode, host is lowest peerId.
export function matchGroup(queue, mode) {
  const group = queue.filter(q => q.mode === mode);
  return { players: group, host: pickHost(group.map(q => q.peerId)), ready: group.length >= 2 };
}
// A match announcement names exactly the two queued peers. Other players in
// the same public mode must keep waiting instead of joining their room.
export function validateQueueMatch(message, selfId, mode, entries, now = Date.now()) {
  if (!message || message.type !== 'match' || message.mode !== mode ||
      typeof message.code !== 'string' || !/^[A-HJ-NP-Z2-9]{6}$/.test(message.code) ||
      !Array.isArray(message.players) || message.players.length !== 2 ||
      new Set(message.players).size !== 2 || !message.players.includes(selfId) ||
      !message.players.every(id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id)) ||
      !Array.isArray(entries)) return null;
  const live = liveQueueEntries(entries, now).filter(entry => entry.mode === mode);
  // The recipient may have joined after the host's last announcement.
  if (!live.some(entry => entry.peerId === selfId) || message.host !== pickHost(message.players)) return null;
  return { code: message.code, players: [...message.players], host: message.host };
}
// Public queue messages are untrusted and relays may replay old events.
// Keep only well formed, recent entries and cap nicknames to game limits.
export const QUEUE_ENTRY_TTL_MS = 12_000;
export function validateQueueEntry(entry, now = Date.now()) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  if (typeof entry.peerId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(entry.peerId)) return null;
  if (typeof entry.mode !== 'string' || !/^[a-z0-9-]{1,40}$/.test(entry.mode)) return null;
  if (typeof entry.nick !== 'string' || !entry.nick.trim() || entry.nick.length > 16) return null;
  if (!Number.isSafeInteger(entry.sentAt) || entry.sentAt < 0 || entry.sentAt > now + 5_000 || now - entry.sentAt > QUEUE_ENTRY_TTL_MS) return null;
  return { peerId: entry.peerId, mode: entry.mode, nick: entry.nick.trim(), sentAt: entry.sentAt };
}
export function liveQueueEntries(entries, now = Date.now()) {
  return entries.map(e => validateQueueEntry(e, now)).filter(Boolean);
}
// Recent public matches contain no player or room identifiers.
export const QUICK_HISTORY_LIMIT = 10;
export function readQuickHistory(storage, modeIds) {
  try {
    const rows = JSON.parse(storage.getItem('bedwars.quickHistory') || '[]');
    if (!Array.isArray(rows)) return [];
    return rows.flatMap(row => {
      if (!row || !modeIds.includes(row.mode) || !['win', 'loss', 'draw'].includes(row.result) ||
          !Number.isSafeInteger(row.playedAt) || row.playedAt < 0 || row.playedAt > 8_640_000_000_000_000) return [];
      return [{mode: row.mode, result: row.result, playedAt: row.playedAt}];
    }).slice(0, QUICK_HISTORY_LIMIT);
  } catch { return []; }
}
// Rows are newest first; a draw ends the current win or loss streak.
export function quickHistoryStats(rows) {
  const wins = rows.filter(row => row.result === 'win').length;
  const losses = rows.filter(row => row.result === 'loss').length;
  const kind = rows[0]?.result;
  let streak = 0;
  if (kind === 'win' || kind === 'loss') {
    for (const row of rows) {
      if (row.result !== kind) break;
      streak++;
    }
  }
  return {wins, losses, streak, streakResult: streak ? kind : null};
}
export function saveQuickResult(storage, modeIds, result) {
  const row = readQuickHistory({getItem: () => JSON.stringify([result])}, modeIds)[0];
  if (!row) return false;
  try {
    storage.setItem('bedwars.quickHistory', JSON.stringify([row, ...readQuickHistory(storage, modeIds)].slice(0, QUICK_HISTORY_LIMIT)));
    return true;
  } catch { return false; }
}
export function clearQuickHistory(storage) {
  try { storage.removeItem('bedwars.quickHistory'); return true; } catch { return false; }
}
// Assign team slots to humans in peerId order, bots fill the rest.
export function assignSlots(humanIds, totalSlots) {
  const slots = [];
  const humans = [...humanIds].sort().slice(0, MAX_TEAMS);
  const total = Math.min(MAX_TEAMS, Math.max(totalSlots, humans.length));
  for (let i = 0; i < total; i++) {
    slots.push({ team: i, color: COLORS[i], human: humans[i] || null, bot: !humans[i] });
  }
  return slots;
}
// Auto quality levels, best first. Phones start low and climb only if FPS allows.
export const QUALITY_LEVELS = [
  { name: 'high', pixelRatio: 2, far: 220, fogNear: 70, fogFar: 190 },
  { name: 'medium', pixelRatio: 1.5, far: 170, fogNear: 55, fogFar: 150 },
  { name: 'low', pixelRatio: 1.15, far: 130, fogNear: 40, fogFar: 110 },
  { name: 'potato', pixelRatio: 0.8, far: 105, fogNear: 30, fogFar: 88 },
];
export function initialQuality({ coarse = false, width = 1280 } = {}) {
  if (coarse || width < 700) return 2; // low: capped pixel ratio, short render distance
  if (width < 1100) return 1;
  return 0;
}
export function nextQuality(level, fps) {
  if (fps < 26) return Math.min(QUALITY_LEVELS.length - 1, level + 1);
  if (fps > 57) return Math.max(0, level - 1);
  return level;
}
// Minecraft-style games are landscape only on touch devices: portrait phones
// get a rotate screen and cannot start or play. Desktop windows stay allowed.
export function portraitBlocked({ coarse = false, width = 0, height = 0 } = {}) {
  return coarse === true && height > width;
}
export function canRespawn(bedAlive) { return bedAlive === true; }
// Hypixel sword damage before armor: wooden 5, stone 6, iron 7,
// diamond 8. Sharpened Swords is Sharpness I, +1.25 in Minecraft 1.8.
export const SHARPNESS_DAMAGE = 1.25;
export function attackDamage(swordLevel, sharpness = 0) {
  const tier = Math.min(4, Math.max(1, swordLevel || 1));
  return 4 + tier + (sharpness ? SHARPNESS_DAMAGE : 0);
}
// Hypixel armor is a leather helmet and chestplate plus upgraded
// leggings and boots. Armor points: full leather 7, chain leggings
// and boots 9, iron 11, diamond 13. Each point blocks 4 percent.
// Reinforced Armor puts Protection on all four pieces, so each level
// is 4 EPF and blocks another 16 percent of what gets through.
export const ARMOR_POINTS = [7, 9, 11, 13];
export function mitigatedDamage(raw, armorTier = 0, protection = 0, { bypassArmor = false } = {}) {
  if (!(raw > 0)) return 0;
  const points = bypassArmor || armorTier < 0 ? 0 :
    ARMOR_POINTS[Math.min(3, Math.max(0, armorTier || 0))];
  const epf = Math.min(20, Math.max(0, protection || 0) * 4);
  return raw * (1 - points * 0.04) * (1 - epf * 0.04);
}
// A player who died while the bed lived respawns once even if the bed
// breaks during the 5 second countdown. The next death is final.
export function shouldRespawn(bedAlive, deadT, bedAliveAtDeath = false) {
  return deadT <= 0 && (bedAlive === true || bedAliveAtDeath === true);
}
export function winner(aliveTeams) { return aliveTeams.length === 1 ? aliveTeams[0] : null; }

// History records are intentionally identity-free: { mode, result, eliminations, beds }.
// Invalid records are rejected by the validator and ignored by aggregation.
export function validateMatchHistoryEntry(entry, modeIds) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  if (!Array.isArray(modeIds) || !modeIds.includes(entry.mode)) return null;
  if (entry.result !== 'win' && entry.result !== 'loss') return null;
  if (!Number.isSafeInteger(entry.eliminations) || entry.eliminations < 0) return null;
  if (!Number.isSafeInteger(entry.beds) || entry.beds < 0) return null;
  return { mode: entry.mode, result: entry.result, eliminations: entry.eliminations, beds: entry.beds };
}
// Portable, identity-free summary of one completed match. Versioned so future
// formats can be rejected rather than silently interpreted as this one.
export function validateMatchSummary(summary, modeIds) {
  if (!summary || typeof summary !== 'object' || Array.isArray(summary) ||
      summary.version !== 1 || !Array.isArray(modeIds) ||
      typeof summary.mode !== 'string' || !modeIds.includes(summary.mode) ||
      !['win', 'loss', 'draw'].includes(summary.result) ||
      !Number.isFinite(summary.durationSeconds) || summary.durationSeconds < 0 ||
      !Number.isSafeInteger(summary.eliminations) || summary.eliminations < 0 ||
      !Number.isSafeInteger(summary.beds) || summary.beds < 0) return null;
  return { version: 1, mode: summary.mode, result: summary.result,
    durationSeconds: summary.durationSeconds, eliminations: summary.eliminations, beds: summary.beds };
}
export function exportMatchSummary(summary, modeIds) {
  const value = validateMatchSummary(summary, modeIds);
  if (!value) throw new TypeError('Invalid match summary');
  return JSON.stringify(value, null, 2);
}
export function importMatchSummary(json, modeIds) {
  if (typeof json !== 'string') return null;
  try { return validateMatchSummary(JSON.parse(json), modeIds); }
  catch { return null; }
}
export function aggregateMatchHistory(entries, modeIds) {
  if (!Array.isArray(entries) || !Array.isArray(modeIds)) throw new TypeError('entries and modeIds must be arrays');
  const totals = { matches: 0, wins: 0, losses: 0, eliminations: 0, beds: 0 };
  const perMode = Object.fromEntries(modeIds.map(id => [id, { matches: 0, wins: 0, losses: 0, eliminations: 0, beds: 0, winrate: 0 }]));
  for (const raw of entries) {
    const entry = validateMatchHistoryEntry(raw, modeIds);
    if (!entry) continue;
    const row = perMode[entry.mode];
    totals.matches++; row.matches++;
    if (entry.result === 'win') { totals.wins++; row.wins++; }
    else { totals.losses++; row.losses++; }
    totals.eliminations += entry.eliminations; row.eliminations += entry.eliminations;
    totals.beds += entry.beds; row.beds += entry.beds;
  }
  for (const row of Object.values(perMode)) row.winrate = row.matches ? row.wins / row.matches : 0;
  return { ...totals, winrate: totals.matches ? totals.wins / totals.matches : 0, perMode };
}

// Island grass slab occupies the cell layer centered at y=-0.5 (top at y=0).
// A wool block must never land inside that slab: beside the island it sits at
// bridge level y=-0.5, on the island it sits on top of the grass at y=0.5.
export function isTerrainCell(x, y, z, islands) {
  if (y < -1 || y > 0) return false;
  return islands.some(isl => Math.abs(x - isl.x) < isl.r + 0.5 && Math.abs(z - isl.z) < isl.r + 0.5);
}
export function resolvePlacementTarget(cell, islands) {
  return isTerrainCell(cell.x, cell.y, cell.z, islands) ? { ...cell, y: cell.y + 1 } : cell;
}
// Scaffold fallback for bridging: first free void cell ahead at feet level.
// Grass cells ahead are skipped (the grass itself is walkable), and when the
// player is deep on an island the block lands on top of the grass instead of
// replacing it.
export function scaffoldTarget({ x, z, yaw, feetY, islands, occupied }) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const bridgeY = Math.floor(feetY - 0.5) + 0.5;
  let fallback = null;
  for (const dist of [1.25, 2.25, 3.25]) {
    const cell = { x: Math.round(x + fx * dist), y: bridgeY, z: Math.round(z + fz * dist) };
    if (!fallback) fallback = { ...cell, y: bridgeY + 1 };
    if (isTerrainCell(cell.x, cell.y, cell.z, islands)) continue;
    if (occupied && occupied(cell)) continue;
    return cell;
  }
  return fallback;
}

// ---------- Hypixel Bed Wars model ----------
// Prices and structure follow Hypixel solo/doubles Bed Wars. Item shop
// takes iron, gold and emeralds. Diamonds only buy team upgrades. On
// death a bought sword is lost back to wooden, tier I tools are
// permanent, higher tools drop one tier, armor and shears are
// permanent, resources go to the killer or vanish, and blocks and
// consumables are lost. Nothing drops as an item entity on death.
export const RESPAWN_SECONDS = 5;
export const RESPAWN_INVULN_SECONDS = 1.5;
export const RESOURCE_IDS = ['iron', 'gold', 'diamond', 'emerald'];
// Apply Hypixel death rules in place to an inventory slots array.
// extraStacks are the crafting grid and cursor stack, so they follow
// the same rules instead of dropping. Returns the resource loot for
// the killer; with no killer the caller lets it vanish. Kept gear is
// normalized to one sword, one pickaxe, one axe, one shears and the
// best armor set worn in the chestplate slot, like a Hypixel respawn.
export function applyDeathRules(slots, extraStacks = [], armorSlotIndex = 37) {
  const loot = Object.fromEntries(RESOURCE_IDS.map(id => [id, 0]));
  const combined = [...slots, ...extraStacks.filter(Boolean)];
  const bestIndex = id => {
    let best = -1;
    combined.forEach((st, i) => {
      if (st && st.id === id && (best < 0 || (st.tier ?? 0) > (combined[best].tier ?? 0))) best = i;
    });
    return best;
  };
  const keep = new Set(['sword', 'pick', 'axe', 'shears', 'armor']
    .map(bestIndex).filter(i => i >= 0));
  const kept = [];
  combined.forEach((st, i) => {
    if (!st) return;
    if (RESOURCE_IDS.includes(st.id)) { loot[st.id] += Math.max(0, st.count || 0); return; }
    if (!keep.has(i)) return; // blocks, consumables and duplicates are lost
    const gear = { ...st, count: 1 };
    if (gear.id === 'sword') gear.tier = 1; // bought sword lost, wooden sword back
    if (gear.id === 'pick' || gear.id === 'axe')
      gear.tier = Math.max(1, (gear.tier ?? 1) - 1); // tier I permanent, higher drops a tier
    kept.push({ gear, from: i });
  });
  for (let i = 0; i < slots.length; i++) slots[i] = null;
  const armor = kept.find(k => k.gear.id === 'armor');
  slots[armorSlotIndex] = armor ? armor.gear : { id: 'armor', count: 1, tier: 0 };
  for (const { gear, from } of kept) {
    if (gear.id === 'armor') continue;
    if (from < slots.length && from !== armorSlotIndex && !slots[from]) slots[from] = gear;
    else {
      const empty = slots.findIndex((st, i) => !st && i !== armorSlotIndex);
      if (empty >= 0) slots[empty] = gear;
    }
  }
  if (!kept.some(k => k.gear.id === 'sword')) {
    const empty = slots.findIndex((st, i) => !st && i !== armorSlotIndex);
    if (empty >= 0) slots[empty] = { id: 'sword', count: 1, tier: 1 };
  }
  return loot;
}
export const SWORD_TIERS = ['Wooden Sword', 'Stone Sword', 'Iron Sword', 'Diamond Sword'];
export const ARMOR_TIERS = ['Leather Armor', 'Chainmail Armor', 'Iron Armor', 'Diamond Armor'];
export const BLOCK_TYPES = {
  wool:     { name: 'Wool',            hardness: 0.35, tool: 'shears', blast: 1 },
  clay:     { name: 'Hardened Clay',   hardness: 0.9,  tool: 'pick',   blast: 2 },
  glass:    { name: 'Blast-Proof Glass', hardness: 0.15, tool: 'fist', blast: 99 },
  endstone: { name: 'End Stone',       hardness: 1.8,  tool: 'pick',   blast: 3 },
  wood:     { name: 'Oak Wood Planks', hardness: 1.1,  tool: 'axe',    blast: 2 },
  obsidian: { name: 'Obsidian',        hardness: 6.0,  tool: 'pick',   blast: 99 },
};
export function breakTime(type, { shears = false, pickTier = 0, axeTier = 0, haste = 0 } = {}) {
  const b = BLOCK_TYPES[type] || BLOCK_TYPES.wool;
  let speed = 1;
  if (b.tool === 'shears' && shears) speed = 6;
  if (b.tool === 'pick') speed = 1 + pickTier * 1.6;
  if (b.tool === 'axe') speed = 1 + axeTier * 1.6;
  if (type === 'obsidian' && pickTier < 3) speed = 0.35; // diamond pickaxe work
  return b.hardness / (speed * (1 + haste * 0.35));
}
export function blastBreaks(type, power) {
  const b = BLOCK_TYPES[type] || BLOCK_TYPES.wool;
  return b.blast <= power; // TNT power 3, fireball power 2, glass and obsidian immune
}
// Hypixel solo/doubles item shop. cat groups the shop panel like the NPC menu.
export const ITEM_SHOP = [
  { id: 'wool',     cat: 'Blocks',  name: 'Wool x16',            cost: 4,  res: 'iron',    amount: 16 },
  { id: 'clay',     cat: 'Blocks',  name: 'Hardened Clay x16',  cost: 12, res: 'iron',    amount: 16 },
  { id: 'glass',    cat: 'Blocks',  name: 'Blast-Proof Glass x4', cost: 12, res: 'iron',  amount: 4 },
  { id: 'endstone', cat: 'Blocks',  name: 'End Stone x12',      cost: 24, res: 'iron',    amount: 12 },
  { id: 'wood',     cat: 'Blocks',  name: 'Oak Wood Planks x16', cost: 4, res: 'gold',    amount: 16 },
  { id: 'obsidian', cat: 'Blocks',  name: 'Obsidian x4',        cost: 4,  res: 'emerald', amount: 4 },
  { id: 'sword',    cat: 'Melee',   name: 'Sword Upgrade',      cost: 10, res: 'iron' },
  { id: 'kb',       cat: 'Melee',   name: 'Knockback Stick',    cost: 5,  res: 'gold' },
  { id: 'armor',    cat: 'Armor',   name: 'Armor Upgrade',      cost: 24, res: 'iron' },
  { id: 'shears',   cat: 'Tools',   name: 'Permanent Shears',   cost: 20, res: 'iron' },
  { id: 'pick',     cat: 'Tools',   name: 'Pickaxe Upgrade',    cost: 10, res: 'iron' },
  { id: 'axe',      cat: 'Tools',   name: 'Axe Upgrade',        cost: 10, res: 'iron' },
  { id: 'heal',     cat: 'Utility', name: 'Golden Apple',       cost: 3,  res: 'gold' },
  { id: 'fireball', cat: 'Utility', name: 'Fireball',           cost: 40, res: 'iron' },
  { id: 'tnt',      cat: 'Utility', name: 'TNT',                cost: 4,  res: 'gold' },
  { id: 'pearl',    cat: 'Utility', name: 'Ender Pearl',        cost: 4,  res: 'emerald' },
  { id: 'speed',    cat: 'Potions', name: 'Speed II Potion',    cost: 1,  res: 'emerald' },
  { id: 'jump',     cat: 'Potions', name: 'Jump V Potion',      cost: 1,  res: 'emerald' },
  { id: 'invis',    cat: 'Potions', name: 'Invisibility Potion', cost: 2, res: 'emerald' },
];
// Sword and armor prices change per tier, exactly like the Hypixel shop.
export const SWORD_PRICES = [null, { cost: 10, res: 'iron' }, { cost: 7, res: 'gold' }, { cost: 4, res: 'emerald' }];
export const ARMOR_PRICES = [{ cost: 24, res: 'iron' }, { cost: 12, res: 'gold' }, { cost: 6, res: 'emerald' }]; // chain 24 iron solo/doubles
export const TOOL_PRICES = [{ cost: 10, res: 'iron' }, { cost: 10, res: 'iron' }, { cost: 3, res: 'gold' }, { cost: 6, res: 'gold' }];
// Diamond team upgrades, solo/doubles prices.
export const TEAM_UPGRADES = [
  { id: 'sharp', name: 'Sharpened Swords', costs: [4], desc: 'Sharpness I on all swords' },
  { id: 'prot',  name: 'Reinforced Armor', costs: [2, 4, 8, 16], desc: 'Protection for the whole team' },
  { id: 'haste', name: 'Maniac Miner',     costs: [2, 4], desc: 'Haste, break blocks faster' },
  { id: 'forge', name: 'Forge',            costs: [2, 4, 6, 8], desc: 'Iron, gold, then emeralds at home' },
  { id: 'healpool', name: 'Heal Pool',     costs: [1], desc: 'Regeneration at your base' },
  { id: 'trap',  name: "It's a trap!",     costs: [1], desc: 'Blindness and slowness for intruders' },
];
export const FORGE_NAMES = ['Forge', 'Iron Forge', 'Golden Forge', 'Emerald Forge', 'Molten Forge'];
export const FORGE_MULTIPLIERS = [1, 1.5, 2, 2, 3];
// Timed events in Hypixel order, compressed from 6 minute steps to 2.5
// minute steps so a web match actually reaches bed destruction.
export const EVENT_SCHEDULE = [
  { t: 150, id: 'diamond2', label: 'Diamond Generators II' },
  { t: 300, id: 'emerald2', label: 'Emerald Generators II' },
  { t: 450, id: 'diamond3', label: 'Diamond Generators III' },
  { t: 600, id: 'emerald3', label: 'Emerald Generators III' },
  { t: 750, id: 'beds', label: 'Bed Destruction' },
  { t: 900, id: 'sudden', label: 'Sudden Death' },
  { t: 1050, id: 'end', label: 'Game End' },
];
export function nextEvent(matchT) {
  return EVENT_SCHEDULE.find(e => e.t > matchT) || null;
}
export function formatClock(seconds) {
  const s = Number.isFinite(seconds) ? Math.max(0, Math.ceil(seconds)) : 0; // pex i senis: zegar nigdy NaN
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
// Hypixel solo/doubles generator pacing. Diamond tiers are 30, 23 and
// 12 seconds, emerald tiers are slower at 65, 50 and 35 seconds. The
// home forge drops iron every second and gold every 6 seconds before
// Forge multipliers, and an Emerald Forge adds an emerald a minute.
export function generatorInterval(kind, tier = 0) {
  const t = Number.isFinite(tier) ? Math.min(2, Math.max(0, Math.floor(tier))) : 0;
  if (kind === 'diamond') return [30, 23, 12][t];
  if (kind === 'emerald') return [65, 50, 35][t];
  if (kind === 'gold') return 6;
  if (kind === 'forgeEmerald') return 60;
  return 1; // iron
}
// A full generator stops spawning until someone collects the pile.
export const GENERATOR_CAPS = { iron: 48, gold: 16, diamond: 4, emerald: 2, forgeEmerald: 3 };

// Economy inputs can be affected by match configuration and replicated state.
// Reject invalid prices and clamp resource arithmetic before it reaches inventory.
export function scaledCost(cost, multiplier = 1) {
  if (!Number.isFinite(cost) || !Number.isFinite(multiplier) || cost <= 0 || multiplier <= 0) return null;
  const result = Math.ceil(cost * multiplier);
  return Number.isSafeInteger(result) && result > 0 ? result : null;
}
export function canPurchase({ alive, ended = false, balance, cost, level = 0, maxLevel = Infinity }) {
  return alive === true && ended !== true && Number.isFinite(balance) && balance >= 0 &&
    Number.isSafeInteger(cost) && cost > 0 && Number.isFinite(level) && level >= 0 &&
    level < maxLevel && balance >= cost;
}
export function cappedResourceCount(count, cap = 2304) {
  if (!Number.isFinite(count) || !Number.isFinite(cap) || cap < 0) return 0;
  return Math.min(Math.floor(cap), Math.max(0, Math.floor(count)));
}

// Untrusted match snapshots are checked before they are applied. The helper
// returns a fresh, normalized value so callers never mutate the network object.
const MATCH_ITEM_IDS = new Set([
  ...ITEM_SHOP.map(item => item.id), ...RESOURCE_IDS,
  'stick', 'crafting_table', 'shield', 'wooden_sword', 'stone_sword',
]);
export const MATCH_STACK_LIMITS = Object.freeze({
  wool: 64, clay: 64, glass: 64, endstone: 64, wood: 64, obsidian: 64,
  tnt: 64, heal: 64, fireball: 64, iron: 64, gold: 64, diamond: 64,
  emerald: 64, stick: 64, crafting_table: 64, pearl: 16,
  sword: 1, pick: 1, axe: 1, shears: 1, kb: 1, armor: 1,
  speed: 1, jump: 1, invis: 1, shield: 1,
});
export function validateMatchStack(stack, { itemIds = MATCH_ITEM_IDS, limits = MATCH_STACK_LIMITS } = {}) {
  if (stack === null) return { ok: true, value: null };
  if (!stack || typeof stack !== 'object' || Array.isArray(stack) ||
      typeof stack.id !== 'string' || !itemIds.has(stack.id) ||
      !Number.isSafeInteger(stack.count) || stack.count < 1) return { ok: false, value: null };
  const cap = limits[stack.id] ?? 64;
  if (!Number.isSafeInteger(cap) || cap < 1 || stack.count > cap) return { ok: false, value: null };
  if (stack.tier !== undefined && (!Number.isSafeInteger(stack.tier) || stack.tier < 0 || stack.tier > 4))
    return { ok: false, value: null };
  return { ok: true, value: { ...stack } };
}

export function validateMatchPlayer(player, { modeIds, itemIds = MATCH_ITEM_IDS, limits = MATCH_STACK_LIMITS } = {}) {
  if (!player || typeof player !== 'object' || Array.isArray(player)) return { ok: false, value: null };
  const finite = ['x', 'y', 'z', 'hp', 'deadT'];
  if (typeof player.id !== 'string' || !player.id || player.id.length > 128 ||
      !Number.isInteger(player.team) || player.team < 0 || player.team >= MAX_TEAMS ||
      // Remote snapshots are applied directly to a THREE.Vector3. Treat a
      // partial position as invalid instead of letting undefined become NaN.
      !['x', 'y', 'z'].every(k => Number.isFinite(player[k])) ||
      finite.some(k => player[k] !== undefined && (!Number.isFinite(player[k]) || player[k] < 0 && ['hp', 'deadT'].includes(k))) ||
      (player.alive !== undefined && typeof player.alive !== 'boolean') ||
      (player.eliminated !== undefined && typeof player.eliminated !== 'boolean') ||
      (player.bedAlive !== undefined && typeof player.bedAlive !== 'boolean') ||
      (player.nick !== undefined && typeof player.nick !== 'string') ||
      (player.mode !== undefined && modeIds && !modeIds.has(player.mode))) return { ok: false, value: null };
  const value = { ...player };
  if (player.inventory !== undefined) {
    if (!Array.isArray(player.inventory) || player.inventory.length > 41) return { ok: false, value: null };
    const checked = player.inventory.map(st => validateMatchStack(st, { itemIds, limits }));
    if (checked.some(st => !st.ok)) return { ok: false, value: null };
    value.inventory = checked.map(st => st.value);
  }
  return { ok: true, value };
}

export function validateMatchState(state, { modeIds, itemIds = MATCH_ITEM_IDS, limits = MATCH_STACK_LIMITS } = {}) {
  if (!state || typeof state !== 'object' || Array.isArray(state) ||
      !Number.isFinite(state.matchT) || state.matchT < 0 ||
      (state.mode !== undefined && modeIds && !modeIds.has(state.mode)) ||
      !Array.isArray(state.players) || !Array.isArray(state.beds) || state.beds.length > MAX_TEAMS)
    return { ok: false, value: null };
  const players = state.players.map(p => validateMatchPlayer(p, { modeIds, itemIds, limits }));
  if (players.some(p => !p.ok)) return { ok: false, value: null };
  // A snapshot is a roster, not a bag of independent entities. Duplicate
  // identities or multiple beds for one team make elimination and winner
  // checks ambiguous, so reject the whole snapshot before it is applied.
  const playerIds = new Set();
  for (const { value: player } of players) {
    if (playerIds.has(player.id)) return { ok: false, value: null };
    playerIds.add(player.id);
  }
  const beds = state.beds.map(b => {
    if (!b || typeof b !== 'object' || !Number.isInteger(b.team) || b.team < 0 || b.team >= MAX_TEAMS ||
        typeof b.alive !== 'boolean' || (b.hp !== undefined && (!Number.isFinite(b.hp) || b.hp < 0))) return null;
    return { ...b };
  });
  if (beds.some(b => b === null)) return { ok: false, value: null };
  const bedTeams = new Set();
  for (const bed of beds) {
    if (bedTeams.has(bed.team)) return { ok: false, value: null };
    bedTeams.add(bed.team);
  }
  if (players.some(({ value: player }) => !bedTeams.has(player.team))) return { ok: false, value: null };
  return { ok: true, value: { ...state, players: players.map(p => p.value), beds } };
}

// Frame time is a simulation input: zero is a true no-op and long pauses are
// bounded so a resumed tab cannot advance match timers or generators in a burst.
export function safeTickDelta(dt, max = 0.1) {
  if (!Number.isFinite(dt) || !Number.isFinite(max) || max < 0) return 0;
  return Math.min(max, Math.max(0, dt));
}

// Network snapshots are sent periodically and can arrive late or more than
// once. Only a strictly newer, bounded sequence may update a remote player.
export function acceptsMatchSequence(lastSequence, incomingSequence) {
  if (!Number.isSafeInteger(incomingSequence) || incomingSequence < 0) return false;
  if (lastSequence === null || lastSequence === undefined) return true;
  return Number.isSafeInteger(lastSequence) && lastSequence >= 0 && incomingSequence > lastSequence;
}

// Remote combat events are untrusted too. Keep damage within the game's
// current maximum (diamond sword plus Sharpness I) and require distinct,
// bounded player ids before the event reaches damage().
export const MAX_MATCH_HIT_DAMAGE = 10;
export function validateMatchHit(hit) {
  if (!hit || typeof hit !== 'object' || Array.isArray(hit) ||
      typeof hit.target !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(hit.target) ||
      typeof hit.from !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(hit.from) ||
      hit.target === hit.from || !Number.isFinite(hit.dmg) || hit.dmg <= 0 ||
      hit.dmg > MAX_MATCH_HIT_DAMAGE) return { ok: false, value: null };
  return { ok: true, value: { target: hit.target, from: hit.from, dmg: hit.dmg } };
}


// Minecraft inventory, crafting and item entity core lives in the shared
// PawCraft framework (vendored pawcraft.js, canonical antlerpaw/pawcraft,
// byte-identical copy, check with pawcraft tools/check-vendored.mjs).
// Re-exported here so game code and tests keep one import site.
export {
  PAWCRAFT_VERSION, HOTBAR_START, HOTBAR_SIZE, MAIN_START, MAIN_SIZE,
  ARMOR_START, ARMOR_SIZE, OFFHAND_SLOT, SLOT_COUNT, INVENTORY_SIZE,
  maxStack, makeStack, cloneStack, createInventory, selectSlot, cycleHotbar,
  selectedStack, addItem, removeItem, countItem, isEmpty, dropSelected,
  clickSlot, shiftClick, gatherStack, matchRecipe, craftFromGrid,
  recipeLayout, recipeIngredientCounts, availableRecipeSets, fillRecipeGrid,
  takeCraftOutput, moveStackToGrid, dragDistribute, swapSlots,
  swapWithOffhand, swapHands,
  createItemEntity, mergeItemEntities, tickItemEntities, pickupItemEntities,
  TICK_SECONDS, PICKUP_DELAY_DROP, PICKUP_DELAY_THROW, PICKUP_DELAY_DROPPED,
  PICKUP_DELAY_THROWN, ITEM_DESPAWN_SECONDS, ITEM_MERGE_RADIUS, PICKUP_BOX,
  canFit, canAddItem, hasItemAnywhere,
  PLAYER_WIDTH, PLAYER_HEIGHT, PLAYER_EYE_HEIGHT,
  REACH_SURVIVAL, REACH_CREATIVE, playerAABB, blockAABB, aabbIntersects,
  eyePosition, lookDirection, voxelRaycast, canPlaceBlock, stepPhysics,
  miningSeconds, breakStage, createMiningState, tickMining,
  movementSpeed, fallDamage, damageDurability, shieldBlock, pickBlock,
  createChunkStore, createPlayerStats, eatFood, addExhaustion, canSprint,
  tickSurvival, xpForLevel, xpToNextLevel, levelFromXp, addXp, spendLevels,
  splitXpOrbs, enchantingOffers, armorReducedDamage, applyEffect,
  brewPotion, createBrewingStand, brewingStandCanBrew,
  tickBrewingStand, advanceBrewingStand, BREW_TICKS,
  BREW_FUEL_PER_POWDER, SPLASH_RADIUS, LINGERING_RADIUS,
  LINGERING_TICKS, splashPotionEffect, splashPotionTargets,
  createLingeringCloud, tickLingeringCloud, advanceLingeringCloud, createTrade, doTrade, timeOfDay, canMobSpawn, canHarvest,
  fluidFlow, explosionDamage, portalFrameValid, createRedstone, rsSet,
  rsGet, rsTick, rsPower, containerSignal,
  createVillager, villagerTrade, villagerRestock, villagerDesign,
  villagerGossip, villagerBreed, createWanderingTrader, raidWaves,
  tickMovement, fluidContact, tickFluidInteractions, tickFluidSources, tickFluidFlow,
  FLUID_TICK_RATES, fluidTickRate, createFluidWorld, setFluidCell, tickFluidWorld,
  GAME_TICKS_PER_SECOND, advanceFluidWorld, notifyFluidNeighborUpdate,
} from './pawcraft.js';
