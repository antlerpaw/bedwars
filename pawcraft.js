// PawCraft 0.4.0
// Common Minecraft clone framework for Antler & Paw derived games.
// Hand coded, no dependencies, no copied Minecraft assets, textures or code.
// Mechanics follow the public wiki descriptions linked in README.md.
// Works in the browser and in Node (ES module).
//
// Slot layout (41 slots total):
//   0..8    hotbar (selected slot is the hand)
//   9..35   main inventory (27 slots, 3 rows of 9)
//   36..39  armor (helmet, chestplate, leggings, boots)
//   40      offhand
// A stack is { id, count, tier? }. An empty slot is null.

export const PAWCRAFT_VERSION = '0.4.0';

export const HOTBAR_START = 0;
export const HOTBAR_SIZE = 9;
export const MAIN_START = 9;
export const MAIN_SIZE = 27;
export const ARMOR_START = 36;
export const ARMOR_SIZE = 4;
export const OFFHAND_SLOT = 40;
export const SLOT_COUNT = 41;

export const PICKUP_DELAY_DROP = 0.5; // 10 ticks, block/mob drops
export const PICKUP_DELAY_THROW = 2; // 40 ticks, player thrown with Q
export const ITEM_DESPAWN_SECONDS = 300; // 6000 ticks, 5 minutes
export const ITEM_MERGE_RADIUS = 0.75; // 3/4 block
// Pickup box around the player position: 1 block horizontal, 1.5 vertical.
// pickupItemEntities uses exactly this box unless opts override it.
export const PICKUP_BOX = { horizontal: 1, vertical: 1.5 };

// ---------------------------------------------------------------- stacks

function defOf(id, defs) {
  if (!defs) return null;
  if (defs instanceof Map) return defs.get(id) || null;
  if (Array.isArray(defs)) return defs.find((d) => d && d.id === id) || null;
  if (typeof defs === 'object') {
    if (defs.defs) return defOf(id, defs.defs);
    return defs[id] || null;
  }
  return null;
}

// Stack limit for an item id: 64 for most items, 16 for throwables and
// similar, 1 for durability items, filled buckets and potions.
// Pass defs (object, Map or array of {id, maxStack}) to override per game.
export function maxStack(id, defs) {
  const def = defOf(id, defs);
  if (def) {
    const m = def.maxStack ?? def.stack ?? def.stackSize;
    if (Number.isFinite(m) && m > 0) return Math.floor(m);
  }
  const s = String(id).toLowerCase();
  if (/(sword|pickaxe|axe|shovel|hoe|helmet|chestplate|leggings|boots|bow|crossbow|shield|shears|fishing_rod|flint_and_steel|potion|water_bucket|lava_bucket|milk_bucket|elytra|trident|mace)$/.test(s)) return 1;
  if (/(snowball|egg|ender_pearl|pearl|sign|bucket)$/.test(s) || s.includes('snowball')) return 16;
  return 64;
}

export function makeStack(id, count = 1, tier) {
  const stack = { id, count };
  if (tier !== undefined) stack.tier = tier;
  return stack;
}

function sameKind(a, b) {
  return !!a && !!b && a.id === b.id && (a.tier ?? null) === (b.tier ?? null);
}

// Equipment slot for an item id by suffix rule: helmet, chestplate,
// leggings and boots go to armor slots 36..39, shield goes to the
// offhand slot 40. Returns the absolute slot index, or -1 when the item
// is not equipment. A game may pass armorSlotFor(id) returning a relative
// armor slot 0..3 to map extra ids (for example a single armor item);
// a mapped slot wins, otherwise the suffix rules apply.
export function equipmentSlotFor(id, armorSlotFor) {
  const mapper = typeof armorSlotFor === 'function'
    ? armorSlotFor
    : armorSlotFor && typeof armorSlotFor.armorSlotFor === 'function'
      ? armorSlotFor.armorSlotFor
      : null;
  if (mapper) {
    const rel = mapper(id);
    if (Number.isInteger(rel) && rel >= 0 && rel < ARMOR_SIZE)
      return ARMOR_START + rel;
  }
  const s = String(id || '').toLowerCase();
  if (/(^|[_:-])helmet$/.test(s)) return ARMOR_START;
  if (/(^|[_:-])chestplate$/.test(s)) return ARMOR_START + 1;
  if (/(^|[_:-])leggings$/.test(s)) return ARMOR_START + 2;
  if (/(^|[_:-])boots$/.test(s)) return ARMOR_START + 3;
  if (/(^|[_:-])shield$/.test(s)) return OFFHAND_SLOT;
  return -1;
}

// ------------------------------------------------------------- inventory

export function createInventory(selected = 0) {
  return {
    slots: new Array(SLOT_COUNT).fill(null),
    selected: Math.min(HOTBAR_SIZE - 1, Math.max(0, selected | 0)),
  };
}

export function selectSlot(inv, index) {
  inv.selected = Math.min(HOTBAR_SIZE - 1, Math.max(0, index | 0));
  return inv.selected;
}

// Mouse wheel: positive delta moves selection right, wraps around.
export function cycleHotbar(inv, delta) {
  const step = delta > 0 ? 1 : delta < 0 ? -1 : 0;
  inv.selected = (inv.selected + step + HOTBAR_SIZE) % HOTBAR_SIZE;
  return inv.selected;
}

export function selectedStack(inv) {
  return inv.slots[HOTBAR_START + inv.selected] || null;
}

// Add count of id. Merges into existing stacks first (hotbar, then main),
// then empty hotbar slots, then empty main slots, like picked up items.
// meta may be { defs, tier } or a defs object directly.
// Returns the leftover count that did not fit (0 when everything fit).
export function addItem(inv, id, count = 1, meta) {
  let left = Math.max(0, Math.floor(count));
  if (!id || left === 0) return left;
  const defs = meta && (meta.defs || meta.tier !== undefined) ? meta.defs : meta;
  const tier = meta && typeof meta === 'object' ? meta.tier : undefined;
  const cap = maxStack(id, defs);
  const order = [];
  for (let i = HOTBAR_START; i < HOTBAR_START + HOTBAR_SIZE; i++) order.push(i);
  for (let i = MAIN_START; i < MAIN_START + MAIN_SIZE; i++) order.push(i);
  const probe = makeStack(id, 1, tier);
  for (const i of order) {
    if (left === 0) break;
    const s = inv.slots[i];
    if (sameKind(s, probe) && s.count < cap) {
      const move = Math.min(cap - s.count, left);
      s.count += move;
      left -= move;
    }
  }
  for (const i of order) {
    if (left === 0) break;
    if (!inv.slots[i]) {
      const move = Math.min(cap, left);
      inv.slots[i] = makeStack(id, move, tier);
      left -= move;
    }
  }
  return left;
}

