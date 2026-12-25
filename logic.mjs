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
} from './pawcraft.js';
