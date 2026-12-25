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
// Melee damage by sword level. Level 1 kills a 20 hp player in 4 hits.
export function attackDamage(swordLevel) { return 3 + Math.max(1, swordLevel) * 2; }
// Respawn is decided when the timer ends, not when the player died:
// a bed destroyed during the countdown means final elimination.
export function shouldRespawn(bedAlive, deadT) { return bedAlive === true && deadT <= 0; }
export function winner(aliveTeams) { return aliveTeams.length === 1 ? aliveTeams[0] : null; }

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
// Prices and structure follow Hypixel solo/doubles Bed Wars, scaled in time
// for a short web match. Item shop takes iron, gold and emeralds. Diamonds
// only buy team upgrades. Armor and shears are permanent, swords and tools
// drop one tier on death, resources are lost on death.
export const RESPAWN_SECONDS = 5;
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
  { id: 'armor',    cat: 'Armor',   name: 'Armor Upgrade',      cost: 40, res: 'iron' },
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
export const ARMOR_PRICES = [{ cost: 40, res: 'iron' }, { cost: 12, res: 'gold' }, { cost: 6, res: 'emerald' }];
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
  const s = Math.max(0, Math.ceil(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
// Seconds between drops at a contested generator, by event tier.
export function generatorInterval(kind, tier) {
  if (kind === 'diamond') return [7, 5, 3.5][Math.min(2, tier)] || 7;
  return [9, 6.5, 4.5][Math.min(2, tier)] || 9; // emerald, middle
}

// ---------- Minecraft inventory core ----------
// Mechanics copied 1:1 from the Minecraft wiki (see README sources):
// 4 armor slots, 27 storage slots, 9 hotbar slots, 1 offhand slot,
// most items stack to 64, ender pearls (like snowballs and eggs) to 16,
// tools, weapons, armor and potions do not stack (max 1).
export const HOTBAR_SIZE = 9;
export const MAIN_SIZE = 27;
export const INVENTORY_SIZE = 36; // slots 0-8 hotbar, 9-35 main storage
export const ARMOR_SIZE = 4;
export const STACK_16 = new Set(['pearl', 'snowball', 'egg', 'sign']);
export const STACK_1 = new Set(['sword', 'pick', 'axe', 'shears', 'kb', 'armor',
  'speed', 'jump', 'invis', 'potion']);
export const ITEM_NAMES = {
  wool: 'Wool', clay: 'Hardened Clay', glass: 'Blast-Proof Glass',
  endstone: 'End Stone', wood: 'Oak Wood Planks', obsidian: 'Obsidian',
  sword: 'Sword', kb: 'Knockback Stick', armor: 'Armor', shears: 'Shears',
  pick: 'Pickaxe', axe: 'Axe', heal: 'Golden Apple', fireball: 'Fireball',
  tnt: 'TNT', pearl: 'Ender Pearl', speed: 'Speed II Potion',
  jump: 'Jump V Potion', invis: 'Invisibility Potion',
  iron: 'Iron Ingot', gold: 'Gold Ingot', diamond: 'Diamond', emerald: 'Emerald',
  stick: 'Stick', crafting_table: 'Crafting Table',
};
export const BLOCK_ITEM_IDS = ['wool', 'clay', 'glass', 'endstone', 'wood', 'obsidian', 'crafting_table'];
export const RESOURCE_IDS = ['iron', 'gold', 'diamond', 'emerald'];
// Hypixel permanent gear: cannot be dropped with Q, kept or downgraded on death.
export const PERMANENT_IDS = new Set(['sword', 'pick', 'axe', 'shears', 'armor']);
export function maxStack(id) {
  if (STACK_1.has(id)) return 1;
  if (STACK_16.has(id)) return 16;
  return 64;
}
export function makeStack(id, count = 1, tier = undefined) {
  const s = { id, count };
  if (tier !== undefined) s.tier = tier;
  return s;
}
export function cloneStack(s) { return s ? { ...s } : null; }
export function sameStack(a, b) {
  return !!a && !!b && a.id === b.id && (a.tier ?? null) === (b.tier ?? null);
}
export function stackName(s) {
  if (!s) return 'Empty hand';
  if (s.id === 'sword') return SWORD_TIERS[(s.tier ?? 1) - 1] || 'Sword';
  if (s.id === 'armor') return ARMOR_TIERS[s.tier ?? 0] || 'Armor';
  if (s.id === 'pick') return ['Wooden Pickaxe', 'Stone Pickaxe', 'Iron Pickaxe', 'Diamond Pickaxe'][(s.tier ?? 1) - 1] || 'Pickaxe';
  if (s.id === 'axe') return ['Wooden Axe', 'Stone Axe', 'Iron Axe', 'Diamond Axe'][(s.tier ?? 1) - 1] || 'Axe';
  return ITEM_NAMES[s.id] || s.id;
}
// Fresh Hypixel start as real items: wooden sword in hotbar slot 1,
// leather armor worn in the chestplate armor slot, everything else empty.
export function createInventory() {
  const inv = {
    slots: Array(INVENTORY_SIZE).fill(null),
    armor: Array(ARMOR_SIZE).fill(null),
    offhand: null,
    selected: 0,
    cursor: null,
  };
  inv.slots[0] = makeStack('sword', 1, 1);
  inv.armor[1] = makeStack('armor', 1, 0); // chestplate slot
  return inv;
}
export function selectedStack(inv) { return inv.slots[inv.selected] || null; }
// Add a stack: merge into existing stacks first (hotbar then main),
// then empty hotbar slots, then empty main slots. Returns leftover count.
export function addItem(inv, stack) {
  if (!stack || stack.count <= 0) return 0;
  let left = stack.count;
  const max = maxStack(stack.id);
  for (const i of [...range(0, 9), ...range(9, 36)]) {
    if (left <= 0) break;
    const s = inv.slots[i];
    if (s && sameStack(s, stack) && s.count < max) {
      const move = Math.min(max - s.count, left);
      s.count += move; left -= move;
    }
  }
  for (const i of [...range(0, 9), ...range(9, 36)]) {
    if (left <= 0) break;
    if (!inv.slots[i]) {
      const move = Math.min(max, left);
      inv.slots[i] = makeStack(stack.id, move, stack.tier);
      left -= move;
    }
  }
  return left;
}
function range(a, b) { const r = []; for (let i = a; i < b; i++) r.push(i); return r; }
export function canAddItem(inv, stack) {
  const max = maxStack(stack.id);
  let space = 0;
  for (const s of inv.slots) {
    if (!s) space += max;
    else if (sameStack(s, stack)) space += Math.max(0, max - s.count);
  }
  return space >= stack.count;
}
export function countItem(inv, id, tier = undefined) {
  let n = 0;
  for (const s of inv.slots)
    if (s && s.id === id && (tier === undefined || (s.tier ?? null) === tier)) n += s.count;
  return n;
}
// Remove exactly count items, or nothing when there are not enough.
export function removeItem(inv, id, count) {
  if (countItem(inv, id) < count) return false;
  let left = count;
  for (let i = 0; i < inv.slots.length && left > 0; i++) {
    const s = inv.slots[i];
    if (!s || s.id !== id) continue;
    const take = Math.min(s.count, left);
    s.count -= take; left -= take;
    if (s.count <= 0) inv.slots[i] = null;
  }
  return true;
}
export function findStack(inv, id) {
  const i = inv.slots.findIndex(s => s && s.id === id);
  return i < 0 ? null : { index: i, stack: inv.slots[i] };
}
// Generic Minecraft slot click on any container array plus a cursor holder.
// Left click: pick up / place the whole stack, merge, or swap.
// Right click: pick up half (odd stack, cursor gets the larger half),
// place exactly one item, or swap with a different stack.
export function clickArraySlot(arr, idx, holder, button = 0) {
  const slot = arr[idx] || null;
  const cursor = holder.cursor || null;
  if (button === 2) {
    if (!cursor && slot) {
      const take = Math.ceil(slot.count / 2);
      holder.cursor = makeStack(slot.id, take, slot.tier);
      slot.count -= take;
      if (slot.count <= 0) arr[idx] = null;
    } else if (cursor && !slot) {
      arr[idx] = makeStack(cursor.id, 1, cursor.tier);
      cursor.count -= 1;
      if (cursor.count <= 0) holder.cursor = null;
    } else if (cursor && slot && sameStack(cursor, slot)) {
      if (slot.count < maxStack(slot.id)) {
        slot.count += 1; cursor.count -= 1;
        if (cursor.count <= 0) holder.cursor = null;
      }
    } else if (cursor && slot) {
      arr[idx] = cursor; holder.cursor = slot;
    }
    return holder.cursor;
  }
  // left click
  if (!cursor && slot) { holder.cursor = slot; arr[idx] = null; }
  else if (cursor && !slot) { arr[idx] = cursor; holder.cursor = null; }
  else if (cursor && slot && sameStack(cursor, slot)) {
    const move = Math.min(maxStack(slot.id) - slot.count, cursor.count);
    slot.count += move; cursor.count -= move;
    if (cursor.count <= 0) holder.cursor = null;
  } else if (cursor && slot) { arr[idx] = cursor; holder.cursor = slot; }
  return holder.cursor;
}
export function clickSlot(inv, idx, button = 0) {
  return clickArraySlot(inv.slots, idx, inv, button);
}
export function clickArmorSlot(inv, idx, button = 0) {
  return clickArraySlot(inv.armor, idx, inv, button);
}
export function clickOffhand(inv, button = 0) {
  const arr = [inv.offhand];
  clickArraySlot(arr, 0, inv, button);
  inv.offhand = arr[0];
  return inv.cursor;
}
// Shift click: hotbar stack moves to main storage and back, merging into
// matching stacks first, then empty slots. Leftover stays in place.
export function shiftClickSlot(inv, idx) {
  const s = inv.slots[idx];
  if (!s) return false;
  const targets = idx < 9 ? range(9, 36) : range(0, 9);
  let left = s.count;
  const max = maxStack(s.id);
  for (const i of targets) {
    if (left <= 0) break;
    const t = inv.slots[i];
    if (t && sameStack(t, s) && t.count < max) {
      const move = Math.min(max - t.count, left);
      t.count += move; left -= move;
    }
  }
  for (const i of targets) {
    if (left <= 0) break;
    if (!inv.slots[i]) {
      const move = Math.min(max, left);
      inv.slots[i] = makeStack(s.id, move, s.tier);
      left -= move;
    }
  }
  if (left <= 0) inv.slots[idx] = null;
  else s.count = left;
  return left < s.count || left === 0;
}
// Double click: gather matching stacks from the whole inventory onto the
// cursor, up to one full stack.
export function gatherToCursor(inv, idx = -1) {
  if (!inv.cursor && idx >= 0 && inv.slots[idx]) clickSlot(inv, idx, 0);
  const cursor = inv.cursor;
  if (!cursor) return null;
  const max = maxStack(cursor.id);
  for (let i = 0; i < inv.slots.length && cursor.count < max; i++) {
    const s = inv.slots[i];
    if (!s || !sameStack(s, cursor)) continue;
    const move = Math.min(max - cursor.count, s.count);
    s.count -= move; cursor.count += move;
    if (s.count <= 0) inv.slots[i] = null;
  }
  return cursor;
}
// Number key while hovering a slot swaps it with that hotbar slot.
export function swapWithHotbar(inv, idx, hotbarIdx) {
  if (hotbarIdx < 0 || hotbarIdx > 8 || idx === hotbarIdx) return false;
  const t = inv.slots[idx];
  inv.slots[idx] = inv.slots[hotbarIdx];
  inv.slots[hotbarIdx] = t;
  return true;
}
// Q drops one item from the selected slot, Ctrl+Q the whole stack.
// Returns the dropped stack, or null for an empty hand.
export function dropFromSelected(inv, wholeStack = false) {
  const s = selectedStack(inv);
  if (!s) return null;
  if (wholeStack || s.count === 1) {
    inv.slots[inv.selected] = null;
    return s;
  }
  s.count -= 1;
  return makeStack(s.id, 1, s.tier);
}
export function consumeSelected(inv, n = 1) {
  const s = selectedStack(inv);
  if (!s || s.count < n) return false;
  s.count -= n;
  if (s.count <= 0) inv.slots[inv.selected] = null;
  return true;
}
// ---------- Crafting ----------
// Shaped recipes can slide anywhere in the grid and mirror horizontally.
// Shapeless recipes match in any arrangement. Grid is a flat array of
// stacks or null, size 2 (inventory) or 3 (crafting table).
export const RECIPES = [
  { id: 'stick', shaped: true, pattern: [['wood'], ['wood']],
    result: makeStack('stick', 4) },
  { id: 'crafting_table', shaped: true,
    pattern: [['wood', 'wood'], ['wood', 'wood']],
    result: makeStack('crafting_table', 1) },
  { id: 'wooden_pickaxe', shaped: true,
    pattern: [['wood', 'wood', 'wood'], [null, 'stick', null], [null, 'stick', null]],
    result: makeStack('pick', 1, 1) },
  { id: 'wooden_sword', shaped: true,
    pattern: [['wood'], ['wood'], ['stick']],
    result: makeStack('sword', 1, 1) },
  { id: 'wooden_axe', shaped: true,
    pattern: [['wood', 'wood'], ['wood', 'stick'], [null, 'stick']],
    result: makeStack('axe', 1, 1) },
];
function trimGrid(grid, size) {
  let minX = size, maxX = -1, minY = size, maxY = -1;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (grid[y * size + x]) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
  }
  if (maxX < 0) return null;
  const rows = [];
  for (let y = minY; y <= maxY; y++) {
    const row = [];
    for (let x = minX; x <= maxX; x++) {
      const s = grid[y * size + x];
      row.push(s ? s.id : null);
    }
    rows.push(row);
  }
  return rows;
}
function patternMatches(rows, pattern) {
  if (rows.length !== pattern.length) return false;
  for (let y = 0; y < rows.length; y++) {
    if (rows[y].length !== pattern[y].length) return false;
    for (let x = 0; x < rows[y].length; x++)
      if (rows[y][x] !== pattern[y][x]) return false;
  }
  return true;
}
export function matchRecipe(grid, size) {
  const rows = trimGrid(grid, size);
  if (!rows) return null;
  const ids = grid.filter(Boolean).map(s => s.id).sort();
  for (const r of RECIPES) {
    if (r.shaped) {
      const mirrored = r.pattern.map(row => [...row].reverse());
      if (patternMatches(rows, r.pattern) || patternMatches(rows, mirrored))
        return cloneStack(r.result);
    } else if (JSON.stringify(ids) === JSON.stringify([...r.ingredients].sort())) {
      return cloneStack(r.result);
    }
  }
  return null;
}
// Taking the output consumes one item from every occupied grid slot.
export function consumeCraftGrid(grid) {
  for (let i = 0; i < grid.length; i++) {
    if (!grid[i]) continue;
    grid[i].count -= 1;
    if (grid[i].count <= 0) grid[i] = null;
  }
}
// ---------- Item entities ----------
// Wiki numbers: dropped items can be picked up after 10 ticks (0.5s),
// player thrown items after 40 ticks (2s), item entities despawn after
// 6000 ticks (5 minutes), identical stackable entities within 0.75 block
// merge when the sum fits one stack, and the pickup box reaches about
// 1 block horizontally and 0.5 block vertically past the player.
export const TICK_SECONDS = 0.05;
export const PICKUP_DELAY_DROPPED = 10 * TICK_SECONDS;
export const PICKUP_DELAY_THROWN = 40 * TICK_SECONDS;
export const ITEM_DESPAWN_SECONDS = 6000 * TICK_SECONDS;
export const ITEM_MERGE_RADIUS = 0.75;
export const PICKUP_BOX_HORIZONTAL = 1;
export const PICKUP_BOX_VERTICAL = 0.5;
export function canMergeEntities(a, b) {
  if (!a || !b || !sameStack(a.stack, b.stack)) return false;
  if (a.stack.count + b.stack.count > maxStack(a.stack.id)) return false;
  const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
  return Math.hypot(dx, dy, dz) <= ITEM_MERGE_RADIUS;
}
export function mergeEntities(a, b) {
  if (!canMergeEntities(a, b)) return false;
  a.stack.count += b.stack.count;
  a.age = Math.min(a.age || 0, b.age || 0);
  a.pickupDelay = Math.min(a.pickupDelay || 0, b.pickupDelay || 0);
  b.stack.count = 0;
  return true;
}
export function inPickupBox(item, player) {
  return Math.abs(item.x - player.x) <= PICKUP_BOX_HORIZONTAL + 0.3 &&
    Math.abs(item.z - player.z) <= PICKUP_BOX_HORIZONTAL + 0.3 &&
    Math.abs(item.y - player.y) <= PICKUP_BOX_VERTICAL + 1;
}