// Remove up to count of id from storage only (hotbar first, then main).
// Armor and offhand are worn or held, never spent, so they are not
// touched even when the storage count runs out.
// Returns how many were actually removed.
export function removeItem(inv, id, count = 1) {
  let left = Math.max(0, Math.floor(count));
  const start = left;
  for (let i = 0; i < ARMOR_START && left > 0; i++) {
    const s = inv.slots[i];
    if (s && s.id === id) {
      const take = Math.min(s.count, left);
      s.count -= take;
      left -= take;
      if (s.count <= 0) inv.slots[i] = null;
    }
  }
  return start - left;
}

export function countItem(inv, id) {
  // Storage only: armor and offhand are worn or held, never spent.
  let total = 0;
  for (let i = 0; i < ARMOR_START; i++) {
    const s = inv.slots[i];
    if (s && s.id === id) total += s.count;
  }
  return total;
}

// True when count of id fits in storage (hotbar + main): room in stacks
// of the same id and tier, plus empty slots. Tier aware, so a stack of a
// different tier never counts as room, matching addItem exactly.
// meta may be defs, or { defs, tier }; tier may also be the last argument.
export function canFit(inv, id, count = 1, meta, tierArg) {
  const hasMeta = meta && typeof meta === 'object' && !Array.isArray(meta) &&
    !(meta instanceof Map) && ('defs' in meta || 'tier' in meta);
  const defs = hasMeta ? meta.defs : meta;
  const tier = tierArg !== undefined ? tierArg : hasMeta ? meta.tier : undefined;
  const cap = maxStack(id, defs);
  const probe = makeStack(id, 1, tier);
  let room = 0;
  for (let i = 0; i < ARMOR_START; i++) {
    const s = inv.slots[i];
    if (!s) room += cap;
    else if (sameKind(s, probe)) room += Math.max(0, cap - s.count);
  }
  return room >= count;
}

export function isEmpty(inv) {
  return inv.slots.every((s) => !s);
}

// Q drops one from the selected slot, Ctrl+Q drops the whole stack.
// Returns the dropped stack (or null). The game turns it into an item
// entity with createItemEntity(..., { thrown: true }).
export function dropSelected(inv, wholeStack = false) {
  const i = HOTBAR_START + inv.selected;
  const s = inv.slots[i];
  if (!s) return null;
  if (wholeStack || s.count <= 1) {
    inv.slots[i] = null;
    return s;
  }
  s.count -= 1;
  return makeStack(s.id, 1, s.tier);
}

// Click a slot with the cursor stack. button: 0/'left' or 2/'right'.
// Left: pick up whole stack, place all, merge same id, swap different.
// Right: split half (odd stack leaves the smaller half in the slot),
// place one, merge one, swap different.
// Mutates inv.slots[index]. Returns the new cursor stack (or null).
// Armor slots only accept the matching armor piece (suffix rules, or a
// game armorSlotFor mapper): any other cursor stack is refused and both
// the slot and the cursor stay unchanged. Picking armor up always works,
// and the offhand accepts any item.
export function clickSlot(inv, index, button, cursor, defs, armorSlotFor) {
  const right = button === 2 || button === 'right';
  if (cursor && index >= ARMOR_START && index < OFFHAND_SLOT &&
      equipmentSlotFor(cursor.id, armorSlotFor) !== index) return cursor;
  const slot = inv.slots[index] || null;
  if (!cursor) {
    if (!slot) return null;
    if (!right) {
      inv.slots[index] = null;
      return slot;
    }
    const take = Math.ceil(slot.count / 2);
    slot.count -= take;
    if (slot.count <= 0) inv.slots[index] = null;
    return makeStack(slot.id, take, slot.tier);
  }
  if (!slot) {
    if (!right) {
      inv.slots[index] = cursor;
      return null;
    }
    inv.slots[index] = makeStack(cursor.id, 1, cursor.tier);
    cursor.count -= 1;
    return cursor.count > 0 ? cursor : null;
  }
  if (sameKind(slot, cursor)) {
    const cap = maxStack(slot.id, defs);
    const room = Math.max(0, cap - slot.count);
    const move = right ? Math.min(1, room, cursor.count) : Math.min(room, cursor.count);
    slot.count += move;
    cursor.count -= move;
    return cursor.count > 0 ? cursor : null;
  }
  inv.slots[index] = cursor;
  return slot;
}

// Shift click: armor and shield in storage equip to their equipment
// slot (suffix rules, or a game armorSlotFor mapper), swapping with the
// piece already worn or held there. Other storage stacks move hotbar
// <-> main inventory, armor/offhand move back to storage. Merges into
// existing stacks first, then empty slots.
// Returns how many items moved.
export function shiftClick(inv, index, defs, armorSlotFor) {
  const slot = inv.slots[index];
  if (!slot) return 0;
  if (index < ARMOR_START) {
    const target = equipmentSlotFor(slot.id, armorSlotFor);
    if (target >= 0) {
      const worn = inv.slots[target] || null;
      inv.slots[target] = slot;
      inv.slots[index] = worn;
      return slot.count;
    }
  }
  let targets;
  if (index < MAIN_START) targets = range(MAIN_START, MAIN_SIZE);
  else if (index < ARMOR_START) targets = range(HOTBAR_START, HOTBAR_SIZE);
  else targets = [...range(HOTBAR_START, HOTBAR_SIZE), ...range(MAIN_START, MAIN_SIZE)];
  const cap = maxStack(slot.id, defs);
  let moved = 0;
  for (const i of targets) {
    if (slot.count === 0) break;
    const s = inv.slots[i];
    if (sameKind(s, slot) && s.count < cap) {
      const move = Math.min(cap - s.count, slot.count);
      s.count += move;
      slot.count -= move;
      moved += move;
    }
  }
  for (const i of targets) {
    if (slot.count === 0) break;
    if (!inv.slots[i]) {
      const move = Math.min(cap, slot.count);
      inv.slots[i] = makeStack(slot.id, move, slot.tier);
      slot.count -= move;
      moved += move;
    }
  }
  if (slot.count <= 0) inv.slots[index] = null;
  return moved;
}

// Double click: gather same id stacks into the cursor up to a full stack.
// With an empty cursor, picks up the clicked stack first, then gathers.
// Returns the cursor stack (or null).
export function gatherStack(inv, index, cursor, defs) {
  let cur = cursor || null;
  if (!cur) {
    const slot = inv.slots[index];
    if (!slot) return null;
    cur = slot;
    inv.slots[index] = null;
  }
  const cap = maxStack(cur.id, defs);
  for (let i = HOTBAR_START; i < ARMOR_START && cur.count < cap; i++) {
    const s = inv.slots[i];
    if (sameKind(s, cur)) {
      const take = Math.min(cap - cur.count, s.count);
      s.count -= take;
      cur.count += take;
      if (s.count <= 0) inv.slots[i] = null;
    }
  }
  return cur;
}

