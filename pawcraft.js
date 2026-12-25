// PawCraft framework 0.1.0
// Canonical repo: antlerpaw/pawcraft
// This is a vendored copy. Keep it byte-identical with the copy in other
// Antler & Paw games (Bedwars, Skyblock) and sync changes through the
// canonical repo instead of forking the core per game.
// Shared Minecraft mechanics: inventory, stacks, slot clicks, crafting
// and item entities, copied 1:1 from the Minecraft wiki. Games build
// their own UI, world and rules on top of this core.
export const PAWCRAFT_VERSION = '0.1.0';
export const PAWCRAFT_SWORD_TIERS = ['Wooden Sword', 'Stone Sword', 'Iron Sword', 'Diamond Sword'];
export const PAWCRAFT_ARMOR_TIERS = ['Leather Armor', 'Chainmail Armor', 'Iron Armor', 'Diamond Armor'];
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
  if (s.id === 'sword') return PAWCRAFT_SWORD_TIERS[(s.tier ?? 1) - 1] || 'Sword';
  if (s.id === 'armor') return PAWCRAFT_ARMOR_TIERS[s.tier ?? 0] || 'Armor';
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

// ---------- PawCraft framework API aliases and helpers ----------
// Stable contract names for derived games. The longer names above stay
// for readability inside this file.
export const PICKUP_DELAY_DROP = PICKUP_DELAY_DROPPED;
export const PICKUP_DELAY_THROW = PICKUP_DELAY_THROWN;
export const shiftClick = shiftClickSlot;
export const gatherStack = gatherToCursor;
export const mergeItemEntities = mergeEntities;
// Craft from a grid. Without an inventory, consumes the grid once and
// returns the result stack. With an inventory, adds the result to it
// (nothing is consumed when it does not fit). With shift, crafts again
// and again while the recipe still matches and the result fits, like
// shift clicking the Minecraft crafting output.
export function craftFromGrid(grid, size, { inventory = null, shift = false } = {}) {
  let crafted = null;
  let times = 0;
  for (;;) {
    const result = matchRecipe(grid, size);
    if (!result) break;
    if (inventory && !canAddItem(inventory, result)) break;
    consumeCraftGrid(grid);
    times += 1;
    if (inventory) addItem(inventory, result);
    else { crafted = result; break; }
    if (!shift) { crafted = result; break; }
    crafted = result;
  }
  if (!times) return null;
  return { result: crafted, times };
}
// One item entity tick for any PawCraft game. Entities are plain objects
// {stack, x, y, z, vx, vy, vz, age, pickupDelay}. Gravity pulls them to
// groundTop(x, z) + 0.25, nearby identical stacks merge, entities older
// than the despawn time or fallen into the void are removed. Returns the
// surviving entities; games sync their meshes from the same objects.
export function tickItemEntities(entities, dt, { groundTop = () => -100, gravity = 18 } = {}) {
  const alive = [];
  for (const e of entities) {
    if (!e.stack || e.stack.count <= 0) continue;
    e.age = (e.age || 0) + dt;
    e.pickupDelay = Math.max(0, (e.pickupDelay || 0) - dt);
    if (e.age >= ITEM_DESPAWN_SECONDS || e.y < -30) continue;
    e.vy = (e.vy || 0) - gravity * dt;
    e.x += (e.vx || 0) * dt;
    e.y += e.vy * dt;
    e.z += (e.vz || 0) * dt;
    e.vx = (e.vx || 0) * 0.92;
    e.vz = (e.vz || 0) * 0.92;
    const ground = groundTop(e.x, e.z);
    if (ground > -50 && e.y < ground + 0.25) {
      e.y = ground + 0.25;
      e.vy = 0;
      e.vx *= 0.7; e.vz *= 0.7;
    }
    alive.push(e);
  }
  for (let i = 0; i < alive.length; i++)
    for (let j = alive.length - 1; j > i; j--)
      if (mergeEntities(alive[i], alive[j])) alive.splice(j, 1);
  return alive;
}
// Pick an item entity up into an inventory when the delay has passed and
// the player is inside the Minecraft pickup box. Only what fits is
// taken, the leftover stays in the world. Returns the picked count.
export function tryPickupItem(inv, entity, player) {
  if (!entity || !entity.stack || entity.stack.count <= 0) return 0;
  if ((entity.pickupDelay || 0) > 0) return 0;
  if (!inPickupBox(entity, player)) return 0;
  const before = entity.stack.count;
  const leftover = addItem(inv, entity.stack);
  entity.stack.count = leftover;
  return before - leftover;
}