function range(start, size) {
  return Array.from({ length: size }, (_, i) => start + i);
}

// -------------------------------------------------------------- crafting
// Recipes:
//   shaped:   { output: {id, count}, pattern: ['XX', 'XX'], key: {X: 'planks'} }
//   shaped:   { output: {id, count}, shape: [['planks','planks'],[null,'stick']] }
//   shapeless:{ output: {id, count}, ingredients: ['log'] }
//   shapeless:{ output: {id, count}, shapeless: ['log', 'stick'] }
// result: may be used instead of output. A bare string output means count 1.
// Shaped recipes can slide anywhere in the grid and mirror horizontally.
// The grid is an array of size*size stacks (or null, or bare id strings).
// Inventory crafting is 2x2, a crafting table is 3x3.

function recipeOutput(recipe) {
  const out = recipe.output ?? recipe.result;
  if (!out) return null;
  if (typeof out === 'string') return { id: out, count: 1 };
  return { id: out.id, count: out.count ?? 1, ...(out.tier !== undefined ? { tier: out.tier } : {}) };
}

function recipeShape(recipe) {
  let shape = null;
  if (Array.isArray(recipe.shape)) {
    shape = recipe.shape.map((row) => row.map((c) => c || null));
  } else if (Array.isArray(recipe.pattern)) {
    const key = recipe.key || {};
    shape = recipe.pattern.map((row) =>
      [...row].map((ch) => (ch === ' ' || ch === '.' ? null : key[ch] || null)),
    );
  }
  if (!shape) return null;
  // Trim empty border rows/columns so padded patterns still slide.
  const width = Math.max(0, ...shape.map((r) => r.length));
  shape = shape.map((r) => [...r, ...Array(width - r.length).fill(null)]);
  while (shape.length && shape[0].every((c) => !c)) shape.shift();
  while (shape.length && shape[shape.length - 1].every((c) => !c)) shape.pop();
  while (shape.length && shape.every((r) => !r[0])) shape.forEach((r) => r.shift());
  while (shape.length && shape.every((r) => !r[r.length - 1])) shape.forEach((r) => r.pop());
  return shape;
}

function recipeIngredients(recipe) {
  if (Array.isArray(recipe.ingredients)) return recipe.ingredients;
  if (Array.isArray(recipe.shapeless)) return recipe.shapeless;
  return null;
}

function gridIds(grid) {
  return grid.map((c) => (c ? (typeof c === 'string' ? c : c.id) : null));
}

function matchShaped(ids, size, shape) {
  const rows = shape.length;
  const cols = Math.max(...shape.map((r) => r.length));
  if (rows > size || cols > size) return false;
  const variants = [shape, shape.map((row) => [...row].reverse())];
  for (const variant of variants) {
    for (let oy = 0; oy + rows <= size; oy++) {
      for (let ox = 0; ox + cols <= size; ox++) {
        let ok = true;
        for (let y = 0; y < size && ok; y++) {
          for (let x = 0; x < size && ok; x++) {
            const inShape = y >= oy && y < oy + rows && x >= ox && x < ox + cols;
            const want = inShape ? variant[y - oy][x - ox] || null : null;
            if (ids[y * size + x] !== want) ok = false;
          }
        }
        if (ok) return true;
      }
    }
  }
  return false;
}

// Returns the first matching recipe, or null.
export function matchRecipe(grid, size, recipes) {
  const ids = gridIds(grid);
  for (const recipe of recipes || []) {
    const shape = recipeShape(recipe);
    if (shape) {
      if (matchShaped(ids, size, shape)) return recipe;
      continue;
    }
    const ingredients = recipeIngredients(recipe);
    if (ingredients) {
      const present = ids.filter(Boolean).sort();
      const want = [...ingredients].sort();
      if (present.length === want.length && present.every((id, i) => id === want[i])) return recipe;
    }
  }
  return null;
}

// Craft once: consume one from every occupied grid cell, return the output
// stack, or null when nothing matches. Mutates the grid.
export function craftFromGrid(grid, size, recipes) {
  const recipe = matchRecipe(grid, size, recipes);
  if (!recipe) return null;
  for (let i = 0; i < grid.length; i++) {
    const cell = grid[i];
    if (!cell) continue;
    if (typeof cell === 'string') grid[i] = null;
    else {
      cell.count -= 1;
      if (cell.count <= 0) grid[i] = null;
    }
  }
  return recipeOutput(recipe);
}

// Canonical ingredient layout of a recipe in a size x size grid, as an
// array of item ids (or null). Shaped recipes keep their pattern at the
// top left, shapeless ingredients fill left to right, top to bottom.
// Returns null when the recipe does not fit the grid. This is what the
// recipe book draws, including the ghost pattern for missing materials.
export function recipeLayout(recipe, size) {
  const shape = recipeShape(recipe);
  const layout = new Array(size * size).fill(null);
  if (shape) {
    const rows = shape.length;
    const cols = Math.max(...shape.map((r) => r.length));
    if (rows > size || cols > size) return null;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) layout[y * size + x] = shape[y][x] || null;
    return layout;
  }
  const ingredients = recipeIngredients(recipe);
  if (!ingredients || ingredients.length > size * size) return null;
  ingredients.forEach((id, i) => { layout[i] = id; });
  return layout;
}

export function recipeIngredientCounts(recipe) {
  const counts = {};
  const shape = recipeShape(recipe);
  const ids = shape ? shape.flat().filter(Boolean) : recipeIngredients(recipe) || [];
  for (const id of ids) counts[id] = (counts[id] || 0) + 1;
  return counts;
}

function storageCount(inv, id) {
  let total = 0;
  for (let i = 0; i < ARMOR_START; i++) {
    const s = inv.slots[i];
    if (s && s.id === id) total += s.count;
  }
  return total;
}

function removeFromStorage(inv, id, count) {
  let left = count;
  for (let i = 0; i < ARMOR_START && left > 0; i++) {
    const s = inv.slots[i];
    if (!s || s.id !== id) continue;
    const take = Math.min(s.count, left);
    s.count -= take;
    left -= take;
    if (s.count <= 0) inv.slots[i] = null;
  }
  return count - left;
}

// How many full sets of a recipe the storage slots (hotbar + main) hold.
export function availableRecipeSets(inv, recipe) {
  const counts = recipeIngredientCounts(recipe);
  let sets = Infinity;
  for (const [id, n] of Object.entries(counts))
    sets = Math.min(sets, Math.floor(storageCount(inv, id) / n));
  return Number.isFinite(sets) ? sets : 0;
}

// Recipe book click: return whatever is in the grid to the inventory,
// then lay out one set of ingredients from storage (shift click: every
// available set, capped by the ingredient stack limit per cell). When
// materials are missing nothing is consumed and the caller can draw the
// ghost layout. Returns { filled, sets, missing, layout }.
export function fillRecipeGrid(inv, grid, size, recipe, opts = {}) {
  const layout = recipeLayout(recipe, size);
  if (!layout) return { filled: 0, sets: 0, missing: {}, layout: null };
  for (let i = 0; i < grid.length; i++) {
    const cell = grid[i];
    if (!cell) continue;
    const stack = typeof cell === 'string' ? makeStack(cell, 1) : cell;
    const left = addItem(inv, stack.id, stack.count, { defs: opts.defs, tier: stack.tier });
    if (left > 0) {
      grid[i] = makeStack(stack.id, left, stack.tier);
      return { filled: 0, sets: 0, missing: {}, layout, blocked: true };
    }
    grid[i] = null;
  }
  const counts = recipeIngredientCounts(recipe);
  const missing = {};
  for (const [id, n] of Object.entries(counts)) {
    const have = storageCount(inv, id);
    if (have < n) missing[id] = n - have;
  }
  if (Object.keys(missing).length)
    return { filled: 0, sets: 0, missing, layout };
  let sets = opts.all ? availableRecipeSets(inv, recipe) : 1;
  for (const id of Object.keys(counts)) sets = Math.min(sets, maxStack(id, opts.defs));
  for (const [id, n] of Object.entries(counts)) removeFromStorage(inv, id, n * sets);
  layout.forEach((id, i) => { if (id) grid[i] = makeStack(id, sets); });
  return { filled: sets, sets, missing: {}, layout };
}

// Take the crafting output. Normal click puts one craft on the cursor
// (merging with a matching cursor stack). Shift click crafts straight
// into storage until the grid ingredients or the storage space run out,
// with no artificial one stack cap. A craft only happens when the whole
// output fits, so a partial output is never consumed or lost and the
// leftover ingredients stay in the grid.
// Returns { cursor, crafted, output }.
export function takeCraftOutput(inv, grid, size, recipes, opts = {}) {
  const cursor = opts.cursor || null;
  const recipe = matchRecipe(grid, size, recipes);
  if (!recipe) return { cursor, crafted: 0, output: null };
  const out = recipeOutput(recipe);
  if (opts.shift) {
    let crafted = 0;
    let resultCursor = cursor;
    for (;;) {
      const current = matchRecipe(grid, size, recipes);
      if (!current) break;
      const currentOut = recipeOutput(current);
      if (!currentOut || !(currentOut.count > 0)) break;
      if (!canFit(inv, currentOut.id, currentOut.count,
                  { defs: opts.defs, tier: currentOut.tier })) break;
      const done = craftFromGrid(grid, size, recipes);
      if (!done) break;
      crafted++;
      const leftover = addItem(inv, done.id, done.count,
        { defs: opts.defs, tier: done.tier });
      if (leftover > 0) {
        // canFit mirrors addItem, so this is only a safety net: keep the
        // leftover on the cursor, or in an empty grid cell, never lost.
        const rest = makeStack(done.id, leftover, done.tier);
        if (!resultCursor) resultCursor = rest;
        else if (sameKind(resultCursor, rest)) resultCursor.count += leftover;
        else {
          const empty = grid.findIndex((c) => !c);
          if (empty >= 0) grid[empty] = rest;
        }
        break;
      }
    }
    return { cursor: resultCursor, crafted, output: crafted ? out : null };
  }
  if (cursor && (!sameKind(cursor, out) ||
      cursor.count + out.count > maxStack(out.id, opts.defs)))
    return { cursor, crafted: 0, output: null };
  const done = craftFromGrid(grid, size, recipes);
  if (!done) return { cursor, crafted: 0, output: null };
  if (cursor) {
    cursor.count += done.count;
    return { cursor, crafted: 1, output: done };
  }
  return { cursor: done, crafted: 1, output: done };
}

// Shift click with a crafting table open: move a storage stack into the
// grid, merging into matching cells first, then the first empty cell,
// left to right and top to bottom. Returns how many items moved.
export function moveStackToGrid(inv, index, grid, defs, size) {
  const limit = size ? size * size : grid.length;
  const slot = inv.slots[index];
  if (!slot) return 0;
  const cap = maxStack(slot.id, defs);
  let moved = 0;
  for (let i = 0; i < limit && slot.count > 0; i++) {
    const cell = grid[i];
    if (cell && sameKind(cell, slot) && cell.count < cap) {
      const move = Math.min(cap - cell.count, slot.count);
      cell.count += move;
      slot.count -= move;
      moved += move;
    }
  }
  for (let i = 0; i < limit && slot.count > 0; i++) {
    if (!grid[i]) {
      const move = Math.min(cap, slot.count);
      grid[i] = makeStack(slot.id, move, slot.tier);
      slot.count -= move;
      moved += move;
    }
  }
  if (slot.count <= 0) inv.slots[index] = null;
  return moved;
}

// Drag distribution while holding a cursor stack. refs is a list of
// { slots, index } slot references the drag passed over, in order.
// Left drag divides the stack equally over eligible slots (empty or the
// same item, remainder stays on the cursor). Right drag places one item
// in each eligible slot. Returns the remaining cursor stack or null.
export function dragDistribute(cursor, refs, button, defs) {
  if (!cursor || !refs || !refs.length) return cursor || null;
  const right = button === 2 || button === 'right';
  const seen = new Set();
  const eligible = [];
  for (const ref of refs) {
    if (!ref || !ref.slots) continue;
    const key = ref.slots === undefined ? null : `${ref.index}`;
    const dedupe = ref.key ?? (ref.slots && ref.slots._dragId !== undefined
      ? `${ref.slots._dragId}:${ref.index}` : null);
    if (dedupe !== null) {
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
    } else if (key !== null && refs.every((r) => r.slots === refs[0].slots)) {
      if (seen.has(key)) continue;
      seen.add(key);
    }
    const cell = ref.slots[ref.index] || null;
    if (ref.canAccept && !ref.canAccept(cursor)) continue;
    if ((!cell || sameKind(cell, cursor)) &&
        (!cell || cell.count < maxStack(cursor.id, defs))) eligible.push(ref);
  }
  if (!eligible.length) return cursor;
  const cap = maxStack(cursor.id, defs);
  let left = cursor.count;
  const shares = eligible.map((ref, i) => {
    const cell = ref.slots[ref.index];
    const room = Math.max(0, cap - (cell ? cell.count : 0));
    if (right) return Math.min(1, room);
    // Equal shares only; the remainder stays on the cursor.
    return Math.min(room, Math.floor(cursor.count / eligible.length));
  });
  eligible.forEach((ref, i) => {
    const share = Math.min(shares[i], left);
    if (share <= 0) return;
    const cell = ref.slots[ref.index];
    if (cell) cell.count += share;
    else ref.slots[ref.index] = makeStack(cursor.id, share, cursor.tier);
    left -= share;
  });
  if (left <= 0) return null;
  cursor.count = left;
  return cursor;
}

export function swapSlots(inv, a, b) {
  const t = inv.slots[a] || null;
  inv.slots[a] = inv.slots[b] || null;
  inv.slots[b] = t;
}

// F key: swap the hovered slot with the offhand, or in the world swap
// the selected hotbar slot (main hand) with the offhand.
export function swapWithOffhand(inv, index) {
  swapSlots(inv, index, OFFHAND_SLOT);
}
export function swapHands(inv) {
  swapSlots(inv, HOTBAR_START + inv.selected, OFFHAND_SLOT);
}

// ----------------------------------------------------------- item entity
// Dropped items in the world: pickup delay, merging, 5 minute despawn.

export function createItemEntity(id, count = 1, pos = { x: 0, y: 0, z: 0 }, opts = {}) {
  const thrown = !!opts.thrown;
  const entity = {
    id,
    count,
    pos: { x: pos.x || 0, y: pos.y || 0, z: pos.z || 0 },
    vel: opts.vel || opts.velocity
      ? { ...(opts.vel || opts.velocity) }
      : { x: 0, y: 0, z: 0 },
    age: opts.age || 0,
    pickupDelay: opts.pickupDelay ?? (thrown ? PICKUP_DELAY_THROW : PICKUP_DELAY_DROP),
    despawnAfter: opts.despawnAfter ?? ITEM_DESPAWN_SECONDS,
    thrown,
  };
  if (opts.tier !== undefined) entity.tier = opts.tier;
  return entity;
}

function dist3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

// Merge same id entities within ITEM_MERGE_RADIUS, capped at max stack.
// Mutates and returns the list. The older age wins so despawn is not reset.
export function mergeItemEntities(list, defs) {
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (!a || a.count <= 0) continue;
    const cap = maxStack(a.id, defs);
    for (let j = i + 1; j < list.length && a.count < cap; j++) {
      const b = list[j];
      if (!b || b.count <= 0 || !sameKind(a, b)) continue;
      if (dist3(a.pos, b.pos) > ITEM_MERGE_RADIUS) continue;
      const move = Math.min(cap - a.count, b.count);
      a.count += move;
      b.count -= move;
      a.age = Math.max(a.age, b.age);
      a.pickupDelay = Math.min(a.pickupDelay, b.pickupDelay);
    }
  }
  for (let i = list.length - 1; i >= 0; i--) {
    if (!list[i] || list[i].count <= 0) list.splice(i, 1);
  }
  return list;
}

// Advance item entities by dt seconds.
// opts: { gravity (default 20, set 0/false to disable),
//         groundY(pos) -> floor height, or onGround(entity) callback,
//         merge: true to also merge, defs }
// Despawns at despawnAfter seconds. Mutates and returns the list.
export function tickItemEntities(list, dt, opts = {}) {
  const gravity = opts.gravity === false ? 0 : opts.gravity ?? 20;
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i];
    e.age += dt;
    if (e.age >= (e.despawnAfter ?? ITEM_DESPAWN_SECONDS)) {
      list.splice(i, 1);
      continue;
    }
    e.pickupDelay = Math.max(0, e.pickupDelay - dt);
    if (gravity) e.vel.y -= gravity * dt;
    e.pos.x += e.vel.x * dt;
    e.pos.y += e.vel.y * dt;
    e.pos.z += e.vel.z * dt;
    let floor = null;
    if (typeof opts.groundY === 'function') floor = opts.groundY(e.pos, e);
    else if (typeof opts.ground === 'function') floor = opts.ground(e.pos, e);
    else if (Number.isFinite(opts.groundY)) floor = opts.groundY;
    if (floor !== null && floor !== undefined && e.pos.y <= floor) {
      e.pos.y = floor;
      e.vel.y = 0;
      e.vel.x *= 0.8;
      e.vel.z *= 0.8;
      if (typeof opts.onGround === 'function') opts.onGround(e);
    }
  }
  if (opts.merge) mergeItemEntities(list, opts.defs);
  return list;
}

// Pick up entities near the player whose pickup delay has passed. The
// box is PICKUP_BOX: 1 block horizontal, 1.5 blocks vertical, measured
// from the player position. Partial pickup: what does not fit stays in
// the world. defs may be a defs object or { defs, radius, vertical } to
// override the box. Returns the total number of items picked up.
export function pickupItemEntities(list, playerPos, inventory, defs) {
  const opts = defs && typeof defs === 'object' &&
    ('radius' in defs || 'vertical' in defs || 'defs' in defs) ? defs : null;
  const realDefs = opts ? opts.defs : defs;
  const radius = opts?.radius ?? PICKUP_BOX.horizontal;
  const vertical = opts?.vertical ?? PICKUP_BOX.vertical;
  let picked = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i];
    if (e.pickupDelay > 0 || e.count <= 0) continue;
    const dx = Math.abs(e.pos.x - playerPos.x);
    const dz = Math.abs(e.pos.z - (playerPos.z || 0));
    const dy = Math.abs(e.pos.y - (playerPos.y || 0));
    if (dx > radius || dz > radius || dy > vertical) continue;
    const leftover = addItem(inventory, e.id, e.count, { defs: realDefs, tier: e.tier });
    picked += e.count - leftover;
    e.count = leftover;
    if (e.count <= 0) list.splice(i, 1);
  }
  return picked;
}

// ------------------------------------------------------- voxel / controls

export function blockKey(x, y, z) {
  if (x && typeof x === 'object') return `${x.x | 0},${x.y | 0},${x.z | 0}`;
  return `${x | 0},${y | 0},${z | 0}`;
}

export function parseBlockKey(key) {
  const [x, y, z] = String(key).split(',').map((n) => parseInt(n, 10) || 0);
  return { x, y, z };
}

export function neighbors6(pos) {
  const { x, y, z } = pos;
  return [
    { x: x + 1, y, z }, { x: x - 1, y, z },
    { x, y: y + 1, z }, { x, y: y - 1, z },
    { x, y, z: z + 1 }, { x, y, z: z - 1 },
  ];
}

// Where a block lands when placing against a hit face.
// hit: { x, y, z, normal: {x,y,z} } or { pos, normal }.
export function placementTarget(hit) {
  if (!hit) return null;
  const base = hit.pos || hit;
  const n = hit.normal || { x: 0, y: 1, z: 0 };
  return { x: base.x + n.x, y: base.y + n.y, z: base.z + n.z };
}

// Scaffold / bridge helper: the cell under or ahead of the player feet.
// dir is a horizontal facing vector, snapped to the dominant axis.
export function scaffoldTarget(feet, dir = { x: 0, z: 0 }) {
  const cell = { x: Math.floor(feet.x), y: Math.floor(feet.y) - 1, z: Math.floor(feet.z || 0) };
  if (Math.abs(dir.x || 0) >= Math.abs(dir.z || 0)) cell.x += Math.sign(dir.x || 0);
  else cell.z += Math.sign(dir.z || 0);
  return cell;
}

// True when the viewport is portrait and the game should show a
// rotate-your-phone block instead of the game. No args: reads window.
export function portraitBlocked(width, height) {
  let w = width;
  let h = height;
  if (w === undefined && typeof window !== 'undefined') {
    w = window.innerWidth;
    h = window.innerHeight;
  }
  if (!w || !h) return false;
  return h > w;
}

// WASD (+ space/shift) key state. Attach to window by default in browser.
// Returns { keys:Set, down(code), axis() -> {x,z}, destroy() }.
export function createKeyState(target) {
  const el = target || (typeof window !== 'undefined' ? window : null);
  const keys = new Set();
  const onDown = (e) => keys.add(e.code);
  const onUp = (e) => keys.delete(e.code);
  const onBlur = () => keys.clear();
  if (el && el.addEventListener) {
    el.addEventListener('keydown', onDown);
    el.addEventListener('keyup', onUp);
    el.addEventListener('blur', onBlur);
  }
  return {
    keys,
    down: (code) => keys.has(code),
    axis() {
      return {
        x: (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0),
        z: (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0),
        jump: keys.has('Space'),
        sneak: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      };
    },
    destroy() {
      if (el && el.removeEventListener) {
        el.removeEventListener('keydown', onDown);
        el.removeEventListener('keyup', onUp);
        el.removeEventListener('blur', onBlur);
      }
      keys.clear();
    },
  };
}

// Pointer lock helper. Returns { request, exit, locked() }.
export function pointerLockHelper(element) {
  const el = element || (typeof document !== 'undefined' ? document.body : null);
  return {
    request() {
      if (el && el.requestPointerLock) el.requestPointerLock();
    },
    exit() {
      if (typeof document !== 'undefined' && document.exitPointerLock) document.exitPointerLock();
    },
    locked() {
      return typeof document !== 'undefined' && !!document.pointerLockElement;
    },
  };
}

// ------------------------------------------------------- physics / raycast / mining
// Shared voxel body helpers (DAO #431). Positions are feet-center for
// bodies and integer cell corners for blocks: block cell (x,y,z) fills
// [x,x+1] x [y,y+1] x [z,z+1]. Games with center-based block coords
// convert at their edge, the math here stays one convention.

export const PLAYER_WIDTH = 0.6;
export const PLAYER_HEIGHT = 1.8;
export const PLAYER_EYE_HEIGHT = 1.62;
export const REACH_SURVIVAL = 3.0;
export const REACH_CREATIVE = 4.5;
export const GRAVITY = 32; // blocks per second squared, game tuned
export const TERMINAL_VELOCITY = 55;

export function playerAABB(pos, opts = {}) {
  const w = opts.width ?? PLAYER_WIDTH;
  const h = opts.height ?? PLAYER_HEIGHT;
  const half = w / 2;
  return {
    min: { x: pos.x - half, y: pos.y, z: (pos.z || 0) - half },
    max: { x: pos.x + half, y: pos.y + h, z: (pos.z || 0) + half },
    width: w, height: h,
  };
}

export function blockAABB(cell) {
  return {
    min: { x: cell.x, y: cell.y, z: cell.z },
    max: { x: cell.x + 1, y: cell.y + 1, z: cell.z + 1 },
    width: 1, height: 1,
  };
}

export function aabbIntersects(a, b) {
  return a.min.x < b.max.x && a.max.x > b.min.x &&
    a.min.y < b.max.y && a.max.y > b.min.y &&
    a.min.z < b.max.z && a.max.z > b.min.z;
}

export function eyePosition(pos, eyeHeight = PLAYER_EYE_HEIGHT) {
  return { x: pos.x, y: pos.y + eyeHeight, z: pos.z || 0 };
}

// Yaw 0 faces -Z, positive pitch looks up. Returns a unit vector.
export function lookDirection(yaw = 0, pitch = 0) {
  const cp = Math.cos(pitch);
  return { x: -Math.sin(yaw) * cp, y: Math.sin(pitch), z: -Math.cos(yaw) * cp };
}

// Voxel raycast, Amanatides and Woo DDA. isSolid(x,y,z) answers for
// integer cells. Returns {x,y,z,normal,distance,point} for the first
// solid cell within maxDist, or null. Starting inside a solid cell
// returns that cell with a zero normal and distance 0.
export function voxelRaycast(origin, dir, maxDist, isSolid) {
  const len = Math.hypot(dir.x, dir.y, dir.z || 0);
  if (!len || !(maxDist >= 0)) return null;
  const d = { x: dir.x / len, y: dir.y / len, z: (dir.z || 0) / len };
  let cell = {
    x: Math.floor(origin.x), y: Math.floor(origin.y), z: Math.floor(origin.z || 0),
  };
  if (isSolid(cell.x, cell.y, cell.z)) {
    return { ...cell, normal: { x: 0, y: 0, z: 0 }, distance: 0,
      point: { x: origin.x, y: origin.y, z: origin.z || 0 } };
  }
  const step = {}, tDelta = {}, tMax = {};
  for (const axis of ['x', 'y', 'z']) {
    const o = axis === 'z' ? (origin.z || 0) : origin[axis];
    if (d[axis] > 0) {
      step[axis] = 1; tDelta[axis] = 1 / d[axis];
      tMax[axis] = (cell[axis] + 1 - o) * tDelta[axis];
    } else if (d[axis] < 0) {
      step[axis] = -1; tDelta[axis] = -1 / d[axis];
      tMax[axis] = (o - cell[axis]) * tDelta[axis];
    } else {
      step[axis] = 0; tDelta[axis] = Infinity; tMax[axis] = Infinity;
    }
  }
  let normal = { x: 0, y: 0, z: 0 };
  let t = 0;
  while (t <= maxDist) {
    const axis = tMax.x <= tMax.y && tMax.x <= tMax.z ? 'x'
      : tMax.y <= tMax.z ? 'y' : 'z';
    t = tMax[axis];
    if (t > maxDist) return null;
    cell = { ...cell, [axis]: cell[axis] + step[axis] };
    normal = { x: 0, y: 0, z: 0, [axis]: -step[axis] };
    tMax[axis] += tDelta[axis];
    if (isSolid(cell.x, cell.y, cell.z)) {
      return { ...cell, normal, distance: t, point: {
        x: origin.x + d.x * t, y: origin.y + d.y * t, z: (origin.z || 0) + d.z * t,
      } };
    }
  }
  return null;
}

// True when a block may land on the face a raycast hit: target cell
// empty and not intersecting the player body (when a body is given).
export function canPlaceBlock(hit, isSolid, bodyPos, bodyOpts) {
  const target = placementTarget(hit);
  if (!target) return false;
  if (isSolid && isSolid(target.x, target.y, target.z)) return false;
  if (bodyPos && aabbIntersects(blockAABB(target), playerAABB(bodyPos, bodyOpts))) {
    return false;
  }
  return true;
}

// Axis separated voxel collision. body: {pos, vel, onGround} with pos
// at feet-center; vel is blocks per second. Gravity applies unless
// opts.gravity is 0. Mutates and returns body; blocked axes zero vel.
export function stepPhysics(body, dt, isSolid, opts = {}) {
  const gravity = opts.gravity ?? GRAVITY;
  body.vel.y = Math.max(body.vel.y - gravity * dt, -TERMINAL_VELOCITY);
  body.onGround = false;
  for (const axis of ['x', 'z', 'y']) {
    const delta = body.vel[axis] * dt;
    if (!delta) continue;
    body.pos[axis] += delta;
    const box = playerAABB(body.pos, opts);
    const min = { x: Math.floor(box.min.x), y: Math.floor(box.min.y), z: Math.floor(box.min.z) };
    const max = { x: Math.floor(box.max.x - 1e-9), y: Math.floor(box.max.y - 1e-9), z: Math.floor(box.max.z - 1e-9) };
    let hit = null;
    for (let x = min.x; x <= max.x && !hit; x++)
      for (let y = min.y; y <= max.y && !hit; y++)
        for (let z = min.z; z <= max.z && !hit; z++)
          if (isSolid(x, y, z)) hit = { x, y, z };
    if (!hit) continue;
    const half = (opts.width ?? PLAYER_WIDTH) / 2;
    if (axis === 'y') {
      if (delta < 0) { body.pos.y = hit.y + 1; body.onGround = true; }
      else body.pos.y = hit.y - (opts.height ?? PLAYER_HEIGHT);
    } else if (delta > 0) body.pos[axis] = hit[axis] - half;
    else body.pos[axis] = hit[axis] + 1 + half;
    body.vel[axis] = 0;
  }
  return body;
}

// Mining helpers. Seconds to break: hardness scaled by tool speed,
// and much slower when the tool cannot harvest the block.
export function miningSeconds(hardness, toolSpeed = 1, canHarvest = true) {
  if (!(hardness > 0)) return 0;
  const speed = Math.max(toolSpeed || 1, 0.01);
  return canHarvest ? (hardness * 1.5) / speed : hardness * 5;
}

// Crack overlay stage 0 to 9 for a 0 to 1 progress value, -1 when idle.
export function breakStage(progress) {
  if (!(progress > 0)) return -1;
  return Math.min(9, Math.floor(progress * 10));
}

export function createMiningState() {
  return { key: null, progress: 0 };
}

// Advance mining on one target. Switching target or a null key resets.
// Returns {progress (0 to 1), stage, done}.
export function tickMining(state, key, dt, breakSeconds) {
  if (!key || !(breakSeconds > 0)) {
    state.key = null; state.progress = 0;
    return { progress: 0, stage: -1, done: false };
  }
  if (state.key !== key) { state.key = key; state.progress = 0; }
  state.progress += dt;
  const ratio = state.progress / breakSeconds;
  if (ratio >= 1) {
    state.key = null; state.progress = 0;
    return { progress: 1, stage: 9, done: true };
  }
  return { progress: ratio, stage: breakStage(ratio), done: false };
}


// ------------------------------------------------- containers and furnace
// DAO PawCraft 1.0 Stable step (2026-12-26): container and furnace logic
// in the shared engine, so Bedwars and Skyblock vendor the same rules.
// A container is a plain slot grid (chest: 27, double chest: 54).
// A furnace smelts one input item per cook cycle while fuel burns.
// Mechanics follow the public wiki model: 10 seconds per smelt, fuel
// burns for its full duration once lit, progress is lost when the
// input is removed or swapped, and a blocked output stops cooking
// without eating the input. Item ids and names stay the games' own.

export const CONTAINER_SIZE = 27;
export const DOUBLE_CONTAINER_SIZE = 54;
export const FURNACE_COOK_SECONDS = 10;

export function createContainer(size = CONTAINER_SIZE) {
  const n = Math.max(1, Math.floor(size) || CONTAINER_SIZE);
  return { slots: new Array(n).fill(null), size: n };
}

// Add count of id to a container: merge into same-kind stacks first,
// then empty slots. Returns the leftover that did not fit.
export function containerAdd(container, id, count = 1, meta) {
  let left = Math.max(0, Math.floor(count));
  if (!id || left === 0) return left;
  const defs = meta && (meta.defs || meta.tier !== undefined) ? meta.defs : meta;
  const tier = meta && typeof meta === 'object' ? meta.tier : undefined;
  const cap = maxStack(id, defs);
  const probe = makeStack(id, 1, tier);
  for (let i = 0; i < container.slots.length && left > 0; i++) {
    const s = container.slots[i];
    if (sameKind(s, probe) && s.count < cap) {
      const move = Math.min(cap - s.count, left);
      s.count += move;
      left -= move;
    }
  }
  for (let i = 0; i < container.slots.length && left > 0; i++) {
    if (!container.slots[i]) {
      const move = Math.min(cap, left);
      container.slots[i] = makeStack(id, move, tier);
      left -= move;
    }
  }
  return left;
}

export function containerCount(container, id) {
  let total = 0;
  for (const s of container.slots) if (s && s.id === id) total += s.count;
  return total;
}

export function containerRemove(container, id, count = 1) {
  let left = Math.max(0, Math.floor(count));
  const start = left;
  for (let i = 0; i < container.slots.length && left > 0; i++) {
    const s = container.slots[i];
    if (s && s.id === id) {
      const take = Math.min(s.count, left);
      s.count -= take;
      left -= take;
      if (s.count <= 0) container.slots[i] = null;
    }
  }
  return start - left;
}

// Shift-click style transfer: move as much of one inventory stack into
// the container as fits. Armor and offhand never transfer this way.
// Returns how many items moved.
export function transferToContainer(inv, index, container, defs) {
  if (!Number.isInteger(index) || index < 0 || index >= ARMOR_START) return 0;
  const s = inv.slots[index];
  if (!s) return 0;
  const leftover = containerAdd(container, s.id, s.count, { defs, tier: s.tier });
  const moved = s.count - leftover;
  if (leftover === 0) inv.slots[index] = null;
  else s.count = leftover;
  return moved;
}

// Reverse transfer: one container stack into the player inventory
// (hotbar and main only, through addItem). Returns how many moved.
export function transferToInventory(container, index, inv, defs) {
  if (!Number.isInteger(index) || index < 0 || index >= container.slots.length) return 0;
  const s = container.slots[index];
  if (!s) return 0;
  const leftover = addItem(inv, s.id, s.count, { defs, tier: s.tier });
  const moved = s.count - leftover;
  if (leftover === 0) container.slots[index] = null;
  else s.count = leftover;
  return moved;
}

// Default smelting table. Games may pass their own recipes and fuels
// to tickFurnace; ids here are generic mechanics, not copied assets.
export const SMELT_RECIPES = [
  { input: 'raw_iron', output: { id: 'iron_ingot', count: 1 } },
  { input: 'raw_gold', output: { id: 'gold_ingot', count: 1 } },
  { input: 'raw_copper', output: { id: 'copper_ingot', count: 1 } },
  { input: 'sand', output: { id: 'glass', count: 1 } },
  { input: 'cobblestone', output: { id: 'stone', count: 1 } },
  { input: 'log', output: { id: 'charcoal', count: 1 } },
  { input: 'clay_ball', output: { id: 'brick', count: 1 } },
  { input: 'potato', output: { id: 'baked_potato', count: 1 } },
  { input: 'beef', output: { id: 'cooked_beef', count: 1 } },
  { input: 'porkchop', output: { id: 'cooked_porkchop', count: 1 } },
  { input: 'chicken', output: { id: 'cooked_chicken', count: 1 } },
];

// Burn seconds per fuel item. One coal smelts 8 items at 10s each.
export const FUEL_SECONDS = {
  coal: 80,
  charcoal: 80,
  coal_block: 800,
  log: 15,
  planks: 15,
  stick: 5,
  lava_bucket: 1000,
};

export function smeltRecipeFor(id, recipes = SMELT_RECIPES) {
  if (!id || !Array.isArray(recipes)) return null;
  return recipes.find((r) => r && r.input === id) || null;
}

export function fuelSeconds(id, fuels = FUEL_SECONDS) {
  if (!id || !fuels) return 0;
  const v = fuels instanceof Map ? fuels.get(id) : fuels[id];
  return Number.isFinite(v) && v > 0 ? v : 0;
}

export function createFurnace() {
  return {
    input: null,
    fuel: null,
    output: null,
    burnLeft: 0, // seconds of lit fuel remaining
    burnTotal: 0, // seconds the current fuel item burns in total
    cookProgress: 0, // seconds cooked toward the current item
    cookTotal: FURNACE_COOK_SECONDS,
    cookingId: null, // input id the progress belongs to
  };
}

function furnaceCanSmelt(f, recipes, defs) {
  if (!f.input || f.input.count <= 0) return null;
  const recipe = smeltRecipeFor(f.input.id, recipes);
  if (!recipe) return null;
  const out = recipe.output;
  if (!f.output) return recipe;
  if (f.output.id !== out.id) return null;
  if (f.output.count + out.count > maxStack(out.id, defs)) return null;
  return recipe;
}

// Advance the furnace by dt seconds. Fuel is lit only when an item can
// actually smelt; a lit fuel keeps burning even if cooking stalls.
// Returns { smelted, lit, burning } for UI and sound hooks.
export function tickFurnace(f, dt, opts = {}) {
  const recipes = opts.recipes || SMELT_RECIPES;
  const fuels = opts.fuels || FUEL_SECONDS;
  const defs = opts.defs;
  let left = Math.max(0, Number(dt) || 0);
  let smelted = 0;
  let lit = false;
  // Swapping or removing the input loses cook progress.
  if (!f.input || f.cookingId !== f.input.id) {
    if (!f.input || f.cookingId !== null) f.cookProgress = 0;
    f.cookingId = f.input ? f.input.id : null;
  }
  while (left > 0) {
    const recipe = furnaceCanSmelt(f, recipes, defs);
    if (f.burnLeft <= 0) {
      if (!recipe || !f.fuel || fuelSeconds(f.fuel.id, fuels) <= 0) break;
      f.burnTotal = fuelSeconds(f.fuel.id, fuels);
      f.burnLeft = f.burnTotal;
      f.fuel.count -= 1;
      if (f.fuel.count <= 0) f.fuel = null;
      lit = true;
    }
    const step = Math.min(left, f.burnLeft, recipe ? f.cookTotal - f.cookProgress : f.burnLeft);
    if (step <= 0) break;
    f.burnLeft -= step;
    left -= step;
    if (recipe) {
      f.cookProgress += step;
      if (f.cookProgress >= f.cookTotal) {
        f.cookProgress = 0;
        f.input.count -= 1;
        if (f.input.count <= 0) { f.input = null; f.cookingId = null; }
        const out = recipe.output;
        if (f.output) f.output.count += out.count;
        else f.output = makeStack(out.id, out.count, out.tier);
        smelted += 1;
      }
    } else {
      // Burning with nothing to cook: progress decays, fuel is wasted.
      f.cookProgress = 0;
    }
    if (f.burnLeft <= 0 && !furnaceCanSmelt(f, recipes, defs)) break;
  }
  if (f.burnLeft <= 0) { f.burnLeft = 0; f.burnTotal = 0; }
  return { smelted, lit, burning: f.burnLeft > 0 };
}

// ------------------------------------------------------- compat aliases
// Names early vendored copies used, kept so games can migrate by syncing.
export const TICK_SECONDS = 0.05;
export const PICKUP_DELAY_DROPPED = PICKUP_DELAY_DROP;
export const PICKUP_DELAY_THROWN = PICKUP_DELAY_THROW;
export const ITEM_DESPAWN_S = ITEM_DESPAWN_SECONDS;
export const INVENTORY_SIZE = HOTBAR_SIZE + MAIN_SIZE;
export function cloneStack(s) { return s ? { ...s } : null; }
export function hasItemAnywhere(inv, id) { return countItem(inv, id) > 0; }
export const canAddItem = canFit;
