// PawCraft 0.36.0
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

export const PAWCRAFT_VERSION = '0.73.0';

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
        sprint: keys.has('ControlLeft') || keys.has('ControlRight'),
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
  if (!(dt > 0)) return body; // stale frame timestamps must not move the body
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
  fletching_table: 15, // smelts 1.5 items, wiki Fletching Table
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

// ------------------------------------------------- survival mechanics 0.5.0
// DAO PawCraft 1.0 Stable step. Numbers follow the public wiki model
// (hunger, experience, health, armor, effects, fluid, fire, TNT and
// redstone pages linked in README/docs). Own names and assets only.

export const SPEED_WALK = 4.317;
export const SPEED_SPRINT = 5.612;
export const SPEED_SNEAK = 1.295;
export const SPEED_SWIM = 2.2;
export const SPEED_SPRINT_SWIM = 5.612;
export const SPEED_FLY = 10.89;
export function movementSpeed(opts = {}) {
  let base;
  if (opts.flying) base = SPEED_FLY * (opts.sprint ? 2 : 1);
  else if (opts.swimming) base = opts.sprint && opts.canSprint !== false ? SPEED_SPRINT_SWIM : SPEED_SWIM;
  else if (opts.sneaking) base = SPEED_SNEAK;
  else if (opts.sprint && opts.canSprint !== false) base = SPEED_SPRINT;
  else base = SPEED_WALK;
  // Deep Freeze: Freezing slows gradually to half speed (opts.freezing 0..1).
  const fz = Math.max(0, Math.min(1, opts.freezing || 0));
  return base * (1 - 0.5 * fz) * (opts.speedMultiplier || 1);
}
export const PLAYER_SNEAK_HEIGHT = 1.5;
export const PLAYER_SNEAK_EYE_HEIGHT = 1.27;
export const JUMP_VELOCITY = 8.5; // about 1.25 blocks with GRAVITY 32
export const SWIM_UP_VELOCITY = 3.2;
export const SWIM_SINK_VELOCITY = -1.6;
// Java fall damage: safe up to 3 blocks, then 1 per extra block.
export function fallDamage(distance, opts = {}) {
  if (opts.featherFalling) distance -= opts.featherFalling;
  return Math.max(0, Math.ceil(distance - 3 - 1e-9));
}
// Movement wiring slice (DAO movement vote, 2026-12-27): one tick that
// turns input into velocity for sprint, sneak, swimming and fall damage,
// so derived games stop owning four different copies. body is the
// stepPhysics body {pos, vel, onGround} plus fall tracking fields this
// helper maintains (peakY, wasOnGround). input is createKeyState axis()
// shaped {x, z, jump, sneak, sprint} in local space (z -1 is forward),
// rotated by opts.yaw (yaw 0 faces -Z). opts: stats (hunger sprint rule
// and exhaustion), inWater, swimming (sprint-swim pose), flying,
// featherFalling, freezing 0..1, speedMultiplier, externalVel
// (knockback the game decays itself), edgeGuard (default on
// while sneaking). Returns events: {speed, sprinting, sneaking,
// swimming, fallDistance, fallDamage} where fallDamage is set on the
// landing tick only. Water and powder snow style landings reset the
// fall (opts.softLanding). Honest limit: no elytra, no crawling, no
// dolphin grace, sprint is key held, not double tap W.
export function tickMovement(body, input = {}, dt, isSolid, opts = {}) {
  if (!(dt > 0)) dt = 0; // negative dt from a stale rAF timestamp is a no-op tick
  const stats = opts.stats || null;
  const sneaking = !!input.sneak && !opts.flying;
  const sprintWanted = !!input.sprint && !sneaking;
  const sprinting = sprintWanted && (!stats || canSprint(stats));
  const inWater = !!opts.inWater;
  const swimming = inWater && (!!opts.swimming || sprinting);
  const speed = movementSpeed({ sprint: sprinting, sneaking, swimming: inWater,
    flying: opts.flying, canSprint: !stats || canSprint(stats),
    freezing: opts.freezing, speedMultiplier: opts.speedMultiplier });
  const yaw = opts.yaw || 0;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  let lx = input.x || 0, lz = input.z || 0;
  const len = Math.hypot(lx, lz);
  if (len > 1) { lx /= len; lz /= len; }
  // Local forward is -Z; rotate local (x,z) into world by yaw.
  const wx = lx * cos - lz * sin;
  const wz = lx * sin + lz * cos;
  const before = { ...body.pos };
  const wasOnGround = !!body.onGround;
  body.vel.x = wx * speed + (opts.externalVel?.x || 0);
  body.vel.z = wz * speed + (opts.externalVel?.z || 0);
  if (opts.flying) {
    body.vel.y = (input.jump ? SPEED_FLY * 0.6 : 0) - (input.sneak ? SPEED_FLY * 0.6 : 0);
  } else if (inWater) {
    // Swim physics: gentle sink, jump swims up, vertical drag.
    if (input.jump) body.vel.y = Math.min(body.vel.y + 24 * dt, SWIM_UP_VELOCITY);
    else body.vel.y = Math.max(body.vel.y - 10 * dt, SWIM_SINK_VELOCITY);
    body.vel.y *= Math.max(0, 1 - 1.8 * dt);
  } else if (input.jump && wasOnGround) {
    body.vel.y = JUMP_VELOCITY * (opts.jumpMultiplier || 1);
    if (stats) addExhaustion(stats, sprinting ? EXHAUSTION.sprintJump : EXHAUSTION.jump);
  }
  // Step assist (opts.stepHeight, games pass about 1.02): walking into
  // a ledge at most stepHeight tall lifts the feet onto it instead of
  // stopping dead, matching the heightmap games. Sneak edge guard and
  // jumping are unaffected. Headroom above the ledge must be clear.
  if (opts.stepHeight > 0 && wasOnGround && !inWater && !opts.flying && (wx || wz)) {
    const halfW = (opts.width ?? PLAYER_WIDTH) / 2 + 0.01;
    const nx = body.pos.x + wx * (speed * dt + halfW), nz = body.pos.z + wz * (speed * dt + halfW);
    const cx = Math.floor(nx), cz = Math.floor(nz);
    let top = null;
    for (let y = Math.floor(body.pos.y) - 1; y <= Math.floor(body.pos.y + opts.stepHeight); y++)
      if (isSolid(cx, y, cz)) top = y + 1;
    if (top !== null && top > body.pos.y + 0.01 && top - body.pos.y <= opts.stepHeight &&
        !isSolid(cx, Math.floor(top), cz) && !isSolid(cx, Math.floor(top) + 1, cz))
      body.pos.y = top;
  }
  stepPhysics(body, dt, isSolid, { ...opts,
    gravity: inWater || opts.flying ? 0 : (opts.gravity ?? GRAVITY),
    height: sneaking ? PLAYER_SNEAK_HEIGHT : (opts.height ?? PLAYER_HEIGHT) });
  // Sneak edge guard (Bedrock style): while sneaking on the ground, a
  // step that would leave no solid block under the feet is undone.
  if (sneaking && wasOnGround && opts.edgeGuard !== false && !inWater && !opts.flying) {
    const feetY = Math.floor(body.pos.y - 0.01);
    const half = 0; // probe the center column so sneak stops at the edge
    let supported = false;
    for (const dx of [-half, half]) for (const dz of [-half, half])
      if (isSolid(Math.floor(body.pos.x + dx), feetY, Math.floor(body.pos.z + dz))) supported = true;
    if (!supported && body.pos.y <= before.y + 0.01) {
      body.pos.x = before.x; body.pos.z = before.z; body.onGround = true;
    }
  }
  // Fall tracking: peak since leaving the ground, damage on landing.
  if (body.peakY == null) body.peakY = body.pos.y;
  if (!body.onGround && !inWater) body.peakY = Math.max(body.peakY, body.pos.y);
  let landedFall = 0, landedDamage = 0;
  if (body.onGround && !wasOnGround) {
    landedFall = Math.max(0, body.peakY - body.pos.y);
    landedDamage = opts.softLanding ? 0
      : fallDamage(landedFall, { featherFalling: opts.featherFalling });
    body.peakY = body.pos.y;
  }
  if (body.onGround || inWater) body.peakY = body.pos.y;
  if (inWater) { body.peakY = body.pos.y; landedDamage = 0; }
  if (stats && len > 0) {
    const moved = Math.hypot(body.pos.x - before.x, body.pos.z - before.z);
    if (sprinting && !inWater) addExhaustion(stats, moved * EXHAUSTION.sprintPerMeter);
    else if (inWater) addExhaustion(stats, moved * EXHAUSTION.swimPerMeter);
  }
  return { speed, sprinting, sneaking, swimming, inWater,
    fallDistance: landedFall, fallDamage: landedDamage,
    eyeHeight: sneaking ? PLAYER_SNEAK_EYE_HEIGHT : PLAYER_EYE_HEIGHT };
}
export const TOOL_TIERS = {
  wood: { speed: 2, durability: 59, miningLevel: 0, damage: 4 },
  stone: { speed: 4, durability: 131, miningLevel: 1, damage: 5 },
  iron: { speed: 6, durability: 250, miningLevel: 2, damage: 6 },
  diamond: { speed: 8, durability: 1561, miningLevel: 3, damage: 7 },
  netherite: { speed: 9, durability: 2031, miningLevel: 4, damage: 8 },
  gold: { speed: 12, durability: 32, miningLevel: 0, damage: 4 },
};
export function damageDurability(stack, amount = 1, opts = {}) {
  if (!stack) return { broken: false, left: 0 };
  const max = opts.maxDurability ?? stack.maxDurability ?? TOOL_TIERS[stack.tier]?.durability ?? 0;
  if (!max) return { broken: false, left: Infinity };
  let hits = amount;
  const unb = opts.unbreaking ?? stack.unbreaking ?? 0;
  if (unb > 0) { const rng = opts.rng || Math.random; hits = 0; for (let i=0;i<amount;i++) if (rng() < 1/(unb+1)) hits++; }
  stack.damage = (stack.damage || 0) + hits;
  stack.maxDurability = max;
  const broken = stack.damage >= max;
  return { broken, left: Math.max(0, max - stack.damage), applied: hits };
}
export function durabilityBar(stack) {
  const max = stack?.maxDurability ?? TOOL_TIERS[stack?.tier]?.durability;
  if (!max || !stack.damage) return null;
  const ratio = 1 - stack.damage / max;
  return { ratio, widthPx: Math.round(13 * ratio), color: ratio > 0.5 ? '#5f5' : ratio > 0.25 ? '#ff5' : '#f55' };
}
// Shield blocks frontal damage fully; an axe hit disables it 5 seconds.
export function shieldBlock(amount, opts = {}) {
  if (!opts.blocking || opts.facing === false) return { damage: amount, blocked: 0, disabledSeconds: 0 };
  return { damage: 0, blocked: amount, disabledSeconds: opts.axe ? 5 : 0,
    shieldDamage: amount >= 3 ? Math.floor(amount) + 1 : 1 };
}
export const SHIELD_DURABILITY = 336;
// Durability hook for games (DAO #576 step 3): using the item in a slot
// (tool swing, bow shot, armor hit) wears it down; at zero durability the
// stack breaks and the slot clears, exactly like the wiki. Items without
// a durability pool are untouched. Returns the damageDurability result
// plus the slot and whether the stack broke.
export function useHeldItem(inv, slot, amount = 1, opts = {}) {
  const stack = inv?.slots?.[slot] ?? inv?.[slot] ?? null;
  if (!stack) return { broken: false, left: 0, slot, empty: true };
  const r = damageDurability(stack, amount, opts);
  if (r.broken) { if (inv.slots) inv.slots[slot] = null; else inv[slot] = null; }
  return { ...r, slot, id: stack.id };
}
// Shield use from the offhand (DAO #576 step 3): only a shield actually
// held in the offhand slot blocks, it wears by shieldBlock's shieldDamage
// (336 pool), an axe hit disables blocking for 5 s (opts.now in seconds),
// and a broken shield leaves the offhand empty.
export function blockWithOffhand(inv, amount, opts = {}) {
  const slots = inv?.slots ?? inv;
  const stack = slots?.[OFFHAND_SLOT] ?? null;
  const isShield = !!stack && /(^|[_:-])shield$/.test(String(stack.id).toLowerCase());
  const now = opts.now ?? 0;
  const disabled = isShield && (stack.disabledUntil ?? 0) > now;
  const r = shieldBlock(amount, { ...opts, blocking: !!opts.blocking && isShield && !disabled });
  let broken = false;
  if (isShield && r.blocked > 0) {
    const d = damageDurability(stack, r.shieldDamage, { maxDurability: SHIELD_DURABILITY, ...opts });
    broken = d.broken;
    if (r.disabledSeconds && !broken) stack.disabledUntil = now + r.disabledSeconds;
    if (broken) slots[OFFHAND_SLOT] = null;
  }
  return { ...r, shield: isShield, disabled, broken };
}
export function pickBlock(origin, dir, isSolid, opts = {}) {
  const reach = opts.creative ? REACH_CREATIVE : REACH_SURVIVAL;
  return voxelRaycast(origin, dir, opts.reach ?? reach, isSolid);
}
// Chunk storage: 16x16 columns, sections keyed cx,cz.
export const CHUNK_SIZE = 16;
export function chunkOf(x, z) { return { cx: Math.floor(x / 16), cz: Math.floor(z / 16) }; }
export function chunkKey(cx, cz) { return cx + ',' + cz; }
export function createChunkStore() {
  const chunks = new Map();
  const ensure = (cx, cz) => { const k = chunkKey(cx, cz);
    if (!chunks.has(k)) chunks.set(k, new Map()); return chunks.get(k); };
  return {
    set(x, y, z, id) { const { cx, cz } = chunkOf(x, z);
      const c = ensure(cx, cz); const k = blockKey(x, y, z);
      if (id == null) c.delete(k); else c.set(k, id); },
    get(x, y, z) { const { cx, cz } = chunkOf(x, z);
      return chunks.get(chunkKey(cx, cz))?.get(blockKey(x, y, z)) ?? null; },
    isSolid(x, y, z) { return this.get(x, y, z) != null; },
    chunkCount() { return chunks.size; },
    serialize() { return [...chunks].map(([k, c]) => [k, [...c]]); },
    load(data) { chunks.clear(); for (const [k, entries] of data || []) chunks.set(k, new Map(entries)); },
  };
}

// Health, hunger, saturation, exhaustion, breath and experience.
export const MAX_HEALTH = 20, MAX_HUNGER = 20, MAX_BREATH_TICKS = 300;
export const FOOD_VALUES = {
  apple: { hunger: 4, saturation: 2.4 }, bread: { hunger: 5, saturation: 6 },
  cooked_beef: { hunger: 8, saturation: 12.8 }, cooked_porkchop: { hunger: 8, saturation: 12.8 },
  cooked_chicken: { hunger: 6, saturation: 7.2 }, baked_potato: { hunger: 5, saturation: 6 },
  carrot: { hunger: 3, saturation: 3.6 }, golden_carrot: { hunger: 6, saturation: 14.4 },
  melon_slice: { hunger: 2, saturation: 1.2 }, cookie: { hunger: 2, saturation: 0.4 },
  pumpkin_pie: { hunger: 8, saturation: 4.8 }, mushroom_stew: { hunger: 6, saturation: 7.2 },
  rabbit_stew: { hunger: 10, saturation: 12 }, beetroot_soup: { hunger: 6, saturation: 7.2 },
  dried_kelp: { hunger: 1, saturation: 0.6 }, sweet_berries: { hunger: 2, saturation: 0.4 },
  honey_bottle: { hunger: 6, saturation: 1.2 }, rotten_flesh: { hunger: 4, saturation: 0.8 },
};
export const EXHAUSTION = { sprintPerMeter: 0.1, swimPerMeter: 0.01, jump: 0.05,
  sprintJump: 0.2, breakBlock: 0.005, attack: 0.1, damageTaken: 0.1, regenPerHp: 6 };
export function createPlayerStats(opts = {}) {
  return { health: opts.health ?? 20, maxHealth: 20, hunger: opts.hunger ?? 20,
    saturation: opts.saturation ?? 5, exhaustion: 0, breathTicks: MAX_BREATH_TICKS,
    xp: opts.xp ?? 0, effects: {}, foodTimer: 0, starveTimer: 0, drownTimer: 0,
    difficulty: opts.difficulty || 'normal', hungerEnabled: opts.hungerEnabled !== false,
    freezeTicks: 0, freezeTimer: 0, entityType: opts.entityType || 'player' };
}
export function canSprint(stats) { return !stats.hungerEnabled || stats.hunger > 6; }
export function addExhaustion(stats, amount) {
  if (!stats.hungerEnabled) return stats;
  stats.exhaustion += amount;
  while (stats.exhaustion >= 4) { stats.exhaustion -= 4;
    if (stats.saturation > 0) stats.saturation = Math.max(0, stats.saturation - 1);
    else stats.hunger = Math.max(0, stats.hunger - 1); }
  stats.saturation = Math.min(stats.saturation, stats.hunger);
  return stats;
}
export function eatFood(stats, id, foods = FOOD_VALUES) {
  const food = typeof id === 'string' ? foods[id] : id;
  if (!food || (stats.hunger >= 20 && !food.alwaysEdible)) return false;
  stats.hunger = Math.min(20, stats.hunger + food.hunger);
  stats.saturation = Math.min(stats.hunger, stats.saturation + food.saturation);
  return true;
}
export function heal(stats, amount) {
  const before = stats.health;
  stats.health = Math.min(stats.maxHealth, stats.health + amount);
  return stats.health - before;
}
export function tickSurvival(stats, dt, opts = {}) {
  const events = [];
  if (opts.underwater) { stats.breathTicks -= dt * 20;
    if (stats.breathTicks <= 0) { stats.drownTimer += dt;
      while (stats.drownTimer >= 1) { stats.drownTimer -= 1; stats.health -= 2; events.push('drown'); } }
  } else { stats.breathTicks = MAX_BREATH_TICKS; stats.drownTimer = 0; }
  if (stats.hungerEnabled && stats.health > 0 && stats.health < stats.maxHealth) {
    if (stats.hunger >= 20 && stats.saturation > 0) {
      stats.foodTimer += dt;
      while (stats.foodTimer >= 0.5 && stats.health < stats.maxHealth && stats.saturation > 0) {
        stats.foodTimer -= 0.5;
        const amount = Math.min(stats.saturation / 6, 1, stats.maxHealth - stats.health);
        stats.health += amount; addExhaustion(stats, amount * EXHAUSTION.regenPerHp); events.push('fast-regen'); }
    } else if (stats.hunger >= 18) {
      stats.foodTimer += dt;
      while (stats.foodTimer >= 4 && stats.health < stats.maxHealth) {
        stats.foodTimer -= 4; stats.health = Math.min(stats.maxHealth, stats.health + 1);
        addExhaustion(stats, EXHAUSTION.regenPerHp); events.push('regen'); }
    } else stats.foodTimer = 0;
  }
  if (stats.hungerEnabled && stats.hunger <= 0 && stats.difficulty !== 'peaceful') {
    const floor = stats.difficulty === 'easy' ? 10 : stats.difficulty === 'normal' ? 1 : 0;
    stats.starveTimer += dt;
    while (stats.starveTimer >= 4) { stats.starveTimer -= 4;
      if (stats.health > floor) { stats.health -= 1; events.push('starve'); } }
  } else stats.starveTimer = 0;
  events.push(...tickEffects(stats, dt, opts));
  return events;
}
// Experience curve, three wiki bands.
export function xpForLevel(level) {
  if (level <= 16) return level * level + 6 * level;
  if (level <= 31) return Math.floor(2.5 * level * level - 40.5 * level + 360);
  return Math.floor(4.5 * level * level - 162.5 * level + 2220);
}
export function xpToNextLevel(level) {
  if (level <= 15) return 2 * level + 7;
  if (level <= 30) return 5 * level - 38;
  return 9 * level - 158;
}
export function levelFromXp(xp) {
  let level = 0;
  while (xpForLevel(level + 1) <= xp) level++;
  const into = xp - xpForLevel(level), need = xpToNextLevel(level);
  return { level, into, need, progress: need ? into / need : 0 };
}
export function addXp(stats, points) {
  const before = levelFromXp(stats.xp).level;
  stats.xp = Math.max(0, stats.xp + points);
  const after = levelFromXp(stats.xp);
  return { ...after, levelsGained: after.level - before };
}
export function spendLevels(stats, levels) {
  const cur = levelFromXp(stats.xp);
  if (cur.level < levels) return false;
  const target = cur.level - levels;
  stats.xp = xpForLevel(target) + Math.floor(cur.progress * xpToNextLevel(target));
  return true;
}
export function xpDeathDrop(level) { return Math.min(100, level * 7); }
export function splitXpOrbs(points) {
  const sizes = [2477,1237,617,307,149,73,37,17,7,3,1], orbs = [];
  let left = points;
  for (const s of sizes) while (left >= s) { orbs.push(s); left -= s; }
  return orbs;
}
export function enchantingOffers(level, bookshelves = 15, rng = Math.random) {
  const power = Math.min(15, bookshelves);
  const base = 1 + Math.floor(rng() * 8) + Math.floor(power / 2) + Math.floor(rng() * (power + 1));
  const offers = [Math.max(1, Math.floor(base / 3)), Math.floor(base * 2 / 3) + 1, Math.max(base, power * 2)];
  return offers.map((required, i) => ({ slot: i + 1, requiredLevel: Math.min(30, required),
    costLevels: i + 1, lapis: i + 1, available: level >= Math.min(30, required) }));
}
// Anvil use (wiki Anvil mechanics, Java model): rename, repair with
// material units, or combine a same-id sacrifice, keeping enchantments.
// Prior work penalty is 2^uses - 1 (0, 1, 3, 7, 15, 31) and both items'
// penalties are charged. Rename alone costs 1 + penalty capped at 39
// and adds no use; every other job sets uses to max(both) + 1. A job
// costing 40+ levels is refused as too expensive outside creative.
// Each material unit restores floor(25% of max durability) for 1 level,
// combining adds both remaining durabilities plus floor(12% of max)
// for 2 levels, and each completed job has a 12% chance to degrade the
// anvil one stage (anvil, chipped, damaged, then destroyed). Names cap
// at 50 chars. Enchantment merge: higher level wins, equal levels go
// one up (opts.enchantmentMax caps per id); a game may price brought-in
// enchantments via opts.enchantmentCost(id, level, sacrifice).
export const ANVIL_MAX_COST = 39;
export const ANVIL_DEGRADE_CHANCE = 0.12;
export const ANVIL_REPAIR_FRACTION = 0.25;
export const ANVIL_COMBINE_BONUS = 0.12;
export const ANVIL_RENAME_MAX = 50;
export const ANVIL_STAGES_USE = ['anvil', 'chipped_anvil', 'damaged_anvil'];
// Repair material by item id prefix (wiki Repair material page).
export const REPAIR_MATERIALS = {
  wooden: ['oak_planks', 'spruce_planks', 'birch_planks', 'jungle_planks',
    'acacia_planks', 'dark_oak_planks', 'mangrove_planks', 'cherry_planks',
    'bamboo_planks', 'crimson_planks', 'warped_planks', 'planks'],
  stone: ['cobblestone', 'cobbled_deepslate', 'blackstone'],
  iron: ['iron_ingot'], chainmail: ['iron_ingot'], gold: ['gold_ingot'],
  golden: ['gold_ingot'], diamond: ['diamond'],
  netherite: ['netherite_ingot'], leather: ['leather'],
  turtle: ['scute'], elytra: ['phantom_membrane'], shield: ['planks',
    'oak_planks', 'spruce_planks', 'birch_planks', 'jungle_planks',
    'acacia_planks', 'dark_oak_planks', 'mangrove_planks', 'cherry_planks',
    'bamboo_planks', 'crimson_planks', 'warped_planks'],
};
export function repairMaterialsFor(id) {
  const s = String(id || '').toLowerCase();
  if (REPAIR_MATERIALS[s]) return REPAIR_MATERIALS[s];
  const prefix = s.split(/[_:-]/)[0];
  return REPAIR_MATERIALS[prefix] || null;
}
export function anvilUsesOf(stack) {
  if (!stack) return 0;
  if (Number.isFinite(stack.anvilUses)) return Math.max(0, stack.anvilUses | 0);
  // Derive from a stored repairCost penalty when uses were not kept.
  const c = stack.repairCost;
  return Number.isFinite(c) && c > 0 ? Math.round(Math.log2(c + 1)) : 0;
}
export function priorWorkPenalty(stackOrUses) {
  const uses = typeof stackOrUses === 'number'
    ? Math.max(0, stackOrUses | 0) : anvilUsesOf(stackOrUses);
  return 2 ** uses - 1;
}
function enchantMap(e) {
  const out = {};
  if (Array.isArray(e)) {
    for (const x of e) if (x?.id) out[x.id] = x.level ?? 1;
  } else if (e && typeof e === 'object') {
    for (const [k, v] of Object.entries(e))
      out[k] = typeof v === 'number' ? v : (v?.level ?? 1);
  }
  return out;
}
export function anvilUse(target, opts = {}) {
  const fail = (reason, extra = {}) => ({ ok: false, reason, cost: 0,
    target: target ?? null, ...extra });
  if (!target?.id) return fail('no-target');
  const max = opts.maxDurability ?? target.maxDurability ??
    TOOL_TIERS[target.tier]?.durability ?? 0;
  const damage = Math.max(0, target.damage || 0);
  const sacrifice = opts.sacrifice || null;
  if (sacrifice && sacrifice.id !== target.id) return fail('wrong-sacrifice');
  const material = opts.material || null;
  const materialCount = Math.max(0,
    opts.materialCount ?? material?.count ?? 0) | 0;
  if (material?.id && materialCount > 0) {
    const allowed = repairMaterialsFor(target.id);
    if (allowed && !allowed.includes(String(material.id).toLowerCase()))
      return fail('wrong-material', { allowed: [...allowed] });
  }
  const nameGiven = opts.name !== undefined && opts.name !== null;
  const newName = nameGiven
    ? String(opts.name).slice(0, ANVIL_RENAME_MAX) : undefined;
  const renaming = nameGiven && newName !== (target.name || '');
  let unitsUsed = 0, restored = 0;
  if (!sacrifice && materialCount > 0 && max > 0 && damage > 0) {
    const perUnit = Math.max(1, Math.floor(max * ANVIL_REPAIR_FRACTION));
    unitsUsed = Math.min(materialCount, Math.ceil(damage / perUnit));
    restored = Math.min(damage, unitsUsed * perUnit);
  }
  const combining = !!sacrifice;
  if (!renaming && !unitsUsed && !combining) return fail('no-op');
  let enchantCost = 0;
  const merged = enchantMap(target.enchantments);
  if (combining) {
    for (const [id, level] of Object.entries(enchantMap(sacrifice.enchantments))) {
      if (typeof opts.enchantmentCost === 'function')
        enchantCost += Math.max(0, opts.enchantmentCost(id, level, sacrifice) | 0);
      const cur = merged[id] || 0;
      const cap = opts.enchantmentMax?.[id];
      merged[id] = cur === level
        ? (cap != null ? Math.min(cap, level + 1) : level + 1)
        : Math.max(cur, level);
    }
  }
  const renameOnly = renaming && !unitsUsed && !combining;
  const base = (renaming ? 1 : 0) + unitsUsed + (combining ? 2 : 0) + enchantCost;
  let cost = base + priorWorkPenalty(target) +
    (combining ? priorWorkPenalty(sacrifice) : 0);
  if (renameOnly) cost = Math.min(ANVIL_MAX_COST, cost);
  if (cost > ANVIL_MAX_COST && !opts.creative)
    return fail('too-expensive', { cost });
  // Apply only after every refusal check, so failures never mutate.
  if (renaming) { if (newName) target.name = newName; else delete target.name; }
  if (unitsUsed) target.damage = damage - restored;
  if (combining && max > 0) {
    const left = (max - damage) + Math.max(0, max - (sacrifice.damage || 0)) +
      Math.floor(max * ANVIL_COMBINE_BONUS);
    target.damage = Math.max(0, max - Math.min(max, left));
    restored = damage - target.damage;
  }
  if (max > 0) target.maxDurability = max;
  if (combining && Object.keys(merged).length) target.enchantments = merged;
  if (!renameOnly) {
    target.anvilUses = Math.max(anvilUsesOf(target),
      combining ? anvilUsesOf(sacrifice) : 0) + 1;
    target.repairCost = priorWorkPenalty(target.anvilUses);
  }
  const rng = opts.rng || Math.random;
  const stage = Math.max(0, ANVIL_STAGES_USE.indexOf(opts.anvil || 'anvil'));
  const degraded = rng() < ANVIL_DEGRADE_CHANCE;
  const anvil = !degraded ? (opts.anvil || 'anvil')
    : stage + 1 < ANVIL_STAGES_USE.length ? ANVIL_STAGES_USE[stage + 1] : null;
  return { ok: true, cost, renameOnly, renamed: renaming, unitsUsed,
    materialLeft: materialCount - unitsUsed, restored, combined: combining,
    enchantments: combining ? merged : enchantMap(target.enchantments),
    anvilUses: anvilUsesOf(target), repairCost: priorWorkPenalty(target),
    anvil, degraded, anvilBroke: degraded && anvil === null, target };
}
// Grindstone use (wiki Grindstone page, Java model): one enchanted
// item disenchants, two same-id items repair by combining. Removing
// enchantments keeps curses, the custom name and the durability, an
// enchanted book comes back as a plain book, and the prior work
// penalty resets to 0. Combining adds both remaining durabilities
// plus floor(5% of max), capped at max, strips non-curse
// enchantments from both inputs and keeps the top item name and trim.
// Experience refund is a uniform integer from ceil(half) to the sum
// of the removed enchantments' minimum modified levels; a game may
// price each one via opts.enchantmentXp(id, level, stack), otherwise
// a small verified table and any minModified stored on the entry are
// used. No output for a single item with nothing removable (plain or
// curse-only, unbreakable included) or for two enchanted books.
// Inputs are never mutated: the caller consumes them when it takes
// the returned output, like taking the grindstone output slot.
export const GRINDSTONE_REPAIR_BONUS = 0.05;
export const GRINDSTONE_CURSES = ['binding_curse', 'vanishing_curse',
  'curse_of_binding', 'curse_of_vanishing'];
export function isCurseEnchantment(id) {
  const s = String(id || '').toLowerCase();
  return GRINDSTONE_CURSES.includes(s) || s.startsWith('curse_') ||
    s.endsWith('_curse');
}
// Minimum modified levels verified against the wiki grindstone XP
// ranges (Sharpness V 23-45, Efficiency V 21-41, Fortune III 17-33,
// Mending 13-25, Unbreaking III 11-21). Other enchantments price via
// opts.enchantmentXp or a minModified value stored on the entry.
export const GRINDSTONE_XP_BASE = { 'sharpness:5': 45,
  'efficiency:5': 41, 'fortune:3': 33, 'mending:1': 25,
  'unbreaking:3': 21 };
function grindstoneSplit(stack) {
  const removed = [], curses = {};
  const raw = stack?.enchantments;
  const entries = Array.isArray(raw)
    ? raw.filter((x) => x?.id).map((x) => [x.id, x])
    : Object.entries(raw || {}).map(([id, v]) =>
      [id, typeof v === 'number' ? { level: v } : (v || {})]);
  for (const [id, v] of entries) {
    const level = Math.max(1, v.level ?? 1);
    if (isCurseEnchantment(id)) curses[id] = Math.max(curses[id] || 0, level);
    else removed.push({ id, level,
      minModified: Number.isFinite(v.minModified) ? v.minModified : null,
      stack });
  }
  return { removed, curses };
}
export function grindstoneXp(removed = [], opts = {}) {
  let base = 0;
  for (const e of removed) {
    const priced = typeof opts.enchantmentXp === 'function'
      ? opts.enchantmentXp(e.id, e.level, e.stack) : null;
    const value = Number.isFinite(priced) ? priced
      : Number.isFinite(e.minModified) ? e.minModified
      : GRINDSTONE_XP_BASE[e.id + ':' + e.level] || 0;
    base += Math.max(0, Math.floor(value));
  }
  const min = Math.ceil(base / 2), max = base;
  const rng = opts.rng || Math.random;
  const xp = base === 0 ? 0
    : min + Math.min(max - min, Math.floor(rng() * (max - min + 1)));
  return { base, min, max, xp };
}
export function grindstoneUse(top, opts = {}) {
  const fail = (reason) => ({ ok: false, reason, cost: 0, xp: 0,
    output: null, removed: [], keptCurses: {} });
  if (!top?.id) return fail('no-input');
  const second = opts.second || opts.bottom || null;
  if (second && second.id !== top.id) return fail('wrong-second');
  if (second && top.id === 'enchanted_book') return fail('two-books');
  const a = grindstoneSplit(top);
  const b = second ? grindstoneSplit(second)
    : { removed: [], curses: {} };
  const removed = [...a.removed, ...b.removed];
  const max = opts.maxDurability ?? top.maxDurability ??
    TOOL_TIERS[top.tier]?.durability ?? 0;
  const damageOf = (st) => Math.max(0, Math.min(max, st.damage || 0));
  const repairing = !!second && max > 0 &&
    (damageOf(top) > 0 || damageOf(second) > 0);
  if (!removed.length && !repairing) return fail('no-output');
  const output = { ...top, count: 1 };
  if (top.id === 'enchanted_book') output.id = 'book';
  const keptCurses = { ...a.curses };
  for (const [id, level] of Object.entries(b.curses))
    keptCurses[id] = Math.max(keptCurses[id] || 0, level);
  if (Object.keys(keptCurses).length) output.enchantments = keptCurses;
  else delete output.enchantments;
  let bonus = 0, restored = 0;
  if (repairing) {
    bonus = Math.floor(max * GRINDSTONE_REPAIR_BONUS);
    const left = Math.min(max,
      (max - damageOf(top)) + (max - damageOf(second)) + bonus);
    output.damage = max - left;
    output.maxDurability = max;
    restored = damageOf(top) - output.damage;
  }
  output.anvilUses = 0;
  output.repairCost = 0;
  const refund = grindstoneXp(removed, opts);
  return { ok: true, cost: 0, output, removed: removed.map(
      ({ id, level }) => ({ id, level })),
    keptCurses, repaired: repairing, bonus, restored,
    xp: refund.xp, xpMin: refund.min, xpMax: refund.max,
    xpBase: refund.base };
}
// Smithing table use (wiki Smithing Table and Netherite Upgrade
// pages, Java model): three slots, template + base + addition, no
// experience cost, every input is consumed by one when the output is
// taken (inputs here are never mutated, like grindstoneUse). The
// netherite upgrade template turns one diamond tool, weapon or armor
// piece plus one netherite ingot into its netherite version, keeping
// enchantments, custom name, trim, prior work penalty and the number
// of durability points lost (not the remaining durability), so the
// bigger netherite max durability is the only durability gain. A trim
// template stamps its pattern onto one armor piece in the addition
// material colour, keeping everything else; stamping the exact trim
// already present gives no output. Trimming is cosmetic only.
export const SMITHING_NETHERITE_TEMPLATE =
  'netherite_upgrade_smithing_template';
export const NETHERITE_UPGRADES = {
  diamond_sword: 'netherite_sword', diamond_pickaxe: 'netherite_pickaxe',
  diamond_axe: 'netherite_axe', diamond_shovel: 'netherite_shovel',
  diamond_hoe: 'netherite_hoe', diamond_helmet: 'netherite_helmet',
  diamond_chestplate: 'netherite_chestplate',
  diamond_leggings: 'netherite_leggings',
  diamond_boots: 'netherite_boots',
};
// Wiki max durability of the netherite results: tools and weapons
// 2031, armor helmet 407, chestplate 592, leggings 555, boots 481.
export const NETHERITE_MAX_DURABILITY = {
  netherite_sword: 2031, netherite_pickaxe: 2031, netherite_axe: 2031,
  netherite_shovel: 2031, netherite_hoe: 2031, netherite_helmet: 407,
  netherite_chestplate: 592, netherite_leggings: 555,
  netherite_boots: 481,
};
export const SMITHING_TRIM_PATTERNS = ['bolt', 'coast', 'dune', 'eye',
  'flow', 'host', 'raiser', 'rib', 'sentry', 'shaper', 'silence',
  'snout', 'spire', 'tide', 'vex', 'ward', 'wayfinder', 'wild'];
// Addition item id to trim material name (wiki Armor Trim page).
export const SMITHING_TRIM_MATERIALS = {
  quartz: 'quartz', nether_quartz: 'quartz', iron_ingot: 'iron',
  netherite_ingot: 'netherite', redstone: 'redstone',
  copper_ingot: 'copper', gold_ingot: 'gold', emerald: 'emerald',
  diamond: 'diamond', lapis_lazuli: 'lapis', amethyst_shard: 'amethyst',
  resin_brick: 'resin',
};
// Template slot classification: { kind: 'netherite-upgrade' },
// { kind: 'armor-trim', pattern }, or null for anything else. Real
// ids end in _armor_trim_smithing_template; the shorter
// _smithing_template ending is accepted for game-defined ids.
export function smithingTemplateKind(template) {
  const id = String(template?.id ?? template ?? '').toLowerCase();
  if (id === SMITHING_NETHERITE_TEMPLATE)
    return { kind: 'netherite-upgrade' };
  const m = id.match(/^([a-z]+)_(?:armor_trim_)?smithing_template$/);
  if (m && SMITHING_TRIM_PATTERNS.includes(m[1]))
    return { kind: 'armor-trim', pattern: m[1] };
  return null;
}
const isArmorPiece = (id) =>
  /(helmet|chestplate|leggings|boots)$/.test(String(id || ''));
export function smithingUse(template, base, addition, opts = {}) {
  const fail = (reason, extra = {}) => ({ ok: false, reason, cost: 0,
    output: null, consumed: { template: 0, base: 0, addition: 0 },
    ...extra });
  if (!template?.id) return fail('no-template');
  if (!base?.id) return fail('no-base');
  if (!addition?.id) return fail('no-addition');
  const kind = smithingTemplateKind(template);
  if (!kind) return fail('wrong-template');
  if ((template.count ?? 1) < 1 || (base.count ?? 1) < 1 ||
      (addition.count ?? 1) < 1) return fail('empty-slot');
  const consumed = { template: 1, base: 1, addition: 1 };
  if (kind.kind === 'netherite-upgrade') {
    const upgraded = NETHERITE_UPGRADES[String(base.id).toLowerCase()];
    if (!upgraded) return fail('wrong-base',
      { allowed: Object.keys(NETHERITE_UPGRADES) });
    if (String(addition.id).toLowerCase() !== 'netherite_ingot')
      return fail('wrong-addition', { allowed: ['netherite_ingot'] });
    const output = { ...base, id: upgraded, count: 1 };
    if (base.tier) output.tier = 'netherite';
    // Damage points lost carry over unchanged; only the max grows.
    const max = opts.maxDurability ??
      NETHERITE_MAX_DURABILITY[upgraded];
    if (Number.isFinite(max) && max > 0) {
      output.maxDurability = max;
      if (Number.isFinite(output.damage))
        output.damage = Math.max(0, Math.min(max, output.damage));
    }
    return { ok: true, cost: 0, mode: 'netherite-upgrade', output,
      consumed };
  }
  // Armor trim: armor piece plus a trim material, cosmetic only.
  if (!isArmorPiece(base.id)) return fail('wrong-base',
    { allowed: ['helmet', 'chestplate', 'leggings', 'boots'] });
  const material =
    SMITHING_TRIM_MATERIALS[String(addition.id).toLowerCase()];
  if (!material) return fail('wrong-addition',
    { allowed: Object.keys(SMITHING_TRIM_MATERIALS) });
  const trim = { pattern: kind.pattern, material };
  if (base.trim?.pattern === trim.pattern &&
      base.trim?.material === trim.material)
    return fail('same-trim', { trim });
  const output = { ...base, count: 1, trim };
  return { ok: true, cost: 0, mode: 'armor-trim', output, trim,
    consumed };
}
// Enchanting table use (wiki Enchanting mechanics page, Java model):
// pick one of the three offers from enchantingOffers. Slot 1/2/3 costs
// that many experience levels and that many lapis lazuli, and the
// player level must reach the offer required level; creative needs
// neither. The modified level is base + 1 + two rolls of
// 0..floor(enchantability/4), scaled by a triangular 0.85..1.15 and
// rounded, minimum 1. Candidates are game supplied entries
// { id, level, weight?, minModified?, maxModified? } for the item:
// treasure enchantments never come from the table, an entry only
// enters the pool when the modified level is inside its window, and
// overlapping windows for one id keep the highest level. One pick is
// weighted (wiki weights ship in TABLE_ENCHANTMENT_WEIGHTS), then
// extra picks repeat with (modified + 1) / 50 probability, removing
// conflicts after each pick and halving the modified level (floor)
// each time; the possible list itself is precomputed once. A book
// that rolls several enchantments loses one at random and becomes an
// enchanted book. An already enchanted item cannot use the table.
// Inputs are never mutated: the caller spends costLevels and
// lapisUsed and takes the output, like the other station uses.
export const ENCHANTABILITY = { book: 1, bow: 1, crossbow: 1,
  fishing_rod: 1, trident: 1, mace: 15, turtle_helmet: 9 };
export const ENCHANTABILITY_BY_MATERIAL = {
  stone: 5, diamond: 10, chainmail: 12, copper: 13, copper_armor: 8,
  iron: 14, iron_armor: 9, wooden: 15, leather: 15, netherite: 15,
  golden: 22, golden_armor: 25, gold: 22, gold_armor: 25,
};
export function enchantabilityFor(stackOrId) {
  const id = String(stackOrId?.id ?? stackOrId ?? '').toLowerCase();
  if (ENCHANTABILITY[id] != null) return ENCHANTABILITY[id];
  const material = id.split('_')[0];
  const armor = /(helmet|chestplate|leggings|boots)$/.test(id);
  if (armor && ENCHANTABILITY_BY_MATERIAL[material + '_armor'] != null)
    return ENCHANTABILITY_BY_MATERIAL[material + '_armor'];
  return ENCHANTABILITY_BY_MATERIAL[material] ?? null;
}
export function modifiedEnchantLevel(baseLevel, enchantability,
    rng = Math.random) {
  const e = Math.max(0, Math.floor(enchantability || 0));
  const roll = (n) => Math.min(n - 1, Math.floor(rng() * n));
  const k = Math.max(1, Math.floor(baseLevel) || 1) + 1 +
    roll(Math.floor(e / 4) + 1) + roll(Math.floor(e / 4) + 1);
  const bonus = 1 + (rng() + rng() - 1) * 0.15;
  return Math.max(1, Math.round(k * bonus));
}
// Wiki weights and maximum levels for table obtainable enchantments.
export const TABLE_ENCHANTMENT_WEIGHTS = {
  protection: 10, feather_falling: 5, fire_protection: 5,
  projectile_protection: 5, aqua_affinity: 2, blast_protection: 2,
  respiration: 2, depth_strider: 2, thorns: 1, sharpness: 10,
  bane_of_arthropods: 5, knockback: 5, smite: 5, fire_aspect: 2,
  looting: 2, sweeping_edge: 2, efficiency: 10, fortune: 2,
  silk_touch: 1, power: 10, flame: 2, punch: 2, infinity: 1,
  luck_of_the_sea: 2, lure: 2, loyalty: 5, impaling: 2, riptide: 2,
  channeling: 1, piercing: 10, quick_charge: 5, multishot: 2,
  density: 5, breach: 2, lunge: 5, unbreaking: 5,
};
export const TREASURE_ENCHANTMENTS = ['frost_walker', 'swift_sneak',
  'binding_curse', 'curse_of_binding', 'soul_speed', 'wind_burst',
  'mending', 'vanishing_curse', 'curse_of_vanishing'];
export const ENCHANTMENT_CONFLICT_GROUPS = [
  ['sharpness', 'smite', 'bane_of_arthropods', 'impaling', 'breach',
    'density'],
  ['protection', 'blast_protection', 'fire_protection',
    'projectile_protection'],
  ['silk_touch', 'fortune'],
  ['depth_strider', 'frost_walker'],
  ['mending', 'infinity'],
  ['multishot', 'piercing'],
];
export function enchantmentsConflict(a, b) {
  const x = String(a || '').toLowerCase(), y = String(b || '').toLowerCase();
  if (x === y) return true;
  if ((x === 'riptide' && ['loyalty', 'channeling'].includes(y)) ||
      (y === 'riptide' && ['loyalty', 'channeling'].includes(x)))
    return true;
  return ENCHANTMENT_CONFLICT_GROUPS.some((g) =>
    g.includes(x) && g.includes(y));
}
export function enchantingTableUse(item, opts = {}) {
  const fail = (reason, extra = {}) => ({ ok: false, reason,
    costLevels: 0, lapisUsed: 0, output: null, enchantments: {},
    consumed: { item: 0, lapis: 0 }, ...extra });
  if (!item?.id) return fail('no-item');
  if ((item.count ?? 1) < 1) return fail('empty-slot');
  const slot = opts.slot ?? opts.offer?.slot;
  if (![1, 2, 3].includes(slot)) return fail('bad-slot');
  const requiredLevel = opts.requiredLevel ?? opts.offer?.requiredLevel;
  if (!Number.isFinite(requiredLevel)) return fail('no-offer');
  if (Object.keys(enchantMap(item.enchantments)).length)
    return fail('already-enchanted');
  const enchantability = opts.enchantability ?? enchantabilityFor(item);
  if (!Number.isFinite(enchantability)) return fail('not-enchantable');
  const lapisStack = opts.lapis && typeof opts.lapis === 'object'
    ? opts.lapis : null;
  if (lapisStack && !['lapis_lazuli', 'lapis'].includes(
      String(lapisStack.id || '').toLowerCase()))
    return fail('wrong-lapis', { allowed: ['lapis_lazuli'] });
  const lapisHave = Math.max(0,
    lapisStack ? (lapisStack.count ?? 0) : (opts.lapis || 0)) | 0;
  if (!opts.creative) {
    if (Number.isFinite(opts.playerLevel) &&
        opts.playerLevel < requiredLevel)
      return fail('level-too-low', { requiredLevel });
    if (lapisHave < slot) return fail('not-enough-lapis',
      { lapisNeeded: slot });
  }
  const raw = (opts.candidates || []).filter((c) => c?.id &&
    !TREASURE_ENCHANTMENTS.includes(String(c.id).toLowerCase()));
  if (!raw.length) return fail('no-candidates');
  const rng = opts.rng || Math.random;
  const modifiedLevel = modifiedEnchantLevel(requiredLevel,
    enchantability, rng);
  // Step two: window filter, highest level per id wins the overlap.
  const byId = new Map();
  for (const c of raw) {
    const id = String(c.id).toLowerCase();
    const level = Math.max(1, Math.floor(c.level ?? 1));
    if (Number.isFinite(c.minModified) && modifiedLevel < c.minModified)
      continue;
    if (Number.isFinite(c.maxModified) && modifiedLevel > c.maxModified)
      continue;
    const weight = Number.isFinite(c.weight) ? c.weight
      : (TABLE_ENCHANTMENT_WEIGHTS[id] ?? 1);
    if (!(weight > 0)) continue;
    const prev = byId.get(id);
    if (!prev || level > prev.level) byId.set(id, { id, level, weight });
  }
  let pool = [...byId.values()];
  if (!pool.length) return fail('no-output', { modifiedLevel });
  const pick = (list) => {
    const total = list.reduce((a, c) => a + c.weight, 0);
    let w = Math.min(total - 1, Math.floor(rng() * total));
    for (const c of list) { w -= c.weight; if (w < 0) return c; }
    return list[list.length - 1];
  };
  const chosen = [pick(pool)];
  let m = modifiedLevel;
  for (;;) {
    if (rng() >= (m + 1) / 50) break;
    pool = pool.filter((c) =>
      !chosen.some((x) => enchantmentsConflict(x.id, c.id)));
    if (!pool.length) break;
    chosen.push(pick(pool));
    m = Math.floor(m / 2);
  }
  // Books lose one random enchantment when several were generated.
  if (String(item.id).toLowerCase() === 'book' && chosen.length > 1)
    chosen.splice(Math.min(chosen.length - 1,
      Math.floor(rng() * chosen.length)), 1);
  const enchantments = {};
  for (const c of chosen) enchantments[c.id] = c.level;
  const output = { ...item, count: 1, enchantments };
  if (String(item.id).toLowerCase() === 'book')
    output.id = 'enchanted_book';
  const costLevels = opts.creative ? 0 : slot;
  const lapisUsed = opts.creative ? 0 : slot;
  return { ok: true, slot, requiredLevel, modifiedLevel,
    enchantability, costLevels, lapisUsed, enchantments, output,
    consumed: { item: 1, lapis: lapisUsed } };
}
// Cartography table use (wiki Map and Cartography Table pages, Java
// model): a filled map plus one addition. Paper zooms out one scale
// level (0..4, size 128 * 2^scale blocks, 2^scale blocks per pixel),
// an empty map clones into two linked copies sharing the map id, and
// a plain glass pane locks a fresh copy so it never updates again.
// Locked maps cannot zoom out and stained glass panes do not lock.
// Zooming and locking create a new map (opts.newMapId, else no id
// yet for the game to assign), zooming wipes the drawing, cloning
// keeps everything including the lock. No experience cost. Inputs
// are never mutated: the caller consumes one map and one addition
// when it takes the output, like the other station uses.
export const MAP_BASE_SIZE = 128;
export const MAP_MAX_SCALE = 4;
export const CARTOGRAPHY_ADDITIONS = { paper: 'zoom-out',
  empty_map: 'clone', glass_pane: 'lock' };
export function mapScaleSize(scale) {
  const k = Math.min(MAP_MAX_SCALE, Math.max(0, Math.floor(scale) || 0));
  return MAP_BASE_SIZE * 2 ** k;
}
export function mapBlocksPerPixel(scale) {
  const k = Math.min(MAP_MAX_SCALE, Math.max(0, Math.floor(scale) || 0));
  return 2 ** k;
}
// Map centres snap to the scale grid so same-scale maps tile a wall:
// centre = floor((pos + 64) / size) * size + size / 2 - 64 per axis.
export function mapCenterFor(x, z, scale = 0) {
  const size = mapScaleSize(scale);
  const snap = (v) => Math.floor((v + 64) / size) * size + size / 2 - 64;
  return { x: snap(x || 0), z: snap(z || 0) };
}
function cloneMapStack(map, count) {
  const out = { ...map, count };
  if (map.center) out.center = { ...map.center };
  if (Array.isArray(map.markers))
    out.markers = map.markers.map((m) => ({ ...m }));
  return out;
}
export function cartographyOperations(map) {
  if (!map?.id || !['filled_map', 'map'].includes(
      String(map.id).toLowerCase()) || (map.count ?? 1) < 1) return [];
  const scale = Math.min(MAP_MAX_SCALE,
    Math.max(0, Math.floor(map.scale) || 0));
  const ops = [{ operation: 'clone', addition: 'empty_map',
    outputCount: 2 }];
  if (!map.locked && scale < MAP_MAX_SCALE)
    ops.push({ operation: 'zoom-out', addition: 'paper',
      scale: scale + 1, size: mapScaleSize(scale + 1) });
  if (!map.locked)
    ops.push({ operation: 'lock', addition: 'glass_pane' });
  return ops;
}
export function cartographyUse(map, addition, opts = {}) {
  const fail = (reason, extra = {}) => ({ ok: false, reason,
    operation: null, output: null, costLevels: 0,
    consumed: { map: 0, addition: 0 }, ...extra });
  if (!map?.id) return fail('no-map');
  if ((map.count ?? 1) < 1) return fail('empty-slot');
  if (!['filled_map', 'map'].includes(String(map.id).toLowerCase()))
    return fail('not-filled-map', { allowed: ['filled_map'] });
  const addId = String(addition?.id ?? addition ?? '').toLowerCase();
  if (!addId) return fail('no-addition',
    { allowed: Object.keys(CARTOGRAPHY_ADDITIONS) });
  if ((addition?.count ?? 1) < 1) return fail('empty-addition');
  if (/_stained_glass_pane$/.test(addId))
    return fail('stained-glass-pane',
      { allowed: Object.keys(CARTOGRAPHY_ADDITIONS) });
  const operation = CARTOGRAPHY_ADDITIONS[addId];
  if (!operation) return fail('wrong-addition',
    { allowed: Object.keys(CARTOGRAPHY_ADDITIONS) });
  const scale = Math.min(MAP_MAX_SCALE,
    Math.max(0, Math.floor(map.scale) || 0));
  const done = (output, extra = {}) => ({ ok: true, operation,
    output, costLevels: 0, consumed: { map: 1, addition: 1 },
    ...extra });
  if (operation === 'clone')
    return done(cloneMapStack(map, 2), { scale,
      size: mapScaleSize(scale) });
  const fresh = cloneMapStack(map, 1);
  if (opts.newMapId != null) fresh.mapId = opts.newMapId;
  else delete fresh.mapId;
  if (operation === 'lock') {
    if (map.locked) return fail('already-locked');
    fresh.locked = true;
    return done(fresh, { scale, size: mapScaleSize(scale) });
  }
  // zoom-out
  if (map.locked) return fail('locked');
  if (scale >= MAP_MAX_SCALE) return fail('max-scale',
    { scale, size: mapScaleSize(scale) });
  fresh.scale = scale + 1;
  fresh.explored = false; // the bigger map starts blank
  delete fresh.pixels;
  if (map.center) fresh.center = mapCenterFor(
    map.center.x, map.center.z, scale + 1);
  return done(fresh, { scale: scale + 1,
    size: mapScaleSize(scale + 1) });
}

// Stonecutter use (wiki Stonecutter page, Java model): one stone-like
// block in, one chosen cut out, no experience cost, exactly one input
// consumed when the output is taken. Slabs come out two per block,
// stairs, walls and chiseled or brick variants one per block, which
// is why the stonecutter beats crafting for stairs (1:1 vs 6:4).
// Inputs are never mutated, like the other station uses.
const cut = (id, count = 1) => ({ id, count });
export const STONECUTTER_RECIPES = {
  stone: [cut('stone_slab', 2), cut('stone_stairs'), cut('stone_wall'),
    cut('stone_bricks'), cut('chiseled_stone_bricks')],
  cobblestone: [cut('cobblestone_slab', 2), cut('cobblestone_stairs'),
    cut('cobblestone_wall')],
  mossy_cobblestone: [cut('mossy_cobblestone_slab', 2),
    cut('mossy_cobblestone_stairs'), cut('mossy_cobblestone_wall')],
  stone_bricks: [cut('stone_brick_slab', 2), cut('stone_brick_stairs'),
    cut('stone_brick_wall'), cut('chiseled_stone_bricks')],
  mossy_stone_bricks: [cut('mossy_stone_brick_slab', 2),
    cut('mossy_stone_brick_stairs'), cut('mossy_stone_brick_wall')],
  granite: [cut('granite_slab', 2), cut('granite_stairs'),
    cut('granite_wall'), cut('polished_granite')],
  polished_granite: [cut('polished_granite_slab', 2),
    cut('polished_granite_stairs')],
  diorite: [cut('diorite_slab', 2), cut('diorite_stairs'),
    cut('diorite_wall'), cut('polished_diorite')],
  polished_diorite: [cut('polished_diorite_slab', 2),
    cut('polished_diorite_stairs')],
  andesite: [cut('andesite_slab', 2), cut('andesite_stairs'),
    cut('andesite_wall'), cut('polished_andesite')],
  polished_andesite: [cut('polished_andesite_slab', 2),
    cut('polished_andesite_stairs')],
  sandstone: [cut('sandstone_slab', 2), cut('sandstone_stairs'),
    cut('sandstone_wall'), cut('cut_sandstone'),
    cut('chiseled_sandstone')],
  cut_sandstone: [cut('cut_sandstone_slab', 2)],
  red_sandstone: [cut('red_sandstone_slab', 2),
    cut('red_sandstone_stairs'), cut('red_sandstone_wall'),
    cut('cut_red_sandstone'), cut('chiseled_red_sandstone')],
  cut_red_sandstone: [cut('cut_red_sandstone_slab', 2)],
  quartz_block: [cut('quartz_slab', 2), cut('quartz_stairs'),
    cut('quartz_bricks'), cut('chiseled_quartz_block'),
    cut('quartz_pillar')],
  smooth_quartz: [cut('smooth_quartz_slab', 2),
    cut('smooth_quartz_stairs')],
  nether_bricks: [cut('nether_brick_slab', 2),
    cut('nether_brick_stairs'), cut('nether_brick_wall'),
    cut('chiseled_nether_bricks')],
  red_nether_bricks: [cut('red_nether_brick_slab', 2),
    cut('red_nether_brick_stairs'), cut('red_nether_brick_wall')],
  blackstone: [cut('blackstone_slab', 2), cut('blackstone_stairs'),
    cut('blackstone_wall'), cut('polished_blackstone')],
  polished_blackstone: [cut('polished_blackstone_slab', 2),
    cut('polished_blackstone_stairs'), cut('polished_blackstone_wall'),
    cut('polished_blackstone_bricks'),
    cut('chiseled_polished_blackstone')],
  polished_blackstone_bricks: [cut('polished_blackstone_brick_slab', 2),
    cut('polished_blackstone_brick_stairs'),
    cut('polished_blackstone_brick_wall')],
  deepslate: [cut('cobbled_deepslate_slab', 2),
    cut('cobbled_deepslate_stairs'), cut('cobbled_deepslate_wall'),
    cut('polished_deepslate'), cut('deepslate_bricks'),
    cut('deepslate_tiles')],
  cobbled_deepslate: [cut('cobbled_deepslate_slab', 2),
    cut('cobbled_deepslate_stairs'), cut('cobbled_deepslate_wall'),
    cut('polished_deepslate'), cut('deepslate_bricks'),
    cut('deepslate_tiles')],
  polished_deepslate: [cut('polished_deepslate_slab', 2),
    cut('polished_deepslate_stairs'), cut('polished_deepslate_wall'),
    cut('deepslate_bricks'), cut('deepslate_tiles')],
  deepslate_bricks: [cut('deepslate_brick_slab', 2),
    cut('deepslate_brick_stairs'), cut('deepslate_brick_wall'),
    cut('cracked_deepslate_bricks'), cut('deepslate_tiles')],
  deepslate_tiles: [cut('deepslate_tile_slab', 2),
    cut('deepslate_tile_stairs'), cut('deepslate_tile_wall'),
    cut('cracked_deepslate_tiles')],
  end_stone_bricks: [cut('end_stone_brick_slab', 2),
    cut('end_stone_brick_stairs'), cut('end_stone_brick_wall')],
  prismarine: [cut('prismarine_slab', 2), cut('prismarine_stairs'),
    cut('prismarine_wall')],
  prismarine_bricks: [cut('prismarine_brick_slab', 2),
    cut('prismarine_brick_stairs')],
  dark_prismarine: [cut('dark_prismarine_slab', 2),
    cut('dark_prismarine_stairs')],
  purpur_block: [cut('purpur_slab', 2), cut('purpur_stairs'),
    cut('purpur_pillar')],
  brick: [cut('brick_slab', 2), cut('brick_stairs'), cut('brick_wall')],
  mud_bricks: [cut('mud_brick_slab', 2), cut('mud_brick_stairs'),
    cut('mud_brick_wall')],
  tuff: [cut('tuff_slab', 2), cut('tuff_stairs'), cut('tuff_wall'),
    cut('polished_tuff'), cut('tuff_bricks'), cut('chiseled_tuff')],
  polished_tuff: [cut('polished_tuff_slab', 2),
    cut('polished_tuff_stairs'), cut('polished_tuff_wall'),
    cut('tuff_bricks')],
  tuff_bricks: [cut('tuff_brick_slab', 2), cut('tuff_brick_stairs'),
    cut('tuff_brick_wall'), cut('chiseled_tuff_bricks')],
};
export function stonecutterOutputs(input) {
  const id = String(input?.id ?? input ?? '').toLowerCase();
  if ((input?.count ?? 1) < 1) return [];
  return (STONECUTTER_RECIPES[id] ?? []).map((o) => ({ ...o }));
}
export function stonecutterUse(input, outputId) {
  const fail = (reason, extra = {}) => ({ ok: false, reason,
    output: null, costLevels: 0, consumed: { input: 0 }, ...extra });
  if (!input?.id) return fail('no-input');
  if ((input.count ?? 1) < 1) return fail('empty-slot');
  const outputs = stonecutterOutputs(input);
  if (!outputs.length) return fail('not-cuttable',
    { allowed: Object.keys(STONECUTTER_RECIPES) });
  const want = String(outputId?.id ?? outputId ?? '').toLowerCase();
  if (!want) return fail('no-output-chosen', { outputs });
  const found = outputs.find((o) => o.id === want);
  if (!found) return fail('wrong-output', { outputs });
  return { ok: true, output: { ...found }, outputs, costLevels: 0,
    consumed: { input: 1 } };
}
// Loom use (wiki Loom and Banner Pattern pages, Java model): a banner
// plus one dye plus a chosen pattern adds one layer in the dye colour
// on top of the layers before it, no experience cost, the banner and
// one dye are consumed when the output is taken. The base colour is
// the banner item itself and never changes in the loom. 32 of the 42
// patterns need only a dye; 10 need their banner pattern item in the
// third slot (field masoned and bordure indented joined them in
// 1.21.2) and that item is never consumed. A loom applies at most 6
// layers, the seventh is refused. Inputs are never mutated.
export const BANNER_COLORS = ['white', 'orange', 'magenta',
  'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray',
  'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'];
export const LOOM_MAX_LAYERS = 6;
export const LOOM_PATTERNS = {
  stripe_bottom: null, stripe_top: null, stripe_left: null,
  stripe_right: null, stripe_center: null, stripe_middle: null,
  stripe_downright: null, stripe_downleft: null, small_stripes: null,
  cross: null, straight_cross: null, diagonal_left: null,
  diagonal_right: null, diagonal_up_left: null,
  diagonal_up_right: null, half_vertical: null,
  half_vertical_right: null, half_horizontal: null,
  half_horizontal_bottom: null, square_bottom_left: null,
  square_bottom_right: null, square_top_left: null,
  square_top_right: null, triangle_bottom: null, triangle_top: null,
  triangles_bottom: null, triangles_top: null, circle: null,
  rhombus: null, border: null, gradient: null, gradient_up: null,
  bricks: 'field_masoned_banner_pattern',
  curly_border: 'bordure_indented_banner_pattern',
  creeper: 'creeper_banner_pattern', skull: 'skull_banner_pattern',
  flower: 'flower_banner_pattern', mojang: 'mojang_banner_pattern',
  globe: 'globe_banner_pattern', piglin: 'piglin_banner_pattern',
  flow: 'flow_banner_pattern', guster: 'guster_banner_pattern',
};
const loomLayers = (banner) => Array.isArray(banner?.patterns)
  ? banner.patterns : [];
export function loomPatterns(banner, patternItem = null) {
  const id = String(banner?.id ?? '');
  if (!BANNER_COLORS.some((c) => id === c + '_banner')) return [];
  if ((banner.count ?? 1) < 1) return [];
  if (loomLayers(banner).length >= LOOM_MAX_LAYERS) return [];
  const item = String(patternItem?.id ?? patternItem ?? '');
  return Object.entries(LOOM_PATTERNS)
    .filter(([, need]) => !need || need === item)
    .map(([pattern, need]) => ({ pattern, patternItem: need }));
}
export function loomUse(banner, dye, pattern, patternItem = null) {
  const fail = (reason, extra = {}) => ({ ok: false, reason,
    output: null, costLevels: 0,
    consumed: { banner: 0, dye: 0, patternItem: 0 }, ...extra });
  if (!banner?.id) return fail('no-banner');
  if (!BANNER_COLORS.some((c) => banner.id === c + '_banner'))
    return fail('not-banner');
  if ((banner.count ?? 1) < 1) return fail('empty-slot');
  const layers = loomLayers(banner);
  if (layers.length >= LOOM_MAX_LAYERS)
    return fail('max-layers', { layers: layers.length });
  if (!dye?.id) return fail('no-dye');
  const color = BANNER_COLORS.find((c) => dye.id === c + '_dye');
  if (!color) return fail('not-dye');
  if ((dye.count ?? 1) < 1) return fail('empty-slot');
  const want = String(pattern?.pattern ?? pattern?.id ?? pattern ?? '')
    .toLowerCase();
  if (!want) return fail('no-pattern-chosen',
    { patterns: loomPatterns(banner, patternItem) });
  if (!(want in LOOM_PATTERNS)) return fail('unknown-pattern',
    { patterns: loomPatterns(banner, patternItem) });
  const need = LOOM_PATTERNS[want];
  const item = String(patternItem?.id ?? patternItem ?? '');
  if (need && !item) return fail('pattern-item-required',
    { patternItem: need });
  if (need && item !== need) return fail('wrong-pattern-item',
    { patternItem: need });
  const output = { ...banner, count: 1,
    patterns: [...layers.map((l) => ({ ...l })),
      { pattern: want, color }] };
  return { ok: true, output, layer: { pattern: want, color },
    layers: output.patterns.length, costLevels: 0,
    consumed: { banner: 1, dye: 1, patternItem: 0 } };
}
// Composter use (wiki Composter page, Java model): feeding one
// compostable item always consumes it, and adds one compost level
// with the item chance in five tiers (30, 50, 65, 85, 100 percent).
// The first item into an empty composter always adds level 1. At
// level 7 no more items go in; after 20 ticks it becomes level 8,
// ready, and using it collects exactly one bone meal and empties
// it back to 0 (the held item is not consumed then). A comparator
// reads the level itself, 0 empty to 8 ready. Meat, fish, bamboo,
// dead bush, poisonous potato and chorus are not compostable.
export const COMPOST_MAX_LEVEL = 7;
export const COMPOST_READY_LEVEL = 8;
export const COMPOST_READY_TICKS = 20;
const compostTier = (chance, ids) =>
  Object.fromEntries(ids.map((id) => [id, chance]));
const WOODS = ['oak', 'spruce', 'birch', 'jungle', 'acacia',
  'dark_oak', 'mangrove', 'cherry', 'pale_oak'];
export const COMPOST_CHANCES = {
  ...compostTier(0.3, ['beetroot_seeds', 'dried_kelp', 'glow_berries',
    'short_grass', 'hanging_roots', 'mangrove_roots', 'kelp',
    'moss_carpet', 'pink_petals', 'pitcher_pod', 'pumpkin_seeds',
    'seagrass', 'small_dripleaf', 'sweet_berries', 'torchflower_seeds',
    'wheat_seeds', 'azalea_leaves', 'flowering_azalea_leaves',
    ...WOODS.flatMap((w) => [w + '_leaves', w + '_sapling'])]),
  ...compostTier(0.5, ['cactus', 'dried_kelp_block', 'glow_lichen',
    'melon_slice', 'nether_sprouts', 'sugar_cane', 'tall_grass',
    'twisting_vines', 'vine', 'weeping_vines']),
  ...compostTier(0.65, ['apple', 'azalea', 'beetroot', 'big_dripleaf',
    'carrot', 'carved_pumpkin', 'cocoa_beans', 'crimson_fungus',
    'crimson_roots', 'dandelion', 'poppy', 'blue_orchid', 'allium',
    'azure_bluet', 'red_tulip', 'orange_tulip', 'white_tulip',
    'pink_tulip', 'oxeye_daisy', 'cornflower', 'lily_of_the_valley',
    'wither_rose', 'sunflower', 'lilac', 'rose_bush', 'peony',
    'torchflower', 'pitcher_plant', 'fern', 'large_fern', 'lily_pad',
    'melon', 'moss_block', 'brown_mushroom', 'red_mushroom',
    'brown_mushroom_block', 'red_mushroom_block', 'mushroom_stem',
    'nether_wart', 'potato', 'pumpkin', 'sea_pickle', 'shroomlight',
    'spore_blossom', 'warped_fungus', 'warped_roots', 'wheat']),
  ...compostTier(0.85, ['baked_potato', 'bread', 'cookie',
    'flowering_azalea', 'hay_block', 'nether_wart_block',
    'warped_wart_block']),
  ...compostTier(1, ['cake', 'pumpkin_pie']),
};
// flowering azalea leaves sit in the 50 percent tier, not 30.
COMPOST_CHANCES.flowering_azalea_leaves = 0.5;
export function compostChance(item) {
  const id = String(item?.id ?? item ?? '').toLowerCase();
  if ((item?.count ?? 1) < 1) return 0;
  return COMPOST_CHANCES[id] ?? 0;
}
export function compostItemsPerBoneMeal(item) {
  const p = typeof item === 'number' ? item : compostChance(item);
  return p > 0 ? 1 + 6 / p : Infinity;
}
export function createComposter(opts = {}) {
  const level = Math.max(0, Math.min(COMPOST_READY_LEVEL,
    Math.floor(opts.level ?? 0)));
  return { level,
    readyIn: level === COMPOST_MAX_LEVEL
      ? (opts.readyIn ?? COMPOST_READY_TICKS) : 0 };
}
export function composterSignal(state) {
  return Math.max(0, Math.min(COMPOST_READY_LEVEL,
    Math.floor(state?.level ?? 0)));
}
export function tickComposter(state, ticks = 1) {
  if (!state || state.level !== COMPOST_MAX_LEVEL)
    return { state, ready: state?.level === COMPOST_READY_LEVEL };
  state.readyIn = Math.max(0,
    (state.readyIn ?? COMPOST_READY_TICKS) - ticks);
  if (state.readyIn <= 0) state.level = COMPOST_READY_LEVEL;
  return { state, ready: state.level === COMPOST_READY_LEVEL };
}
export function composterUse(state, item = null, rng = Math.random) {
  const fail = (reason) => ({ ok: false, reason, output: null,
    level: state?.level ?? 0, signal: composterSignal(state),
    consumed: { item: 0 }, added: false });
  if (!state) return fail('no-composter');
  if (state.level >= COMPOST_READY_LEVEL) {
    state.level = 0; state.readyIn = 0;
    return { ok: true, output: { id: 'bone_meal', count: 1 },
      level: 0, signal: 0, consumed: { item: 0 }, added: false,
      collected: true };
  }
  if (state.level >= COMPOST_MAX_LEVEL) return fail('full-not-ready');
  if (!item?.id) return fail('no-item');
  if ((item.count ?? 1) < 1) return fail('empty-slot');
  const chance = compostChance(item);
  if (!chance) return fail('not-compostable');
  const added = state.level === 0 || rng() < chance;
  if (added) {
    state.level += 1;
    if (state.level === COMPOST_MAX_LEVEL)
      state.readyIn = COMPOST_READY_TICKS;
  }
  return { ok: true, output: null, level: state.level,
    signal: composterSignal(state), consumed: { item: 1 }, added,
    chance, collected: false };
}
// Campfire cooking (wiki Campfire page, Java model): up to 4 food
// items sit on the fire and cook at the same time, 600 ticks (30 s)
// each, no fuel of any kind (furnace 10 s, smoker 5 s, one item).
// Only the 9 campfire foods cook: raw beef, chicken, rabbit,
// porkchop, mutton, cod and salmon, potato and kelp. Finished
// items pop off with their cooking XP (0.35, kelp 0.1). Food can
// be placed on an unlit campfire too; while unlit the cooking
// progress counts back down at 2 ticks per tick, never below 0.
// Lit by default when placed, light 15 (soul campfire 10), smoke
// rises 10 blocks, 24 with a hay bale below (signal fire). Flint
// and steel or a fire charge lights it, a shovel or water puts it
// out. Breaking it drops the food still on it plus 2 charcoal,
// or the campfire itself with Silk Touch. No hopper loading.
export const CAMPFIRE_SLOTS = 4;
export const CAMPFIRE_COOK_TICKS = 600;
export const CAMPFIRE_LIGHT = 15;
export const SOUL_CAMPFIRE_LIGHT = 10;
export const CAMPFIRE_SMOKE_HEIGHT = 10;
export const CAMPFIRE_SIGNAL_SMOKE_HEIGHT = 24;
export const CAMPFIRE_RECIPES = {
  beef: { output: 'cooked_beef', xp: 0.35 },
  chicken: { output: 'cooked_chicken', xp: 0.35 },
  rabbit: { output: 'cooked_rabbit', xp: 0.35 },
  porkchop: { output: 'cooked_porkchop', xp: 0.35 },
  mutton: { output: 'cooked_mutton', xp: 0.35 },
  cod: { output: 'cooked_cod', xp: 0.35 },
  salmon: { output: 'cooked_salmon', xp: 0.35 },
  potato: { output: 'baked_potato', xp: 0.35 },
  kelp: { output: 'dried_kelp', xp: 0.1 },
};
const campfireId = (item) =>
  String(item?.id ?? item ?? '').toLowerCase().replace(/^raw_/, '');
export function campfireRecipeFor(item) {
  if ((item?.count ?? 1) < 1) return null;
  return CAMPFIRE_RECIPES[campfireId(item)] ?? null;
}
export function createCampfire(opts = {}) {
  return { lit: opts.lit ?? true, soul: !!opts.soul,
    signal: !!(opts.signal ?? opts.hayBelow),
    slots: Array.from({ length: CAMPFIRE_SLOTS }, () => null) };
}
export function campfireUse(state, item = null) {
  const fail = (reason) => ({ ok: false, reason, slot: -1,
    consumed: { item: 0 }, lit: !!state?.lit,
    cooking: state?.slots?.filter(Boolean).length ?? 0 });
  if (!state) return fail('no-campfire');
  if (!item?.id) return fail('no-item');
  if ((item.count ?? 1) < 1) return fail('empty-slot');
  const recipe = campfireRecipeFor(item);
  if (!recipe) return fail('not-campfire-food');
  const slot = state.slots.findIndex((s) => !s);
  if (slot < 0) return fail('full');
  state.slots[slot] = { id: campfireId(item), progress: 0,
    total: CAMPFIRE_COOK_TICKS, output: recipe.output, xp: recipe.xp };
  return { ok: true, slot, consumed: { item: 1 }, lit: state.lit,
    cooking: state.slots.filter(Boolean).length,
    output: recipe.output, ticks: CAMPFIRE_COOK_TICKS };
}
export function tickCampfire(state, ticks = 1) {
  const done = [];
  if (!state) return { state, done, xp: 0 };
  const n = Math.max(0, Math.floor(ticks));
  state.slots.forEach((s, slot) => {
    if (!s) return;
    if (state.lit) {
      s.progress += n;
      if (s.progress >= s.total) {
        done.push({ id: s.output, count: 1, xp: s.xp, slot });
        state.slots[slot] = null;
      }
    } else {
      s.progress = Math.max(0, s.progress - 2 * n);
    }
  });
  return { state, done,
    xp: done.reduce((a, d) => a + d.xp, 0),
    cooking: state.slots.filter(Boolean).length };
}
export function campfireLight(state, item = null) {
  const id = String(item?.id ?? item ?? '').toLowerCase();
  if (!state) return { ok: false, reason: 'no-campfire', consumed: { item: 0 } };
  if (state.lit) return { ok: false, reason: 'already-lit', consumed: { item: 0 } };
  if (id !== 'flint_and_steel' && id !== 'fire_charge')
    return { ok: false, reason: 'cannot-light', consumed: { item: 0 } };
  state.lit = true;
  return { ok: true, lit: true,
    consumed: { item: id === 'fire_charge' ? 1 : 0 } };
}
export function campfireExtinguish(state, item = null) {
  const id = String(item?.id ?? item ?? '').toLowerCase();
  if (!state) return { ok: false, reason: 'no-campfire', consumed: { item: 0 } };
  if (!state.lit) return { ok: false, reason: 'not-lit', consumed: { item: 0 } };
  const shovel = id.endsWith('_shovel') || id === 'shovel';
  if (!shovel && id !== 'water' && id !== 'splash_water_bottle' &&
      id !== 'water_bucket')
    return { ok: false, reason: 'cannot-extinguish', consumed: { item: 0 } };
  state.lit = false;
  return { ok: true, lit: false,
    consumed: { item: id === 'splash_water_bottle' ? 1 : 0 } };
}
export function campfireLightLevel(state) {
  if (!state?.lit) return 0;
  return state.soul ? SOUL_CAMPFIRE_LIGHT : CAMPFIRE_LIGHT;
}
export function campfireSmokeHeight(state) {
  if (!state?.lit) return 0;
  return state.signal ? CAMPFIRE_SIGNAL_SMOKE_HEIGHT
    : CAMPFIRE_SMOKE_HEIGHT;
}
export function campfirePacifiesBees(state, distance, obstructed = false) {
  return !!state?.lit && !obstructed && distance <= 5;
}
export function campfireBreak(state, opts = {}) {
  const drops = (state?.slots ?? []).filter(Boolean)
    .map((s) => ({ id: s.id, count: 1 }));
  drops.push(opts.silkTouch
    ? { id: state?.soul ? 'soul_campfire' : 'campfire', count: 1 }
    : { id: 'charcoal', count: 2 });
  if (state) state.slots = Array.from(
    { length: CAMPFIRE_SLOTS }, () => null);
  return { drops };
}

// Cauldron use (wiki Cauldron page, Java model; leatherworker job
// site): holds water, lava or powder snow. Water and powder snow
// have 3 levels, lava is always full and gives light 15. A filled
// bucket fills it in one go (water also tops a part-full water
// cauldron up to full) and hands back an empty bucket; an empty
// bucket only scoops a completely full cauldron, never a part-full
// one. A glass bottle takes 1 water level out as a water bottle, a
// water bottle puts 1 level back in. Washing dyed leather armor,
// wolf armor or a dyed shulker box removes the dye, washing a
// banner removes only its top pattern layer; each wash costs
// 1 water level and an undyed item is refused. Rain and pointed
// dripstone water add 1 water level, snowfall 1 powder snow level,
// dripstone lava fills an empty cauldron with lava; the caller
// decides when a collect event happens. A burning entity doused in
// water or powder snow costs 1 level, and powder snow left over
// turns into water. Comparator signal is the level, 0 to 3, lava 3.
// Bedrock dyed water and potion storage are not modelled.
export const CAULDRON_MAX_LEVEL = 3;
export const CAULDRON_CONTENTS = ['water', 'lava', 'powder_snow'];
export const CAULDRON_LAVA_LIGHT = 15;
const cauldronClamp = (state) => {
  if (!CAULDRON_CONTENTS.includes(state.contents)) {
    state.contents = null; state.level = 0;
  } else if (state.contents === 'lava') state.level = 3;
  else state.level = Math.max(0, Math.min(3,
    Math.floor(state.level ?? 3)));
  if (state.contents && state.level < 1) state.contents = null;
  return state;
};
export function createCauldron(opts = {}) {
  return cauldronClamp({ contents: opts.contents ?? null,
    level: opts.level ?? (opts.contents ? 3 : 0) });
}
export function cauldronSignal(state) {
  return state?.contents ? cauldronClamp(state).level : 0;
}
export function cauldronLightLevel(state) {
  return state?.contents === 'lava' ? CAULDRON_LAVA_LIGHT : 0;
}
const CAULDRON_BUCKETS = { water_bucket: 'water',
  lava_bucket: 'lava', powder_snow_bucket: 'powder_snow' };
const CAULDRON_LEATHER = ['leather_helmet', 'leather_chestplate',
  'leather_leggings', 'leather_boots', 'leather_horse_armor',
  'wolf_armor'];
export function cauldronWashable(item) {
  const id = String(item?.id ?? item ?? '').toLowerCase();
  if (CAULDRON_LEATHER.includes(id))
    return (item?.dyed || item?.color != null) ? 'dye' : null;
  if (id.endsWith('_shulker_box')) return 'dye';
  if (id.endsWith('_banner') && (item?.patterns?.length ?? 0) > 0)
    return 'banner-pattern';
  return null;
}
export function cauldronUse(state, item = null) {
  const view = () => ({ contents: state?.contents ?? null,
    level: state?.contents ? state.level : 0,
    signal: cauldronSignal(state) });
  const fail = (reason) => ({ ok: false, reason,
    consumed: { item: 0 }, output: null, ...view() });
  const done = (output, consumed = 1, extra = {}) => ({ ok: true,
    consumed: { item: consumed }, output, ...view(), ...extra });
  if (!state) return fail('no-cauldron');
  cauldronClamp(state);
  const id = String(item?.id ?? item ?? '').toLowerCase();
  if (!id) return fail('no-item');
  if ((item?.count ?? 1) < 1) return fail('empty-slot');
  const filled = CAULDRON_BUCKETS[id];
  if (filled) {
    const topUp = filled === 'water' && state.contents === 'water' &&
      state.level < 3;
    if (state.contents && !topUp) return fail('already-filled');
    state.contents = filled; state.level = 3;
    return done({ id: 'bucket', count: 1 });
  }
  if (id === 'bucket') {
    if (!state.contents) return fail('empty');
    if (state.level < 3) return fail('not-full');
    const output = { id: state.contents + '_bucket', count: 1 };
    state.contents = null; state.level = 0;
    return done(output);
  }
  if (id === 'glass_bottle') {
    if (state.contents !== 'water') return fail('no-water');
    state.level -= 1; cauldronClamp(state);
    return done({ id: 'water_bottle', count: 1 });
  }
  if (id === 'water_bottle') {
    if (state.contents && state.contents !== 'water')
      return fail('already-filled');
    if (state.level >= 3) return fail('full');
    state.contents = 'water'; state.level += 1;
    return done({ id: 'glass_bottle', count: 1 });
  }
  const wash = cauldronWashable(item);
  const washableShape = CAULDRON_LEATHER.includes(id) ||
    id.endsWith('_shulker_box') || id === 'shulker_box' ||
    id.endsWith('_banner');
  if (washableShape) {
    if (!wash) return fail(id.endsWith('_banner')
      ? 'no-pattern' : 'not-dyed');
    if (state.contents !== 'water') return fail('no-water');
    state.level -= 1; cauldronClamp(state);
    const output = { ...item, count: 1 };
    if (wash === 'dye' && id.endsWith('_shulker_box'))
      output.id = 'shulker_box';
    delete output.dyed; delete output.color;
    if (wash === 'banner-pattern')
      output.patterns = item.patterns.slice(0, -1);
    return done(output, 0, { washed: wash });
  }
  return fail('cannot-use');
}
export function cauldronCollect(state, source) {
  const view = () => ({ contents: state?.contents ?? null,
    level: state?.contents ? state.level : 0,
    signal: cauldronSignal(state) });
  if (!state) return { ok: false, reason: 'no-cauldron', ...view() };
  cauldronClamp(state);
  const kind = { rain: 'water', drip_water: 'water',
    snow: 'powder_snow', drip_lava: 'lava' }[source];
  if (!kind) return { ok: false, reason: 'bad-source', ...view() };
  if (kind === 'lava') {
    if (state.contents) return { ok: false,
      reason: 'already-filled', ...view() };
    state.contents = 'lava'; state.level = 3;
  } else {
    if (state.contents && state.contents !== kind)
      return { ok: false, reason: 'already-filled', ...view() };
    if (state.level >= 3) return { ok: false, reason: 'full',
      ...view() };
    state.contents = kind; state.level += 1;
  }
  return { ok: true, source, ...view() };
}
export function cauldronDouse(state) {
  if (!state?.contents || state.contents === 'lava')
    return { ok: false, extinguished: false,
      contents: state?.contents ?? null, level: state?.level ?? 0 };
  const was = state.contents;
  state.level -= 1;
  if (state.level < 1) { state.contents = null; state.level = 0; }
  else if (was === 'powder_snow') state.contents = 'water';
  return { ok: true, extinguished: true, contents: state.contents,
    level: state.level, signal: cauldronSignal(state) };
}
export function cauldronBreak(state) {
  if (state) { state.contents = null; state.level = 0; }
  return { drops: [{ id: 'cauldron', count: 1 }] };
}


// Barrel use (wiki Barrel page, Java model; fisherman job site):
// a 27 slot container like a single chest, but it never pairs into
// a double container and it opens even with a solid block or a cat
// sitting on top, where a chest lid is blocked. The lid side faces
// any of the 6 directions on placement and the barrel can be
// waterlogged. State is container shaped (slots plus size), so
// containerAdd, containerRemove and the transfer helpers and
// hoppers work on it directly. Opening tracks viewers and the open
// lid state. A comparator reads container fullness: empty is 0,
// otherwise 1 plus floor(14 times the average slot fullness),
// fullness per slot being count over that item max stack. Breaking
// spills every stack plus the barrel itself, keeping a custom name
// on the dropped barrel, unlike a shulker box.
export const BARREL_SIZE = 27;
export const BARREL_FACINGS = ['down', 'up', 'north', 'south',
  'east', 'west'];
export function createBarrel(opts = {}) {
  const facing = BARREL_FACINGS.includes(opts.facing)
    ? opts.facing : 'up';
  return { slots: new Array(BARREL_SIZE).fill(null),
    size: BARREL_SIZE, facing, open: false, viewers: 0,
    waterlogged: !!opts.waterlogged,
    name: opts.name ? String(opts.name) : null };
}
export function barrelUse(state, opts = {}) {
  if (!state) return { ok: false, reason: 'no-barrel', open: false,
    viewers: 0, signal: 0 };
  // Solid block above or a cat on top never blocks a barrel lid.
  state.viewers = Math.max(0, state.viewers | 0) + 1;
  state.open = true;
  return { ok: true, open: true, viewers: state.viewers,
    facing: state.facing, signal: barrelSignal(state),
    blockedAbove: !!(opts.solidAbove || opts.catAbove) };
}
export function barrelClose(state) {
  if (!state) return { ok: false, reason: 'no-barrel', open: false,
    viewers: 0 };
  state.viewers = Math.max(0, (state.viewers | 0) - 1);
  state.open = state.viewers > 0;
  return { ok: true, open: state.open, viewers: state.viewers,
    signal: barrelSignal(state) };
}
export function barrelSignal(state, defs) {
  const slots = state?.slots ?? [];
  if (!slots.length) return 0;
  let fullness = 0, any = false;
  for (const s of slots) {
    if (!s || !(s.count > 0)) continue;
    any = true;
    fullness += Math.min(1, s.count / maxStack(s.id, defs));
  }
  if (!any) return 0;
  return 1 + Math.floor(14 * (fullness / slots.length));
}
export function barrelBreak(state) {
  const drops = (state?.slots ?? []).filter(Boolean)
    .map((s) => ({ ...s }));
  const barrel = { id: 'barrel', count: 1 };
  if (state?.name) barrel.name = state.name;
  drops.push(barrel);
  if (state) {
    state.slots = new Array(BARREL_SIZE).fill(null);
    state.open = false; state.viewers = 0;
  }
  return { drops };
}

// Lectern use (wiki Lectern page, Java model; librarian job site):
// holds a single book and quill (writable_book) or written book
// that many players can read at once; plain books and enchanted
// books are refused. Placing consumes one book, using an occupied
// lectern reads it, taking returns the book untouched. A book has
// at most 100 pages in Java. Turning a page emits a full strength
// redstone pulse for one game tick. A comparator reads the open
// page: no book is 0, a one page book is 15, otherwise
// floor(1 + 14 * (page - 1) / (pages - 1)), so page 1 is 1, the
// last page is 15 and a 15 page book steps 1 per page. Facing is
// one of the 4 horizontal directions. Breaking drops the book
// first, then the lectern itself.
export const LECTERN_BOOKS = ['writable_book', 'written_book'];
export const LECTERN_MAX_PAGES = 100;
export const LECTERN_FACINGS = ['north', 'south', 'east', 'west'];
function lecternBook(item) {
  const id = String(item?.id ?? item ?? '').toLowerCase();
  if (!LECTERN_BOOKS.includes(id)) return null;
  let pages;
  if (Array.isArray(item.pages)) pages = item.pages.map(String);
  else if (Number.isFinite(item.pageCount))
    pages = Array.from({ length: item.pageCount },
      (_, i) => 'page ' + (i + 1));
  else pages = [String(item.text ?? '')];
  pages = pages.slice(0, LECTERN_MAX_PAGES);
  if (!pages.length) pages = [''];
  const book = { ...item, id, count: 1, pages };
  delete book.pageCount; delete book.text;
  return book;
}
export function createLectern(opts = {}) {
  const facing = LECTERN_FACINGS.includes(opts.facing)
    ? opts.facing : 'north';
  const book = opts.book ? lecternBook(opts.book) : null;
  return { facing, book, page: book ? 1 : 0,
    powered: false, pulseTicks: 0 };
}
export function lecternSignal(state) {
  const pages = state?.book?.pages?.length ?? 0;
  if (!pages) return 0;
  if (pages === 1) return 15;
  const page = Math.min(pages, Math.max(1, state.page | 0 || 1));
  return Math.floor(1 + 14 * (page - 1) / (pages - 1));
}
const lecternView = (state) => ({ facing: state?.facing ?? null,
  hasBook: !!state?.book, page: state?.book ? state.page : 0,
  pages: state?.book?.pages?.length ?? 0,
  signal: lecternSignal(state), powered: !!state?.powered });
export function lecternUse(state, item = null) {
  if (!state) return { ok: false, reason: 'no-lectern',
    consumed: { item: 0 }, ...lecternView(state) };
  if (state.book) return { ok: true, reading: true,
    consumed: { item: 0 }, book: state.book,
    text: state.book.pages[state.page - 1] ?? '',
    ...lecternView(state) };
  const id = String(item?.id ?? item ?? '').toLowerCase();
  if (!id) return { ok: false, reason: 'no-book',
    consumed: { item: 0 }, ...lecternView(state) };
  if ((item?.count ?? 1) < 1) return { ok: false,
    reason: 'empty-slot', consumed: { item: 0 },
    ...lecternView(state) };
  const book = lecternBook(item);
  if (!book) return { ok: false, reason: 'cannot-hold',
    consumed: { item: 0 }, ...lecternView(state) };
  state.book = book; state.page = 1;
  state.powered = false; state.pulseTicks = 0;
  return { ok: true, placed: true, consumed: { item: 1 },
    book, ...lecternView(state) };
}
export function lecternTurnPage(state, target) {
  if (!state?.book) return { ok: false, reason: 'no-book',
    turned: false, ...lecternView(state) };
  const pages = state.book.pages.length;
  const want = Number.isFinite(target?.page) ? target.page
    : Number.isFinite(target?.delta) ? state.page + target.delta
    : target;
  const page = Math.min(pages, Math.max(1, Math.round(want) || 1));
  const turned = page !== state.page;
  state.page = page;
  if (turned) { state.powered = true; state.pulseTicks = 1; }
  return { ok: true, turned, pulse: turned ? 15 : 0,
    text: state.book.pages[page - 1] ?? '', ...lecternView(state) };
}
export function tickLectern(state, ticks = 1) {
  if (!state) return { ok: false, reason: 'no-lectern',
    ...lecternView(state) };
  state.pulseTicks = Math.max(0,
    (state.pulseTicks | 0) - Math.max(0, ticks | 0));
  state.powered = state.pulseTicks > 0;
  return { ok: true, ...lecternView(state) };
}
export function lecternTake(state) {
  if (!state?.book) return { ok: false, reason: 'no-book',
    output: null, ...lecternView(state) };
  const output = state.book;
  state.book = null; state.page = 0;
  state.powered = false; state.pulseTicks = 0;
  return { ok: true, output, ...lecternView(state) };
}
export function lecternBreak(state) {
  const drops = [];
  if (state?.book) drops.push(state.book);
  drops.push({ id: 'lectern', count: 1 });
  if (state) {
    state.book = null; state.page = 0;
    state.powered = false; state.pulseTicks = 0;
  }
  return { drops };
}

// Note block use (wiki Note Block page, Java model): 25 notes from
// F#3 (note 0) to F#5 (note 24), pitch 2^((note - 12) / 12).
// Using it tunes one semitone up and plays the new note, wrapping
// 24 back to 0. Attacking it or a redstone rising edge plays
// without tuning; holding power does not retrigger. The instrument
// comes from the block below, harp by default. A block directly
// above silences it: tuning still happens, no sound is played.
// Breaking drops the note block itself.
export const NOTE_BLOCK_MAX = 24;
export const NOTE_NAMES = ['F#3','G3','G#3','A3','A#3','B3','C4',
  'C#4','D4','D#4','E4','F4','F#4','G4','G#4','A4','A#4','B4',
  'C5','C#5','D5','D#5','E5','F5','F#5'];
export const NOTE_INSTRUMENTS = {
  sand: 'snare', red_sand: 'snare', gravel: 'snare',
  glass: 'hat', stone: 'bass_drum', cobblestone: 'bass_drum',
  bedrock: 'bass_drum', obsidian: 'bass_drum',
  netherrack: 'bass_drum', gold_block: 'bell', clay: 'flute',
  packed_ice: 'chime', blue_ice: 'chime', bone_block: 'xylophone',
  iron_block: 'iron_xylophone', soul_sand: 'cow_bell',
  soul_soil: 'cow_bell', pumpkin: 'didgeridoo',
  carved_pumpkin: 'didgeridoo', emerald_block: 'bit',
  hay_block: 'banjo', glowstone: 'pling',
};
export function noteBlockInstrument(below) {
  const id = String(below?.id ?? below ?? '').toLowerCase();
  if (NOTE_INSTRUMENTS[id]) return NOTE_INSTRUMENTS[id];
  if (id.endsWith('_concrete_powder')) return 'snare';
  if (id.endsWith('_stained_glass')) return 'hat';
  if (id.endsWith('_wool')) return 'guitar';
  if (/(^|_)(planks|log|wood|stem|hyphae)$/.test(id)) return 'bass';
  if (id.endsWith('_stone') || id.endsWith('_bricks')
    || id.endsWith('_deepslate')) return 'bass_drum';
  return 'harp';
}
export function noteBlockPitch(note) {
  const n = Math.min(NOTE_BLOCK_MAX, Math.max(0, note | 0));
  return 2 ** ((n - 12) / 12);
}
export function createNoteBlock(opts = {}) {
  const note = Number.isFinite(opts.note)
    ? Math.min(NOTE_BLOCK_MAX, Math.max(0, Math.round(opts.note)))
    : 0;
  return { note, below: opts.below ?? null,
    blockedAbove: !!opts.blockedAbove, powered: !!opts.powered,
    plays: 0 };
}
const noteView = (state) => ({ note: state?.note ?? 0,
  name: NOTE_NAMES[state?.note ?? 0],
  pitch: noteBlockPitch(state?.note ?? 0),
  instrument: noteBlockInstrument(state?.below),
  blockedAbove: !!state?.blockedAbove,
  powered: !!state?.powered, plays: state?.plays ?? 0 });
function notePlay(state, opts) {
  if (opts.below !== undefined) state.below = opts.below;
  if (opts.blockedAbove !== undefined)
    state.blockedAbove = !!opts.blockedAbove;
  const played = !state.blockedAbove;
  if (played) state.plays += 1;
  return { ok: true, played,
    reason: played ? null : 'blocked-above', ...noteView(state) };
}
export function noteBlockUse(state, opts = {}) {
  if (!state) return { ok: false, reason: 'no-note-block',
    played: false, ...noteView(state) };
  state.note = (state.note + 1) % (NOTE_BLOCK_MAX + 1);
  return { tuned: true, ...notePlay(state, opts) };
}
export function noteBlockPlay(state, opts = {}) {
  if (!state) return { ok: false, reason: 'no-note-block',
    played: false, ...noteView(state) };
  return { tuned: false, ...notePlay(state, opts) };
}
export function noteBlockPower(state, powered, opts = {}) {
  if (!state) return { ok: false, reason: 'no-note-block',
    played: false, ...noteView(state) };
  const rising = !!powered && !state.powered;
  state.powered = !!powered;
  if (!rising) return { ok: true, played: false, tuned: false,
    reason: powered ? 'already-powered' : 'falling-edge',
    ...noteView(state) };
  return { tuned: false, ...notePlay(state, opts) };
}
export function noteBlockBreak(state) {
  if (state) { state.powered = false; }
  return { drops: [{ id: 'note_block', count: 1 }] };
}

// Jukebox use (wiki Jukebox page, Java model): holds one music
// disc. Using it with a disc inserts and starts playing, using an
// occupied jukebox ejects the disc and stops. Playback runs for
// the disc length in ticks (20 per second), then stops with the
// disc still inside. A comparator reads the disc: empty 0, each
// disc its own strength 1 to 15 (13 is 1, cat 2, on to 5 at 15).
// Breaking drops the disc first, then the jukebox.
export const JUKEBOX_DISCS = {
  music_disc_13: { signal: 1, seconds: 178 },
  music_disc_cat: { signal: 2, seconds: 185 },
  music_disc_blocks: { signal: 3, seconds: 345 },
  music_disc_chirp: { signal: 4, seconds: 185 },
  music_disc_far: { signal: 5, seconds: 174 },
  music_disc_mall: { signal: 6, seconds: 197 },
  music_disc_mellohi: { signal: 7, seconds: 96 },
  music_disc_stal: { signal: 8, seconds: 150 },
  music_disc_strad: { signal: 9, seconds: 188 },
  music_disc_ward: { signal: 10, seconds: 251 },
  music_disc_11: { signal: 11, seconds: 71 },
  music_disc_wait: { signal: 12, seconds: 238 },
  music_disc_pigstep: { signal: 13, seconds: 148 },
  music_disc_otherside: { signal: 14, seconds: 195 },
  music_disc_5: { signal: 15, seconds: 178 },
  music_disc_relic: { signal: 15, seconds: 218 },
  music_disc_creator: { signal: 15, seconds: 176 },
  music_disc_creator_music_box: { signal: 15, seconds: 73 },
  music_disc_precipice: { signal: 15, seconds: 298 },
};
export function jukeboxDiscInfo(id) {
  return JUKEBOX_DISCS[String(id?.id ?? id ?? '').toLowerCase()]
    ?? null;
}
export function createJukebox(opts = {}) {
  const disc = jukeboxDiscInfo(opts.disc)
    ? { id: String(opts.disc?.id ?? opts.disc).toLowerCase(),
        count: 1 } : null;
  return { disc, playing: false, ticksPlayed: 0, plays: 0 };
}
const jukeView = (state) => ({ disc: state?.disc ?? null,
  playing: !!state?.playing, ticksPlayed: state?.ticksPlayed ?? 0,
  plays: state?.plays ?? 0, signal: jukeboxSignal(state) });
export function jukeboxSignal(state) {
  return jukeboxDiscInfo(state?.disc)?.signal ?? 0;
}
export function jukeboxUse(state, item = null) {
  if (!state) return { ok: false, reason: 'no-jukebox',
    output: null, ...jukeView(state) };
  if (state.disc) {
    const output = state.disc;
    state.disc = null; state.playing = false; state.ticksPlayed = 0;
    return { ok: true, ejected: true, output, ...jukeView(state) };
  }
  if (!jukeboxDiscInfo(item)) return { ok: false,
    reason: 'not-a-disc', output: null, ...jukeView(state) };
  state.disc = { id: String(item?.id ?? item).toLowerCase(),
    count: 1 };
  state.playing = true; state.ticksPlayed = 0; state.plays += 1;
  return { ok: true, ejected: false, output: null,
    consumed: 1, ...jukeView(state) };
}
export function tickJukebox(state, ticks = 1) {
  if (!state) return { ok: false, reason: 'no-jukebox',
    ...jukeView(state) };
  if (state.playing) {
    state.ticksPlayed += Math.max(0, ticks | 0);
    const total = jukeboxDiscInfo(state.disc).seconds * 20;
    if (state.ticksPlayed >= total) {
      state.ticksPlayed = total; state.playing = false;
    }
  }
  return { ok: true, ...jukeView(state) };
}
export function jukeboxBreak(state) {
  const drops = [];
  if (state?.disc) drops.push(state.disc);
  drops.push({ id: 'jukebox', count: 1 });
  if (state) { state.disc = null; state.playing = false;
    state.ticksPlayed = 0; }
  return { drops };
}

// Respawn anchor use (wiki Respawn Anchor page, Java model):
// crafted empty, a glowstone block (not dust) adds one charge up
// to 4, in any dimension. Light and comparator signal both read
// 0, 3, 7, 11, 15 for 0 to 4 charges. Using a charged anchor in
// the Nether sets the respawn point (no charge spent then); each
// actual respawn spends one charge. Using a charged anchor
// outside the Nether destroys it in a power 5 explosion that
// sets fire; an empty anchor does nothing anywhere. A full
// anchor used with glowstone falls through to the plain use, so
// it sets spawn (or explodes) instead of eating the glowstone.
// Mining drops the anchor with charges reset to 0.
export const RESPAWN_ANCHOR_MAX_CHARGES = 4;
export const RESPAWN_ANCHOR_EXPLOSION_POWER = 5;
const anchorCharges = (state) => Math.min(
  RESPAWN_ANCHOR_MAX_CHARGES,
  Math.max(0, state?.charges | 0));
export function createRespawnAnchor(opts = {}) {
  return { charges: anchorCharges(opts), destroyed: false,
    sets: 0, respawns: 0 };
}
export function respawnAnchorLight(state) {
  const c = state?.destroyed ? 0 : anchorCharges(state);
  return c ? 4 * c - 1 : 0;
}
export function respawnAnchorSignal(state) {
  return respawnAnchorLight(state);
}
const anchorView = (state) => ({
  charges: state?.destroyed ? 0 : anchorCharges(state),
  destroyed: !!state?.destroyed,
  light: respawnAnchorLight(state),
  signal: respawnAnchorSignal(state),
  sets: state?.sets ?? 0, respawns: state?.respawns ?? 0 });
export function respawnAnchorUse(state, item = null, opts = {}) {
  if (!state || state.destroyed) return { ok: false,
    reason: 'no-respawn-anchor', consumed: 0, explodes: false,
    spawnSet: false, ...anchorView(state) };
  state.charges = anchorCharges(state);
  const id = String(item?.id ?? item ?? '').toLowerCase();
  if (id === 'glowstone'
      && state.charges < RESPAWN_ANCHOR_MAX_CHARGES) {
    state.charges += 1;
    return { ok: true, charged: true, consumed: 1,
      explodes: false, spawnSet: false, ...anchorView(state) };
  }
  if (!state.charges) return { ok: false, reason: 'no-charge',
    consumed: 0, explodes: false, spawnSet: false,
    ...anchorView(state) };
  const dim = String(opts.dimension ?? 'nether').toLowerCase();
  if (dim !== 'nether' && dim !== 'the_nether') {
    state.destroyed = true; state.charges = 0;
    return { ok: false, reason: 'wrong-dimension', consumed: 0,
      explodes: true, power: RESPAWN_ANCHOR_EXPLOSION_POWER,
      setsFire: true, spawnSet: false, ...anchorView(state) };
  }
  state.sets = (state.sets ?? 0) + 1;
  if (opts.player && opts.pos)
    opts.player.spawn = { ...opts.pos, dimension: 'nether',
      anchor: true };
  return { ok: true, charged: false, consumed: 0,
    explodes: false, spawnSet: true, ...anchorView(state) };
}
export function respawnAnchorRespawn(state, opts = {}) {
  if (!state || state.destroyed) return { ok: false,
    reason: 'no-respawn-anchor', ...anchorView(state) };
  state.charges = anchorCharges(state);
  if (!state.charges) return { ok: false, reason: 'no-charge',
    ...anchorView(state) };
  if (opts.obstructed) return { ok: false,
    reason: 'obstructed', ...anchorView(state) };
  state.charges -= 1;
  state.respawns = (state.respawns ?? 0) + 1;
  return { ok: true, ...anchorView(state) };
}
export function respawnAnchorBreak(state) {
  if (!state || state.destroyed) return { drops: [] };
  state.charges = 0;
  return { drops: [{ id: 'respawn_anchor', count: 1 }] };
}

// Bell use (wiki Bell page, Java model): rung by hand on the
// bell itself (the frame and wrong angles do not ring), by any
// projectile, by a villager, or once on a redstone rising edge;
// held power never retriggers, observers see powered flip both
// ways, sculk sensors hear frequency 11. Villagers within 32
// blocks wake and run to the nearest bed within 32 blocks. If a
// raid mob is within a 32 block sphere, every raid mob within
// 48 blocks glows for 3 seconds (60 ticks), raid or not. A
// claimed bell is the village gathering site; a villager claims
// it within 6 blocks taxicab distance with a valid path, babies
// never claim. Losing the support block (broken, moved, trapdoor
// opened, piston push) breaks it and drops the bell.
export const BELL_ATTACHMENTS = ['floor', 'ceiling',
  'single_wall', 'double_wall'];
export const BELL_FACINGS = ['north', 'south', 'east', 'west'];
export const BELL_VILLAGER_RADIUS = 32;
export const BELL_BED_RADIUS = 32;
export const BELL_RAID_TRIGGER_RADIUS = 32;
export const BELL_GLOW_RADIUS = 48;
export const BELL_GLOW_TICKS = 60;
export const BELL_VIBRATION_FREQUENCY = 11;
export const BELL_CLAIM_DISTANCE = 6;
export const BELL_RAID_MOBS = ['pillager', 'vindicator',
  'evoker', 'witch', 'ravager'];
export function createBell(opts = {}) {
  return {
    attachment: BELL_ATTACHMENTS.includes(opts.attachment)
      ? opts.attachment : 'floor',
    facing: BELL_FACINGS.includes(opts.facing)
      ? opts.facing : 'north',
    powered: !!opts.powered, claimed: !!opts.claimed,
    broken: false, rings: 0 };
}
const bellView = (state) => ({
  attachment: state?.attachment ?? null,
  facing: state?.facing ?? null,
  powered: !!state?.powered, claimed: !!state?.claimed,
  broken: !!state?.broken, rings: state?.rings ?? 0 });
const bellDist = (e, opts) => {
  if (Number.isFinite(e?.distance)) return e.distance;
  const pos = e?.pos ?? e ?? {};
  const at = opts.pos ?? { x: 0, y: 0, z: 0 };
  return Math.hypot((pos.x ?? 0) - (at.x ?? 0),
    (pos.y ?? 0) - (at.y ?? 0), (pos.z ?? 0) - (at.z ?? 0));
};
function bellRing(state, via, opts) {
  state.rings = (state.rings ?? 0) + 1;
  const entities = Array.isArray(opts.entities)
    ? opts.entities : [];
  const alerted = [], woken = [], glowing = [];
  let raidNear = false;
  for (const e of entities) {
    const kind = String(e?.kind ?? e?.type ?? e?.id ?? '')
      .toLowerCase();
    const d = bellDist(e, opts);
    if (kind === 'villager' && d <= BELL_VILLAGER_RADIUS) {
      if (e.sleeping) { e.sleeping = false; woken.push(e); }
      e.alerted = true; e.target = 'bed';
      e.bedRadius = BELL_BED_RADIUS; alerted.push(e);
    }
    if (BELL_RAID_MOBS.includes(kind)
        && d <= BELL_RAID_TRIGGER_RADIUS) raidNear = true;
  }
  if (raidNear) for (const e of entities) {
    const kind = String(e?.kind ?? e?.type ?? e?.id ?? '')
      .toLowerCase();
    if (BELL_RAID_MOBS.includes(kind)
        && bellDist(e, opts) <= BELL_GLOW_RADIUS) {
      e.glowingTicks = BELL_GLOW_TICKS; glowing.push(e);
    }
  }
  return { ok: true, rang: true, via,
    vibration: BELL_VIBRATION_FREQUENCY,
    alerted, woken, glowing,
    glowTicks: glowing.length ? BELL_GLOW_TICKS : 0,
    ...bellView(state) };
}
export function bellUse(state, opts = {}) {
  if (!state || state.broken) return { ok: false, rang: false,
    reason: 'no-bell', alerted: [], woken: [], glowing: [],
    ...bellView(state) };
  const via = String(opts.via ?? 'hand').toLowerCase();
  if (via === 'hand' && opts.hit
      && String(opts.hit).toLowerCase() !== 'bell')
    return { ok: false, rang: false, reason: 'wrong-angle',
      alerted: [], woken: [], glowing: [], ...bellView(state) };
  if (via === 'villager') {
    if (opts.baby) return { ok: false, rang: false,
      reason: 'baby', alerted: [], woken: [], glowing: [],
      ...bellView(state) };
    if (!state.claimed) return { ok: false, rang: false,
      reason: 'unclaimed', alerted: [], woken: [], glowing: [],
      ...bellView(state) };
    if (Number.isFinite(opts.distance) && opts.distance < 2)
      return { ok: false, rang: false, reason: 'too-close',
        alerted: [], woken: [], glowing: [], ...bellView(state) };
  }
  if (!['hand', 'projectile', 'villager'].includes(via))
    return { ok: false, rang: false, reason: 'bad-via',
      alerted: [], woken: [], glowing: [], ...bellView(state) };
  return bellRing(state, via, opts);
}
export function bellPower(state, powered, opts = {}) {
  if (!state || state.broken) return { ok: false, rang: false,
    reason: 'no-bell', observerPulse: false, alerted: [],
    woken: [], glowing: [], ...bellView(state) };
  const next = !!powered;
  const flipped = next !== !!state.powered;
  state.powered = next;
  if (next && flipped) return { ...bellRing(state, 'redstone',
    opts), observerPulse: true };
  return { ok: true, rang: false, observerPulse: flipped,
    alerted: [], woken: [], glowing: [], ...bellView(state) };
}
export function bellClaim(state, opts = {}) {
  if (!state || state.broken) return { ok: false,
    reason: 'no-bell', ...bellView(state) };
  if (opts.baby) return { ok: false, reason: 'baby',
    ...bellView(state) };
  const d = Number.isFinite(opts.distance)
    ? opts.distance : Infinity;
  if (d > BELL_CLAIM_DISTANCE) return { ok: false,
    reason: 'too-far', ...bellView(state) };
  if (!opts.path) return { ok: false, reason: 'no-path',
    ...bellView(state) };
  state.claimed = true;
  return { ok: true, gatheringSite: true, ...bellView(state) };
}
export function bellBreak(state, cause = 'mined') {
  if (!state || state.broken) return { drops: [],
    cause, ...bellView(state) };
  state.broken = true; state.claimed = false;
  state.powered = false;
  return { drops: [{ id: 'bell', count: 1 }], cause,
    ...bellView(state) };
}
export function bellSupportLost(state, cause = 'support') {
  return bellBreak(state, cause);
}


// Beehive and bee nest use (wiki Beehive and Bee Nest pages,
// Java model): honey_level 0 to 5, a comparator reads the
// level. A bee coming home with nectar adds 1, with a 1
// percent chance of 2, capped at 5. Only a full hive at level
// 5 can be harvested: a glass bottle gives 1 honey bottle,
// shears drop 3 honeycomb and take 1 durability, either
// resets the level to 0, so one fill never gives both.
// Harvesting by hand angers the bees inside and nearby unless
// a lit campfire (soul counts) sits within 5 blocks directly
// below with the smoke unobstructed; a dispenser harvest never
// angers, its honey bottle stays in the dispenser while
// honeycomb drops on the ground. A sting poisons for 10
// seconds on Normal, 18 on Hard. Breaking a bee nest without
// Silk Touch drops nothing and swarms regardless of campfire;
// a crafted beehive always drops itself but its bees anger
// without smoke. Silk Touch keeps the bees inside the dropped
// block and angers nobody. At most 3 bees live in one hive.
export const BEEHIVE_KINDS = ['beehive', 'bee_nest'];
export const BEEHIVE_MAX_HONEY = 5;
export const BEEHIVE_MAX_BEES = 3;
export const BEEHIVE_HONEYCOMB_DROP = 3;
export const BEEHIVE_CAMPFIRE_RANGE = 5;
export const BEE_STING_POISON_TICKS = { normal: 200, hard: 360 };
export function createBeehive(opts = {}) {
  const clamp = (v, max) => Math.max(0,
    Math.min(max, Math.floor(v ?? 0)));
  return {
    kind: BEEHIVE_KINDS.includes(opts.kind)
      ? opts.kind : 'beehive',
    honey: clamp(opts.honey, BEEHIVE_MAX_HONEY),
    bees: clamp(opts.bees, BEEHIVE_MAX_BEES),
    broken: false, harvests: 0 };
}
const beehiveView = (state) => ({
  kind: state?.kind ?? null, honey: state?.honey ?? 0,
  bees: state?.bees ?? 0, broken: !!state?.broken,
  harvests: state?.harvests ?? 0 });
export function beehiveSignal(state) {
  if (!state || state.broken) return 0;
  return Math.max(0, Math.min(BEEHIVE_MAX_HONEY,
    state.honey ?? 0));
}
const beehivePacified = (opts) => !!opts.campfireLit
  && !opts.obstructed
  && (opts.campfireDistance ?? Infinity)
    <= BEEHIVE_CAMPFIRE_RANGE;
export function beehiveAddHoney(state, opts = {}) {
  if (!state || state.broken) return { ok: false,
    reason: 'no-hive', gained: 0, ...beehiveView(state) };
  const roll = Number.isFinite(opts.roll)
    ? opts.roll : Math.random();
  const want = roll < 0.01 ? 2 : 1;
  const before = state.honey;
  state.honey = Math.min(BEEHIVE_MAX_HONEY, before + want);
  return { ok: true, gained: state.honey - before,
    full: state.honey >= BEEHIVE_MAX_HONEY,
    ...beehiveView(state) };
}
export function beehiveAddBee(state) {
  if (!state || state.broken) return { ok: false,
    reason: 'no-hive', ...beehiveView(state) };
  if (state.bees >= BEEHIVE_MAX_BEES) return { ok: false,
    reason: 'full', ...beehiveView(state) };
  state.bees += 1;
  return { ok: true, ...beehiveView(state) };
}
function beehiveAnger(state, opts, pacified) {
  const nearby = Array.isArray(opts.nearby) ? opts.nearby : [];
  const bees = nearby.filter((e) =>
    String(e?.kind ?? e?.type ?? e?.id ?? '').toLowerCase()
      === 'bee');
  if (pacified) return { angered: false, angeredBees: 0,
    angeredList: [] };
  for (const b of bees) b.angry = true;
  return { angered: true,
    angeredBees: (state?.bees ?? 0) + bees.length,
    angeredList: bees };
}
export function beehiveUse(state, item, opts = {}) {
  const via = String(opts.via ?? 'hand').toLowerCase();
  const base = { ok: false, harvested: false, output: null,
    drops: [], shearsDamage: 0, intoDispenser: false,
    angered: false, angeredBees: 0, angeredList: [], via,
    ...beehiveView(state) };
  if (!state || state.broken)
    return { ...base, reason: 'no-hive' };
  const id = String(item?.id ?? item ?? '').toLowerCase();
  if (!['glass_bottle', 'shears'].includes(id))
    return { ...base, reason: 'wrong-item' };
  if (state.honey < BEEHIVE_MAX_HONEY)
    return { ...base, reason: 'not-full' };
  state.honey = 0;
  state.harvests = (state.harvests ?? 0) + 1;
  const pacified = via === 'dispenser'
    || beehivePacified(opts);
  const anger = beehiveAnger(state, opts, pacified);
  const out = id === 'glass_bottle'
    ? { output: { id: 'honey_bottle', count: 1 },
        intoDispenser: via === 'dispenser' }
    : { drops: [{ id: 'honeycomb',
          count: BEEHIVE_HONEYCOMB_DROP }],
        shearsDamage: 1 };
  return { ...base, ok: true, harvested: true, pacified,
    ...out, ...anger, ...beehiveView(state) };
}
export function beehiveBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    angered: false, angeredBees: 0, angeredList: [],
    beesInside: 0, ...beehiveView(state) };
  const silk = !!opts.silkTouch;
  const pacified = silk || beehivePacified(opts);
  // A nest broken without Silk Touch swarms even over smoke.
  const anger = beehiveAnger(state, opts,
    silk || (state.kind === 'beehive' && pacified));
  const drops = silk || state.kind === 'beehive'
    ? [{ id: state.kind, count: 1 }] : [];
  const beesInside = silk ? state.bees : 0;
  state.broken = true;
  if (!silk) { state.bees = 0; state.honey = 0; }
  return { drops, silkTouch: silk, beesInside, ...anger,
    ...beehiveView(state) };
}

// Fletching table use (wiki Fletching Table page, Java model):
// the fletcher job site block. It honestly has no player GUI
// and no right-click function yet, so using it with any item
// consumes nothing and opens nothing; arrows still come from
// a crafting table. Crafted from 2 flint over a 2x2 of any
// planks, hardness and blast resistance 2.5, an axe is fastest
// but it drops itself broken by hand or any tool. As furnace
// fuel it burns 15 seconds, smelting 1.5 items (in
// FUEL_SECONDS). An unclaimed table turns a nearby unemployed
// adult villager with a valid path into a fletcher; babies,
// nitwits and already employed or traded villagers never
// claim it. Breaking it drops the table and unclaims: an
// untraded fletcher loses the profession and offers, a traded
// one keeps the locked profession and only loses the site.
export const FLETCHING_TABLE_ID = 'fletching_table';
export const FLETCHING_PROFESSION = 'fletcher';
export const FLETCHING_HARDNESS = 2.5;
export const FLETCHING_BLAST_RESISTANCE = 2.5;
export const FLETCHING_FUEL_SECONDS = 15;
export const FLETCHING_RECIPE = { flint: 2, planks: 4 };
export function createFletchingTable(opts = {}) {
  return { id: FLETCHING_TABLE_ID, claimedBy: null,
    villager: null, broken: false, uses: 0,
    facing: 'fixed' }; // target faces west/east regardless
}
const fletchingView = (state) => ({
  claimedBy: state?.claimedBy ?? null,
  claimed: !!(state && state.claimedBy != null),
  broken: !!state?.broken, uses: state?.uses ?? 0 });
export function fletchingTableUse(state, item = null) {
  if (!state || state.broken) return { ok: false,
    reason: 'no-table', gui: null, consumed: 0, output: null,
    ...fletchingView(state) };
  state.uses = (state.uses ?? 0) + 1;
  return { ok: true, reason: 'no-function', gui: null,
    consumed: 0, output: null,
    item: String(item?.id ?? item ?? '') || null,
    ...fletchingView(state) };
}
export function fletchingTableClaim(state, villager, opts = {}) {
  const base = { ok: false, profession: null,
    ...fletchingView(state) };
  if (!state || state.broken) return { ...base,
    reason: 'no-table' };
  if (!villager) return { ...base, reason: 'no-villager' };
  if (state.claimedBy != null
      && state.claimedBy !== (villager.id ?? villager))
    return { ...base, reason: 'claimed' };
  if (villager.baby) return { ...base, reason: 'baby' };
  if (villager.profession === 'nitwit')
    return { ...base, reason: 'nitwit' };
  if (villager.traded) return { ...base, reason: 'traded' };
  if (villager.profession && villager.profession !== 'none'
      && villager.profession !== FLETCHING_PROFESSION)
    return { ...base, reason: 'employed' };
  if (opts.path === false) return { ...base, reason: 'no-path' };
  villager.profession = FLETCHING_PROFESSION;
  villager.workstation = FLETCHING_TABLE_ID;
  if (typeof VILLAGER_OFFERS !== 'undefined'
      && Array.isArray(VILLAGER_OFFERS[FLETCHING_PROFESSION]))
    villager.offers = VILLAGER_OFFERS[FLETCHING_PROFESSION]
      .map((o) => ({ uses: 0, demand: 0, ...o }));
  state.claimedBy = villager.id ?? villager;
  state.villager = villager;
  return { ok: true, reason: 'claimed',
    profession: FLETCHING_PROFESSION, ...fletchingView(state) };
}
export function fletchingTableBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    unclaimed: false, lostProfession: false,
    ...fletchingView(state) };
  const v = opts.villager ?? state.villager;
  let lostProfession = false;
  if (v && v.workstation === FLETCHING_TABLE_ID) {
    v.workstation = null;
    if (!v.traded && v.profession === FLETCHING_PROFESSION) {
      v.profession = 'none'; v.offers = [];
      lostProfession = true;
    }
  }
  const wasClaimed = state.claimedBy != null;
  state.claimedBy = null; state.villager = null;
  state.broken = true;
  return { drops: [{ id: FLETCHING_TABLE_ID, count: 1 }],
    tool: opts.tool ?? 'hand', unclaimed: wasClaimed,
    lostProfession, ...fletchingView(state) };
}

// Blast furnace use (wiki Blast Furnace page, Java model): the
// armorer job site block. Crafted from 5 iron ingots around a
// furnace over 3 smooth stone, hardness and blast resistance
// 3.5, a pickaxe is required to drop it. It smelts only ores,
// raw metals, ancient debris and metal tools or armor, twice
// as fast as a furnace (100 ticks, 5 seconds per item), but
// fuel burns twice as fast too, so one coal still smelts 8
// items, just in 40 seconds instead of 80. Food, sand,
// cobblestone, logs and clay are refused and never light it.
// Lit it emits light level 13. Smelting stores recipe XP,
// paid out floored when the output is taken, the fraction
// stays stored. An unclaimed blast furnace turns a nearby
// unemployed adult villager with a valid path into an armorer;
// babies, nitwits and already employed or traded villagers
// never claim it. Breaking spills input, fuel and output and
// unclaims: an untraded armorer loses the profession and
// offers, a traded one keeps the locked profession.
export const BLAST_FURNACE_ID = 'blast_furnace';
export const BLAST_PROFESSION = 'armorer';
export const BLAST_HARDNESS = 3.5;
export const BLAST_BLAST_RESISTANCE = 3.5;
export const BLAST_COOK_SECONDS = 5;
export const BLAST_COOK_TICKS = 100;
export const BLAST_LIGHT_LIT = 13;
export const BLAST_RECIPE = { iron_ingot: 5, furnace: 1,
  smooth_stone: 3 };
const blastRecipe = (input, output, xp) =>
  ({ input, output: { id: output, count: 1 }, xp });
export const BLAST_RECIPES = [
  blastRecipe('raw_iron', 'iron_ingot', 0.7),
  blastRecipe('raw_gold', 'gold_ingot', 1),
  blastRecipe('raw_copper', 'copper_ingot', 0.7),
  blastRecipe('iron_ore', 'iron_ingot', 0.7),
  blastRecipe('deepslate_iron_ore', 'iron_ingot', 0.7),
  blastRecipe('gold_ore', 'gold_ingot', 1),
  blastRecipe('deepslate_gold_ore', 'gold_ingot', 1),
  blastRecipe('copper_ore', 'copper_ingot', 0.7),
  blastRecipe('deepslate_copper_ore', 'copper_ingot', 0.7),
  blastRecipe('ancient_debris', 'netherite_scrap', 2),
  blastRecipe('coal_ore', 'coal', 0.1),
  blastRecipe('deepslate_coal_ore', 'coal', 0.1),
  blastRecipe('diamond_ore', 'diamond', 1),
  blastRecipe('deepslate_diamond_ore', 'diamond', 1),
  blastRecipe('emerald_ore', 'emerald', 1),
  blastRecipe('deepslate_emerald_ore', 'emerald', 1),
  blastRecipe('lapis_ore', 'lapis_lazuli', 0.2),
  blastRecipe('deepslate_lapis_ore', 'lapis_lazuli', 0.2),
  blastRecipe('redstone_ore', 'redstone', 0.7),
  blastRecipe('deepslate_redstone_ore', 'redstone', 0.7),
  blastRecipe('nether_gold_ore', 'gold_nugget', 0.1),
  blastRecipe('nether_quartz_ore', 'quartz', 0.2),
  ...['iron', 'golden', 'copper', 'chainmail'].flatMap((m) =>
    ['sword', 'pickaxe', 'axe', 'shovel', 'hoe', 'helmet',
      'chestplate', 'leggings', 'boots']
      .filter((t) => m !== 'chainmail'
        || ['helmet', 'chestplate', 'leggings', 'boots']
          .includes(t))
      .map((t) => blastRecipe(m + '_' + t,
        m === 'golden' ? 'gold_nugget'
          : m === 'copper' ? 'copper_nugget' : 'iron_nugget', 0.1))),
];
export function blastFurnaceRecipeFor(id) {
  return BLAST_RECIPES.find((r) => r.input === id) || null;
}
export function createBlastFurnace(opts = {}) {
  return { ...createFurnace(), id: BLAST_FURNACE_ID,
    cookTotal: BLAST_COOK_SECONDS, claimedBy: null,
    villager: null, broken: false, uses: 0, storedXp: 0 };
}
const blastView = (state) => ({
  claimedBy: state?.claimedBy ?? null,
  claimed: !!(state && state.claimedBy != null),
  broken: !!state?.broken, uses: state?.uses ?? 0,
  lit: !!(state && state.burnLeft > 0),
  light: state && state.burnLeft > 0 ? BLAST_LIGHT_LIT : 0,
  input: state?.input ?? null, fuel: state?.fuel ?? null,
  output: state?.output ?? null,
  storedXp: state?.storedXp ?? 0 });
export function blastFurnaceLight(state) {
  return blastView(state).light;
}
// Use opens the GUI; with an item it slots it: blast-smeltable
// items go to input, fuels to fuel, anything else is refused
// and nothing is consumed. Returns how many were taken.
export function blastFurnaceUse(state, item = null, opts = {}) {
  if (!state || state.broken) return { ok: false,
    reason: 'no-furnace', gui: null, consumed: 0,
    ...blastView(state) };
  state.uses = (state.uses ?? 0) + 1;
  const id = String(item?.id ?? item ?? '') || null;
  if (!id) return { ok: true, reason: 'opened',
    gui: BLAST_FURNACE_ID, consumed: 0, ...blastView(state) };
  const count = Math.max(1, Math.floor(item?.count ?? 1));
  const slot = blastFurnaceRecipeFor(id) ? 'input'
    : fuelSeconds(id, opts.fuels) > 0 ? 'fuel' : null;
  if (!slot) return { ok: false, reason: 'not-smeltable',
    gui: BLAST_FURNACE_ID, consumed: 0, item: id,
    ...blastView(state) };
  const cur = state[slot];
  if (cur && cur.id !== id) return { ok: false,
    reason: 'slot-occupied', gui: BLAST_FURNACE_ID,
    consumed: 0, item: id, slot, ...blastView(state) };
  const room = maxStack(id, opts.defs) - (cur?.count ?? 0);
  const taken = Math.min(room, count);
  if (taken <= 0) return { ok: false, reason: 'slot-full',
    gui: BLAST_FURNACE_ID, consumed: 0, item: id, slot,
    ...blastView(state) };
  if (cur) cur.count += taken;
  else state[slot] = makeStack(id, taken);
  return { ok: true, reason: 'slotted', gui: BLAST_FURNACE_ID,
    consumed: taken, item: id, slot, ...blastView(state) };
}
// Advance dt seconds: cookTotal 5 plus halved fuel burn times
// give 2x speed at the same items per fuel as a furnace.
export function tickBlastFurnace(state, dt, opts = {}) {
  if (!state || state.broken) return { smelted: 0, lit: false,
    burning: false, xp: 0, ...blastView(state) };
  const recipe = state.input
    ? blastFurnaceRecipeFor(state.input.id) : null;
  const src = opts.fuels || FUEL_SECONDS;
  const fuels = {};
  for (const k of Object.keys(src)) fuels[k] = src[k] / 2;
  const r = tickFurnace(state, dt,
    { ...opts, recipes: BLAST_RECIPES, fuels });
  const xp = recipe ? r.smelted * recipe.xp : 0;
  state.storedXp = (state.storedXp ?? 0) + xp;
  return { ...r, xp, ...blastView(state) };
}
export function blastFurnaceTakeOutput(state) {
  if (!state || state.broken || !state.output)
    return { output: null, xp: 0, ...blastView(state) };
  const output = state.output; state.output = null;
  const xp = Math.floor(state.storedXp ?? 0);
  state.storedXp = (state.storedXp ?? 0) - xp;
  return { ...blastView(state), output, xp };
}
export function blastFurnaceClaim(state, villager, opts = {}) {
  const base = { ok: false, profession: null,
    ...blastView(state) };
  if (!state || state.broken) return { ...base,
    reason: 'no-furnace' };
  if (!villager) return { ...base, reason: 'no-villager' };
  if (state.claimedBy != null
      && state.claimedBy !== (villager.id ?? villager))
    return { ...base, reason: 'claimed' };
  if (villager.baby) return { ...base, reason: 'baby' };
  if (villager.profession === 'nitwit')
    return { ...base, reason: 'nitwit' };
  if (villager.traded) return { ...base, reason: 'traded' };
  if (villager.profession && villager.profession !== 'none'
      && villager.profession !== BLAST_PROFESSION)
    return { ...base, reason: 'employed' };
  if (opts.path === false) return { ...base, reason: 'no-path' };
  villager.profession = BLAST_PROFESSION;
  villager.workstation = BLAST_FURNACE_ID;
  if (typeof VILLAGER_OFFERS !== 'undefined'
      && Array.isArray(VILLAGER_OFFERS[BLAST_PROFESSION]))
    villager.offers = VILLAGER_OFFERS[BLAST_PROFESSION]
      .map((o) => ({ uses: 0, demand: 0, ...o }));
  state.claimedBy = villager.id ?? villager;
  state.villager = villager;
  return { ok: true, reason: 'claimed',
    profession: BLAST_PROFESSION, ...blastView(state) };
}
export function blastFurnaceBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    unclaimed: false, lostProfession: false,
    ...blastView(state) };
  const v = opts.villager ?? state.villager;
  let lostProfession = false;
  if (v && v.workstation === BLAST_FURNACE_ID) {
    v.workstation = null;
    if (!v.traded && v.profession === BLAST_PROFESSION) {
      v.profession = 'none'; v.offers = [];
      lostProfession = true;
    }
  }
  const tool = String(opts.tool ?? 'hand');
  const drops = [];
  if (/(^|_)pickaxe$/.test(tool))
    drops.push({ id: BLAST_FURNACE_ID, count: 1 });
  for (const slot of ['input', 'fuel', 'output'])
    if (state[slot]) drops.push({ ...state[slot] });
  const wasClaimed = state.claimedBy != null;
  state.claimedBy = null; state.villager = null;
  state.input = null; state.fuel = null; state.output = null;
  state.burnLeft = 0; state.broken = true;
  return { drops, tool, unclaimed: wasClaimed,
    lostProfession, ...blastView(state) };
}


// Smoker use (wiki Smoker page, Java model; butcher job site):
// crafted from 4 logs of any kind around a furnace, hardness
// and blast resistance 3.5, a pickaxe is required to drop it.
// It cooks only food, twice as fast as a furnace (100 ticks,
// 5 seconds per item), but fuel burns twice as fast too, so
// one coal still cooks 8 items, just in 40 seconds instead of
// 80. Ores, sand, cobblestone, logs and stone are refused and
// never light it. Lit it emits light level 13. Cooking stores
// recipe XP, paid out floored when the output is taken, the
// fraction stays stored. An unclaimed smoker turns a nearby
// unemployed adult villager with a valid path into a butcher;
// babies, nitwits and already employed or traded villagers
// never claim it. Breaking spills input, fuel and output and
// unclaims: an untraded butcher loses the profession and
// offers, a traded one keeps the locked profession.
export const SMOKER_ID = 'smoker';
export const SMOKER_PROFESSION = 'butcher';
export const SMOKER_HARDNESS = 3.5;
export const SMOKER_BLAST_RESISTANCE = 3.5;
export const SMOKER_COOK_SECONDS = 5;
export const SMOKER_COOK_TICKS = 100;
export const SMOKER_LIGHT_LIT = 13;
export const SMOKER_RECIPE = { log: 4, furnace: 1 };
export const SMOKER_RECIPES = Object.entries(CAMPFIRE_RECIPES)
  .map(([input, r]) => ({ input,
    output: { id: r.output, count: 1 }, xp: r.xp }));
export function smokerRecipeFor(id) {
  return SMOKER_RECIPES.find((r) => r.input === id) || null;
}
export function createSmoker(opts = {}) {
  return { ...createFurnace(), id: SMOKER_ID,
    cookTotal: SMOKER_COOK_SECONDS, claimedBy: null,
    villager: null, broken: false, uses: 0, storedXp: 0 };
}
const smokerView = (state) => ({
  claimedBy: state?.claimedBy ?? null,
  claimed: !!(state && state.claimedBy != null),
  broken: !!state?.broken, uses: state?.uses ?? 0,
  lit: !!(state && state.burnLeft > 0),
  light: state && state.burnLeft > 0 ? SMOKER_LIGHT_LIT : 0,
  input: state?.input ?? null, fuel: state?.fuel ?? null,
  output: state?.output ?? null,
  storedXp: state?.storedXp ?? 0 });
export function smokerLight(state) {
  return smokerView(state).light;
}
// Use opens the GUI; with an item it slots it: food goes to
// input, fuels to fuel, anything else is refused and nothing
// is consumed. Returns how many were taken.
export function smokerUse(state, item = null, opts = {}) {
  if (!state || state.broken) return { ok: false,
    reason: 'no-smoker', gui: null, consumed: 0,
    ...smokerView(state) };
  state.uses = (state.uses ?? 0) + 1;
  const id = String(item?.id ?? item ?? '') || null;
  if (!id) return { ok: true, reason: 'opened',
    gui: SMOKER_ID, consumed: 0, ...smokerView(state) };
  const count = Math.max(1, Math.floor(item?.count ?? 1));
  const slot = smokerRecipeFor(id) ? 'input'
    : fuelSeconds(id, opts.fuels) > 0 ? 'fuel' : null;
  if (!slot) return { ok: false, reason: 'not-food',
    gui: SMOKER_ID, consumed: 0, item: id,
    ...smokerView(state) };
  const cur = state[slot];
  if (cur && cur.id !== id) return { ok: false,
    reason: 'slot-occupied', gui: SMOKER_ID,
    consumed: 0, item: id, slot, ...smokerView(state) };
  const room = maxStack(id, opts.defs) - (cur?.count ?? 0);
  const taken = Math.min(room, count);
  if (taken <= 0) return { ok: false, reason: 'slot-full',
    gui: SMOKER_ID, consumed: 0, item: id, slot,
    ...smokerView(state) };
  if (cur) cur.count += taken;
  else state[slot] = makeStack(id, taken);
  return { ok: true, reason: 'slotted', gui: SMOKER_ID,
    consumed: taken, item: id, slot, ...smokerView(state) };
}
// Advance dt seconds: cookTotal 5 plus halved fuel burn times
// give 2x speed at the same items per fuel as a furnace.
export function tickSmoker(state, dt, opts = {}) {
  if (!state || state.broken) return { smelted: 0, lit: false,
    burning: false, xp: 0, ...smokerView(state) };
  const recipe = state.input
    ? smokerRecipeFor(state.input.id) : null;
  const src = opts.fuels || FUEL_SECONDS;
  const fuels = {};
  for (const k of Object.keys(src)) fuels[k] = src[k] / 2;
  const r = tickFurnace(state, dt,
    { ...opts, recipes: SMOKER_RECIPES, fuels });
  const xp = recipe ? r.smelted * recipe.xp : 0;
  state.storedXp = (state.storedXp ?? 0) + xp;
  return { ...r, xp, ...smokerView(state) };
}
export function smokerTakeOutput(state) {
  if (!state || state.broken || !state.output)
    return { output: null, xp: 0, ...smokerView(state) };
  const output = state.output; state.output = null;
  const xp = Math.floor(state.storedXp ?? 0);
  state.storedXp = (state.storedXp ?? 0) - xp;
  return { ...smokerView(state), output, xp };
}
export function smokerClaim(state, villager, opts = {}) {
  const base = { ok: false, profession: null,
    ...smokerView(state) };
  if (!state || state.broken) return { ...base,
    reason: 'no-smoker' };
  if (!villager) return { ...base, reason: 'no-villager' };
  if (state.claimedBy != null
      && state.claimedBy !== (villager.id ?? villager))
    return { ...base, reason: 'claimed' };
  if (villager.baby) return { ...base, reason: 'baby' };
  if (villager.profession === 'nitwit')
    return { ...base, reason: 'nitwit' };
  if (villager.traded) return { ...base, reason: 'traded' };
  if (villager.profession && villager.profession !== 'none'
      && villager.profession !== SMOKER_PROFESSION)
    return { ...base, reason: 'employed' };
  if (opts.path === false) return { ...base, reason: 'no-path' };
  villager.profession = SMOKER_PROFESSION;
  villager.workstation = SMOKER_ID;
  if (typeof VILLAGER_OFFERS !== 'undefined'
      && Array.isArray(VILLAGER_OFFERS[SMOKER_PROFESSION]))
    villager.offers = VILLAGER_OFFERS[SMOKER_PROFESSION]
      .map((o) => ({ uses: 0, demand: 0, ...o }));
  state.claimedBy = villager.id ?? villager;
  state.villager = villager;
  return { ok: true, reason: 'claimed',
    profession: SMOKER_PROFESSION, ...smokerView(state) };
}
export function smokerBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    unclaimed: false, lostProfession: false,
    ...smokerView(state) };
  const v = opts.villager ?? state.villager;
  let lostProfession = false;
  if (v && v.workstation === SMOKER_ID) {
    v.workstation = null;
    if (!v.traded && v.profession === SMOKER_PROFESSION) {
      v.profession = 'none'; v.offers = [];
      lostProfession = true;
    }
  }
  const tool = String(opts.tool ?? 'hand');
  const drops = [];
  if (/(^|_)pickaxe$/.test(tool))
    drops.push({ id: SMOKER_ID, count: 1 });
  for (const slot of ['input', 'fuel', 'output'])
    if (state[slot]) drops.push({ ...state[slot] });
  const wasClaimed = state.claimedBy != null;
  state.claimedBy = null; state.villager = null;
  state.input = null; state.fuel = null; state.output = null;
  state.burnLeft = 0; state.broken = true;
  return { drops, tool, unclaimed: wasClaimed,
    lostProfession, ...smokerView(state) };
}


// Target block use (wiki Target page, Java model): crafted
// from 4 redstone dust in a plus around a hay bale, hardness
// and blast resistance 0.5, flammable in Java, hoe fastest
// but any tool or hand drops it. A projectile hit emits a
// temporary redstone signal 1 to 15, stronger the closer to
// the centre of the face; arrows and tridents hold it 20
// game ticks (1 second), most other projectiles 8 ticks
// (0.4 seconds). The power state change is a block update an
// observer can detect. As a power source it redirects
// adjacent redstone dust toward itself and is conductive.
// Right-click use does nothing and consumes nothing.
export const TARGET_ID = 'target';
export const TARGET_HARDNESS = 0.5;
export const TARGET_BLAST_RESISTANCE = 0.5;
export const TARGET_FLAMMABLE = true;
export const TARGET_RECIPE = { redstone: 4, hay_block: 1 };
export const TARGET_TICKS_ARROW = 20;
export const TARGET_TICKS_OTHER = 8;
export const TARGET_PROJECTILES = ['arrow', 'spectral_arrow',
  'tipped_arrow', 'trident', 'egg', 'snowball',
  'splash_potion', 'lingering_potion', 'fire_charge',
  'firework_rocket', 'experience_bottle', 'ender_pearl',
  'shulker_bullet', 'llama_spit'];
const TARGET_LONG = new Set(['arrow', 'spectral_arrow',
  'tipped_arrow', 'trident']);
export function createTarget(opts = {}) {
  return { id: TARGET_ID, power: 0, ticksLeft: 0,
    broken: false, hits: 0, uses: 0, lastProjectile: null,
    redirectsDust: true, conductive: true };
}
const targetView = (state) => ({
  power: state?.broken ? 0 : (state?.power ?? 0),
  signal: state?.broken ? 0 : (state?.power ?? 0),
  ticksLeft: state?.ticksLeft ?? 0,
  broken: !!state?.broken, hits: state?.hits ?? 0,
  uses: state?.uses ?? 0,
  lastProjectile: state?.lastProjectile ?? null,
  redirectsDust: true, conductive: true });
// Offset is from the face centre, each axis -0.5 to 0.5
// (a plain number is read as the larger axis offset).
// Centre gives 15, the edge gives 1, square rings between.
export function targetPowerForOffset(offset = 0) {
  const x = Math.abs(Number(offset?.x ?? offset) || 0);
  const y = Math.abs(Number(offset?.y ?? 0) || 0);
  const d = Math.min(0.5, Math.max(x, y));
  return Math.max(1, Math.ceil(15 * (1 - 2 * d)));
}
export function targetSignal(state) {
  return targetView(state).power;
}
export function targetUse(state, item = null) {
  if (!state || state.broken) return { ok: false,
    reason: 'no-target', gui: null, consumed: 0,
    ...targetView(state) };
  state.uses = (state.uses ?? 0) + 1;
  return { ok: true, reason: 'no-function', gui: null,
    consumed: 0, ...targetView(state) };
}
// Hit with a projectile id (or { id }) at a face offset.
// Non-projectiles are refused and change nothing. A fresh
// hit while powered replaces power and restarts the timer.
export function targetHit(state, projectile, offset = 0) {
  const id = String(projectile?.id ?? projectile ?? '') || null;
  if (!state || state.broken) return { ok: false,
    reason: 'no-target', projectile: id, blockUpdate: false,
    ...targetView(state) };
  if (!TARGET_PROJECTILES.includes(id)) return { ok: false,
    reason: 'not-projectile', projectile: id,
    blockUpdate: false, ...targetView(state) };
  const before = state.power ?? 0;
  state.power = targetPowerForOffset(offset);
  state.ticksLeft = TARGET_LONG.has(id)
    ? TARGET_TICKS_ARROW : TARGET_TICKS_OTHER;
  state.hits = (state.hits ?? 0) + 1;
  state.lastProjectile = id;
  return { ok: true, reason: 'hit', projectile: id,
    durationTicks: state.ticksLeft,
    blockUpdate: state.power !== before,
    ...targetView(state) };
}
// Advance game ticks; expiry drops power to 0, which is
// again a block update for an observer.
export function tickTarget(state, ticks = 1) {
  if (!state || state.broken || !(state.ticksLeft > 0))
    return { expired: false, blockUpdate: false,
      ...targetView(state) };
  const n = Math.max(0, Math.floor(Number(ticks) || 0));
  state.ticksLeft = Math.max(0, state.ticksLeft - n);
  let expired = false;
  if (state.ticksLeft === 0 && state.power !== 0) {
    state.power = 0; expired = true;
  }
  return { expired, blockUpdate: expired,
    ...targetView(state) };
}
export function targetBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...targetView(state) };
  const tool = String(opts.tool ?? 'hand');
  state.power = 0; state.ticksLeft = 0; state.broken = true;
  return { drops: [{ id: TARGET_ID, count: 1 }], tool,
    fastestTool: 'hoe', ...targetView(state) };
}

// Sponge use (wiki Sponge page, Java model): not craftable,
// wet sponges come from ocean monuments and elder guardians.
// Hardness and blast resistance 0.6, hoe fastest but hand or
// any tool drops it (wet drops wet_sponge). Placed next to or
// touched by water, a dry sponge instantly absorbs connected
// source and flowing water out to taxicab distance 7, at
// most 65 blocks, nearest first, then turns wet and absorbs
// no more. It does not absorb lava or waterlogged blocks,
// and water behind other blocks is unreachable. Kelp and
// lily pads in absorbed water drop as items, seagrass is
// destroyed with no drop. A wet sponge drips. Drying: smelt
// in a furnace (200 ticks, 0.15 XP; a bucket in the fuel
// slot fills with water, else it evaporates) or place it in
// the Nether, where it dries instantly. Right-click use does
// nothing and consumes nothing.
export const SPONGE_ID = 'sponge';
export const WET_SPONGE_ID = 'wet_sponge';
export const SPONGE_HARDNESS = 0.6;
export const SPONGE_BLAST_RESISTANCE = 0.6;
export const SPONGE_RANGE = 7;
export const SPONGE_MAX_ABSORB = 65;
export const SPONGE_DRY_TICKS = 200;
export const SPONGE_DRY_XP = 0.15;
export const SPONGE_CRAFTABLE = false;
const SPONGE_WATER = new Set(['water', 'flowing_water']);
const SPONGE_PLANT_DROPS = { kelp: 'kelp',
  lily_pad: 'lily_pad', seagrass: null };
export function createSponge(opts = {}) {
  const wet = !!opts.wet;
  return { id: wet ? WET_SPONGE_ID : SPONGE_ID, wet,
    broken: false, absorbedTotal: 0, uses: 0, drips: wet };
}
const spongeView = (state) => ({
  id: state?.broken ? null
    : (state?.wet ? WET_SPONGE_ID : SPONGE_ID),
  wet: !!state?.wet, drips: !!state?.wet && !state?.broken,
  broken: !!state?.broken,
  absorbedTotal: state?.absorbedTotal ?? 0,
  uses: state?.uses ?? 0 });
export function spongeUse(state, item = null) {
  if (!state || state.broken) return { ok: false,
    reason: 'no-sponge', gui: null, consumed: 0,
    ...spongeView(state) };
  state.uses = (state.uses ?? 0) + 1;
  return { ok: true, reason: 'no-function', gui: null,
    consumed: 0, ...spongeView(state) };
}
// Cells are { x, y, z, type, plant? } relative to the
// sponge at 0,0,0. Breadth-first through connected water
// only, so nearest water goes first and walls block it.
export function spongeAbsorb(state, cells = []) {
  if (!state || state.broken) return { ok: false,
    reason: 'no-sponge', absorbed: [], drops: [],
    ...spongeView(state) };
  if (state.wet) return { ok: false, reason: 'already-wet',
    absorbed: [], drops: [], ...spongeView(state) };
  const byKey = new Map();
  for (const c of cells ?? []) {
    if (!c) continue;
    const x = Math.trunc(Number(c.x) || 0);
    const y = Math.trunc(Number(c.y) || 0);
    const z = Math.trunc(Number(c.z) || 0);
    if (x === 0 && y === 0 && z === 0) continue;
    byKey.set(x + ',' + y + ',' + z,
      { x, y, z, type: String(c.type ?? 'water'),
        plant: c.plant ?? null });
  }
  const absorbed = [], drops = [], seen = new Set();
  let frontier = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],
    [0,0,1],[0,0,-1]];
  while (frontier.length
      && absorbed.length < SPONGE_MAX_ABSORB) {
    const next = [];
    for (const [x, y, z] of frontier) {
      if (absorbed.length >= SPONGE_MAX_ABSORB) break;
      const key = x + ',' + y + ',' + z;
      if (seen.has(key)) continue;
      seen.add(key);
      const cell = byKey.get(key);
      if (!cell || !SPONGE_WATER.has(cell.type)) continue;
      if (Math.abs(x) + Math.abs(y) + Math.abs(z)
          > SPONGE_RANGE) continue;
      absorbed.push(cell);
      if (cell.plant in SPONGE_PLANT_DROPS
          && SPONGE_PLANT_DROPS[cell.plant])
        drops.push({ id: SPONGE_PLANT_DROPS[cell.plant],
          count: 1 });
      next.push([x+1,y,z],[x-1,y,z],[x,y+1,z],[x,y-1,z],
        [x,y,z+1],[x,y,z-1]);
    }
    frontier = next;
  }
  if (!absorbed.length) return { ok: false,
    reason: 'no-water', absorbed: [], drops: [],
    ...spongeView(state) };
  state.wet = true; state.id = WET_SPONGE_ID;
  state.drips = true;
  state.absorbedTotal = (state.absorbedTotal ?? 0)
    + absorbed.length;
  return { ok: true, reason: 'absorbed', absorbed, drops,
    absorbedCount: absorbed.length, ...spongeView(state) };
}
// Dry a wet sponge: place it in the Nether (instant) or
// smelt it (furnace; bucket in the fuel slot catches the
// water). Placing it in the Overworld keeps it wet in Java.
export function spongeDry(state, opts = {}) {
  if (!state || state.broken) return { ok: false,
    reason: 'no-sponge', ...spongeView(state) };
  if (!state.wet) return { ok: false, reason: 'already-dry',
    ...spongeView(state) };
  const via = String(opts.via ?? 'place');
  if (via === 'furnace') {
    state.wet = false; state.id = SPONGE_ID;
    state.drips = false;
    return { ok: true, reason: 'smelted',
      output: { id: SPONGE_ID, count: 1 },
      ticks: SPONGE_DRY_TICKS, xp: SPONGE_DRY_XP,
      fuelSlotOutput: opts.fuelSlot === 'bucket'
        ? { id: 'water_bucket', count: 1 } : null,
      ...spongeView(state) };
  }
  if (String(opts.dimension ?? 'overworld') !== 'nether')
    return { ok: false, reason: 'stays-wet',
      ...spongeView(state) };
  state.wet = false; state.id = SPONGE_ID; state.drips = false;
  return { ok: true, reason: 'nether-dried', ticks: 0,
    steam: true, ...spongeView(state) };
}
export function spongeBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...spongeView(state) };
  const tool = String(opts.tool ?? 'hand');
  const dropId = state.wet ? WET_SPONGE_ID : SPONGE_ID;
  state.broken = true; state.drips = false;
  return { drops: [{ id: dropId, count: 1 }], tool,
    fastestTool: 'hoe', ...spongeView(state) };
}


// Decorated pot use (wiki Decorated Pot page, Java model):
// crafted from 4 bricks and/or pottery sherds in a diamond,
// each item is one side face (brick is the blank face), the
// faces keep their item data. Hardness and blast resistance
// 0, mined instantly even with Mining Fatigue, waterloggable,
// stacks to 64. It stores one slot of one item type up to a
// full stack (an unstackable fills it at once), with no GUI:
// right-click inserts and wobbles (vibration frequency 11),
// hoppers, droppers and crafters insert, only breaking or a
// hopper below retrieves. A comparator measures the fill.
// Mined with a pickaxe, axe, shovel, hoe, sword, mace or
// trident without Silk Touch it shatters back into the 4
// face items; hand, anything else or Silk Touch drops the
// pot itself, and no tool loses durability either way. The
// listed projectiles and a firework-boosted elytra collision
// shatter it too; a piston push or an explosion drops it
// itself. Stored items always drop on break. A cracked pot
// (Java block state) always shatters, whatever breaks it.
export const DECORATED_POT_ID = 'decorated_pot';
export const DECORATED_POT_HARDNESS = 0;
export const DECORATED_POT_BLAST_RESISTANCE = 0;
export const DECORATED_POT_VIBRATION = 11;
export const POTTERY_SHERDS = ['angler', 'archer', 'arms_up',
  'blade', 'brewer', 'burn', 'danger', 'explorer', 'flow',
  'friend', 'guster', 'heart', 'heartbreak', 'howl', 'miner',
  'mourner', 'plenty', 'prize', 'scrape', 'sheaf', 'shelter',
  'skull', 'snort'].map((n) => n + '_pottery_sherd');
export const DECORATED_POT_SHATTER_TOOLS = ['pickaxe', 'axe',
  'shovel', 'hoe', 'sword', 'mace', 'trident'];
export const DECORATED_POT_PROJECTILES = ['arrow',
  'tipped_arrow', 'spectral_arrow', 'trident',
  'firework_rocket', 'snowball', 'egg', 'fireball',
  'small_fireball', 'dragon_fireball', 'wither_skull',
  'wind_charge'];
export function isPotterySherd(id) {
  return POTTERY_SHERDS.includes(String(id ?? '').toLowerCase());
}
const potFace = (f) => {
  const id = String(f?.id ?? f ?? 'brick').toLowerCase();
  return id === 'brick' || isPotterySherd(id) ? id : 'brick';
};
export function createDecoratedPot(opts = {}) {
  const faces = Array.from({ length: 4 },
    (_, i) => potFace((opts.faces ?? [])[i]));
  const stored = opts.stored?.id
    ? { id: String(opts.stored.id),
        count: Math.max(1, opts.stored.count | 0) } : null;
  return { id: DECORATED_POT_ID, faces, stored,
    cracked: !!opts.cracked,
    waterlogged: !!opts.waterlogged,
    broken: false, uses: 0, wobbles: 0 };
}
const potView = (state, defs) => ({
  id: state?.broken ? null : DECORATED_POT_ID,
  faces: [...(state?.faces ?? [])],
  stored: state?.stored ? { ...state.stored } : null,
  signal: decoratedPotSignal(state, defs),
  cracked: !!state?.cracked,
  waterlogged: !!state?.waterlogged,
  broken: !!state?.broken, uses: state?.uses ?? 0,
  wobbles: state?.wobbles ?? 0 });
export function decoratedPotSignal(state, defs) {
  if (!state || state.broken || !state.stored?.count) return 0;
  const cap = maxStack(state.stored.id, defs);
  const fill = Math.min(1, state.stored.count / cap);
  return Math.min(15, 1 + Math.floor(14 * fill));
}
// Right-click: no item just wobbles; an item inserts as much
// of the stack as fits, the rest stays in hand. A different
// item type or a full pot refuses and consumes nothing.
export function decoratedPotUse(state, item = null, opts = {}) {
  if (!state || state.broken) return { ok: false,
    reason: 'no-pot', gui: null, consumed: 0, wobble: false,
    vibration: 0, ...potView(state, opts.defs) };
  state.uses = (state.uses ?? 0) + 1;
  state.wobbles = (state.wobbles ?? 0) + 1;
  const base = { gui: null, wobble: true,
    vibration: DECORATED_POT_VIBRATION };
  const id = item?.id ?? item;
  if (!id) return { ok: true, reason: 'wobble', consumed: 0,
    ...base, ...potView(state, opts.defs) };
  const count = Math.max(1, (item?.count ?? 1) | 0);
  if (state.stored && state.stored.id !== String(id))
    return { ok: false, reason: 'different-item', consumed: 0,
      remaining: count, ...base, ...potView(state, opts.defs) };
  const cap = maxStack(String(id), opts.defs);
  const room = cap - (state.stored?.count ?? 0);
  if (room <= 0) return { ok: false, reason: 'full',
    consumed: 0, remaining: count, ...base,
    ...potView(state, opts.defs) };
  const consumed = Math.min(room, count);
  state.stored = { id: String(id),
    count: (state.stored?.count ?? 0) + consumed };
  return { ok: true, reason: 'inserted', consumed,
    remaining: count - consumed, ...base,
    ...potView(state, opts.defs) };
}
// Hopper below (or minecart with hopper): pull items out.
export function decoratedPotExtract(state, count = 1) {
  if (!state || state.broken || !state.stored?.count)
    return { ok: false, reason: 'empty', taken: null,
      ...potView(state) };
  const n = Math.min(state.stored.count,
    Math.max(1, count | 0));
  const taken = { id: state.stored.id, count: n };
  state.stored.count -= n;
  if (state.stored.count <= 0) state.stored = null;
  return { ok: true, reason: 'extracted', taken,
    ...potView(state) };
}
export function decoratedPotBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    shattered: false, ...potView(state) };
  const tool = String(opts.tool ?? 'hand').toLowerCase();
  const toolKind = DECORATED_POT_SHATTER_TOOLS
    .find((t) => tool === t || tool.endsWith('_' + t));
  const projectile = String(opts.projectile ?? '')
    .toLowerCase();
  const shattered = !!state.cracked
    || DECORATED_POT_PROJECTILES.includes(projectile)
    || !!opts.elytraFirework
    || (!!toolKind && !opts.silkTouch
      && !opts.piston && !opts.explosion);
  const drops = [];
  if (state.stored?.count) drops.push({ ...state.stored });
  if (shattered) {
    const parts = [];
    for (const face of state.faces) {
      const hit = parts.find((d) => d.id === face);
      if (hit) hit.count += 1;
      else parts.push({ id: face, count: 1 });
    }
    drops.push(...parts);
  } else drops.push({ id: DECORATED_POT_ID, count: 1,
    faces: [...state.faces] });
  state.broken = true; state.stored = null;
  return { drops, shattered, instant: true,
    toolDurabilityLoss: 0, ...potView(state) };
}

// Chiseled bookshelf use (wiki Chiseled Bookshelf page,
// Java model): crafted from any planks in the top and
// bottom rows around any wooden slabs in the middle row
// (6 planks, 3 slabs). Hardness and blast resistance 1.5,
// an axe mines it fastest, any tool or hand breaks it,
// stacks to 64, fuel for 1.5 items (300 ticks), catches
// fire from lava in Java, pistons cannot move it, and it
// gives no enchanting table power. It holds 6 books, one
// per slot, top row slots 1 to 3 and bottom row 4 to 6,
// left to right facing the front: book, book and quill
// (writable_book), written, enchanted and knowledge books
// only. There is no GUI: using an empty slot with a book
// inserts one, using an occupied slot takes that book
// out. A comparator reads the last slot interacted with,
// 1 to 6, or 0 before any interaction, never the fill
// count; an observer detects each add and remove.
// Hoppers and droppers insert into the first empty slot,
// hoppers take from the first slot whose book fits; a
// hopper that is not full but cannot fit any book still
// counts as interacting with the last non-empty slot.
// Broken, every book drops; the shelf itself drops only
// with Silk Touch.
export const CHISELED_BOOKSHELF_ID = 'chiseled_bookshelf';
export const CHISELED_BOOKSHELF_HARDNESS = 1.5;
export const CHISELED_BOOKSHELF_BLAST_RESISTANCE = 1.5;
export const CHISELED_BOOKSHELF_SLOTS = 6;
export const CHISELED_BOOKSHELF_FUEL_ITEMS = 1.5;
export const CHISELED_BOOKSHELF_FUEL_TICKS = 300;
export const CHISELED_BOOKSHELF_ENCHANTING_POWER = 0;
export const CHISELED_BOOKSHELF_PISTON_MOVABLE = false;
export const BOOKSHELF_BOOKS = ['book', 'writable_book',
  'written_book', 'enchanted_book', 'knowledge_book'];
export function isBookshelfBook(id) {
  return BOOKSHELF_BOOKS
    .includes(String(id ?? '').toLowerCase());
}
const shelfBook = (b) => {
  const id = String(b?.id ?? b ?? '').toLowerCase();
  if (!isBookshelfBook(id)) return null;
  return { ...(typeof b === 'object' ? b : {}),
    id, count: 1 };
};
export function createChiseledBookshelf(opts = {}) {
  const books = Array.from(
    { length: CHISELED_BOOKSHELF_SLOTS },
    (_, i) => shelfBook((opts.books ?? [])[i]));
  const last = opts.lastInteractedSlot | 0;
  return { id: CHISELED_BOOKSHELF_ID, books,
    lastInteractedSlot: last >= 1 && last <= 6 ? last : 0,
    broken: false, uses: 0 };
}
const shelfView = (state) => ({
  id: state?.broken ? null : CHISELED_BOOKSHELF_ID,
  books: (state?.books ?? []).map(
    (b) => b ? { ...b } : null),
  lastInteractedSlot: state?.lastInteractedSlot ?? 0,
  signal: chiseledBookshelfSignal(state),
  broken: !!state?.broken, uses: state?.uses ?? 0 });
export function chiseledBookshelfSignal(state) {
  if (!state || state.broken) return 0;
  const last = state.lastInteractedSlot | 0;
  return last >= 1 && last <= 6 ? last : 0;
}
// Right-click one slot (1 to 6): occupied takes the book
// out whatever is in hand, empty takes one held book in.
// Anything else refuses and leaves the signal untouched.
export function chiseledBookshelfUse(state, slot,
    item = null) {
  const base = { gui: null, consumed: 0, taken: null,
    observerUpdate: false };
  if (!state || state.broken) return { ok: false,
    reason: 'no-bookshelf', ...base, ...shelfView(state) };
  const n = slot | 0;
  if (n < 1 || n > CHISELED_BOOKSHELF_SLOTS)
    return { ok: false, reason: 'bad-slot', slot: n,
      ...base, ...shelfView(state) };
  const held = shelfBook(item);
  if (!state.books[n - 1] && !held) return { ok: false,
    reason: item ? 'not-a-book' : 'empty-slot', slot: n,
    ...base, ...shelfView(state) };
  state.uses = (state.uses ?? 0) + 1;
  state.lastInteractedSlot = n;
  if (state.books[n - 1]) {
    const taken = state.books[n - 1];
    state.books[n - 1] = null;
    return { ok: true, reason: 'removed', slot: n,
      ...base, taken: { ...taken }, observerUpdate: true,
      ...shelfView(state) };
  }
  state.books[n - 1] = held;
  return { ok: true, reason: 'inserted', slot: n,
    ...base, consumed: 1, observerUpdate: true,
    ...shelfView(state) };
}
// Hopper or dropper insert: first empty slot wins.
export function chiseledBookshelfInsert(state, item) {
  const base = { gui: null, consumed: 0, taken: null,
    observerUpdate: false };
  if (!state || state.broken) return { ok: false,
    reason: 'no-bookshelf', ...base, ...shelfView(state) };
  const held = shelfBook(item);
  if (!held) return { ok: false, reason: 'not-a-book',
    ...base, ...shelfView(state) };
  const i = state.books.findIndex((b) => !b);
  if (i < 0) return { ok: false, reason: 'full',
    ...base, ...shelfView(state) };
  return chiseledBookshelfUse(state, i + 1, held);
}
// Hopper extract: first book that fits (opts.fits(book,
// slot), default everything fits). A hopper that is not
// full (opts.hopperFull false) but fits no book still
// interacts with the last non-empty slot, moving the
// comparator signal there without taking anything.
export function chiseledBookshelfExtract(state, opts = {}) {
  const base = { gui: null, consumed: 0, taken: null,
    observerUpdate: false };
  if (!state || state.broken) return { ok: false,
    reason: 'no-bookshelf', ...base, ...shelfView(state) };
  const fits = opts.fits ?? (() => true);
  const i = state.books.findIndex(
    (b, j) => b && fits({ ...b }, j + 1));
  if (i >= 0) return chiseledBookshelfUse(state, i + 1);
  const last = state.books
    .map((b, j) => b ? j + 1 : 0)
    .filter(Boolean).pop() ?? 0;
  if (!last) return { ok: false, reason: 'empty',
    ...base, ...shelfView(state) };
  if (opts.hopperFull) return { ok: false,
    reason: 'hopper-full', interaction: false,
    ...base, ...shelfView(state) };
  state.lastInteractedSlot = last;
  return { ok: false, reason: 'no-room', slot: last,
    interaction: true, ...base, ...shelfView(state) };
}
export function chiseledBookshelfBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    fastestTool: 'axe', ...shelfView(state) };
  const drops = state.books.filter(Boolean)
    .map((b) => ({ ...b }));
  if (opts.silkTouch)
    drops.push({ id: CHISELED_BOOKSHELF_ID, count: 1 });
  state.broken = true;
  state.books = state.books.map(() => null);
  return { drops, fastestTool: 'axe',
    silkTouch: !!opts.silkTouch, ...shelfView(state) };
}


// Flower pot use (wiki Flower Pot page, Java model):
// crafted from 3 bricks in a V, hardness and blast
// resistance 0, mined instantly with any tool or hand,
// stacks to 64, transparent, not waterloggable in Java,
// not flammable, 3/8 of a block high and steppable, and
// in Java it can be placed on any block or over air. It
// holds one small plant: one-block flowers, saplings,
// ferns, dead bush, cactus, bamboo, azaleas, mangrove
// propagule, crimson and warped roots and fungi,
// mushrooms, eyeblossoms and golden dandelion (39 ids in
// POTTABLE_PLANTS); tall flowers and other items refuse.
// Using an empty pot with a plant inserts one. Using a
// filled pot takes the plant back into the inventory,
// unless the held item is itself pottable, in which case
// nothing happens. A potted plant never grows, a potted
// cactus or wither rose deals no damage, potted warped
// fungus repels hoglins, and potted eyeblossoms close by
// day and open by night only on a random tick and never
// communicate with other eyeblossoms. Broken by hand or
// tool, pushed by a piston or washed by flowing water it
// drops itself and the plant separately; lava flowing
// into its space destroys it with no drops. It breaks
// falling blocks like a torch.
export const FLOWER_POT_ID = 'flower_pot';
export const FLOWER_POT_HARDNESS = 0;
export const FLOWER_POT_BLAST_RESISTANCE = 0;
export const FLOWER_POT_HEIGHT = 3 / 8;
export const FLOWER_POT_WATERLOGGABLE = false;
export const POTTABLE_PLANTS = [
  'dandelion', 'poppy', 'blue_orchid', 'allium',
  'azure_bluet', 'red_tulip', 'orange_tulip',
  'white_tulip', 'pink_tulip', 'oxeye_daisy',
  'cornflower', 'lily_of_the_valley', 'wither_rose',
  'torchflower', 'golden_dandelion',
  'oak_sapling', 'spruce_sapling', 'birch_sapling',
  'jungle_sapling', 'acacia_sapling', 'dark_oak_sapling',
  'cherry_sapling', 'pale_oak_sapling', 'poplar_sapling',
  'red_mushroom', 'brown_mushroom', 'fern', 'dead_bush',
  'cactus', 'bamboo', 'azalea', 'flowering_azalea',
  'crimson_fungus', 'warped_fungus', 'crimson_roots',
  'warped_roots', 'mangrove_propagule',
  'open_eyeblossom', 'closed_eyeblossom'];
export function isPottablePlant(id) {
  return POTTABLE_PLANTS
    .includes(String(id ?? '').toLowerCase());
}
const potPlant = (b) => {
  const id = String(b?.id ?? b ?? '').toLowerCase();
  return isPottablePlant(id) ? id : null;
};
export function createFlowerPot(opts = {}) {
  return { id: FLOWER_POT_ID,
    plant: potPlant(opts.plant), broken: false, uses: 0 };
}
export function flowerPotBlockId(state) {
  if (!state || state.broken) return null;
  if (!state.plant) return FLOWER_POT_ID;
  const suffix = state.plant === 'azalea' ? 'azalea_bush'
    : state.plant === 'flowering_azalea'
      ? 'flowering_azalea_bush' : state.plant;
  return 'potted_' + suffix;
}
const flowerPotView = (state) => ({
  id: state?.broken ? null : FLOWER_POT_ID,
  blockId: flowerPotBlockId(state),
  plant: state?.plant ?? null,
  grows: false,
  damage: 0,
  repelsHoglins: !state?.broken
    && state?.plant === 'warped_fungus',
  broken: !!state?.broken, uses: state?.uses ?? 0 });
// Right-click: empty plus plant inserts one, filled
// takes the plant back unless a pottable plant is held.
export function flowerPotUse(state, item = null) {
  const base = { gui: null, consumed: 0, taken: null };
  if (!state || state.broken) return { ok: false,
    reason: 'no-pot', ...base, ...flowerPotView(state) };
  const held = potPlant(item);
  if (!state.plant) {
    if (!held) return { ok: false,
      reason: item ? 'not-pottable' : 'empty-pot',
      ...base, ...flowerPotView(state) };
    state.plant = held;
    state.uses = (state.uses ?? 0) + 1;
    return { ok: true, reason: 'planted', ...base,
      consumed: 1, ...flowerPotView(state) };
  }
  if (held) return { ok: false, reason: 'occupied',
    ...base, ...flowerPotView(state) };
  const taken = { id: state.plant, count: 1 };
  state.plant = null;
  state.uses = (state.uses ?? 0) + 1;
  return { ok: true, reason: 'removed', ...base, taken,
    toInventory: true, ...flowerPotView(state) };
}
// Random tick: only potted eyeblossoms react, closing by
// day and opening by night; nothing grows in a pot.
export function flowerPotTick(state, opts = {}) {
  if (!state || state.broken || !opts.randomTick)
    return { changed: false, ...flowerPotView(state) };
  const want = opts.daytime ? 'closed_eyeblossom'
    : 'open_eyeblossom';
  const isEye = state.plant === 'open_eyeblossom'
    || state.plant === 'closed_eyeblossom';
  if (!isEye || state.plant === want)
    return { changed: false, ...flowerPotView(state) };
  state.plant = want;
  return { changed: true, communicates: false,
    ...flowerPotView(state) };
}
// Break, piston push and flowing water drop pot and
// plant separately; flowing lava destroys both. A
// falling block landing on it breaks into a drop and
// the pot stays.
export function flowerPotBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...flowerPotView(state) };
  if (opts.fallingBlock) return { drops:
    [{ id: String(opts.fallingBlock).toLowerCase(),
      count: 1 }], fallingBlockBroke: true,
    ...flowerPotView(state) };
  const destroyed = !!opts.lava;
  const drops = destroyed ? []
    : [{ id: FLOWER_POT_ID, count: 1 },
      ...(state.plant
        ? [{ id: state.plant, count: 1 }] : [])];
  state.broken = true;
  state.plant = null;
  return { drops, destroyed,
    cause: opts.lava ? 'lava' : opts.piston ? 'piston'
      : opts.water ? 'water' : 'break',
    instantMine: true, ...flowerPotView(state) };
}


// Cake use (wiki Cake page, Java model): crafted from
// 3 milk buckets, 2 sugar, 1 egg and 3 wheat, hardness
// and blast resistance 0.5, any tool or hand, Java stack
// 1, 7/8 wide and 1/2 high, placed on a solid block.
// Seven slices, each use eats one from the west with no
// animation (one per tick), restoring 2 hunger and 0.4
// saturation, 14 and 2.8 for the whole cake; a full
// hunger bar refuses unless creative. A comparator reads
// 14 whole, minus 2 per slice. Once placed it cannot be
// recollected, even with Silk Touch: breaking, a piston
// or losing support drops nothing. A candle of any of
// the 17 kinds on an uneaten cake makes a candle cake;
// flint and steel, a fire charge or a flaming projectile
// lights it (light 3), using the lit candle itself, not
// the cake, puts it out. Eating a slice drops the candle
// and candle cakes always drop their candle when broken.
// It destroys falling blocks like a torch.
export const CAKE_ID = 'cake';
export const CAKE_HARDNESS = 0.5;
export const CAKE_BLAST_RESISTANCE = 0.5;
export const CAKE_SLICES = 7;
export const CAKE_HUNGER_PER_SLICE = 2;
export const CAKE_SATURATION_PER_SLICE = 0.4;
export const CAKE_STACK = 1;
export const CAKE_HEIGHT = 1 / 2;
export const CAKE_LIT_LIGHT = 3;
export const CANDLES = ['candle', 'white_candle',
  'orange_candle', 'magenta_candle', 'light_blue_candle',
  'yellow_candle', 'lime_candle', 'pink_candle',
  'gray_candle', 'light_gray_candle', 'cyan_candle',
  'purple_candle', 'blue_candle', 'brown_candle',
  'green_candle', 'red_candle', 'black_candle'];
export function isCandle(id) {
  return CANDLES.includes(String(id?.id ?? id ?? '')
    .toLowerCase());
}
const cakeCandle = (b) => {
  const id = String(b?.id ?? b ?? '').toLowerCase();
  return isCandle(id) ? id : null;
};
export function createCake(opts = {}) {
  const bites = Math.max(0, Math.min(CAKE_SLICES - 1,
    Math.floor(opts.bites ?? 0) || 0));
  const candle = bites === 0 ? cakeCandle(opts.candle)
    : null;
  return { id: CAKE_ID, bites, candle,
    lit: !!candle && !!opts.lit, broken: false, uses: 0 };
}
export function cakeBlockId(state) {
  if (!state || state.broken) return null;
  if (!state.candle) return CAKE_ID;
  return state.candle === 'candle' ? 'candle_cake'
    : state.candle.replace(/_candle$/, '_candle_cake');
}
export function cakeSignal(state) {
  if (!state || state.broken) return 0;
  return (CAKE_SLICES - state.bites) * 2;
}
const cakeView = (state) => ({
  id: state?.broken ? null : CAKE_ID,
  blockId: cakeBlockId(state),
  bites: state?.bites ?? 0,
  slicesLeft: state?.broken ? 0
    : CAKE_SLICES - (state?.bites ?? 0),
  width: state?.broken ? 0
    : (CAKE_SLICES - (state?.bites ?? 0)) / 8,
  candle: state?.candle ?? null, lit: !!state?.lit,
  light: state?.lit ? CAKE_LIT_LIGHT : 0,
  signal: cakeSignal(state),
  broken: !!state?.broken, uses: state?.uses ?? 0 });
// Right-click: candle on uneaten adds it, flint and
// steel or fire charge lights it, use on the lit candle
// extinguishes, otherwise eat one slice if hungry.
export function cakeUse(state, item = null, opts = {}) {
  const base = { gui: null, consumed: 0, drops: [] };
  if (!state || state.broken) return { ok: false,
    reason: 'no-cake', ...base, ...cakeView(state) };
  const held = String(item?.id ?? item ?? '').toLowerCase();
  if (isCandle(held)) {
    if (state.candle) return { ok: false,
      reason: 'already-candle', ...base,
      ...cakeView(state) };
    if (state.bites > 0) return { ok: false,
      reason: 'candle-needs-uneaten', ...base,
      ...cakeView(state) };
    state.candle = held; state.lit = false;
    state.uses = (state.uses ?? 0) + 1;
    return { ok: true, reason: 'candle-added', ...base,
      consumed: 1, ...cakeView(state) };
  }
  if (held === 'flint_and_steel' || held === 'fire_charge'
      || opts.flamingProjectile) {
    if (!state.candle) return { ok: false,
      reason: 'no-candle', ...base, ...cakeView(state) };
    if (state.lit) return { ok: false,
      reason: 'already-lit', ...base, ...cakeView(state) };
    state.lit = true;
    state.uses = (state.uses ?? 0) + 1;
    return { ok: true, reason: 'lit', ...base,
      ...cakeView(state) };
  }
  if (opts.target === 'candle') {
    if (!state.candle || !state.lit) return { ok: false,
      reason: 'not-lit', ...base, ...cakeView(state) };
    state.lit = false;
    state.uses = (state.uses ?? 0) + 1;
    return { ok: true, reason: 'extinguished', ...base,
      ...cakeView(state) };
  }
  const hunger = opts.hunger ?? 19;
  if (hunger >= 20 && !opts.creative) return { ok: false,
    reason: 'full-hunger', hungerRestored: 0,
    saturationRestored: 0, ...base, ...cakeView(state) };
  const drops = state.candle
    ? [{ id: state.candle, count: 1 }] : [];
  state.candle = null; state.lit = false;
  state.bites += 1;
  state.uses = (state.uses ?? 0) + 1;
  const newHunger = Math.min(20,
    hunger + CAKE_HUNGER_PER_SLICE);
  const saturation = Math.min(newHunger,
    (opts.saturation ?? 0) + CAKE_SATURATION_PER_SLICE);
  if (state.bites >= CAKE_SLICES) state.broken = true;
  return { ok: true, reason: 'slice-eaten',
    hunger: newHunger, saturation,
    hungerRestored: CAKE_HUNGER_PER_SLICE,
    saturationRestored: CAKE_SATURATION_PER_SLICE,
    animationTicks: 0, ...base, drops,
    ...cakeView(state) };
}
// Break, piston and support loss drop only the candle,
// never the cake, Silk Touch included. A falling block
// landing on it breaks into a drop and the cake stays.
export function cakeBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...cakeView(state) };
  if (opts.fallingBlock) return { drops:
    [{ id: String(opts.fallingBlock).toLowerCase(),
      count: 1 }], fallingBlockBroke: true,
    ...cakeView(state) };
  const drops = state.candle
    ? [{ id: state.candle, count: 1 }] : [];
  state.broken = true; state.candle = null;
  state.lit = false;
  return { drops, recollected: false,
    cause: opts.piston ? 'piston'
      : opts.supportLost ? 'support-lost' : 'break',
    ...cakeView(state) };
}

// Daylight detector use (wiki Daylight Detector page, Java
// model): crafted from 3 glass over 3 nether quartz over 3
// any wooden slabs, hardness and blast resistance 0.2,
// mined by hand or any tool, axe quickest, stacks to 64,
// transparent, not waterloggable or flammable in Java,
// catches fire from lava, 3/8 block high, pistons cannot
// move it, water and lava flow around it, furnace fuel
// for 1.5 items. Using it toggles inverted mode and
// manually updates the output; otherwise output updates
// every 20 game ticks (1 second). Active it emits weak
// power in all six directions. Non-inverted power follows
// the wiki table at sky light 15 for clear, rain or snow
// and thunder (clear peaks 15 at noon, rain 12, thunder
// 10, all 0 from 13670 to 22330); shade subtracts the
// missing sky light. Block light never activates it.
// Non-inverted never signals in the Nether or the End.
// Inverted is not a plain inversion: power is 15 minus
// the internal sky light level, so clear midnight exposed
// (internal 4) gives 11, fully covered gives 15 always,
// shade raises it; in Java inverted always gives 15 in
// the Nether. Breaking either mode drops a regular
// daylight detector, never the inverted form.
export const DAYLIGHT_DETECTOR_ID = 'daylight_detector';
export const DAYLIGHT_DETECTOR_INVERTED_ID =
  'daylight_detector_inverted';
export const DAYLIGHT_DETECTOR_HARDNESS = 0.2;
export const DAYLIGHT_DETECTOR_BLAST_RESISTANCE = 0.2;
export const DAYLIGHT_DETECTOR_HEIGHT = 3 / 8;
export const DAYLIGHT_DETECTOR_STACK = 64;
export const DAYLIGHT_DETECTOR_FUEL_ITEMS = 1.5;
export const DAYLIGHT_DETECTOR_UPDATE_TICKS = 20;
// [start tick, power] breakpoints, sky light 15, wiki table.
export const DAYLIGHT_POWER_TABLE = {
  clear: [[0,7],[167,8],[536,9],[934,10],[1372,11],
    [1866,12],[2445,13],[3176,14],[4295,15],[7706,14],
    [8826,13],[9557,12],[10136,11],[10629,10],[11067,9],
    [11465,8],[11835,7],[12041,6],[12233,5],[12471,4],
    [12705,3],[12931,2],[13219,1],[13670,0],[22331,1],
    [22782,2],[23070,3],[23297,4],[23530,5],[23768,6],
    [23961,7]],
  rain: [[0,6],[395,7],[883,8],[1430,9],[2070,10],
    [2876,11],[4109,12],[7892,11],[9125,10],[9931,9],
    [10571,8],[11119,7],[11607,6],[12010,5],[12256,4],
    [12497,3],[12769,2],[13203,1],[13670,0],[22331,1],
    [22799,2],[23232,3],[23505,4],[23746,5],[23992,6]],
  thunder: [[0,4],[60,5],[442,6],[1040,7],[1736,8],
    [2609,9],[3943,10],[8059,9],[9392,8],[10266,7],
    [10962,6],[11560,5],[11941,4],[12300,3],[12648,2],
    [13058,1],[13670,0],[22331,1],[22944,2],[23353,3],
    [23701,4]],
};
const ddClamp15 = (n, dflt) => Math.max(0, Math.min(15,
  Math.floor(n ?? dflt) || 0));
export function daylightDetectorPowerFor(timeOfDay = 6000,
    opts = {}) {
  const dim = String(opts.dimension ?? 'overworld')
    .toLowerCase();
  const sky = ddClamp15(opts.internalSkyLight ??
    opts.skyLight, 15);
  if (opts.inverted) {
    if (dim === 'nether' || dim === 'the_nether') return 15;
    return 15 - sky;
  }
  if (dim !== 'overworld') return 0;
  const w = String(opts.weather ?? 'clear').toLowerCase();
  const table = DAYLIGHT_POWER_TABLE[
    w === 'thunder' ? 'thunder'
    : (w === 'rain' || w === 'snow') ? 'rain' : 'clear'];
  const t = ((Math.floor(timeOfDay) || 0) % 24000 + 24000)
    % 24000;
  let power = table[0][1];
  for (const [start, p] of table) if (t >= start) power = p;
  return Math.max(0, power - (15 - sky));
}
export function createDaylightDetector(opts = {}) {
  return { id: DAYLIGHT_DETECTOR_ID,
    inverted: !!opts.inverted,
    power: ddClamp15(opts.power, 0),
    broken: false, uses: 0, updates: 0 };
}
export function daylightDetectorBlockId(state) {
  if (!state || state.broken) return null;
  return state.inverted ? DAYLIGHT_DETECTOR_INVERTED_ID
    : DAYLIGHT_DETECTOR_ID;
}
export function daylightDetectorSignal(state) {
  return !state || state.broken ? 0 : state.power;
}
const daylightDetectorView = (state) => ({
  id: state?.broken ? null : DAYLIGHT_DETECTOR_ID,
  blockId: daylightDetectorBlockId(state),
  inverted: !!state?.inverted,
  power: daylightDetectorSignal(state),
  signal: daylightDetectorSignal(state),
  weakPowerDirections: state && !state.broken
    && state.power > 0 ? 6 : 0,
  broken: !!state?.broken, uses: state?.uses ?? 0,
  updates: state?.updates ?? 0 });
function daylightDetectorRefresh(state, env = {}) {
  const before = state.power;
  state.power = daylightDetectorPowerFor(
    env.timeOfDay ?? 6000,
    { ...env, inverted: state.inverted });
  state.updates = (state.updates ?? 0) + 1;
  return { updated: true, changed: state.power !== before,
    ...daylightDetectorView(state) };
}
// Scheduled update: only when gametime is divisible by 20.
export function tickDaylightDetector(state, env = {}) {
  if (!state || state.broken) return { ok: false,
    reason: 'no-detector', updated: false, changed: false,
    ...daylightDetectorView(state) };
  const gt = env.gametime ?? env.gameTime;
  if (gt != null && ((Math.floor(gt) % 20) + 20) % 20 !== 0)
    return { ok: true, updated: false, changed: false,
      ...daylightDetectorView(state) };
  return { ok: true, ...daylightDetectorRefresh(state, env) };
}
// Right-click toggles inverted and manually updates at once.
export function daylightDetectorUse(state, env = {}) {
  if (!state || state.broken) return { ok: false,
    reason: 'no-detector', consumed: 0, updated: false,
    changed: false, ...daylightDetectorView(state) };
  state.inverted = !state.inverted;
  state.uses = (state.uses ?? 0) + 1;
  return { ok: true, reason: state.inverted
      ? 'inverted' : 'regular', consumed: 0,
    ...daylightDetectorRefresh(state, env) };
}
// Break drops a regular detector even when inverted.
// Pistons cannot move it; fluids flow around, no effect.
export function daylightDetectorBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...daylightDetectorView(state) };
  if (opts.piston) return { drops: [], moved: false,
    cause: 'piston-immovable',
    ...daylightDetectorView(state) };
  if (opts.water || opts.lava) return { drops: [],
    moved: false, cause: 'fluid-flows-around',
    ...daylightDetectorView(state) };
  state.broken = true; state.power = 0;
  return { drops: [{ id: DAYLIGHT_DETECTOR_ID, count: 1 }],
    cause: 'break', ...daylightDetectorView(state) };
}

// Lodestone use (wiki Lodestone page, Java 1.21 model):
// crafted from 8 chiseled stone bricks around 1 netherite
// ingot (iron ingot only from 1.21.5, not this model),
// hardness and blast resistance 3.5, a pickaxe is required
// to mine it and then it drops itself, mined without a
// pickaxe it is slower and drops nothing, stacks to 64,
// pistons cannot push it or pull it with sticky pistons.
// Using a regular compass on it turns that one compass
// into a lodestone compass with an enchantment glint,
// pointing at this lodestone instead of world spawn, in
// the Overworld, the Nether and the End alike; using an
// already linked lodestone compass on another lodestone
// relinks it. A recovery compass and every other item
// refuse and nothing is consumed. Any number of compasses
// can link to one lodestone. The needle is horizontal
// only. If the lodestone is broken, or the compass is in
// a different dimension than its lodestone, the needle
// spins randomly instead of pointing. No comparator
// output: a comparator reads 0.
export const LODESTONE_ID = 'lodestone';
export const LODESTONE_HARDNESS = 3.5;
export const LODESTONE_BLAST_RESISTANCE = 3.5;
export const LODESTONE_STACK = 64;
export const LODESTONE_DIMENSIONS = ['overworld', 'nether',
  'the_end'];
const lodestoneDim = (d) => {
  const s = String(d ?? 'overworld').toLowerCase();
  if (s === 'the_nether') return 'nether';
  if (s === 'end') return 'the_end';
  return LODESTONE_DIMENSIONS.includes(s) ? s : 'overworld';
};
const lodestonePos = (o = {}) => ({
  x: Math.floor(o.x ?? 0) || 0,
  y: Math.floor(o.y ?? 64) || 0,
  z: Math.floor(o.z ?? 0) || 0,
  dimension: lodestoneDim(o.dimension) });
export function createLodestone(opts = {}) {
  return { id: LODESTONE_ID, ...lodestonePos(opts),
    broken: false, uses: 0, linked: 0 };
}
export function lodestoneSignal(state) { return 0; }
const lodestoneView = (state) => ({
  id: state?.broken ? null : LODESTONE_ID,
  x: state?.x ?? null, y: state?.y ?? null,
  z: state?.z ?? null,
  dimension: state?.dimension ?? null,
  signal: lodestoneSignal(state),
  broken: !!state?.broken, uses: state?.uses ?? 0,
  linked: state?.linked ?? 0 });
// Right-click with a compass: one compass links, rest stays.
export function lodestoneUse(state, item = null) {
  const fail = (reason) => ({ ok: false, reason,
    consumed: { item: 0 }, output: null,
    ...lodestoneView(state) });
  if (!state || state.broken) return fail('no-lodestone');
  const id = String(item?.id ?? item ?? '').toLowerCase();
  if (!id) return fail('no-compass');
  if ((item?.count ?? 1) < 1) return fail('empty-slot');
  if (id === 'recovery_compass')
    return fail('recovery-compass');
  if (id !== 'compass' && id !== 'lodestone_compass')
    return fail('not-compass');
  state.uses = (state.uses ?? 0) + 1;
  state.linked = (state.linked ?? 0) + 1;
  const output = { id: 'lodestone_compass', count: 1,
    glint: true, lodestone: lodestonePos(state) };
  return { ok: true,
    reason: id === 'compass' ? 'linked' : 'relinked',
    consumed: { item: 1 },
    remaining: Math.max(0, (item?.count ?? 1) - 1),
    output, ...lodestoneView(state) };
}
// Where a lodestone compass needle goes for a holder.
// opts: holder pos plus dimension, and lodestone state or
// exists flag; a broken or absent lodestone spins.
export function lodestoneCompassPoint(compass, opts = {}) {
  const target = compass?.lodestone
    ?? compass?.output?.lodestone ?? null;
  if (!target) return { pointing: false, spinning: false,
    reason: 'not-linked', target: null, angle: null };
  const dim = lodestoneDim(opts.dimension);
  if (dim !== lodestoneDim(target.dimension))
    return { pointing: false, spinning: true,
      reason: 'different-dimension',
      target: lodestonePos(target), angle: null };
  const exists = opts.state ? !opts.state.broken
    : opts.exists !== false;
  if (!exists) return { pointing: false, spinning: true,
    reason: 'lodestone-broken',
    target: lodestonePos(target), angle: null };
  const dx = target.x - (opts.x ?? 0);
  const dz = target.z - (opts.z ?? 0);
  return { pointing: true, spinning: false,
    reason: 'pointing', target: lodestonePos(target),
    distance: Math.hypot(dx, dz),
    angle: Math.atan2(dz, dx) };
}
// Break: pickaxe drops it, anything else drops nothing,
// piston cannot move it at all.
export function lodestoneBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...lodestoneView(state) };
  if (opts.piston) return { drops: [], moved: false,
    cause: 'piston-immovable', ...lodestoneView(state) };
  const tool = String(opts.tool ?? '').toLowerCase();
  const pickaxe = tool === 'pickaxe'
    || tool.endsWith('_pickaxe');
  state.broken = true;
  return { drops: pickaxe
      ? [{ id: LODESTONE_ID, count: 1 }] : [],
    cause: pickaxe ? 'break' : 'no-pickaxe',
    ...lodestoneView(state) };
}

// Beacon use (wiki Beacon page, Java model): crafted
// from 5 glass (top row and middle sides), 1 nether star
// in the centre and 3 obsidian along the bottom,
// hardness and blast resistance 3, mined successfully by
// hand or any tool and then drops itself, an explosion
// always drops it too, stacks to 64, transparent, light
// 15, not waterloggable in Java, pistons cannot move it.
// It activates only with an unobstructed view of the sky
// (transparent blocks and bedrock above are allowed, so
// it works under the Nether ceiling) on a pyramid of
// iron, gold, diamond, emerald or netherite blocks, any
// mix: level 1 is one 3x3 layer (9 blocks), then 5x5
// (34), 7x7 (83) and 9x9 (164) underneath. Primary
// powers unlock by level: speed and haste at 1,
// resistance and jump boost at 2, strength at 3. Only a
// full level 4 pyramid adds a secondary power:
// regeneration I, or the primary again, raising it to
// II; regeneration is never a primary and there is no
// regeneration II. Confirming a choice costs exactly 1
// iron ingot, gold ingot, emerald, diamond or netherite
// ingot, any of them buys the same thing, and a refused
// choice consumes nothing. Range is 10 per level plus
// 10 (20, 30, 40, 50) to each side and downward, and up
// to the top of the world. Every 4 seconds (80 ticks)
// players in range get the effects again, lasting 9
// seconds plus 2 per level (11 to 17 seconds), so they
// linger a few seconds after leaving. Only players get
// them. The beam rises to height 2048; stained glass or
// panes above tint it, the first sets the dye colour and
// each next averages its dye colour into the beam. No
// comparator output, a comparator reads 0.
export const BEACON_ID = 'beacon';
export const BEACON_HARDNESS = 3;
export const BEACON_BLAST_RESISTANCE = 3;
export const BEACON_STACK = 64;
export const BEACON_LIGHT = 15;
export const BEACON_BEAM_HEIGHT = 2048;
export const BEACON_REFRESH_TICKS = 80;
export const BEACON_BASE_BLOCKS = ['iron_block',
  'gold_block', 'diamond_block', 'emerald_block',
  'netherite_block'];
export const BEACON_PAYMENTS = ['iron_ingot',
  'gold_ingot', 'emerald', 'diamond', 'netherite_ingot'];
export const BEACON_PRIMARY = { speed: 1, haste: 1,
  resistance: 2, jump_boost: 2, strength: 3 };
export const BEACON_PYRAMID_BLOCKS = [0, 9, 34, 83, 164];
const BEACON_DYE_RGB = { white: [249,255,254],
  orange: [249,128,29], magenta: [199,78,189],
  light_blue: [58,179,218], yellow: [254,216,61],
  lime: [128,199,31], pink: [243,139,170],
  gray: [71,79,82], light_gray: [157,157,151],
  cyan: [22,156,156], purple: [137,50,184],
  blue: [60,68,170], brown: [131,84,50],
  green: [94,124,22], red: [176,46,38],
  black: [29,29,33] };
const beaconLevel = (v) => Math.max(0,
  Math.min(4, Math.floor(v ?? 0) || 0));
// Layers top down, each an array of block ids: a layer
// counts only when complete and every layer above it is.
export function beaconLevelFromLayers(layers = []) {
  let level = 0;
  for (let i = 0; i < 4; i++) {
    const layer = layers[i] ?? [];
    const need = (2 * i + 3) ** 2;
    if (layer.length < need) break;
    if (!layer.slice(0, need).every((id) =>
      BEACON_BASE_BLOCKS.includes(
        String(id).toLowerCase()))) break;
    level = i + 1;
  }
  return level;
}
export function createBeacon(opts = {}) {
  const level = opts.layers
    ? beaconLevelFromLayers(opts.layers)
    : beaconLevel(opts.level);
  return { id: BEACON_ID, level,
    skyClear: opts.skyClear !== false,
    glass: [...(opts.glass ?? [])],
    primary: null, secondary: null,
    broken: false, uses: 0 };
}
export function beaconRange(state) {
  const l = beaconLevel(state?.level ?? state);
  return l ? 10 * l + 10 : 0;
}
export function beaconDurationTicks(state) {
  const l = beaconLevel(state?.level ?? state);
  return l ? (9 + 2 * l) * 20 : 0;
}
export function beaconActive(state) {
  return !!state && !state.broken
    && beaconLevel(state.level) >= 1 && !!state.skyClear;
}
export function beaconSignal(state) { return 0; }
// Stained glass above, lowest first: first sets the dye
// colour, each next averages its colour into the beam.
export function beaconBeamColor(glass = []) {
  let rgb = null;
  for (const g of glass) {
    const name = String(g).toLowerCase()
      .replace(/_stained_glass(_pane)?$/, '');
    const dye = BEACON_DYE_RGB[name];
    if (!dye) continue;
    rgb = rgb ? rgb.map((c, i) =>
      Math.floor((c + dye[i]) / 2)) : [...dye];
  }
  return rgb;
}
const beaconView = (state) => ({
  id: state?.broken ? null : BEACON_ID,
  level: beaconLevel(state?.level),
  active: beaconActive(state),
  range: beaconRange(state),
  durationTicks: beaconDurationTicks(state),
  primary: state?.primary ?? null,
  secondary: state?.secondary ?? null,
  beamColor: state && !state.broken
    ? beaconBeamColor(state.glass ?? []) : null,
  signal: beaconSignal(state),
  broken: !!state?.broken, uses: state?.uses ?? 0 });
// Confirm powers in the GUI: payment of 1, refusals free.
export function beaconUse(state, payment = null,
    opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    consumed: { payment: 0 }, ...beaconView(state) });
  if (!state || state.broken) return fail('no-beacon');
  if (beaconLevel(state.level) < 1)
    return fail('no-pyramid');
  if (!state.skyClear) return fail('sky-blocked');
  const primary = String(opts.primary ?? '')
    .toLowerCase();
  if (primary === 'regeneration')
    return fail('regeneration-not-primary');
  if (!(primary in BEACON_PRIMARY))
    return fail('unknown-primary');
  if (BEACON_PRIMARY[primary] > state.level)
    return fail('primary-locked');
  const secondary = opts.secondary
    ? String(opts.secondary).toLowerCase() : null;
  if (secondary) {
    if (state.level < 4)
      return fail('secondary-needs-level-4');
    if (secondary !== 'regeneration'
        && secondary !== primary)
      return fail('unknown-secondary');
  }
  const payId = String(payment?.id ?? payment ?? '')
    .toLowerCase();
  if (!payId) return fail('no-payment');
  if ((payment?.count ?? 1) < 1)
    return fail('empty-slot');
  if (!BEACON_PAYMENTS.includes(payId))
    return fail('bad-payment');
  state.primary = primary;
  state.secondary = secondary;
  state.uses = (state.uses ?? 0) + 1;
  return { ok: true, reason: 'powers-set',
    consumed: { payment: 1 },
    remaining: Math.max(0, (payment?.count ?? 1) - 1),
    ...beaconView(state) };
}
// Effects for a player at an offset from the beacon:
// range to each side and down, up to the world top.
export function beaconEffects(state, opts = {}) {
  if (!beaconActive(state) || !state.primary)
    return { inRange: false, effects: [],
      range: beaconRange(state),
      durationTicks: beaconDurationTicks(state),
      refreshTicks: BEACON_REFRESH_TICKS };
  const range = beaconRange(state);
  const inRange = Math.abs(opts.dx ?? 0) <= range
    && Math.abs(opts.dz ?? 0) <= range
    && (opts.dy ?? 0) >= -range;
  const effects = inRange ? [{
    id: state.primary,
    amplifier: state.secondary === state.primary
      ? 1 : 0 }] : [];
  if (inRange && state.secondary === 'regeneration')
    effects.push({ id: 'regeneration', amplifier: 0 });
  return { inRange, effects, range,
    durationTicks: beaconDurationTicks(state),
    refreshTicks: BEACON_REFRESH_TICKS };
}
// Break: hand or any tool drops it, explosion always
// drops it, piston cannot move it at all.
export function beaconBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...beaconView(state) };
  if (opts.piston) return { drops: [], moved: false,
    cause: 'piston-immovable', ...beaconView(state) };
  state.broken = true;
  return { drops: [{ id: BEACON_ID, count: 1 }],
    cause: opts.explosion ? 'explosion' : 'break',
    ...beaconView(state) };
}

// Ender chest use (wiki Ender Chest page, Java model):
// crafted from 8 obsidian around 1 eye of ender, hardness
// 22.5, blast resistance 600, a pickaxe is required to
// mine it, stacks to 64, emits light level 7, and pistons
// cannot push or pull it because it is a block entity.
// Mined with a pickaxe it drops 8 obsidian, mined with a
// Silk Touch pickaxe it drops itself, mined without a
// pickaxe it drops nothing. Its 27 slots (3 rows of 9)
// are not stored in the block: every ender chest opens
// the same per-player inventory, shared across all ender
// chests and all dimensions, a different player sees a
// different inventory, and the contents survive the block
// being broken and never spill. Unlike a regular chest
// it opens even with a solid opaque block above it or a
// cat sitting on top. No comparator output: a comparator
// reads 0, and hoppers cannot insert into it or take
// from it. The shared store is caller owned when passed
// in, otherwise one module level store is shared.
export const ENDER_CHEST_ID = 'ender_chest';
export const ENDER_CHEST_HARDNESS = 22.5;
export const ENDER_CHEST_BLAST_RESISTANCE = 600;
export const ENDER_CHEST_STACK = 64;
export const ENDER_CHEST_LIGHT = 7;
export const ENDER_CHEST_SLOTS = 27;
export function createEnderChestStore() {
  return { players: {} };
}
const enderChestDefaultStore = createEnderChestStore();
const enderChestSlots = (store, playerId) => {
  const st = store && store.players
    ? store : enderChestDefaultStore;
  const key = String(playerId ?? 'player');
  if (!Array.isArray(st.players[key]))
    st.players[key] = Array(ENDER_CHEST_SLOTS).fill(null);
  return st.players[key];
};
export function createEnderChest(opts = {}) {
  return { id: ENDER_CHEST_ID,
    dimension: String(opts.dimension ?? 'overworld')
      .toLowerCase(),
    store: opts.store && opts.store.players
      ? opts.store : enderChestDefaultStore,
    broken: false, uses: 0 };
}
export function enderChestSignal(state) { return 0; }
const enderChestView = (state, playerId) => ({
  id: state?.broken ? null : ENDER_CHEST_ID,
  dimension: state?.dimension ?? null,
  playerId: String(playerId ?? 'player'),
  slotCount: ENDER_CHEST_SLOTS,
  slots: state
    ? enderChestSlots(state.store, playerId)
        .map((s) => s ? { ...s } : null)
    : Array(ENDER_CHEST_SLOTS).fill(null),
  light: state?.broken ? 0 : ENDER_CHEST_LIGHT,
  signal: enderChestSignal(state),
  broken: !!state?.broken, uses: state?.uses ?? 0 });
// Right-click: open this player inventory. A solid block
// above or a cat on top never blocks an ender chest.
export function enderChestUse(state, opts = {}) {
  const playerId = typeof opts === 'string'
    ? opts : (opts.playerId ?? 'player');
  if (!state || state.broken) return { ok: false,
    reason: 'no-ender-chest',
    ...enderChestView(state, playerId) };
  state.uses = (state.uses ?? 0) + 1;
  return { ok: true, reason: 'opened',
    opensWithBlockAbove: true,
    opensWithCatOnTop: true,
    ...enderChestView(state, playerId) };
}
// Put a stack into the shared inventory: top up matching
// stacks first, then empty slots, honouring stack limits.
export function enderChestInsert(state, item, opts = {}) {
  const playerId = opts.playerId ?? 'player';
  const fail = (reason) => ({ ok: false, reason,
    inserted: 0,
    remaining: Math.max(0, item?.count ?? 0),
    ...enderChestView(state, playerId) });
  if (!state || state.broken) return fail('no-ender-chest');
  const id = String(item?.id ?? item ?? '').toLowerCase();
  if (!id) return fail('no-item');
  let left = Math.floor(item?.count ?? 1);
  if (!(left > 0)) return fail('empty-slot');
  const cap = maxStack(id, opts.defs);
  const slots = enderChestSlots(state.store, playerId);
  for (const pass of [0, 1]) {
    for (let i = 0; i < slots.length && left > 0; i++) {
      const cur = slots[i];
      if (pass === 0 && (!cur || cur.id !== id)) continue;
      if (pass === 1 && cur) continue;
      const room = cap - (cur?.count ?? 0);
      if (room <= 0) continue;
      const put = Math.min(room, left);
      slots[i] = { id, count: (cur?.count ?? 0) + put };
      left -= put;
    }
  }
  const inserted = Math.floor(item?.count ?? 1) - left;
  return { ok: inserted > 0,
    reason: left === 0 ? 'inserted'
      : inserted > 0 ? 'partial' : 'full',
    inserted, remaining: left,
    ...enderChestView(state, playerId) };
}
// Take from one slot of the shared inventory, whole stack
// by default, or opts.count items.
export function enderChestTake(state, slot, opts = {}) {
  const playerId = opts.playerId ?? 'player';
  const fail = (reason) => ({ ok: false, reason,
    output: null, ...enderChestView(state, playerId) });
  if (!state || state.broken) return fail('no-ender-chest');
  const i = Math.floor(slot);
  if (!(i >= 0 && i < ENDER_CHEST_SLOTS))
    return fail('bad-slot');
  const slots = enderChestSlots(state.store, playerId);
  const cur = slots[i];
  if (!cur) return fail('empty-slot');
  const take = Math.min(cur.count,
    Math.max(1, Math.floor(opts.count ?? cur.count)));
  slots[i] = take >= cur.count ? null
    : { id: cur.id, count: cur.count - take };
  return { ok: true, reason: 'taken',
    output: { id: cur.id, count: take },
    ...enderChestView(state, playerId) };
}
// Break: pickaxe drops 8 obsidian, Silk Touch pickaxe
// drops the chest itself, no pickaxe drops nothing,
// piston cannot move it. Contents stay in the store.
export function enderChestBreak(state, opts = {}) {
  const playerId = opts.playerId ?? 'player';
  if (!state || state.broken) return { drops: [],
    ...enderChestView(state, playerId) };
  if (opts.piston) return { drops: [], moved: false,
    cause: 'piston-immovable',
    ...enderChestView(state, playerId) };
  const tool = String(opts.tool?.id ?? opts.tool ?? '')
    .toLowerCase();
  const pickaxe = tool === 'pickaxe'
    || tool.endsWith('_pickaxe');
  const ench = opts.enchantments
    ?? opts.tool?.enchantments ?? [];
  const silk = pickaxe && (opts.silkTouch === true
    || ench.includes('silk_touch')
    || ench.includes('silkTouch'));
  state.broken = true;
  return { drops: silk
      ? [{ id: ENDER_CHEST_ID, count: 1 }]
      : pickaxe ? [{ id: 'obsidian', count: 8 }] : [],
    cause: silk ? 'silk-touch'
      : pickaxe ? 'break' : 'no-pickaxe',
    contentsKept: true,
    ...enderChestView(state, playerId) };
}

// Shulker box use (wiki Shulker Box page, Java model):
// crafted from 2 shulker shells around 1 chest, hardness
// 2, blast resistance 6, stacks to 1, no light, pistons
// cannot push or pull it because it is a block entity.
// Its 27 slots (3 rows of 9) are stored in the block:
// broken, it drops itself as one item keeping every
// slot, and placing that item restores the contents, so
// nothing spills. A shulker box cannot be put inside
// another shulker box. It opens only with space above:
// a solid block directly above blocks the lid. Dyeing
// with any of the 16 dyes recolours it and keeps the
// contents; washing in a cauldron removes the colour.
// A comparator reads container fullness like a chest,
// and hoppers can insert into it and take from it.
export const SHULKER_BOX_ID = 'shulker_box';
export const SHULKER_BOX_HARDNESS = 2;
export const SHULKER_BOX_BLAST_RESISTANCE = 6;
export const SHULKER_BOX_STACK = 1;
export const SHULKER_BOX_SLOTS = 27;
export const SHULKER_BOX_COLORS = ['white', 'light_gray',
  'gray', 'black', 'brown', 'red', 'orange', 'yellow',
  'lime', 'green', 'cyan', 'light_blue', 'blue',
  'purple', 'magenta', 'pink'];
const shulkerColor = (c) => {
  const s = String(c ?? '').toLowerCase()
    .replace(/_shulker_box$/, '');
  return SHULKER_BOX_COLORS.includes(s) ? s : null;
};
export const shulkerBoxId = (color) => {
  const c = shulkerColor(color);
  return c ? c + '_shulker_box' : SHULKER_BOX_ID;
};
const shulkerSlots = (slots) => Array.from(
  { length: SHULKER_BOX_SLOTS }, (_, i) => {
    const s = Array.isArray(slots) ? slots[i] : null;
    return s && s.id && s.count > 0
      ? { id: String(s.id).toLowerCase(),
          count: Math.floor(s.count) } : null;
  });
export function createShulkerBox(opts = {}) {
  return { id: SHULKER_BOX_ID,
    color: shulkerColor(opts.color ?? opts.id),
    slots: shulkerSlots(opts.slots),
    broken: false, uses: 0 };
}
export function shulkerBoxSignal(state, defs) {
  const slots = state?.broken ? [] : (state?.slots ?? []);
  if (!slots.length) return 0;
  let fullness = 0, any = false;
  for (const s of slots) {
    if (!s || !(s.count > 0)) continue;
    any = true;
    fullness += Math.min(1, s.count / maxStack(s.id, defs));
  }
  if (!any) return 0;
  return 1 + Math.floor(14 * (fullness / slots.length));
}
const shulkerBoxView = (state, defs) => ({
  id: state?.broken ? null : shulkerBoxId(state?.color),
  color: state?.color ?? null,
  slotCount: SHULKER_BOX_SLOTS,
  slots: shulkerSlots(state?.slots),
  itemCount: shulkerSlots(state?.slots)
    .reduce((a, s) => a + (s?.count ?? 0), 0),
  signal: shulkerBoxSignal(state, defs),
  broken: !!state?.broken, uses: state?.uses ?? 0 });
// Right-click: open, unless the lid is blocked above.
export function shulkerBoxUse(state, opts = {}) {
  if (!state || state.broken) return { ok: false,
    reason: 'no-shulker-box', ...shulkerBoxView(state) };
  if (opts.blockedAbove || opts.solidAbove)
    return { ok: false, reason: 'blocked-above',
      ...shulkerBoxView(state, opts.defs) };
  state.uses = (state.uses ?? 0) + 1;
  return { ok: true, reason: 'opened',
    ...shulkerBoxView(state, opts.defs) };
}
// Put a stack in: top up matching stacks, then empties.
// A shulker box never goes inside a shulker box.
export function shulkerBoxInsert(state, item, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    inserted: 0,
    remaining: Math.max(0, item?.count ?? 0),
    ...shulkerBoxView(state, opts.defs) });
  if (!state || state.broken) return fail('no-shulker-box');
  const id = String(item?.id ?? item ?? '').toLowerCase();
  if (!id) return fail('no-item');
  if (id === SHULKER_BOX_ID || id.endsWith('_shulker_box'))
    return fail('shulker-in-shulker');
  let left = Math.floor(item?.count ?? 1);
  if (!(left > 0)) return fail('empty-slot');
  const cap = maxStack(id, opts.defs);
  for (const pass of [0, 1]) {
    for (let i = 0; i < SHULKER_BOX_SLOTS && left > 0; i++) {
      const cur = state.slots[i];
      if (pass === 0 && (!cur || cur.id !== id)) continue;
      if (pass === 1 && cur) continue;
      const room = cap - (cur?.count ?? 0);
      if (room <= 0) continue;
      const put = Math.min(room, left);
      state.slots[i] = { id, count: (cur?.count ?? 0) + put };
      left -= put;
    }
  }
  const inserted = Math.floor(item?.count ?? 1) - left;
  return { ok: inserted > 0,
    reason: left === 0 ? 'inserted'
      : inserted > 0 ? 'partial' : 'full',
    inserted, remaining: left,
    ...shulkerBoxView(state, opts.defs) };
}
// Take from one slot, whole stack or opts.count items.
export function shulkerBoxTake(state, slot, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    output: null, ...shulkerBoxView(state, opts.defs) });
  if (!state || state.broken) return fail('no-shulker-box');
  const i = Math.floor(slot);
  if (!(i >= 0 && i < SHULKER_BOX_SLOTS))
    return fail('bad-slot');
  const cur = state.slots[i];
  if (!cur) return fail('empty-slot');
  const take = Math.min(cur.count,
    Math.max(1, Math.floor(opts.count ?? cur.count)));
  state.slots[i] = take >= cur.count ? null
    : { id: cur.id, count: cur.count - take };
  return { ok: true, reason: 'taken',
    output: { id: cur.id, count: take },
    ...shulkerBoxView(state, opts.defs) };
}
// Dye in crafting / wash in a cauldron: contents stay.
export function shulkerBoxDye(state, color) {
  if (!state || state.broken) return { ok: false,
    reason: 'no-shulker-box', ...shulkerBoxView(state) };
  const c = shulkerColor(color);
  if (!c) return { ok: false, reason: 'bad-color',
    ...shulkerBoxView(state) };
  state.color = c;
  return { ok: true, reason: 'dyed',
    ...shulkerBoxView(state) };
}
export function shulkerBoxWash(state) {
  if (!state || state.broken) return { ok: false,
    reason: 'no-shulker-box', ...shulkerBoxView(state) };
  if (!state.color) return { ok: false,
    reason: 'not-dyed', ...shulkerBoxView(state) };
  state.color = null;
  return { ok: true, reason: 'washed',
    ...shulkerBoxView(state) };
}
// Break: drops itself as one item with all 27 slots
// inside; piston cannot move it. Placing the dropped
// item via createShulkerBox({id, slots}) restores it.
export function shulkerBoxBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...shulkerBoxView(state, opts.defs) };
  if (opts.piston) return { drops: [], moved: false,
    cause: 'piston-immovable',
    ...shulkerBoxView(state, opts.defs) };
  const drop = { id: shulkerBoxId(state.color), count: 1,
    slots: shulkerSlots(state.slots) };
  state.broken = true;
  return { drops: [drop], cause: 'break',
    contentsKept: true,
    ...shulkerBoxView(state, opts.defs) };
}

// Crafter use (wiki Crafter page, Java model): crafted
// from 5 iron ingots, 1 crafting table, 2 redstone dust
// and 1 dropper, hardness 1.5, blast resistance 3.5,
// pickaxe fastest, stack 64, pistons cannot push or pull
// it. Nine slots in a 3x3 grid like a crafting table. An
// empty slot can be toggled disabled: disabled slots hold
// nothing, hoppers and droppers cannot insert into them,
// and they count as blank for shaped recipes, which is
// how a shaped layout is forced under automation. A
// redstone rising edge crafts once: a held signal never
// repeats, the signal must fall and rise again. One item
// is consumed from every occupied slot, the result is
// ejected from the front, or into a container facing the
// front, and crafting remainders (recipe.remainder, for
// example milk bucket to bucket) are ejected too. No
// matching recipe consumes nothing. After a craft there
// is a 4 game tick cooldown, at most 5 crafts a second.
// Inserted items fill empty enabled slots first in slot
// order, then top up the smallest matching stack, so a
// feed spreads over the grid instead of piling up. A
// comparator reads the number of occupied or disabled
// slots, 0 to 9, stack size does not matter. Breaking
// drops the crafter and spills its contents.
export const CRAFTER_ID = 'crafter';
export const CRAFTER_HARDNESS = 1.5;
export const CRAFTER_BLAST_RESISTANCE = 3.5;
export const CRAFTER_STACK = 64;
export const CRAFTER_SLOTS = 9;
export const CRAFTER_COOLDOWN_TICKS = 4;
const crafterSlots = (slots) => Array.from(
  { length: CRAFTER_SLOTS }, (_, i) => {
    const s = Array.isArray(slots) ? slots[i] : null;
    return s && s.id && s.count > 0
      ? { id: String(s.id).toLowerCase(),
          count: Math.floor(s.count) } : null;
  });
export function createCrafter(opts = {}) {
  const disabled = Array.from(
    { length: CRAFTER_SLOTS },
    (_, i) => !!(opts.disabled ?? [])[i]);
  const slots = crafterSlots(opts.slots);
  for (let i = 0; i < CRAFTER_SLOTS; i++)
    if (disabled[i]) slots[i] = null;
  return { id: CRAFTER_ID, slots, disabled,
    powered: false, cooldown: 0, crafts: 0,
    broken: false };
}
export function crafterSignal(state) {
  if (!state || state.broken) return 0;
  let n = 0;
  for (let i = 0; i < CRAFTER_SLOTS; i++)
    if (state.disabled[i] || state.slots[i]) n++;
  return n;
}
const crafterView = (state) => ({
  id: state?.broken ? null : CRAFTER_ID,
  slotCount: CRAFTER_SLOTS,
  slots: crafterSlots(state?.slots),
  disabled: Array.from({ length: CRAFTER_SLOTS },
    (_, i) => !!(state?.disabled ?? [])[i]),
  signal: crafterSignal(state),
  powered: !!state?.powered,
  cooldown: state?.cooldown ?? 0,
  crafts: state?.crafts ?? 0,
  broken: !!state?.broken });
// Click an empty slot to toggle it disabled or enabled.
// An occupied slot cannot be toggled.
export function crafterToggleSlot(state, slot) {
  const fail = (reason) => ({ ok: false, reason,
    ...crafterView(state) });
  if (!state || state.broken) return fail('no-crafter');
  const i = Math.floor(slot);
  if (!(i >= 0 && i < CRAFTER_SLOTS))
    return fail('bad-slot');
  if (state.slots[i]) return fail('slot-occupied');
  state.disabled[i] = !state.disabled[i];
  return { ok: true,
    reason: state.disabled[i] ? 'disabled' : 'enabled',
    ...crafterView(state) };
}
// Hopper / dropper / upstream crafter insert: empty
// enabled slots first in order, then the smallest
// matching stack. Disabled slots are skipped entirely.
export function crafterInsert(state, item, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    inserted: 0,
    remaining: Math.max(0, item?.count ?? 0),
    ...crafterView(state) });
  if (!state || state.broken) return fail('no-crafter');
  const id = String(item?.id ?? item ?? '').toLowerCase();
  if (!id) return fail('no-item');
  let left = Math.floor(item?.count ?? 1);
  if (!(left > 0)) return fail('empty-slot');
  const cap = maxStack(id, opts.defs);
  while (left > 0) {
    let target = -1;
    for (let i = 0; i < CRAFTER_SLOTS; i++)
      if (!state.disabled[i] && !state.slots[i]) {
        target = i; break; }
    if (target < 0) {
      let smallest = Infinity;
      for (let i = 0; i < CRAFTER_SLOTS; i++) {
        const cur = state.slots[i];
        if (state.disabled[i] || !cur || cur.id !== id)
          continue;
        if (cur.count < cap && cur.count < smallest) {
          smallest = cur.count; target = i; }
      }
    }
    if (target < 0) break;
    const cur = state.slots[target];
    // One item at a time, like a hopper feeding it, so
    // the empty-slot rule spreads a stack over the grid.
    state.slots[target] = { id,
      count: (cur?.count ?? 0) + 1 };
    left -= 1;
  }
  const inserted = Math.floor(item?.count ?? 1) - left;
  return { ok: inserted > 0,
    reason: left === 0 ? 'inserted'
      : inserted > 0 ? 'partial' : 'full',
    inserted, remaining: left, ...crafterView(state) };
}
export function tickCrafter(state, ticks = 1) {
  if (state && !state.broken)
    state.cooldown = Math.max(0,
      (state.cooldown ?? 0) - Math.max(0, ticks));
  return crafterView(state);
}
// Redstone input: call on every signal change with
// opts.powered. Only the rising edge crafts, once.
export function crafterPulse(state, recipes, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    output: null, remainders: [], ...crafterView(state) });
  if (!state || state.broken) return fail('no-crafter');
  if (!opts.powered) {
    state.powered = false;
    return fail('no-signal');
  }
  if (state.powered) return fail('held-signal');
  state.powered = true;
  if ((state.cooldown ?? 0) > 0) return fail('cooldown');
  const recipe = matchRecipe(state.slots, 3, recipes);
  if (!recipe) return fail('no-recipe');
  const remainders = [];
  for (let i = 0; i < CRAFTER_SLOTS; i++) {
    const cur = state.slots[i];
    if (!cur) continue;
    const rem = recipe.remainder?.[cur.id];
    if (rem) remainders.push({ id: rem, count: 1 });
    state.slots[i] = cur.count > 1
      ? { id: cur.id, count: cur.count - 1 } : null;
  }
  state.cooldown = CRAFTER_COOLDOWN_TICKS;
  state.crafts = (state.crafts ?? 0) + 1;
  return { ok: true, reason: 'crafted',
    output: recipeOutput(recipe), remainders,
    destination: opts.frontContainer
      ? 'container' : 'eject',
    ...crafterView(state) };
}
// Break: drops itself and spills every occupied slot;
// piston cannot move it.
export function crafterBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...crafterView(state) };
  if (opts.piston) return { drops: [], moved: false,
    cause: 'piston-immovable', ...crafterView(state) };
  const drops = [{ id: CRAFTER_ID, count: 1 },
    ...crafterSlots(state.slots).filter(Boolean)];
  state.broken = true;
  state.slots = crafterSlots(null);
  return { drops, cause: 'break', ...crafterView(state) };
}

// Dispenser use (wiki Dispenser page, Java model):
// crafted from 7 cobblestone, 1 bow and 1 redstone dust,
// hardness 3.5, blast resistance 3.5, pickaxe fastest,
// stack 64, pistons cannot push or pull it. Nine slots.
// A redstone rising edge schedules one activation after
// a 4 game tick delay (2 redstone ticks); a held signal
// never repeats. On activation one random non-empty slot
// is chosen and one item is used from it, with a special
// behaviour per item: arrows, fire charges and wind
// charges are shot, snowballs, eggs, splash and lingering
// potions and experience bottles are thrown, TNT is
// primed, water, lava and powder snow buckets place their
// contents and leave an empty bucket behind, an empty
// bucket collects a fluid in front, bone meal fertilizes,
// flint and steel ignites and shears shear while staying
// inside (durability, not the item, is spent), armor,
// carved pumpkins and heads equip an entity in front,
// boats and minecarts are placed as entities, shulker
// boxes are placed as blocks, spawn eggs spawn. Anything
// else drops as an item entity in front, or goes into a
// container facing the front. An empty dispenser only
// clicks. Hoppers insert and take like a chest. A
// comparator reads fullness like a chest: 0 when empty,
// else 1 plus floor(14 times filled fraction). Breaking
// drops the dispenser and spills its contents.
export const DISPENSER_ID = 'dispenser';
export const DISPENSER_HARDNESS = 3.5;
export const DISPENSER_BLAST_RESISTANCE = 3.5;
export const DISPENSER_STACK = 64;
export const DISPENSER_SLOTS = 9;
export const DISPENSER_DELAY_TICKS = 4;
const dispenserSlots = (slots) => Array.from(
  { length: DISPENSER_SLOTS }, (_, i) => {
    const s = Array.isArray(slots) ? slots[i] : null;
    return s && s.id && s.count > 0
      ? { id: String(s.id).toLowerCase(),
          count: Math.floor(s.count) } : null;
  });
export function createDispenser(opts = {}) {
  return { id: DISPENSER_ID,
    slots: dispenserSlots(opts.slots),
    facing: opts.facing || 'north',
    powered: false, pending: 0, activations: 0,
    broken: false };
}
export function dispenserSignal(state, defs) {
  if (!state || state.broken) return 0;
  let filled = 0, any = false;
  for (const s of dispenserSlots(state.slots)) {
    if (!s) continue;
    any = true;
    filled += s.count / maxStack(s.id, defs);
  }
  if (!any) return 0;
  return Math.min(15,
    1 + Math.floor(14 * filled / DISPENSER_SLOTS));
}
const dispenserView = (state) => ({
  id: state?.broken ? null : DISPENSER_ID,
  slotCount: DISPENSER_SLOTS,
  slots: dispenserSlots(state?.slots),
  facing: state?.facing || 'north',
  signal: dispenserSignal(state),
  powered: !!state?.powered,
  pending: state?.pending ?? 0,
  activations: state?.activations ?? 0,
  broken: !!state?.broken });
export function dispenserBehavior(id) {
  const i = String(id ?? '').toLowerCase();
  if (['arrow', 'spectral_arrow', 'tipped_arrow']
    .includes(i)) return 'shoot-arrow';
  if (i === 'fire_charge') return 'shoot-fireball';
  if (i === 'wind_charge') return 'shoot-wind';
  if (['snowball', 'egg', 'blue_egg', 'brown_egg']
    .includes(i)) return 'throw';
  if (['splash_potion', 'lingering_potion']
    .includes(i)) return 'throw-potion';
  if (i === 'experience_bottle') return 'throw-xp';
  if (i === 'tnt') return 'prime-tnt';
  if (['water_bucket', 'lava_bucket',
    'powder_snow_bucket'].includes(i))
    return 'place-fluid';
  if (i === 'bucket') return 'collect-fluid';
  if (i === 'bone_meal') return 'fertilize';
  if (i === 'flint_and_steel') return 'ignite';
  if (i === 'shears') return 'shear';
  if (i.endsWith('_helmet') || i.endsWith('_chestplate')
    || i.endsWith('_leggings') || i.endsWith('_boots')
    || i === 'carved_pumpkin' || i.endsWith('_head')
    || i.endsWith('_skull')) return 'equip';
  if (i.endsWith('_boat') || i.endsWith('_raft')
    || i === 'minecart' || i.endsWith('_minecart'))
    return 'place-entity';
  if (i === 'shulker_box' || i.endsWith('_shulker_box'))
    return 'place-block';
  if (i.endsWith('_spawn_egg')) return 'spawn';
  return 'drop';
}
// Hopper insert: merge into matching stacks first, then
// empty slots, like a chest.
export function dispenserInsert(state, item, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    inserted: 0,
    remaining: Math.max(0, item?.count ?? 0),
    ...dispenserView(state) });
  if (!state || state.broken) return fail('no-dispenser');
  const id = String(item?.id ?? item ?? '').toLowerCase();
  if (!id) return fail('no-item');
  let left = Math.floor(item?.count ?? 1);
  if (!(left > 0)) return fail('empty-slot');
  const cap = maxStack(id, opts.defs);
  for (let pass = 0; pass < 2 && left > 0; pass++)
    for (let i = 0; i < DISPENSER_SLOTS && left > 0; i++) {
      const cur = state.slots[i];
      if (pass === 0 && (!cur || cur.id !== id
        || cur.count >= cap)) continue;
      if (pass === 1 && cur) continue;
      const put = Math.min(left, cap - (cur?.count ?? 0));
      state.slots[i] = { id,
        count: (cur?.count ?? 0) + put };
      left -= put;
    }
  const inserted = Math.floor(item?.count ?? 1) - left;
  return { ok: inserted > 0,
    reason: left === 0 ? 'inserted'
      : inserted > 0 ? 'partial' : 'full',
    inserted, remaining: left, ...dispenserView(state) };
}
// Fire one activation now: random non-empty slot, one
// item used. opts: rng, frontContainer, frontFluid.
export function dispenserFire(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    item: null, behavior: null, ...dispenserView(state) });
  if (!state || state.broken) return fail('no-dispenser');
  const occupied = [];
  for (let i = 0; i < DISPENSER_SLOTS; i++)
    if (state.slots[i]) occupied.push(i);
  if (!occupied.length) return fail('empty-click');
  const rng = opts.rng || Math.random;
  const slot = occupied[Math.min(occupied.length - 1,
    Math.floor(rng() * occupied.length))];
  const cur = state.slots[slot];
  const behavior = dispenserBehavior(cur.id);
  let returned = null, destination = 'front';
  if (behavior === 'ignite' || behavior === 'shear') {
    destination = 'stays'; // durability spent, item kept
  } else if (behavior === 'place-fluid') {
    state.slots[slot] = { id: 'bucket', count: 1 };
    returned = { id: 'bucket', count: 1 };
  } else if (behavior === 'collect-fluid'
    && opts.frontFluid) {
    const filledId = opts.frontFluid + '_bucket';
    state.slots[slot] = { id: filledId, count: 1 };
    returned = { id: filledId, count: 1 };
  } else {
    state.slots[slot] = cur.count > 1
      ? { id: cur.id, count: cur.count - 1 } : null;
    if (behavior === 'drop' && opts.frontContainer)
      destination = 'container';
  }
  state.activations = (state.activations ?? 0) + 1;
  return { ok: true, reason: 'activated', slot,
    item: { id: cur.id, count: 1 }, behavior,
    destination, returned, ...dispenserView(state) };
}
// Redstone input: rising edge schedules activation after
// the 4 tick delay; tickDispenser counts it down and
// fires, returning the fire result on that tick.
export function dispenserPulse(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    ...dispenserView(state) });
  if (!state || state.broken) return fail('no-dispenser');
  if (!opts.powered) {
    state.powered = false;
    return fail('no-signal');
  }
  if (state.powered) return fail('held-signal');
  state.powered = true;
  state.pending = DISPENSER_DELAY_TICKS;
  return { ok: true, reason: 'scheduled',
    ...dispenserView(state) };
}
export function tickDispenser(state, ticks = 1,
  opts = {}) {
  if (!state || state.broken || !(state.pending > 0))
    return { fired: false, ...dispenserView(state) };
  state.pending -= Math.max(0, ticks);
  if (state.pending > 0)
    return { fired: false, ...dispenserView(state) };
  state.pending = 0;
  return { fired: true, ...dispenserFire(state, opts) };
}
export function dispenserBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...dispenserView(state) };
  if (opts.piston) return { drops: [], moved: false,
    cause: 'piston-immovable', ...dispenserView(state) };
  const drops = [{ id: DISPENSER_ID, count: 1 },
    ...dispenserSlots(state.slots).filter(Boolean)];
  state.broken = true;
  state.slots = dispenserSlots(null);
  state.pending = 0;
  return { drops, cause: 'break',
    ...dispenserView(state) };
}

// Dropper use (wiki Dropper page, Java model): crafted
// from 7 cobblestone and 1 redstone dust (no bow, unlike
// the dispenser), hardness 3.5, blast resistance 3.5,
// pickaxe fastest, stack 64, pistons cannot push or pull
// it. Nine slots. A redstone rising edge schedules one
// activation after a 4 game tick delay; a held signal
// never repeats. On activation one random non-empty slot
// is chosen and exactly one item leaves it, with no
// special behaviours at all: arrows, TNT, buckets, armor
// and spawn eggs are simply dropped as an item entity in
// front, or inserted into a container facing the front
// (chest, hopper, another dropper or dispenser, crafter
// and the like). Facing up it drops upward for item
// elevators. An empty dropper only clicks. Hoppers
// insert and take like a chest. A comparator reads
// fullness like a chest: 0 when empty, else 1 plus
// floor(14 times filled fraction). Breaking drops the
// dropper and spills its contents.
export const DROPPER_ID = 'dropper';
export const DROPPER_HARDNESS = 3.5;
export const DROPPER_BLAST_RESISTANCE = 3.5;
export const DROPPER_STACK = 64;
export const DROPPER_SLOTS = 9;
export const DROPPER_DELAY_TICKS = 4;
const dropperSlots = (slots) => Array.from(
  { length: DROPPER_SLOTS }, (_, i) => {
    const t = Array.isArray(slots) ? slots[i] : null;
    return t && t.id && t.count > 0
      ? { id: String(t.id).toLowerCase(),
          count: Math.floor(t.count) } : null;
  });
export function createDropper(opts = {}) {
  return { id: DROPPER_ID,
    slots: dropperSlots(opts.slots),
    facing: opts.facing || 'north',
    powered: false, pending: 0, activations: 0,
    broken: false };
}
export function dropperSignal(state, defs) {
  if (!state || state.broken) return 0;
  let filled = 0, any = false;
  for (const t of dropperSlots(state.slots)) {
    if (!t) continue;
    any = true;
    filled += t.count / maxStack(t.id, defs);
  }
  if (!any) return 0;
  return Math.min(15,
    1 + Math.floor(14 * filled / DROPPER_SLOTS));
}
const dropperView = (state) => ({
  id: state?.broken ? null : DROPPER_ID,
  slotCount: DROPPER_SLOTS,
  slots: dropperSlots(state?.slots),
  facing: state?.facing || 'north',
  signal: dropperSignal(state),
  powered: !!state?.powered,
  pending: state?.pending ?? 0,
  activations: state?.activations ?? 0,
  broken: !!state?.broken });
// Hopper insert: merge into matching stacks first, then
// empty slots, like a chest.
export function dropperInsert(state, item, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    inserted: 0,
    remaining: Math.max(0, item?.count ?? 0),
    ...dropperView(state) });
  if (!state || state.broken) return fail('no-dropper');
  const id = String(item?.id ?? item ?? '').toLowerCase();
  if (!id) return fail('no-item');
  let left = Math.floor(item?.count ?? 1);
  if (!(left > 0)) return fail('empty-slot');
  const cap = maxStack(id, opts.defs);
  for (let pass = 0; pass < 2 && left > 0; pass++)
    for (let i = 0; i < DROPPER_SLOTS && left > 0; i++) {
      const cur = state.slots[i];
      if (pass === 0 && (!cur || cur.id !== id
        || cur.count >= cap)) continue;
      if (pass === 1 && cur) continue;
      const put = Math.min(left, cap - (cur?.count ?? 0));
      state.slots[i] = { id,
        count: (cur?.count ?? 0) + put };
      left -= put;
    }
  const inserted = Math.floor(item?.count ?? 1) - left;
  return { ok: inserted > 0,
    reason: left === 0 ? 'inserted'
      : inserted > 0 ? 'partial' : 'full',
    inserted, remaining: left, ...dropperView(state) };
}
// Fire one activation now: random non-empty slot, one
// item dropped front or into a facing container. No
// item gets dispenser behaviour here, ever.
export function dropperFire(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    item: null, behavior: null, ...dropperView(state) });
  if (!state || state.broken) return fail('no-dropper');
  const occupied = [];
  for (let i = 0; i < DROPPER_SLOTS; i++)
    if (state.slots[i]) occupied.push(i);
  if (!occupied.length) return fail('empty-click');
  const rng = opts.rng || Math.random;
  const slot = occupied[Math.min(occupied.length - 1,
    Math.floor(rng() * occupied.length))];
  const cur = state.slots[slot];
  state.slots[slot] = cur.count > 1
    ? { id: cur.id, count: cur.count - 1 } : null;
  state.activations = (state.activations ?? 0) + 1;
  return { ok: true, reason: 'activated', slot,
    item: { id: cur.id, count: 1 }, behavior: 'drop',
    destination: opts.frontContainer
      ? 'container' : 'front',
    ...dropperView(state) };
}
// Redstone input: rising edge schedules activation after
// the 4 tick delay; tickDropper counts it down and
// fires, returning the fire result on that tick.
export function dropperPulse(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    ...dropperView(state) });
  if (!state || state.broken) return fail('no-dropper');
  if (!opts.powered) {
    state.powered = false;
    return fail('no-signal');
  }
  if (state.powered) return fail('held-signal');
  state.powered = true;
  state.pending = DROPPER_DELAY_TICKS;
  return { ok: true, reason: 'scheduled',
    ...dropperView(state) };
}
export function tickDropper(state, ticks = 1,
  opts = {}) {
  if (!state || state.broken || !(state.pending > 0))
    return { fired: false, ...dropperView(state) };
  state.pending -= Math.max(0, ticks);
  if (state.pending > 0)
    return { fired: false, ...dropperView(state) };
  state.pending = 0;
  return { fired: true, ...dropperFire(state, opts) };
}
export function dropperBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...dropperView(state) };
  if (opts.piston) return { drops: [], moved: false,
    cause: 'piston-immovable', ...dropperView(state) };
  const drops = [{ id: DROPPER_ID, count: 1 },
    ...dropperSlots(state.slots).filter(Boolean)];
  state.broken = true;
  state.slots = dropperSlots(null);
  state.pending = 0;
  return { drops, cause: 'break',
    ...dropperView(state) };
}

// Hopper use (wiki Hopper page, Java model): crafted
// from 5 iron ingots around 1 chest, hardness 3, blast
// resistance 4.8, pickaxe fastest, stack 64, pistons
// cannot push or pull it. Five slots. The output faces
// down or sideways, never up. Every 8 game ticks
// (0.4 s, 2.5 items a second) an unlocked hopper moves
// one item out of its first non-empty slot into the
// container it faces and pulls one item from the first
// non-empty slot of the container above that fits, so
// a chain moves one item per hopper per cycle. It also
// picks up item entities resting on top of it, as much
// of the stack as fits. A redstone signal locks it: a
// locked hopper neither pushes, pulls nor picks up,
// though other hoppers and droppers can still insert
// into it and take from it. A comparator reads fullness
// like a chest over its 5 slots. Breaking drops the
// hopper and spills its contents.
export const HOPPER_ID = 'hopper';
export const HOPPER_HARDNESS = 3;
export const HOPPER_BLAST_RESISTANCE = 4.8;
export const HOPPER_STACK = 64;
export const HOPPER_SLOTS = 5;
export const HOPPER_COOLDOWN_TICKS = 8;
export const HOPPER_FACINGS = ['down', 'north', 'south',
  'east', 'west'];
const hopperSlots = (slots) => Array.from(
  { length: HOPPER_SLOTS }, (_, i) => {
    const t = Array.isArray(slots) ? slots[i] : null;
    return t && t.id && t.count > 0
      ? { id: String(t.id).toLowerCase(),
          count: Math.floor(t.count) } : null;
  });
export function createHopper(opts = {}) {
  const facing = HOPPER_FACINGS.includes(opts.facing)
    ? opts.facing : 'down';
  return { id: HOPPER_ID, slots: hopperSlots(opts.slots),
    facing, powered: !!opts.powered, cooldown: 0,
    transfers: 0, broken: false };
}
export function hopperSignal(state, defs) {
  if (!state || state.broken) return 0;
  let filled = 0, any = false;
  for (const t of hopperSlots(state.slots)) {
    if (!t) continue;
    any = true;
    filled += t.count / maxStack(t.id, defs);
  }
  if (!any) return 0;
  return Math.min(15,
    1 + Math.floor(14 * filled / HOPPER_SLOTS));
}
const hopperView = (state) => ({
  id: state?.broken ? null : HOPPER_ID,
  slotCount: HOPPER_SLOTS,
  slots: hopperSlots(state?.slots),
  facing: state?.facing || 'down',
  signal: hopperSignal(state),
  powered: !!state?.powered,
  locked: !!state?.powered,
  cooldown: state?.cooldown ?? 0,
  transfers: state?.transfers ?? 0,
  broken: !!state?.broken });
// Insert from another hopper, a dropper or by hand:
// merge into matching stacks first, then empty slots,
// like a chest. Works even while locked.
export function hopperInsert(state, item, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    inserted: 0,
    remaining: Math.max(0, item?.count ?? 0),
    ...hopperView(state) });
  if (!state || state.broken) return fail('no-hopper');
  const id = String(item?.id ?? item ?? '').toLowerCase();
  if (!id) return fail('no-item');
  let left = Math.floor(item?.count ?? 1);
  if (!(left > 0)) return fail('empty-slot');
  const cap = maxStack(id, opts.defs);
  for (let pass = 0; pass < 2 && left > 0; pass++)
    for (let i = 0; i < HOPPER_SLOTS && left > 0; i++) {
      const cur = state.slots[i];
      if (pass === 0 && (!cur || cur.id !== id
        || cur.count >= cap)) continue;
      if (pass === 1 && cur) continue;
      const put = Math.min(left, cap - (cur?.count ?? 0));
      state.slots[i] = { id,
        count: (cur?.count ?? 0) + put };
      left -= put;
    }
  const inserted = Math.floor(item?.count ?? 1) - left;
  return { ok: inserted > 0,
    reason: left === 0 ? 'inserted'
      : inserted > 0 ? 'partial' : 'full',
    inserted, remaining: left, ...hopperView(state) };
}
const hopperCanFitOne = (state, id, defs) => {
  const cap = maxStack(id, defs);
  return state.slots.some((t) => !t
    || (t.id === id && t.count < cap));
};
// Push one item from the first non-empty slot into the
// faced container. opts.insert(item) must return the
// count it could not take (0 when the item went in);
// without it there is nowhere to push to.
export function hopperPush(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    item: null, ...hopperView(state) });
  if (!state || state.broken) return fail('no-hopper');
  if (state.powered) return fail('locked');
  const slot = state.slots.findIndex(Boolean);
  if (slot < 0) return fail('empty');
  if (typeof opts.insert !== 'function')
    return fail('no-destination');
  const cur = state.slots[slot];
  const left = opts.insert({ id: cur.id, count: 1 });
  if (left > 0) return fail('destination-full');
  state.slots[slot] = cur.count > 1
    ? { id: cur.id, count: cur.count - 1 } : null;
  state.transfers = (state.transfers ?? 0) + 1;
  return { ok: true, reason: 'pushed', slot,
    item: { id: cur.id, count: 1 }, ...hopperView(state) };
}
// Pull one item from the container above: the first
// non-empty source slot whose item fits here. The
// source slot array is mutated in place, like the
// container above losing the item.
export function hopperPull(state, sourceSlots,
  opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    item: null, ...hopperView(state) });
  if (!state || state.broken) return fail('no-hopper');
  if (state.powered) return fail('locked');
  if (!Array.isArray(sourceSlots))
    return fail('no-source');
  for (let i = 0; i < sourceSlots.length; i++) {
    const cur = sourceSlots[i];
    if (!cur || !cur.id || !(cur.count > 0)) continue;
    const id = String(cur.id).toLowerCase();
    if (!hopperCanFitOne(state, id, opts.defs)) continue;
    const r = hopperInsert(state, { id, count: 1 },
      opts);
    if (!r.ok) continue;
    sourceSlots[i] = cur.count > 1
      ? { id, count: Math.floor(cur.count) - 1 } : null;
    state.transfers = (state.transfers ?? 0) + 1;
    return { ok: true, reason: 'pulled', sourceSlot: i,
      item: { id, count: 1 }, ...hopperView(state) };
  }
  return fail(sourceSlots.some(Boolean)
    ? 'no-room' : 'source-empty');
}
// Pick up an item entity resting on top: as much of
// the stack as fits, the rest stays in the world.
export function hopperPickup(state, item, opts = {}) {
  if (state && !state.broken && state.powered)
    return { ok: false, reason: 'locked', inserted: 0,
      remaining: Math.max(0, item?.count ?? 0),
      ...hopperView(state) };
  const r = hopperInsert(state, item, opts);
  if (r.ok) state.transfers =
    (state.transfers ?? 0) + r.inserted;
  return { ...r,
    reason: r.ok ? 'picked-up' : r.reason };
}
// One transfer cycle every 8 ticks: push first, then
// pull, then the cooldown starts again. A locked
// hopper waits; its cooldown does not run down into a
// transfer while powered.
export function tickHopper(state, ticks = 1,
  opts = {}) {
  const idle = (reason) => ({ ok: false, reason,
    pushed: null, pulled: null, ...hopperView(state) });
  if (!state || state.broken) return idle('no-hopper');
  if (opts.powered != null)
    state.powered = !!opts.powered;
  if (state.powered) return idle('locked');
  state.cooldown = Math.max(0,
    (state.cooldown ?? 0) - Math.max(0, ticks));
  if (state.cooldown > 0) return idle('cooldown');
  const pushed = hopperPush(state, opts);
  const pulled = hopperPull(state, opts.sourceSlots,
    opts);
  const moved = pushed.ok || pulled.ok;
  if (moved) state.cooldown = HOPPER_COOLDOWN_TICKS;
  return { ok: moved,
    reason: moved ? 'transferred' : 'nothing-to-move',
    pushed: pushed.ok ? pushed.item : null,
    pulled: pulled.ok ? pulled.item : null,
    ...hopperView(state) };
}
export function hopperBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...hopperView(state) };
  if (opts.piston) return { drops: [], moved: false,
    cause: 'piston-immovable', ...hopperView(state) };
  const drops = [{ id: HOPPER_ID, count: 1 },
    ...hopperSlots(state.slots).filter(Boolean)];
  state.broken = true;
  state.slots = hopperSlots(null);
  state.cooldown = 0;
  return { drops, cause: 'break',
    ...hopperView(state) };
}

// Observer use (wiki Observer page, Java model):
// crafted from 6 cobblestone, 2 redstone dust and
// 1 nether quartz, hardness 3.5, blast resistance
// 3.5, pickaxe fastest, stack 64. The face watches
// the block in front of it (any of the 6 directions,
// up and down included) and the back is the output.
// When the block in front changes state, the output
// emits a full strength 15 pulse after a delay of
// 1 redstone tick (2 game ticks) and the pulse lasts
// 1 redstone tick (2 game ticks); these are the Java
// model values kept as constants below. While a pulse
// is pending or running, further changes in front are
// ignored, so a fast flicker still gives one pulse.
// Unlike a hopper the observer is not immovable:
// pistons can push and pull it, and being moved
// triggers a detection just like a change in front,
// which is what makes flying machines clock. A
// comparator reads nothing from it. Breaking drops
// the observer itself. Redstone and world wiring are
// caller inputs here: the caller reports the change
// in front and reads observerSignal for the output.
export const OBSERVER_ID = 'observer';
export const OBSERVER_HARDNESS = 3.5;
export const OBSERVER_BLAST_RESISTANCE = 3.5;
export const OBSERVER_STACK = 64;
export const OBSERVER_DELAY_TICKS = 2;
export const OBSERVER_PULSE_TICKS = 2;
export const OBSERVER_FACINGS = ['north', 'south',
  'east', 'west', 'up', 'down'];
export function createObserver(opts = {}) {
  const facing = OBSERVER_FACINGS.includes(opts.facing)
    ? opts.facing : 'north';
  return { id: OBSERVER_ID, facing, powered: false,
    pending: 0, pulseLeft: 0, detections: 0,
    broken: false };
}
export function observerSignal(state) {
  if (!state || state.broken) return 0;
  return state.powered ? 15 : 0;
}
const observerView = (state) => ({
  id: state?.broken ? null : OBSERVER_ID,
  facing: state?.facing || 'north',
  powered: !!state?.powered && !state?.broken,
  signal: observerSignal(state),
  pending: state?.pending ?? 0,
  pulseLeft: state?.pulseLeft ?? 0,
  detections: state?.detections ?? 0,
  broken: !!state?.broken });
// The block in front changed state. Schedules one
// pulse after OBSERVER_DELAY_TICKS. opts.blockChanged
// false means the caller checked and nothing changed,
// so nothing is scheduled. Changes arriving while a
// pulse is pending or running are ignored (cooldown).
export function observerDetect(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    detected: false, ...observerView(state) });
  if (!state || state.broken) return fail('no-observer');
  if (opts.blockChanged === false)
    return fail('no-change');
  if ((state.pending ?? 0) > 0
    || (state.pulseLeft ?? 0) > 0 || state.powered)
    return fail('cooldown');
  state.pending = OBSERVER_DELAY_TICKS;
  state.detections = (state.detections ?? 0) + 1;
  return { ok: true, reason: 'detected',
    detected: true, ...observerView(state) };
}
// Advance game ticks: count the delay down, then the
// output turns on for OBSERVER_PULSE_TICKS ticks and
// turns off again. Powered is true only in the pulse.
export function tickObserver(state, ticks = 1) {
  if (!state || state.broken)
    return { ok: false, reason: 'no-observer',
      ...observerView(state) };
  let left = Math.max(0, Math.floor(ticks));
  while (left-- > 0) {
    if ((state.pulseLeft ?? 0) > 0) {
      state.pulseLeft--;
      if (state.pulseLeft === 0) state.powered = false;
    } else if ((state.pending ?? 0) > 0) {
      state.pending--;
      if (state.pending === 0) {
        state.powered = true;
        state.pulseLeft = OBSERVER_PULSE_TICKS;
      }
    } else break;
  }
  return { ok: true,
    reason: state.powered ? 'powered'
      : (state.pending ?? 0) > 0 ? 'pending' : 'idle',
    ...observerView(state) };
}
// Piston push or pull: the observer moves (it is not
// immovable) and the move itself triggers a detection,
// like a change in front. During cooldown the move
// still happens, only the detection is ignored.
// opts.facing may set the facing after the move; a
// piston alone never rotates it.
export function observerMove(state, opts = {}) {
  if (!state || state.broken)
    return { ok: false, reason: 'no-observer',
      moved: false, detected: false,
      ...observerView(state) };
  if (OBSERVER_FACINGS.includes(opts.facing))
    state.facing = opts.facing;
  const r = observerDetect(state);
  return { ok: true,
    reason: r.detected ? 'moved' : 'moved-cooldown',
    moved: true, detected: r.detected,
    ...observerView(state) };
}
export function observerBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...observerView(state) };
  if (opts.piston) {
    const r = observerMove(state, opts);
    return { drops: [], cause: 'piston-move',
      moved: r.moved, detected: r.detected,
      ...observerView(state) };
  }
  state.broken = true;
  state.powered = false;
  state.pending = 0;
  state.pulseLeft = 0;
  return { drops: [{ id: OBSERVER_ID, count: 1 }],
    cause: 'break', ...observerView(state) };
}

// Redstone lamp use (wiki Redstone Lamp page, Java
// model): crafted from 4 redstone dust in a plus
// around 1 glowstone, hardness 0.3, blast resistance
// 0.3, any tool or hand drops it, stack 64. It is a
// solid opaque block, blocks sky light and conducts
// redstone power. Any signal strength 1 to 15 lights
// it instantly at full block light 15, never dimmer;
// adjacent dust pointing away from it does not
// activate it. When power is removed it stays lit
// for 2 redstone ticks (4 game ticks, 0.2 s) before
// going dark, and repowering inside that window
// cancels the switch-off. Pistons can push and pull
// it. A comparator reads nothing. Breaking drops it.
// Redstone and world wiring are caller inputs: the
// caller reports the incoming signal and reads
// redstoneLampLight for the emitted light.
export const REDSTONE_LAMP_ID = 'redstone_lamp';
export const REDSTONE_LAMP_HARDNESS = 0.3;
export const REDSTONE_LAMP_BLAST_RESISTANCE = 0.3;
export const REDSTONE_LAMP_STACK = 64;
export const REDSTONE_LAMP_LIGHT = 15;
export const REDSTONE_LAMP_OFF_DELAY_TICKS = 4;
export const REDSTONE_LAMP_OPAQUE = true;
export function createRedstoneLamp(opts = {}) {
  const powered = (opts.signal ?? 0) > 0 || !!opts.powered;
  return { id: REDSTONE_LAMP_ID, powered,
    lit: powered, offPending: 0, broken: false };
}
export function redstoneLampLight(state) {
  if (!state || state.broken || !state.lit) return 0;
  return REDSTONE_LAMP_LIGHT;
}
export function redstoneLampSignal(state) { return 0; }
const redstoneLampView = (state) => ({
  id: state?.broken ? null : REDSTONE_LAMP_ID,
  powered: !!state?.powered && !state?.broken,
  lit: !!state?.lit && !state?.broken,
  light: redstoneLampLight(state),
  offPending: state?.offPending ?? 0,
  broken: !!state?.broken });
// Report the incoming redstone signal (0 to 15, or
// opts.powered). Power lights instantly; losing it
// only schedules the switch-off. Dust configured to
// point away never activates the lamp.
export function redstoneLampPower(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    observerUpdate: false, ...redstoneLampView(state) });
  if (!state || state.broken) return fail('no-lamp');
  if (opts.dustPointsAway) return fail('dust-away');
  const signal = Math.max(0, Math.min(15,
    Math.floor(opts.signal ?? (opts.powered ? 15 : 0))));
  const wasLit = !!state.lit;
  if (signal > 0) {
    state.powered = true;
    state.lit = true;
    state.offPending = 0;
    return { ok: true, reason: 'lit', signal,
      observerUpdate: !wasLit,
      ...redstoneLampView(state) };
  }
  state.powered = false;
  if (state.lit && !(state.offPending > 0))
    state.offPending = REDSTONE_LAMP_OFF_DELAY_TICKS;
  return { ok: true,
    reason: state.lit ? 'off-pending' : 'dark',
    signal, observerUpdate: false,
    ...redstoneLampView(state) };
}
// Advance game ticks: only the switch-off delay runs
// here, switch-on is instant in redstoneLampPower.
export function tickRedstoneLamp(state, ticks = 1) {
  if (!state || state.broken)
    return { ok: false, reason: 'no-lamp',
      observerUpdate: false,
      ...redstoneLampView(state) };
  let left = Math.max(0, Math.floor(ticks));
  let observerUpdate = false;
  while (left-- > 0 && (state.offPending ?? 0) > 0) {
    state.offPending--;
    if (state.offPending === 0 && !state.powered) {
      state.lit = false;
      observerUpdate = true;
    }
  }
  return { ok: true,
    reason: state.lit
      ? ((state.offPending ?? 0) > 0
        ? 'off-pending' : 'lit') : 'dark',
    observerUpdate, ...redstoneLampView(state) };
}
export function redstoneLampBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...redstoneLampView(state) };
  if (opts.piston) return { drops: [],
    cause: 'piston-move', moved: true,
    ...redstoneLampView(state) };
  state.broken = true;
  state.powered = false;
  state.lit = false;
  state.offPending = 0;
  return { drops: [{ id: REDSTONE_LAMP_ID, count: 1 }],
    cause: 'break', ...redstoneLampView(state) };
}

// Piston use (wiki Piston page, Java model): crafted
// from 3 planks across the top, 4 cobblestone, 1 iron
// ingot in the centre and 1 redstone dust below it;
// a slimeball on a piston makes the sticky variant.
// Hardness 1.5, blast resistance 1.5, a pickaxe mines
// it and drops it, stack 64, faces any of 6
// directions. Caller-input line model like the lamp:
// state.front lists the blocks in front in order
// (ids, or {id, extended} cells, null or air is a
// gap) and the caller reports the incoming signal.
// A rising edge extends at once in this model and
// pushes the contiguous line by one block: at most
// 12 movable blocks, fragile blocks break instead of
// moving and do not count, an immovable block
// (obsidian, bedrock, an extended piston, block
// entity holders and friends, see pistonPushClass)
// or a 13th movable block stops the extension with
// nothing moved. Losing power retracts; a sticky
// piston pulls the one pullable block behind its
// head back with it (glazed terracotta, immovable
// and fragile blocks stay), a normal piston pulls
// nothing, and a caller-reported 1 tick short pulse
// makes a sticky piston leave its block behind.
// Quasi-connectivity is on by default: power above
// (opts.quasiSignal) counts, but only with a block
// update (opts.blockUpdate), and a block update
// while powered retries a failed extension.
// Breaking drops the piston (sticky drops sticky),
// breaking the extended head drops it too and
// removes the base, a non-pickaxe tool drops
// nothing, another piston can move a retracted
// piston but never an extended one. Not modeled:
// the 2 tick moving_piston animation, entities,
// slime and honey structures (pistonStructure in
// the redstone world below covers those), redstone
// wiring and world placement are caller inputs.
export const PISTON_ID = 'piston';
export const STICKY_PISTON_ID = 'sticky_piston';
export const PISTON_HEAD_ID = 'piston_head';
export const PISTON_HARDNESS = 1.5;
export const PISTON_BLAST_RESISTANCE = 1.5;
export const PISTON_STACK = 64;
export const PISTON_PUSH_LIMIT = 12;
export const PISTON_FACINGS = ['north', 'south',
  'east', 'west', 'up', 'down'];
const pistonCell = (b) => !b || b === 'air' ? null
  : typeof b === 'string' ? { id: b }
  : { id: b.id || b.type, extended: !!b.extended };
export function createPiston(opts = {}) {
  return { id: opts.sticky ? STICKY_PISTON_ID
      : PISTON_ID,
    sticky: !!opts.sticky,
    facing: PISTON_FACINGS.includes(opts.facing)
      ? opts.facing : 'east',
    powered: false, extended: false, broken: false,
    quasiConnectivity: opts.quasiConnectivity !== false,
    front: (opts.front || opts.blocks || [])
      .map(pistonCell),
    ticks: 0, extendedTicks: 0 };
}
const pistonView = (state) => ({
  id: state?.broken ? null
    : (state?.id || PISTON_ID),
  sticky: !!state?.sticky,
  facing: state?.facing || 'east',
  powered: !!state?.powered && !state?.broken,
  extended: !!state?.extended && !state?.broken,
  front: (state?.front || [])
    .map((b) => b ? b.id : null),
  broken: !!state?.broken });
function pistonExtend(state) {
  const line = [];
  for (const b of state.front) {
    if (!b) break;
    line.push(b);
  }
  let movable = 0;
  const brokenBlocks = [];
  for (const b of line) {
    const cls = pistonPushClass(b.id, b);
    if (cls === 'immovable')
      return { ok: false, reason: 'immovable',
        blocker: b.id, pushed: 0,
        brokenBlocks: [] };
    if (cls === 'break') brokenBlocks.push(b.id);
    else movable++;
  }
  if (movable > PISTON_PUSH_LIMIT)
    return { ok: false, reason: 'push-limit-12',
      blocker: line[line.length - 1]?.id || null,
      pushed: 0, brokenBlocks: [] };
  const next = [{ id: PISTON_HEAD_ID }];
  line.forEach((b, i) => {
    if (pistonPushClass(b.id, b) === 'break') return;
    next[i + 1] = b;
  });
  for (let i = line.length + 1;
    i < state.front.length; i++)
    next[i] = state.front[i];
  while (next.length && !next[next.length - 1])
    next.pop();
  state.front = next;
  state.extended = true;
  state.extendedTicks = 0;
  return { ok: true, reason: 'extended',
    blocker: null, pushed: movable, brokenBlocks };
}
function pistonRetract(state, opts = {}) {
  const behind = state.front[1] || null;
  let pulled = null;
  const next = state.front.slice();
  next[0] = null;
  if (state.sticky && !opts.shortPulse && behind
      && pistonCanPull(behind.id, behind)) {
    pulled = behind.id;
    next[0] = behind;
    next[1] = null;
  }
  while (next.length && !next[next.length - 1])
    next.pop();
  state.front = next;
  state.extended = false;
  state.extendedTicks = 0;
  return { ok: true,
    reason: pulled ? 'retracted-pulled'
      : 'retracted',
    pulled };
}
// Report the incoming signal (0 to 15, or
// opts.powered). opts.front replaces the line in
// front before acting, opts.quasiSignal is power
// above the piston, opts.shortPulse marks a 1 tick
// pulse on the falling edge.
export function pistonPower(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    observerUpdate: false, ...pistonView(state) });
  if (!state || state.broken) return fail('no-piston');
  if (opts.front || opts.blocks)
    state.front = (opts.front || opts.blocks)
      .map(pistonCell);
  const clamp = (v) => Math.max(0, Math.min(15,
    Math.floor(v ?? 0)));
  const signal = clamp(opts.signal
    ?? (opts.powered ? 15 : 0));
  const quasi = state.quasiConnectivity
    ? clamp(opts.quasiSignal
      ?? (opts.quasiPowered ? 15 : 0)) : 0;
  const powered = signal > 0
    || (quasi > 0 && opts.blockUpdate !== false);
  if (powered && !state.powered) {
    state.powered = true;
    const r = pistonExtend(state);
    return { ...r, signal, quasiSignal: quasi,
      observerUpdate: r.ok, ...pistonView(state) };
  }
  if (powered && state.powered && !state.extended
      && opts.blockUpdate) {
    const r = pistonExtend(state);
    return { ...r, signal, quasiSignal: quasi,
      observerUpdate: r.ok, ...pistonView(state) };
  }
  if (!powered && state.powered) {
    state.powered = false;
    if (!state.extended)
      return { ok: true, reason: 'retracted',
        pulled: null, signal, quasiSignal: quasi,
        observerUpdate: false,
        ...pistonView(state) };
    const r = pistonRetract(state, opts);
    return { ...r, signal, quasiSignal: quasi,
      observerUpdate: true, ...pistonView(state) };
  }
  if (quasi > 0 && signal === 0 && !state.powered)
    return { ok: false, reason: 'quasi-no-update',
      signal, quasiSignal: quasi,
      observerUpdate: false, ...pistonView(state) };
  return { ok: true,
    reason: state.extended ? 'held-extended'
      : 'held-retracted',
    signal, quasiSignal: quasi,
    observerUpdate: false, ...pistonView(state) };
}
// Advance game ticks: extension and retraction are
// instant in this caller-input model, ticks only age
// the state (extendedTicks counts ticks spent
// extended, for caller short pulse bookkeeping).
export function tickPiston(state, ticks = 1) {
  if (!state || state.broken)
    return { ok: false, reason: 'no-piston',
      observerUpdate: false, ...pistonView(state) };
  const n = Math.max(0, Math.floor(ticks));
  state.ticks = (state.ticks || 0) + n;
  if (state.extended)
    state.extendedTicks =
      (state.extendedTicks || 0) + n;
  return { ok: true,
    reason: state.extended ? 'extended'
      : 'retracted',
    ticks: state.ticks,
    extendedTicks: state.extendedTicks || 0,
    observerUpdate: false, ...pistonView(state) };
}
export function pistonBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...pistonView(state) };
  if (opts.piston) {
    if (state.extended) return { drops: [],
      cause: 'piston-immovable', moved: false,
      ...pistonView(state) };
    return { drops: [], cause: 'piston-move',
      moved: true, ...pistonView(state) };
  }
  if ((opts.head || opts.part === 'head')
      && !state.extended)
    return { drops: [], cause: 'no-head',
      ...pistonView(state) };
  const tool = opts.tool || '';
  const noDrop = tool && !tool.includes('pickaxe');
  const cause = (opts.head || opts.part === 'head')
    ? 'head-break' : 'break';
  state.broken = true;
  state.powered = false;
  state.extended = false;
  state.front = state.front
    .filter((b) => b && b.id !== PISTON_HEAD_ID);
  return { drops: noDrop ? []
      : [{ id: state.id, count: 1 }],
    cause, ...pistonView(state) };
}


// Redstone repeater use (wiki Redstone Repeater
// page, Java model): crafted from 3 stone across
// the bottom, 2 redstone torches and 1 redstone
// dust between them, hardness 0, blast resistance
// 0, a pickaxe mines it and it drops itself, stack
// 64, faces one of 4 horizontal directions and
// needs a solid block below for support. Caller-
// input diode model like the lamp: the caller
// reports the signal at the back, and only the
// front ever emits, refreshed to full strength 15
// however weak the input was. Power from the sides
// or the front is blocked and never turns it on.
// The delay is 1 to 4 redstone ticks (2 to 8 game
// ticks); right-click (repeaterUse) cycles it
// 1, 2, 3, 4, 1. Turning on and off both wait the
// delay, and an input pulse shorter than the delay
// is extended: the output still turns on after the
// delay and stays on for a full delay. Locking: a
// powered repeater or comparator pointing into a
// side (opts.lockSignal) locks the current output
// state and clears any pending change; input
// changes while locked are ignored, and unlocking
// re-reads the current input and schedules the
// change after the delay. It is fragile: a piston
// push or pull drops it instead of moving it, and
// losing the support below drops it too. Not
// modeled: redstone wiring, world placement and
// games placing repeaters are caller inputs (the
// redstone world below wires repeaters in cells).
export const REPEATER_ID = 'repeater';
export const REPEATER_HARDNESS = 0;
export const REPEATER_BLAST_RESISTANCE = 0;
export const REPEATER_STACK = 64;
export const REPEATER_OUTPUT = 15;
export const REPEATER_DELAYS = [1, 2, 3, 4];
export const REPEATER_MIN_DELAY = 1;
export const REPEATER_MAX_DELAY = 4;
export const REPEATER_FACINGS = ['north', 'south',
  'east', 'west'];
export function repeaterDelayTicks(delay) {
  const d = Math.max(REPEATER_MIN_DELAY,
    Math.min(REPEATER_MAX_DELAY,
      Math.floor(delay ?? 1) || 1));
  return d * 2;
}
export function createRepeater(opts = {}) {
  const delay = Math.max(REPEATER_MIN_DELAY,
    Math.min(REPEATER_MAX_DELAY,
      Math.floor(opts.delay ?? 1) || 1));
  const powered = !!opts.powered || !!opts.output;
  const input = powered || !!opts.input
    || (opts.signal ?? 0) > 0;
  const state = { id: REPEATER_ID,
    facing: REPEATER_FACINGS.includes(opts.facing)
      ? opts.facing : 'east',
    delay, input, powered,
    locked: !!opts.locked,
    support: opts.support !== false,
    broken: false, ticks: 0,
    outputSince: powered ? 0 : null, pending: [] };
  if (input && !powered && !state.locked)
    state.pending.push({ to: true,
      at: repeaterDelayTicks(delay) });
  return state;
}
export function repeaterSignal(state, opts = {}) {
  if (!state || state.broken || !state.powered)
    return 0;
  const dir = opts.direction || opts.facing
    || opts.side;
  if (dir && dir !== state.facing) return 0;
  return REPEATER_OUTPUT;
}
const repeaterView = (state) => ({
  id: state?.broken ? null : REPEATER_ID,
  facing: state?.facing || 'east',
  delay: state?.delay ?? 1,
  delayTicks: repeaterDelayTicks(state?.delay),
  input: !!state?.input && !state?.broken,
  powered: !!state?.powered && !state?.broken,
  output: repeaterSignal(state),
  locked: !!state?.locked && !state?.broken,
  pending: (state?.pending || []).length,
  nextIn: state?.pending?.length
    ? Math.min(...state.pending.map((e) => e.at))
      - (state.ticks || 0) : null,
  support: state?.support !== false,
  broken: !!state?.broken });
function repeaterDrop(state, cause) {
  state.broken = true;
  state.powered = false;
  state.input = false;
  state.locked = false;
  state.pending = [];
  return { drops: [{ id: REPEATER_ID, count: 1 }],
    cause, ...repeaterView(state) };
}
function repeaterScheduleOn(state) {
  state.pending = state.pending
    .filter((e) => e.to);
  if (state.powered
      || state.pending.some((e) => e.to)) return;
  state.pending.push({ to: true,
    at: state.ticks + repeaterDelayTicks(state.delay) });
}
function repeaterScheduleOff(state) {
  if (state.pending.some((e) => !e.to)) return;
  const d = repeaterDelayTicks(state.delay);
  const on = state.pending.find((e) => e.to);
  if (on) {
    // Short pulse: still turn on, stay on a delay.
    state.pending.push({ to: false, at: on.at + d });
  } else if (state.powered) {
    state.pending.push({ to: false,
      at: Math.max(state.ticks + d,
        (state.outputSince ?? state.ticks) + d) });
  }
}
// Report the signal at the back (0 to 15, or
// opts.powered / opts.input). opts.sideSignal and
// opts.frontSignal are blocked by the diode and
// never activate it. opts.lockSignal is a powered
// repeater or comparator pointing into a side:
// while it is on the output state is locked.
// opts.support false drops the repeater.
export function repeaterPower(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    observerUpdate: false, ...repeaterView(state) });
  if (!state || state.broken) return fail('no-repeater');
  if (opts.support === false) {
    state.support = false;
    return { ok: false, reason: 'support-loss',
      observerUpdate: true,
      ...repeaterDrop(state, 'support-loss') };
  }
  const clamp = (v) => Math.max(0, Math.min(15,
    Math.floor(v ?? 0)));
  const signal = clamp(opts.signal
    ?? (opts.powered || opts.input ? 15 : 0));
  const input = signal > 0;
  const wasInput = !!state.input;
  state.input = input;
  let lockChanged = false;
  if ('lockSignal' in opts || 'locked' in opts) {
    const locked = 'locked' in opts ? !!opts.locked
      : clamp(opts.lockSignal) > 0;
    lockChanged = locked !== !!state.locked;
    state.locked = locked;
    if (locked) state.pending = [];
  }
  if (state.locked)
    return { ok: true,
      reason: lockChanged ? 'locked' : 'held-locked',
      signal, observerUpdate: lockChanged,
      ...repeaterView(state) };
  if (lockChanged) {
    // Unlocked: re-read the current input.
    if (input && !state.powered)
      repeaterScheduleOn(state);
    if (!input && state.powered)
      repeaterScheduleOff(state);
    return { ok: true, reason: 'unlocked', signal,
      observerUpdate: true, ...repeaterView(state) };
  }
  if (input && !wasInput) repeaterScheduleOn(state);
  if (!input && wasInput) repeaterScheduleOff(state);
  const blocked = clamp(opts.sideSignal) > 0
    || clamp(opts.frontSignal) > 0;
  return { ok: true,
    reason: state.pending.length ? 'pending'
      : state.powered ? 'on' : 'off',
    signal, diodeBlocked: blocked,
    observerUpdate: false, ...repeaterView(state) };
}
// Right-click: cycle the delay 1, 2, 3, 4, 1
// redstone ticks. A pending change keeps the
// schedule it was made with.
export function repeaterUse(state) {
  if (!state || state.broken)
    return { ok: false, reason: 'no-repeater',
      observerUpdate: false, ...repeaterView(state) };
  state.delay = state.delay >= REPEATER_MAX_DELAY
    ? REPEATER_MIN_DELAY : state.delay + 1;
  return { ok: true, reason: 'delay-' + state.delay,
    observerUpdate: true, ...repeaterView(state) };
}
// Advance game ticks, applying scheduled output
// changes in order (on and off both wait the delay,
// short pulses come out a full delay long).
export function tickRepeater(state, ticks = 1) {
  if (!state || state.broken)
    return { ok: false, reason: 'no-repeater',
      observerUpdate: false, ...repeaterView(state) };
  let left = Math.max(0, Math.floor(ticks));
  let observerUpdate = false;
  while (left-- > 0) {
    state.ticks = (state.ticks || 0) + 1;
    const due = state.pending
      .filter((e) => e.at <= state.ticks)
      .sort((a, b) => a.at - b.at);
    state.pending = state.pending
      .filter((e) => e.at > state.ticks);
    for (const e of due) {
      if (e.to !== state.powered) {
        state.powered = e.to;
        state.outputSince = e.to ? e.at : null;
        observerUpdate = true;
      }
    }
  }
  return { ok: true,
    reason: state.locked ? 'locked'
      : state.pending.length ? 'pending'
      : state.powered ? 'on' : 'off',
    ticks: state.ticks, observerUpdate,
    ...repeaterView(state) };
}
export function repeaterBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...repeaterView(state) };
  if (opts.piston)
    return repeaterDrop(state, 'piston-drop');
  if (opts.support === false || opts.supportLoss) {
    state.support = false;
    return repeaterDrop(state, 'support-loss');
  }
  return repeaterDrop(state, 'break');
}


// Redstone comparator use (wiki Redstone Comparator
// page, Java model): crafted from 3 redstone torches,
// 1 nether quartz and 3 stone, hardness 0, blast
// resistance 0, a pickaxe mines it and it drops itself,
// stack 64, faces one of 4 horizontal directions and
// needs a solid block below for support. Caller-input
// model like the repeater: the caller reports the rear
// signal (opts.signal / rearSignal, or containerSignal
// for a container behind it, read with the container
// comparator values above) and the side signals
// (opts.sideSignal, or leftSignal / rightSignal, the
// stronger side wins). Compare mode (front torch off,
// the default): the front emits the rear strength when
// rear >= side, else 0. Subtract mode (front torch on,
// right-click comparatorUse toggles): the front emits
// rear - side, floored at 0. Only the front ever emits,
// strength is preserved, never refreshed to 15. Output
// changes wait 1 redstone tick (2 game ticks). Fragile:
// a piston push or pull drops it instead of moving it,
// and losing the support below drops it too. Not
// modeled: redstone wiring, world placement, reading a
// container itself and games placing comparators are
// caller inputs.
export const COMPARATOR_ID = 'comparator';
export const COMPARATOR_HARDNESS = 0;
export const COMPARATOR_BLAST_RESISTANCE = 0;
export const COMPARATOR_STACK = 64;
export const COMPARATOR_DELAY_TICKS = 2;
export const COMPARATOR_MODES = ['compare', 'subtract'];
export const COMPARATOR_FACINGS = ['north', 'south',
  'east', 'west'];
const comparatorClamp = (v) => Math.max(0, Math.min(15,
  Math.floor(v ?? 0) || 0));
export function comparatorOutputFor(rear, side, mode) {
  const r = comparatorClamp(rear);
  const s = comparatorClamp(side);
  return mode === 'subtract'
    ? Math.max(0, r - s) : (r >= s ? r : 0);
}
export function createComparator(opts = {}) {
  const rear = comparatorClamp(opts.rearSignal
    ?? opts.containerSignal ?? opts.signal ?? 0);
  const left = comparatorClamp(opts.leftSignal
    ?? opts.sideSignal ?? 0);
  const right = comparatorClamp(opts.rightSignal
    ?? opts.sideSignal ?? 0);
  const mode = COMPARATOR_MODES.includes(opts.mode)
    ? opts.mode : 'compare';
  const output = comparatorClamp(opts.output ?? 0);
  const state = { id: COMPARATOR_ID,
    facing: COMPARATOR_FACINGS.includes(opts.facing)
      ? opts.facing : 'east',
    mode, rear, left, right, output,
    support: opts.support !== false,
    broken: false, ticks: 0, pending: [] };
  const target = comparatorOutputFor(rear,
    Math.max(left, right), mode);
  if (target !== output)
    state.pending.push({ to: target,
      at: COMPARATOR_DELAY_TICKS });
  return state;
}
export function comparatorSignal(state, opts = {}) {
  if (!state || state.broken) return 0;
  const dir = opts.direction || opts.facing
    || opts.side;
  if (dir && dir !== state.facing) return 0;
  return comparatorClamp(state.output);
}
const comparatorView = (state) => ({
  id: state?.broken ? null : COMPARATOR_ID,
  facing: state?.facing || 'east',
  mode: state?.mode || 'compare',
  rear: state?.broken ? 0 : comparatorClamp(state?.rear),
  side: state?.broken ? 0 : Math.max(
    comparatorClamp(state?.left),
    comparatorClamp(state?.right)),
  output: comparatorSignal(state),
  powered: comparatorSignal(state) > 0,
  pending: (state?.pending || []).length,
  nextIn: state?.pending?.length
    ? Math.min(...state.pending.map((e) => e.at))
      - (state.ticks || 0) : null,
  support: state?.support !== false,
  broken: !!state?.broken });
function comparatorDrop(state, cause) {
  state.broken = true;
  state.output = 0;
  state.pending = [];
  return { drops: [{ id: COMPARATOR_ID, count: 1 }],
    cause, ...comparatorView(state) };
}
function comparatorSchedule(state) {
  const target = comparatorOutputFor(state.rear,
    Math.max(state.left, state.right), state.mode);
  state.pending = target === state.output ? []
    : [{ to: target,
        at: state.ticks + COMPARATOR_DELAY_TICKS }];
  return target;
}
// Report rear and side signals (0 to 15 each, clamped).
// Unreported inputs keep their last value, so a caller
// can update one side at a time. opts.support false
// drops the comparator.
export function comparatorPower(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    observerUpdate: false, ...comparatorView(state) });
  if (!state || state.broken)
    return fail('no-comparator');
  if (opts.support === false) {
    state.support = false;
    return { ok: false, reason: 'support-loss',
      observerUpdate: true,
      ...comparatorDrop(state, 'support-loss') };
  }
  if ('signal' in opts || 'rearSignal' in opts
      || 'containerSignal' in opts)
    state.rear = comparatorClamp(opts.rearSignal
      ?? opts.containerSignal ?? opts.signal);
  if ('sideSignal' in opts) {
    state.left = comparatorClamp(opts.sideSignal);
    state.right = comparatorClamp(opts.sideSignal);
  }
  if ('leftSignal' in opts)
    state.left = comparatorClamp(opts.leftSignal);
  if ('rightSignal' in opts)
    state.right = comparatorClamp(opts.rightSignal);
  const target = comparatorSchedule(state);
  return { ok: true,
    reason: state.pending.length ? 'pending'
      : state.output > 0 ? 'on' : 'off',
    target, observerUpdate: false,
    ...comparatorView(state) };
}
// Right-click: toggle compare / subtract mode. The new
// output still waits the 1 redstone tick delay.
export function comparatorUse(state) {
  if (!state || state.broken)
    return { ok: false, reason: 'no-comparator',
      observerUpdate: false, ...comparatorView(state) };
  state.mode = state.mode === 'compare'
    ? 'subtract' : 'compare';
  const target = comparatorSchedule(state);
  return { ok: true, reason: state.mode, target,
    observerUpdate: true, ...comparatorView(state) };
}
// Advance game ticks, applying the scheduled output
// change once the 2 tick delay has passed.
export function tickComparator(state, ticks = 1) {
  if (!state || state.broken)
    return { ok: false, reason: 'no-comparator',
      observerUpdate: false, ...comparatorView(state) };
  let left = Math.max(0, Math.floor(ticks));
  let observerUpdate = false;
  while (left-- > 0) {
    state.ticks = (state.ticks || 0) + 1;
    const due = state.pending
      .filter((e) => e.at <= state.ticks);
    state.pending = state.pending
      .filter((e) => e.at > state.ticks);
    for (const e of due) {
      if (e.to !== state.output) {
        state.output = e.to;
        observerUpdate = true;
      }
    }
  }
  return { ok: true,
    reason: state.pending.length ? 'pending'
      : state.output > 0 ? 'on' : 'off',
    ticks: state.ticks, observerUpdate,
    ...comparatorView(state) };
}
export function comparatorBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...comparatorView(state) };
  if (opts.piston)
    return comparatorDrop(state, 'piston-drop');
  if (opts.support === false || opts.supportLoss) {
    state.support = false;
    return comparatorDrop(state, 'support-loss');
  }
  return comparatorDrop(state, 'break');
}


// Lever use (wiki Lever page, Java model): crafted
// from 1 stick over 1 cobblestone, hardness 0.5,
// blast resistance 0.5, any tool or hand mines it
// and it drops itself, stack 64. Attaches to the
// floor, a wall or the ceiling (face) with a
// horizontal facing, needs that support block.
// Right-click leverUse toggles it instantly, no
// delay, and stays until toggled again: on emits
// signal 15, off emits 0. On strongly powers the
// block it is attached to and weakly powers the
// other adjacent blocks, so dust next to it lights
// but does not pass power through a weakly powered
// block. Toggling is a block update an observer
// sees. Fragile: a piston push or pull drops it
// instead of moving it, and losing the support
// drops it too. Projectiles do not toggle it.
// Not modeled: redstone wiring, world placement
// and games placing levers are caller inputs.
export const LEVER_ID = 'lever';
export const LEVER_HARDNESS = 0.5;
export const LEVER_BLAST_RESISTANCE = 0.5;
export const LEVER_STACK = 64;
export const LEVER_SIGNAL = 15;
export const LEVER_FACES = ['floor', 'wall',
  'ceiling'];
export const LEVER_FACINGS = ['north', 'south',
  'east', 'west'];
export function createLever(opts = {}) {
  return { id: LEVER_ID,
    face: LEVER_FACES.includes(opts.face)
      ? opts.face : 'wall',
    facing: LEVER_FACINGS.includes(opts.facing)
      ? opts.facing : 'east',
    on: !!opts.on,
    support: opts.support !== false,
    broken: false, toggles: 0 };
}
export function leverSignal(state, opts = {}) {
  if (!state || state.broken || !state.on) return 0;
  return LEVER_SIGNAL;
}
const leverView = (state) => ({
  id: state?.broken ? null : LEVER_ID,
  face: state?.face || 'wall',
  facing: state?.facing || 'east',
  on: !!state?.on && !state?.broken,
  output: leverSignal(state),
  strongSignal: leverSignal(state),
  weakSignal: leverSignal(state),
  powered: leverSignal(state) > 0,
  toggles: state?.toggles || 0,
  support: state?.support !== false,
  broken: !!state?.broken });
function leverDrop(state, cause) {
  state.broken = true;
  state.on = false;
  return { drops: [{ id: LEVER_ID, count: 1 }],
    cause, ...leverView(state) };
}
// Right-click: toggle on or off at once. Sneaking
// with an item in hand places instead (caller
// input, opts.sneaking with opts.placing).
export function leverUse(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    observerUpdate: false, ...leverView(state) });
  if (!state || state.broken)
    return fail('no-lever');
  if (opts.support === false) {
    state.support = false;
    return { ok: false, reason: 'support-loss',
      observerUpdate: true,
      ...leverDrop(state, 'support-loss') };
  }
  if (opts.sneaking && opts.placing)
    return fail('placing');
  if (opts.projectile) return fail('projectile');
  state.on = !state.on;
  state.toggles = (state.toggles || 0) + 1;
  return { ok: true,
    reason: state.on ? 'on' : 'off',
    observerUpdate: true, ...leverView(state) };
}
export function leverBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...leverView(state) };
  if (opts.piston)
    return leverDrop(state, 'piston-drop');
  if (opts.support === false || opts.supportLoss) {
    state.support = false;
    return leverDrop(state, 'support-loss');
  }
  return leverDrop(state, 'break');
}

// Button use (wiki Button page, Java model): stone
// from 1 stone, wooden from 1 plank, polished
// blackstone from 1 polished blackstone, hardness
// 0.5, blast resistance 0.5, stack 64, pickaxe for
// stone kinds and axe for wooden mine it fastest
// and it drops itself. Attaches to floor, wall or
// ceiling with a horizontal facing, needs that
// support. Right-click presses: emits signal 15,
// strongly powering the attached block and weakly
// the other adjacent blocks, then releases itself
// after 10 game ticks (stone kinds) or 15 game
// ticks (wooden). Pressing again while pressed
// does nothing and does not extend the pulse. An
// arrow or trident stuck in a wooden button keeps
// it pressed until the projectile is gone; stone
// kinds ignore projectiles. Sneak-placing does not
// press. Press and release are block updates an
// observer sees. Fragile: piston push or pull and
// losing the support drop it, breaking drops
// itself. Not modeled: redstone wiring, world
// placement and games placing buttons are caller
// inputs.
export const BUTTON_KINDS = {
  stone: { id: 'stone_button', ticks: 10,
    projectile: false, tool: 'pickaxe' },
  wood: { id: 'oak_button', ticks: 15,
    projectile: true, tool: 'axe' },
  polished_blackstone: {
    id: 'polished_blackstone_button', ticks: 10,
    projectile: false, tool: 'pickaxe' } };
export const BUTTON_HARDNESS = 0.5;
export const BUTTON_BLAST_RESISTANCE = 0.5;
export const BUTTON_STACK = 64;
export const BUTTON_SIGNAL = 15;
export const BUTTON_FACES = LEVER_FACES;
export const BUTTON_FACINGS = LEVER_FACINGS;
export function createButton(opts = {}) {
  const kind = BUTTON_KINDS[opts.kind]
    ? opts.kind : 'stone';
  return { id: BUTTON_KINDS[kind].id, kind,
    face: BUTTON_FACES.includes(opts.face)
      ? opts.face : 'wall',
    facing: BUTTON_FACINGS.includes(opts.facing)
      ? opts.facing : 'east',
    pressed: false, ticksLeft: 0, arrowStuck: false,
    support: opts.support !== false,
    broken: false, presses: 0 };
}
export function buttonSignal(state) {
  if (!state || state.broken || !state.pressed)
    return 0;
  return BUTTON_SIGNAL;
}
const buttonView = (state) => ({
  id: state?.broken ? null
    : (state?.id || 'stone_button'),
  kind: state?.kind || 'stone',
  face: state?.face || 'wall',
  facing: state?.facing || 'east',
  pressed: !!state?.pressed && !state?.broken,
  output: buttonSignal(state),
  strongSignal: buttonSignal(state),
  weakSignal: buttonSignal(state),
  powered: buttonSignal(state) > 0,
  ticksLeft: state?.ticksLeft || 0,
  arrowStuck: !!state?.arrowStuck,
  presses: state?.presses || 0,
  support: state?.support !== false,
  broken: !!state?.broken });
function buttonDrop(state, cause) {
  state.broken = true;
  state.pressed = false;
  state.ticksLeft = 0;
  state.arrowStuck = false;
  return { drops: [{ id: state.id, count: 1 }],
    cause, ...buttonView(state) };
}
export function buttonUse(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    observerUpdate: false, ...buttonView(state) });
  if (!state || state.broken)
    return fail('no-button');
  if (opts.support === false) {
    state.support = false;
    return { ok: false, reason: 'support-loss',
      observerUpdate: true,
      ...buttonDrop(state, 'support-loss') };
  }
  if (opts.sneaking && opts.placing)
    return fail('placing');
  const def = BUTTON_KINDS[state.kind]
    || BUTTON_KINDS.stone;
  if (opts.projectile && !def.projectile)
    return fail('projectile');
  if (state.pressed) return fail('already-pressed');
  state.pressed = true;
  state.arrowStuck = !!opts.projectile;
  state.ticksLeft = state.arrowStuck
    ? 0 : def.ticks;
  state.presses = (state.presses || 0) + 1;
  return { ok: true,
    reason: state.arrowStuck
      ? 'arrow-pressed' : 'pressed',
    observerUpdate: true, ...buttonView(state) };
}
// One game tick: count the pulse down and release
// at zero. A stuck arrow holds a wooden button
// until the caller reports it gone.
export function tickButton(state, opts = {}) {
  const idle = (reason) => ({ ok: false, reason,
    observerUpdate: false, ...buttonView(state) });
  if (!state || state.broken)
    return idle('no-button');
  if (!state.pressed) return idle('not-pressed');
  if (state.arrowStuck) {
    if (opts.arrowStuck !== false)
      return idle('arrow-held');
    state.arrowStuck = false;
    state.pressed = false;
    return { ok: true, reason: 'released',
      observerUpdate: true, ...buttonView(state) };
  }
  state.ticksLeft -= 1;
  if (state.ticksLeft > 0) return idle('ticking');
  state.ticksLeft = 0;
  state.pressed = false;
  return { ok: true, reason: 'released',
    observerUpdate: true, ...buttonView(state) };
}
export function buttonBreak(state, opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...buttonView(state) };
  if (opts.piston)
    return buttonDrop(state, 'piston-drop');
  if (opts.support === false || opts.supportLoss) {
    state.support = false;
    return buttonDrop(state, 'support-loss');
  }
  return buttonDrop(state, 'break');
}

// Pressure plate use (wiki Pressure Plate page,
// Java model): crafted from 2 matching material
// side by side (planks, stone, polished
// blackstone, gold ingots for light weighted,
// iron ingots for heavy weighted), hardness 0.5,
// blast resistance 0.5, stacks to 64, sits only
// on top of a support block, never side or
// bottom. Non-solid, 1/16 block high inactive
// and 1/32 active. Stone kinds activate only
// for players, mobs and armor stands; wooden
// and weighted kinds for all entities except
// snowballs, spectators and markers. Stone and
// wooden emit 15; light weighted emits the
// entity count capped at 15; heavy weighted
// emits ceil(count/10) capped at 15. While
// active it weakly powers direct neighbors and
// strongly powers the block below. After the
// last entity leaves it releases after 20 game
// ticks (stone/wooden) or 10 (weighted). Water
// and lava do not break it. Fragile: piston
// push or pull and losing support drop it,
// breaking drops itself. Caller reports the
// entities intersecting the plate each tick.
// Not modeled: redstone wiring, world placement
// and games placing plates are caller inputs.
export const PRESSURE_PLATE_KINDS = {
  stone: { id: 'stone_pressure_plate',
    detects: 'living', releaseTicks: 20,
    craft: ['stone', 2] },
  wood: { id: 'oak_pressure_plate',
    detects: 'all', releaseTicks: 20,
    craft: ['planks', 2] },
  polished_blackstone: {
    id: 'polished_blackstone_pressure_plate',
    detects: 'living', releaseTicks: 20,
    craft: ['polished_blackstone', 2] },
  light_weighted: {
    id: 'light_weighted_pressure_plate',
    detects: 'all', releaseTicks: 10,
    craft: ['gold_ingot', 2] },
  heavy_weighted: {
    id: 'heavy_weighted_pressure_plate',
    detects: 'all', releaseTicks: 10,
    craft: ['iron_ingot', 2] } };
export const PRESSURE_PLATE_HARDNESS = 0.5;
export const PRESSURE_PLATE_BLAST_RESISTANCE = 0.5;
export const PRESSURE_PLATE_STACK = 64;
export const PRESSURE_PLATE_HEIGHT_OFF = 0.0625;
export const PRESSURE_PLATE_HEIGHT_ON = 0.03125;
const PLATE_LIVING = ['player', 'mob',
  'armor_stand'];
const PLATE_NEVER = ['snowball', 'spectator',
  'marker'];
export function createPressurePlate(opts = {}) {
  const kind = PRESSURE_PLATE_KINDS[opts.kind]
    ? opts.kind : 'stone';
  return { id: PRESSURE_PLATE_KINDS[kind].id, kind,
    pressed: false, signal: 0, entities: 0,
    emptyTicks: 0,
    support: opts.support !== false,
    broken: false, activations: 0 };
}
export function pressurePlateSignal(state) {
  if (!state || state.broken) return 0;
  return state.signal || 0;
}
function plateEligible(state, opts) {
  const def = PRESSURE_PLATE_KINDS[state.kind]
    || PRESSURE_PLATE_KINDS.stone;
  const list = Array.isArray(opts.entities)
    ? opts.entities : null;
  if (!list) return Math.max(0,
    Math.floor(opts.count || 0));
  return list.filter((e) => {
    const t = typeof e === 'string' ? e : e?.type;
    if (PLATE_NEVER.includes(t)) return false;
    return def.detects === 'all'
      || PLATE_LIVING.includes(t);
  }).length;
}
function plateSignalFor(kind, n) {
  if (n <= 0) return 0;
  if (kind === 'light_weighted')
    return Math.min(15, n);
  if (kind === 'heavy_weighted')
    return Math.min(15, Math.ceil(n / 10));
  return 15;
}
const plateView = (state) => ({
  id: state?.broken ? null
    : (state?.id || 'stone_pressure_plate'),
  kind: state?.kind || 'stone',
  pressed: !!state?.pressed && !state?.broken,
  output: pressurePlateSignal(state),
  strongSignal: pressurePlateSignal(state),
  weakSignal: pressurePlateSignal(state),
  powered: pressurePlateSignal(state) > 0,
  entities: state?.entities || 0,
  emptyTicks: state?.emptyTicks || 0,
  height: state?.pressed
    ? PRESSURE_PLATE_HEIGHT_ON
    : PRESSURE_PLATE_HEIGHT_OFF,
  activations: state?.activations || 0,
  support: state?.support !== false,
  broken: !!state?.broken });
function plateDrop(state, cause) {
  state.broken = true;
  state.pressed = false;
  state.signal = 0;
  state.entities = 0;
  return { drops: [{ id: state.id, count: 1 }],
    cause, ...plateView(state) };
}
export function pressurePlateUse(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    observerUpdate: false, ...plateView(state) });
  if (!state || state.broken)
    return fail('no-plate');
  if (opts.support === false) {
    state.support = false;
    return { ok: false, reason: 'support-loss',
      observerUpdate: true,
      ...plateDrop(state, 'support-loss') };
  }
  const n = plateEligible(state, opts);
  if (n <= 0) return fail('no-entity');
  const sig = plateSignalFor(state.kind, n);
  const changed = sig !== state.signal;
  if (!state.pressed)
    state.activations = (state.activations || 0) + 1;
  state.pressed = true;
  state.signal = sig;
  state.entities = n;
  state.emptyTicks = 0;
  return { ok: true, reason: 'pressed',
    observerUpdate: changed, ...plateView(state) };
}
// One game tick with the caller entity report:
// still occupied refreshes the signal, empty
// counts toward the release delay.
export function tickPressurePlate(state, opts = {}) {
  const idle = (reason) => ({ ok: false, reason,
    observerUpdate: false, ...plateView(state) });
  if (!state || state.broken)
    return idle('no-plate');
  const n = plateEligible(state, opts);
  if (n > 0) {
    const r = pressurePlateUse(state,
      { count: n });
    return { ...r, reason: 'held' };
  }
  if (!state.pressed) return idle('not-pressed');
  state.entities = 0;
  state.emptyTicks += 1;
  const def = PRESSURE_PLATE_KINDS[state.kind]
    || PRESSURE_PLATE_KINDS.stone;
  if (state.emptyTicks < def.releaseTicks)
    return idle('releasing');
  state.pressed = false;
  state.signal = 0;
  state.emptyTicks = 0;
  return { ok: true, reason: 'released',
    observerUpdate: true, ...plateView(state) };
}
export function pressurePlateBreak(state,
    opts = {}) {
  if (!state || state.broken) return { drops: [],
    ...plateView(state) };
  if (opts.water || opts.lava)
    return { drops: [], cause: 'fluid-safe',
      ...plateView(state) };
  if (opts.piston)
    return plateDrop(state, 'piston-drop');
  if (opts.support === false || opts.supportLoss) {
    state.support = false;
    return plateDrop(state, 'support-loss');
  }
  return plateDrop(state, 'break');
}



// Redstone torch use (wiki Redstone Torch page,
// Java model): crafted from 1 redstone dust
// above 1 stick, yields 1, hardness 0, blast
// resistance 0, stacks to 64, light 7 lit and
// 0 unlit or burned out. Placed on top of a
// block or on the side of a block, never on
// the underside or ceiling, and needs that
// support. A lit torch emits 15, strongly
// powering the block above it and weakly the
// adjacent blocks except its attachment
// block, which it never powers. Inversion:
// when the attachment block receives power
// the torch turns off after 1 redstone tick
// (2 game ticks), and when that power is
// removed it turns back on after the same
// delay; held input does not retoggle or
// extend the delay. Burnout: toggling more
// than 8 times within 60 game ticks (the 9th
// toggle in the window) burns it out: it
// stays unlit, fizz and smoke show, and input
// is ignored until a block update reaches it;
// that update relights it and clears the
// toggle history if the attachment is
// unpowered, and leaves it burned out while
// the attachment is powered. Fragile: losing
// support, a piston push or pull and water
// drop it, lava destroys it with no drop,
// breaking drops itself. Caller reports the
// attachment power. Not modeled: redstone
// wiring, world placement and games placing
// torches are caller inputs.
export const REDSTONE_TORCH_ID =
  'redstone_torch';
export const REDSTONE_TORCH_CRAFT =
  ['redstone_dust', 'stick'];
export const REDSTONE_TORCH_YIELD = 1;
export const REDSTONE_TORCH_HARDNESS = 0;
export const REDSTONE_TORCH_BLAST_RESISTANCE = 0;
export const REDSTONE_TORCH_STACK = 64;
export const REDSTONE_TORCH_SIGNAL = 15;
export const REDSTONE_TORCH_LIGHT_LIT = 7;
export const REDSTONE_TORCH_LIGHT_UNLIT = 0;
export const REDSTONE_TORCH_DELAY_TICKS = 2;
export const REDSTONE_TORCH_BURNOUT_TOGGLES = 8;
export const REDSTONE_TORCH_BURNOUT_WINDOW = 60;
export function createRedstoneTorch(opts = {}) {
  const raw = opts.face || opts.placement
    || 'top';
  const face = raw === 'wall' ? 'side'
    : raw === 'floor' ? 'top' : raw;
  const placed = (face === 'top'
    || face === 'side')
    && opts.support !== false;
  const powered = !!opts.attachmentPowered;
  return { id: REDSTONE_TORCH_ID, face, placed,
    support: opts.support !== false,
    lit: placed && !powered,
    attachmentPowered: powered,
    burnedOut: false, fizz: false,
    pendingTicks: 0, pendingLit: null,
    tickCount: 0, toggleHistory: [],
    totalToggles: 0, broken: false };
}
export function redstoneTorchSignal(state) {
  if (!state || state.broken || !state.placed
      || !state.lit || state.burnedOut)
    return 0;
  return REDSTONE_TORCH_SIGNAL;
}
const torchView = (state) => ({
  id: state?.broken || !state?.placed ? null
    : REDSTONE_TORCH_ID,
  face: state?.face || 'top',
  placed: !!state?.placed && !state?.broken,
  lit: !!state?.lit && !!state?.placed
    && !state?.broken && !state?.burnedOut,
  burnedOut: !!state?.burnedOut,
  fizz: !!state?.fizz, smoke: !!state?.fizz,
  output: redstoneTorchSignal(state),
  strongSignal: redstoneTorchSignal(state),
  weakSignal: redstoneTorchSignal(state),
  attachmentSignal: 0,
  light: redstoneTorchSignal(state)
    ? REDSTONE_TORCH_LIGHT_LIT
    : REDSTONE_TORCH_LIGHT_UNLIT,
  attachmentPowered:
    !!state?.attachmentPowered,
  pendingTicks: state?.pendingTicks || 0,
  toggles: state?.toggleHistory?.length || 0,
  totalToggles: state?.totalToggles || 0,
  support: state?.support !== false,
  broken: !!state?.broken });
function torchDrop(state, cause, drop = true) {
  const wasPlaced = state.placed;
  state.broken = true;
  state.lit = false;
  state.pendingTicks = 0;
  state.pendingLit = null;
  return { drops: drop && wasPlaced
      ? [{ id: REDSTONE_TORCH_ID, count: 1 }]
      : [],
    cause, ...torchView(state) };
}
export function redstoneTorchUse(state,
    opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    observerUpdate: false, ...torchView(state) });
  if (!state || state.broken)
    return fail('no-torch');
  if (!state.placed)
    return fail(state.face === 'ceiling'
      || state.face === 'underside'
      || state.face === 'bottom'
      ? 'ceiling-refused' : 'no-support');
  if (opts.support === false
      || opts.supportLoss) {
    state.support = false;
    return { ok: false, reason: 'support-loss',
      observerUpdate: true,
      ...torchDrop(state, 'support-loss') };
  }
  const powered = opts.attachmentPowered
    ?? opts.powered ?? opts.input
    ?? state.attachmentPowered;
  state.attachmentPowered = !!powered;
  if (state.burnedOut)
    return fail('burned-out');
  const desired = !state.attachmentPowered;
  if (desired === state.lit) {
    state.pendingTicks = 0;
    state.pendingLit = null;
    return { ok: true, reason: 'held',
      observerUpdate: false,
      ...torchView(state) };
  }
  if (state.pendingLit === desired
      && state.pendingTicks > 0)
    return { ok: true, reason: 'pending',
      observerUpdate: false,
      ...torchView(state) };
  state.pendingLit = desired;
  state.pendingTicks =
    REDSTONE_TORCH_DELAY_TICKS;
  return { ok: true, reason: 'scheduled',
    observerUpdate: false, ...torchView(state) };
}
// One game tick. Caller may pass the current
// attachment power; it is read first, then
// the pending delay advances by one tick.
export function tickRedstoneTorch(state,
    opts = {}) {
  const idle = (reason) => ({ ok: false, reason,
    observerUpdate: false, ...torchView(state) });
  if (!state || state.broken || !state.placed)
    return idle('no-torch');
  if (opts.attachmentPowered !== undefined
      || opts.powered !== undefined
      || opts.input !== undefined)
    redstoneTorchUse(state, opts);
  state.tickCount += 1;
  state.toggleHistory =
    state.toggleHistory.filter((t) =>
      t > state.tickCount
        - REDSTONE_TORCH_BURNOUT_WINDOW);
  if (state.burnedOut) return idle('burned-out');
  if (!state.pendingTicks
      || state.pendingLit === null)
    return idle('held');
  state.pendingTicks -= 1;
  if (state.pendingTicks > 0)
    return idle('pending');
  state.lit = state.pendingLit;
  state.pendingLit = null;
  state.totalToggles += 1;
  state.toggleHistory.push(state.tickCount);
  if (state.toggleHistory.length
      > REDSTONE_TORCH_BURNOUT_TOGGLES) {
    state.burnedOut = true;
    state.fizz = true;
    state.lit = false;
    return { ok: true, reason: 'burned-out',
      observerUpdate: true, ...torchView(state) };
  }
  return { ok: true,
    reason: state.lit ? 'turned-on' : 'turned-off',
    observerUpdate: true, ...torchView(state) };
}
// Block update: the only way back from
// burnout. Relights when the attachment is
// unpowered and clears the toggle history;
// stays burned out while it is powered. On a
// healthy torch it re-reads the input.
export function redstoneTorchUpdate(state,
    opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    observerUpdate: false, ...torchView(state) });
  if (!state || state.broken || !state.placed)
    return fail('no-torch');
  const powered = opts.attachmentPowered
    ?? opts.powered ?? opts.input
    ?? state.attachmentPowered;
  state.attachmentPowered = !!powered;
  if (!state.burnedOut)
    return redstoneTorchUse(state,
      { attachmentPowered: powered });
  if (state.attachmentPowered)
    return fail('burned-out-powered');
  state.burnedOut = false;
  state.fizz = false;
  state.toggleHistory = [];
  state.pendingTicks = 0;
  state.pendingLit = null;
  state.lit = true;
  return { ok: true, reason: 'recovered',
    observerUpdate: true, ...torchView(state) };
}
export const redstoneTorchBlockUpdate =
  redstoneTorchUpdate;
export function redstoneTorchBreak(state,
    opts = {}) {
  if (!state || state.broken || !state.placed)
    return { drops: [], ...torchView(state) };
  if (opts.lava)
    return torchDrop(state, 'lava-destroyed',
      false);
  if (opts.water)
    return torchDrop(state, 'water-drop');
  if (opts.piston)
    return torchDrop(state, 'piston-drop');
  if (opts.support === false || opts.supportLoss) {
    state.support = false;
    return torchDrop(state, 'support-loss');
  }
  return torchDrop(state, 'break');
}

// Tripwire hook (wiki Tripwire Hook page,
// Java model): crafted from 1 iron ingot
// above 1 stick above 1 any planks in a
// column, yields 2, hardness 0, blast
// resistance 0, stacks to 64, breaks
// instantly with any tool or hand. Attaches
// to the side of a block, horizontal facing
// only, support required. A valid circuit
// is two hooks facing each other at the
// same level joined by a straight
// horizontal line of 1 to 40 string; then
// the hook is armed. While any entity
// touches the string (touching the hook
// itself does not count) both hooks emit
// 15, strongly powering their attachment
// blocks; the signal stops when the string
// is clear. Breaking the string without
// shears activates the hooks for 0.5 s
// (10 game ticks) and disarms the circuit;
// shears cut it silently with no signal.
// Breaking a hook or its attachment sends
// no signal. Fragile: support loss, piston
// push or pull and water drop it, lava
// destroys it with no drop, breaking drops
// itself. Caller reports the circuit and
// string contact. Not modeled: redstone
// wiring, world placement and games
// placing hooks are caller inputs.
export const TRIPWIRE_HOOK_ID = 'tripwire_hook';
export const TRIPWIRE_HOOK_CRAFT =
  ['iron_ingot', 'stick', 'planks'];
export const TRIPWIRE_HOOK_YIELD = 2;
export const TRIPWIRE_HOOK_HARDNESS = 0;
export const TRIPWIRE_HOOK_BLAST_RESISTANCE = 0;
export const TRIPWIRE_HOOK_STACK = 64;
export const TRIPWIRE_HOOK_SIGNAL = 15;
export const TRIPWIRE_HOOK_MIN_STRING = 1;
export const TRIPWIRE_HOOK_MAX_STRING = 40;
export const TRIPWIRE_HOOK_BREAK_PULSE_TICKS = 10;
const HOOK_FACINGS =
  ['north', 'south', 'east', 'west'];
export function createTripwireHook(opts = {}) {
  const facing = HOOK_FACINGS.includes(opts.facing)
    ? opts.facing : 'east';
  const support = opts.support !== false;
  return { id: TRIPWIRE_HOOK_ID, facing,
    placed: support, support, armed: false,
    triggered: false, stringLength: 0,
    pulseTicks: 0, broken: false };
}
export function tripwireHookSignal(state) {
  if (!state || state.broken || !state.placed
      || !state.triggered)
    return 0;
  return TRIPWIRE_HOOK_SIGNAL;
}
const hookView = (state) => ({
  id: state?.broken || !state?.placed ? null
    : TRIPWIRE_HOOK_ID,
  facing: state?.facing || 'east',
  placed: !!state?.placed && !state?.broken,
  armed: !!state?.armed && !state?.broken,
  triggered: !!state?.triggered
    && !state?.broken,
  output: tripwireHookSignal(state),
  strongSignal: tripwireHookSignal(state),
  weakSignal: tripwireHookSignal(state),
  stringLength: state?.stringLength || 0,
  pulseTicks: state?.pulseTicks || 0,
  support: state?.support !== false,
  broken: !!state?.broken });
function hookDrop(state, cause, drop = true) {
  const wasPlaced = state.placed;
  state.broken = true;
  state.armed = false;
  state.triggered = false;
  state.pulseTicks = 0;
  return { drops: drop && wasPlaced
      ? [{ id: TRIPWIRE_HOOK_ID, count: 1 }]
      : [],
    cause, ...hookView(state) };
}
export function tripwireHookUse(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    observerUpdate: false, ...hookView(state) });
  if (!state || state.broken)
    return fail('no-hook');
  if (!state.placed) return fail('no-support');
  if (opts.support === false
      || opts.supportLoss) {
    state.support = false;
    return { ok: false, reason: 'support-loss',
      observerUpdate: true,
      ...hookDrop(state, 'support-loss') };
  }
  if (opts.stringBroken || opts.cutString) {
    if (opts.shears) {
      const was = state.triggered;
      state.armed = false;
      state.triggered = false;
      state.pulseTicks = 0;
      state.stringLength = 0;
      return { ok: true,
        reason: 'disarmed-shears',
        observerUpdate: was, ...hookView(state) };
    }
    if (!state.armed) return fail('not-armed');
    state.armed = false;
    state.triggered = true;
    state.pulseTicks =
      TRIPWIRE_HOOK_BREAK_PULSE_TICKS;
    state.stringLength = 0;
    return { ok: true,
      reason: 'string-broken-pulse',
      observerUpdate: true, ...hookView(state) };
  }
  if (opts.stringLength !== undefined
      || opts.connect) {
    const len = opts.stringLength;
    const valid = Number.isInteger(len)
      && len >= TRIPWIRE_HOOK_MIN_STRING
      && len <= TRIPWIRE_HOOK_MAX_STRING
      && opts.oppositeFacing !== false
      && opts.straight !== false
      && opts.sameLevel !== false;
    if (!valid) {
      state.armed = false;
      return fail('invalid-circuit');
    }
    state.armed = true;
    state.stringLength = len;
    return { ok: true, reason: 'armed',
      observerUpdate: true, ...hookView(state) };
  }
  if (opts.disconnect) {
    state.armed = false;
    state.triggered = false;
    state.stringLength = 0;
    return { ok: true, reason: 'disconnected',
      observerUpdate: true, ...hookView(state) };
  }
  const touching = opts.entityTouching
    ?? opts.touching
    ?? (opts.entities !== undefined
      ? opts.entities > 0 : undefined);
  if (touching !== undefined) {
    if (!state.armed && !state.pulseTicks)
      return fail('not-armed');
    if (touching) {
      const was = state.triggered;
      state.triggered = true;
      return { ok: true,
        reason: was ? 'held' : 'triggered',
        observerUpdate: !was,
        ...hookView(state) };
    }
    if (state.pulseTicks > 0)
      return { ok: true, reason: 'pulse-held',
        observerUpdate: false,
        ...hookView(state) };
    const was = state.triggered;
    state.triggered = false;
    return { ok: true,
      reason: was ? 'released' : 'clear',
      observerUpdate: was, ...hookView(state) };
  }
  return { ok: true, reason: 'idle',
    observerUpdate: false, ...hookView(state) };
}
// One game tick: only the string-break pulse
// counts down; entity contact holds the
// signal with no timer.
export function tickTripwireHook(state) {
  if (!state || state.broken || !state.placed)
    return { ok: false, reason: 'no-hook',
      observerUpdate: false, ...hookView(state) };
  if (!state.pulseTicks)
    return { ok: true,
      reason: state.triggered ? 'held' : 'idle',
      observerUpdate: false, ...hookView(state) };
  state.pulseTicks -= 1;
  if (state.pulseTicks > 0)
    return { ok: true, reason: 'pulse',
      observerUpdate: false, ...hookView(state) };
  state.triggered = false;
  return { ok: true, reason: 'pulse-ended',
    observerUpdate: true, ...hookView(state) };
}
export function tripwireHookBreak(state,
    opts = {}) {
  if (!state || state.broken || !state.placed)
    return { drops: [], ...hookView(state) };
  if (opts.lava)
    return hookDrop(state, 'lava-destroyed',
      false);
  if (opts.water)
    return hookDrop(state, 'water-drop');
  if (opts.piston)
    return hookDrop(state, 'piston-drop');
  if (opts.support === false || opts.supportLoss) {
    state.support = false;
    return hookDrop(state, 'support-loss');
  }
  return hookDrop(state, 'break');
}

// Powered rail use (wiki Powered Rail page,
// Java model): 6 gold ingots in the side
// columns, 1 stick centre, 1 redstone dust
// below it, yields 6. Hardness 0.7, blast
// resistance 0.7, stack 64, pickaxe is the
// correct tool but any tool or hand drops
// itself. Placed only on top of a full solid
// block (or hopper, upside down slab or
// stairs), never side or bottom, straight
// or slanted, never curved. Redstone power
// activates it and propagates through
// connected powered rails up to 8 away from
// the source, so one source lights up to 17
// in a line. Active: a moving minecart with
// speed over 0.01 gains 0.06 per tick along
// its direction, capped at 8 blocks a
// second per axis; a still cart is launched
// away from a solid opaque block the rail
// faces. Inactive: brakes a moving cart,
// usually stopping it within one block even
// downhill. Fragile: support loss and water
// drop it, piston into no floor drops it,
// lava destroys it with no drop. Caller
// reports power, cart and facing block. Not
// modeled: rail joining, cart physics loop,
// wiring and games placing rails.
export const POWERED_RAIL_ID = 'powered_rail';
export const POWERED_RAIL_CRAFT =
  ['gold_ingot', 'stick', 'redstone_dust'];
export const POWERED_RAIL_CRAFT_COUNTS =
  { gold_ingot: 6, stick: 1, redstone_dust: 1 };
export const POWERED_RAIL_YIELD = 6;
export const POWERED_RAIL_HARDNESS = 0.7;
export const POWERED_RAIL_BLAST_RESISTANCE = 0.7;
export const POWERED_RAIL_STACK = 64;
export const POWERED_RAIL_PROPAGATION = 8;
export const POWERED_RAIL_BOOST_PER_TICK = 0.06;
export const POWERED_RAIL_MAX_SPEED = 8;
export const POWERED_RAIL_MIN_BOOST_SPEED = 0.01;
const RAIL_AXES = ['north-south', 'east-west'];
export function createPoweredRail(opts = {}) {
  const support = opts.support !== false;
  return { id: POWERED_RAIL_ID,
    axis: RAIL_AXES.includes(opts.axis)
      ? opts.axis : 'east-west',
    slanted: !!opts.slanted,
    placed: support, support,
    powered: false, broken: false };
}
export function poweredRailActive(state) {
  return !!(state && !state.broken
    && state.placed && state.powered);
}
const prailView = (state) => ({
  id: state?.broken || !state?.placed ? null
    : POWERED_RAIL_ID,
  axis: state?.axis || 'east-west',
  slanted: !!state?.slanted,
  placed: !!state?.placed && !state?.broken,
  powered: poweredRailActive(state),
  active: poweredRailActive(state),
  support: state?.support !== false,
  broken: !!state?.broken });
function prailDrop(state, cause, drop = true) {
  const wasPlaced = state.placed;
  state.broken = true;
  state.powered = false;
  return { drops: drop && wasPlaced
      ? [{ id: POWERED_RAIL_ID, count: 1 }]
      : [],
    cause, ...prailView(state) };
}
export function poweredRailUse(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    observerUpdate: false, ...prailView(state) });
  if (!state || state.broken)
    return fail('no-rail');
  if (!state.placed) return fail('no-support');
  if (opts.support === false
      || opts.supportLoss) {
    state.support = false;
    return { ok: false, reason: 'support-loss',
      observerUpdate: true,
      ...prailDrop(state, 'support-loss') };
  }
  // Power: direct signal, or propagated from a
  // connected powered rail within 8 of source.
  if (opts.power !== undefined
      || opts.signal !== undefined
      || opts.propagatedFrom !== undefined) {
    const direct = opts.power === true
      || (opts.signal || 0) > 0;
    const dist = opts.propagatedFrom;
    const propagated = Number.isInteger(dist)
      && dist >= 1
      && dist <= POWERED_RAIL_PROPAGATION;
    const was = state.powered;
    state.powered = direct || propagated;
    return { ok: true,
      reason: state.powered
        ? (direct ? 'powered' : 'propagated')
        : 'unpowered',
      observerUpdate: was !== state.powered,
      ...prailView(state) };
  }
  // Cart passing over: boost or brake.
  if (opts.cartSpeed !== undefined
      || opts.cart) {
    const speed = Math.abs(opts.cartSpeed || 0);
    const dir = (opts.cartSpeed || 0) < 0 ? -1 : 1;
    if (!state.powered) {
      return { ok: true, reason: 'braked',
        cartSpeed: 0, observerUpdate: false,
        ...prailView(state) };
    }
    if (speed > POWERED_RAIL_MIN_BOOST_SPEED) {
      const cap = POWERED_RAIL_MAX_SPEED / 20;
      const next = Math.min(cap,
        speed + POWERED_RAIL_BOOST_PER_TICK);
      return { ok: true, reason: 'boosted',
        cartSpeed: dir * next,
        observerUpdate: false,
        ...prailView(state) };
    }
    if (opts.facingBlock || state.slanted) {
      const launchDir = state.slanted
        ? (opts.downhillDir || 1)
        : (opts.awayDir || 1);
      return { ok: true, reason: 'launched',
        cartSpeed: launchDir
          * POWERED_RAIL_BOOST_PER_TICK,
        observerUpdate: false,
        ...prailView(state) };
    }
    return { ok: true, reason: 'still-no-block',
      cartSpeed: 0, observerUpdate: false,
      ...prailView(state) };
  }
  return { ok: true, reason: 'idle',
    observerUpdate: false, ...prailView(state) };
}
export function poweredRailBreak(state,
    opts = {}) {
  if (!state || state.broken || !state.placed)
    return { drops: [], ...prailView(state) };
  if (opts.lava)
    return prailDrop(state, 'lava-destroyed',
      false);
  if (opts.water)
    return prailDrop(state, 'water-drop');
  if (opts.piston)
    return prailDrop(state, 'piston-drop');
  if (opts.support === false || opts.supportLoss) {
    state.support = false;
    return prailDrop(state, 'support-loss');
  }
  return prailDrop(state, 'break');
}

// Detector rail (minecraft.wiki Detector
// Rail, Java): 6 iron ingots around 1 stone
// pressure plate over 1 redstone dust, yields
// 6. Hardness 0.7, blast resistance 0.7,
// stack 64, pickaxe correct but any tool or
// hand drops itself. Top of a full solid
// block only, straight or slanted, never
// curved. A minecart on it activates it:
// emits redstone 15 to adjacent blocks and
// powers adjacent powered and activator
// rails; no cart, signal 0. A comparator
// facing away reads a container cart on it:
// 0 when empty, else 1 plus 14 times the
// fullness fraction, floored, capped 15.
// Fragile: support loss, piston and water
// drop it, lava destroys it with no drop.
// Caller reports cart, fullness and support.
// Not modeled: rail joining, cart physics
// loop, wiring and games placing rails.
export const DETECTOR_RAIL_ID = 'detector_rail';
export const DETECTOR_RAIL_CRAFT =
  ['iron_ingot', 'stone_pressure_plate',
   'redstone_dust'];
export const DETECTOR_RAIL_CRAFT_COUNTS =
  { iron_ingot: 6, stone_pressure_plate: 1,
    redstone_dust: 1 };
export const DETECTOR_RAIL_YIELD = 6;
export const DETECTOR_RAIL_HARDNESS = 0.7;
export const DETECTOR_RAIL_BLAST_RESISTANCE = 0.7;
export const DETECTOR_RAIL_STACK = 64;
export const DETECTOR_RAIL_SIGNAL = 15;
export function createDetectorRail(opts = {}) {
  const support = opts.support !== false;
  return { id: DETECTOR_RAIL_ID,
    axis: RAIL_AXES.includes(opts.axis)
      ? opts.axis : 'east-west',
    slanted: !!opts.slanted,
    placed: support, support,
    cart: false, fullness: 0,
    broken: false };
}
export function detectorRailSignal(state) {
  return state && !state.broken
    && state.placed && state.cart
    ? DETECTOR_RAIL_SIGNAL : 0;
}
export function detectorRailComparator(state) {
  if (!state || state.broken || !state.placed
      || !state.cart || !(state.fullness > 0))
    return 0;
  const f = Math.min(1, state.fullness);
  return Math.min(15, Math.floor(1 + 14 * f));
}
const drailView = (state) => ({
  id: state?.broken || !state?.placed ? null
    : DETECTOR_RAIL_ID,
  axis: state?.axis || 'east-west',
  slanted: !!state?.slanted,
  placed: !!state?.placed && !state?.broken,
  cart: !!state?.cart && !state?.broken,
  signal: detectorRailSignal(state),
  active: detectorRailSignal(state) > 0,
  powersAdjacentRails:
    detectorRailSignal(state) > 0,
  comparator: detectorRailComparator(state),
  support: state?.support !== false,
  broken: !!state?.broken });
function drailDrop(state, cause, drop = true) {
  const wasPlaced = state.placed;
  state.broken = true; state.cart = false;
  return { drops: drop && wasPlaced
      ? [{ id: DETECTOR_RAIL_ID, count: 1 }]
      : [], cause, ...drailView(state) };
}
export function detectorRailUse(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    observerUpdate: false, ...drailView(state) });
  if (!state || state.broken)
    return fail('no-rail');
  if (!state.placed) return fail('no-support');
  if (opts.support === false
      || opts.supportLoss) {
    state.support = false;
    return { ok: false, reason: 'support-loss',
      observerUpdate: true,
      ...drailDrop(state, 'support-loss') };
  }
  if (opts.cart !== undefined
      || opts.cartFullness !== undefined) {
    const was = detectorRailSignal(state);
    state.cart = opts.cart !== undefined
      ? !!opts.cart : true;
    if (opts.cartFullness !== undefined)
      state.fullness = Math.max(0,
        Math.min(1, opts.cartFullness || 0));
    if (!state.cart) state.fullness = 0;
    return { ok: true,
      reason: state.cart ? 'cart-detected'
        : 'cart-left',
      observerUpdate:
        was !== detectorRailSignal(state),
      ...drailView(state) };
  }
  return { ok: true, reason: 'idle',
    observerUpdate: false, ...drailView(state) };
}
export function detectorRailBreak(state,
    opts = {}) {
  if (!state || state.broken || !state.placed)
    return { drops: [], ...drailView(state) };
  if (opts.lava)
    return drailDrop(state, 'lava-destroyed',
      false);
  if (opts.water)
    return drailDrop(state, 'water-drop');
  if (opts.piston)
    return drailDrop(state, 'piston-drop');
  if (opts.support === false || opts.supportLoss) {
    state.support = false;
    return drailDrop(state, 'support-loss');
  }
  return drailDrop(state, 'break');
}

// Activator rail (minecraft.wiki Activator
// Rail, Java): 6 iron ingots in side columns,
// stick, redstone torch, stick in the middle,
// yields 6. Hardness 0.7, blast resistance
// 0.7, stack 64, pickaxe correct but any tool
// or hand drops itself. Top of a full solid
// block (or hopper, upside down slab or
// stairs) only, straight or slanted, never
// curved. Redstone activates it instantly and
// propagates through connected activator
// rails up to 8 from the source. Active:
// shakes and ejects riders from minecarts,
// primes TNT minecarts (4 second fuse, power
// grows with speed), disables hopper
// minecarts until an inactive rail enables
// them again, and runs command block
// minecarts every 4 game ticks. Inactive:
// only enables hopper minecarts. Fragile:
// support loss, piston and water drop it,
// lava destroys it with no drop. Caller
// reports power, cart type and rider. Not
// modeled: rail joining, cart physics loop,
// explosion, wiring, games placing rails.
export const ACTIVATOR_RAIL_ID = 'activator_rail';
export const ACTIVATOR_RAIL_CRAFT =
  ['iron_ingot', 'stick', 'redstone_torch'];
export const ACTIVATOR_RAIL_CRAFT_COUNTS =
  { iron_ingot: 6, stick: 2, redstone_torch: 1 };
export const ACTIVATOR_RAIL_YIELD = 6;
export const ACTIVATOR_RAIL_HARDNESS = 0.7;
export const ACTIVATOR_RAIL_BLAST_RESISTANCE = 0.7;
export const ACTIVATOR_RAIL_STACK = 64;
export const ACTIVATOR_RAIL_PROPAGATION = 8;
export const ACTIVATOR_RAIL_TNT_FUSE_TICKS = 80;
export const ACTIVATOR_RAIL_COMMAND_TICKS = 4;
export function createActivatorRail(opts = {}) {
  const support = opts.support !== false;
  return { id: ACTIVATOR_RAIL_ID,
    axis: RAIL_AXES.includes(opts.axis)
      ? opts.axis : 'east-west',
    slanted: !!opts.slanted,
    placed: support, support,
    powered: false, broken: false };
}
export function activatorRailActive(state) {
  return !!(state && !state.broken
    && state.placed && state.powered);
}
const arailView = (state) => ({
  id: state?.broken || !state?.placed ? null
    : ACTIVATOR_RAIL_ID,
  axis: state?.axis || 'east-west',
  slanted: !!state?.slanted,
  placed: !!state?.placed && !state?.broken,
  powered: activatorRailActive(state),
  active: activatorRailActive(state),
  support: state?.support !== false,
  broken: !!state?.broken });
function arailDrop(state, cause, drop = true) {
  const wasPlaced = state.placed;
  state.broken = true; state.powered = false;
  return { drops: drop && wasPlaced
      ? [{ id: ACTIVATOR_RAIL_ID, count: 1 }]
      : [], cause, ...arailView(state) };
}
export function activatorRailUse(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason,
    observerUpdate: false, ...arailView(state) });
  if (!state || state.broken)
    return fail('no-rail');
  if (!state.placed) return fail('no-support');
  if (opts.support === false
      || opts.supportLoss) {
    state.support = false;
    return { ok: false, reason: 'support-loss',
      observerUpdate: true,
      ...arailDrop(state, 'support-loss') };
  }
  if (opts.power !== undefined
      || opts.signal !== undefined
      || opts.propagatedFrom !== undefined) {
    const direct = opts.power === true
      || (opts.signal || 0) > 0;
    const dist = opts.propagatedFrom;
    const propagated = Number.isInteger(dist)
      && dist >= 1
      && dist <= ACTIVATOR_RAIL_PROPAGATION;
    const was = state.powered;
    state.powered = direct || propagated;
    return { ok: true,
      reason: state.powered
        ? (direct ? 'powered' : 'propagated')
        : 'unpowered',
      observerUpdate: was !== state.powered,
      ...arailView(state) };
  }
  if (opts.cartType || opts.cart) {
    const type = opts.cartType || 'minecart';
    const active = activatorRailActive(state);
    const base = { ok: true, cartType: type,
      ejected: false, primed: false,
      fuseTicks: 0, commandRuns: false,
      commandIntervalTicks: 0,
      hopperEnabled: opts.hopperEnabled !== false,
      observerUpdate: false, ...arailView(state) };
    if (!active) {
      if (type === 'hopper_minecart')
        return { ...base, reason: 'hopper-enabled',
          hopperEnabled: true };
      return { ...base, reason: 'inactive-pass' };
    }
    if (type === 'tnt_minecart')
      return { ...base, reason: 'tnt-primed',
        primed: true,
        fuseTicks: ACTIVATOR_RAIL_TNT_FUSE_TICKS };
    if (type === 'hopper_minecart')
      return { ...base, reason: 'hopper-disabled',
        hopperEnabled: false };
    if (type === 'command_block_minecart')
      return { ...base, reason: 'command-running',
        commandRuns: true,
        commandIntervalTicks:
          ACTIVATOR_RAIL_COMMAND_TICKS };
    if (opts.rider)
      return { ...base, reason: 'rider-ejected',
        ejected: true, shaking: true };
    return { ...base, reason: 'active-pass',
      shaking: true };
  }
  return { ok: true, reason: 'idle',
    observerUpdate: false, ...arailView(state) };
}
export function activatorRailBreak(state,
    opts = {}) {
  if (!state || state.broken || !state.placed)
    return { drops: [], ...arailView(state) };
  if (opts.lava)
    return arailDrop(state, 'lava-destroyed',
      false);
  if (opts.water)
    return arailDrop(state, 'water-drop');
  if (opts.piston)
    return arailDrop(state, 'piston-drop');
  if (opts.support === false || opts.supportLoss) {
    state.support = false;
    return arailDrop(state, 'support-loss');
  }
  return arailDrop(state, 'break');
}

// Rail (regular): wiki Rail page, Java model.
// Craft 6 iron ingots + 1 stick yields 16,
// hardness/blast 0.7, stack 64, pickaxe correct
// but any tool drops it. Top of solid block
// only; straight, slanted or curved (only
// regular rail curves). Cart passes, friction
// slows caller-reported speed by factor each
// tick (empty cart stops sooner: higher drag).
// Fragile: support loss, piston, water drop
// it, lava destroys. Not modeled: auto rail
// joining/shaping, cart physics loop, wiring,
// games placing rails.
export const RAIL_ID = 'rail';
export const RAIL_CRAFT = ['iron_ingot','stick'];
export const RAIL_CRAFT_COUNTS = { iron_ingot: 6, stick: 1 };
export const RAIL_YIELD = 16;
export const RAIL_HARDNESS = 0.7;
export const RAIL_BLAST_RESISTANCE = 0.7;
export const RAIL_STACK = 64;
export const RAIL_SHAPES = ['east-west','north-south','ascending-east','ascending-west','ascending-north','ascending-south','south-east','south-west','north-west','north-east'];
export const RAIL_FRICTION = 0.997;
export const RAIL_EMPTY_FRICTION = 0.96;
export function createRail(opts = {}) {
  const support = opts.support !== false;
  return { id: RAIL_ID,
    shape: RAIL_SHAPES.includes(opts.shape) ? opts.shape : 'east-west',
    placed: support, support, broken: false };
}
export function railCurved(state) {
  return !!state && !state.broken && state.placed
    && ['south-east','south-west','north-west','north-east'].includes(state.shape);
}
const railView = (state) => ({
  id: state?.broken || !state?.placed ? null : RAIL_ID,
  shape: state?.shape || 'east-west',
  curved: railCurved(state),
  placed: !!state?.placed && !state?.broken,
  support: state?.support !== false,
  broken: !!state?.broken });
function railDrop(state, cause, drop = true) {
  const was = state.placed;
  state.broken = true;
  return { drops: drop && was ? [{ id: RAIL_ID, count: 1 }] : [],
    cause, ...railView(state) };
}
export function railUse(state, opts = {}) {
  const fail = (reason) => ({ ok: false, reason, observerUpdate: false, ...railView(state) });
  if (!state || state.broken) return fail('no-rail');
  if (!state.placed) return fail('no-support');
  if (opts.support === false || opts.supportLoss) {
    state.support = false;
    return { ok: false, reason: 'support-loss', observerUpdate: true,
      ...railDrop(state, 'support-loss') };
  }
  if (opts.shape !== undefined) {
    if (!RAIL_SHAPES.includes(opts.shape)) return fail('bad-shape');
    const was = state.shape; state.shape = opts.shape;
    return { ok: true, reason: 'reshaped', observerUpdate: was !== opts.shape, ...railView(state) };
  }
  if (opts.cartType || opts.cart || opts.speed !== undefined) {
    const speed = Math.max(0, opts.speed || 0);
    const empty = !opts.rider && !opts.cargo;
    const f = empty ? RAIL_EMPTY_FRICTION : RAIL_FRICTION;
    const next = speed * f;
    return { ok: true, reason: next > 0.001 ? 'cart-pass' : 'cart-stopped',
      cartType: opts.cartType || 'minecart', speed, nextSpeed: next,
      friction: f, observerUpdate: false, ...railView(state) };
  }
  return { ok: true, reason: 'idle', observerUpdate: false, ...railView(state) };
}
export function railBreak(state, opts = {}) {
  if (!state || state.broken || !state.placed) return { drops: [], ...railView(state) };
  if (opts.lava) return railDrop(state, 'lava-destroyed', false);
  if (opts.water) return railDrop(state, 'water-drop');
  if (opts.piston) return railDrop(state, 'piston-drop');
  if (opts.support === false || opts.supportLoss) {
    state.support = false; return railDrop(state, 'support-loss');
  }
  return railDrop(state, 'break');
}

// Armor: points and toughness, Java reduction formula.
export const ARMOR_SETS = {
  leather: { points: [1,3,2,1], toughness: 0 }, chainmail: { points: [2,5,4,1], toughness: 0 },
  iron: { points: [2,6,5,2], toughness: 0 }, gold: { points: [2,5,3,1], toughness: 0 },
  diamond: { points: [3,8,6,3], toughness: 2 }, netherite: { points: [3,8,6,3], toughness: 3 },
};
export function armorTotals(pieces = []) {
  return pieces.reduce((a, p) => p ? { points: a.points + (p.points || 0),
    toughness: a.toughness + (p.toughness || 0) } : a, { points: 0, toughness: 0 });
}
export function armorReducedDamage(damage, points, toughness = 0, opts = {}) {
  if (opts.bypassesArmor) return damage;
  const effective = Math.min(20, Math.max(points / 5, points - damage / (2 + toughness / 4)));
  let out = damage * (1 - effective / 25);
  if (opts.protection) out *= 1 - Math.min(0.8, opts.protection * 0.04);
  if (opts.resistance) out *= Math.max(0, 1 - opts.resistance * 0.2);
  return out;
}
// Status effects: amplifier 0 is level I.
export const EFFECTS = { speed: { perLevel: 0.2 }, slowness: { perLevel: -0.15 },
  haste: { perLevel: 0.2 }, mining_fatigue: { perLevel: -0.3 }, strength: { perLevel: 3 },
  regeneration: {}, poison: {}, wither: {}, resistance: {}, fire_resistance: {},
  water_breathing: {}, night_vision: {}, invisibility: {}, hunger: {}, freezing: {} };
export function applyEffect(stats, id, seconds, amplifier = 0) {
  const cur = stats.effects[id];
  if (!cur || amplifier > cur.amplifier || (amplifier === cur.amplifier && seconds > cur.seconds))
    stats.effects[id] = { seconds, amplifier };
  return stats.effects[id];
}
// Deep Freeze 26.4 Freezing: 140 ticks (7 s) of gradual slowing to half
// speed, then 1.5 HP every 40 ticks (2 s); fire vulnerable mobs take 5x.
// Leather armor, being on fire, or standing in fire or lava nullifies
// the freezing without removing the effect. Undead, snow golems, polar
// bears and ender dragons are immune. Powder snow (opts.inPowderSnow)
// freezes the same way even without the effect. Wiki: Freezing page.
export const FREEZE_RAMP_TICKS = 140;
export const FREEZE_DAMAGE = 1.5;
export const FREEZE_DAMAGE_INTERVAL = 2;
export const FREEZING_IMMUNE = ['zombie', 'husk', 'drowned', 'frostbite',
  'skeleton', 'stray', 'wither', 'snow_golem', 'polar_bear', 'ender_dragon'];
export const FREEZING_VULNERABLE = ['blaze', 'magma_cube', 'strider'];
export function freezingProgress(stats) {
  return Math.max(0, Math.min(1, (stats.freezeTicks || 0) / FREEZE_RAMP_TICKS));
}
export function freezingJumpMultiplier(stats) {
  return 1 - 0.45 * freezingProgress(stats);
}
export function isFreezingImmune(entityType) {
  return FREEZING_IMMUNE.includes(entityType);
}
export function tickEffects(stats, dt, opts = {}) {
  const events = [];
  const type = opts.entityType || stats.entityType || 'player';
  const freezingActive = !!(stats.effects?.freezing || opts.inPowderSnow);
  const nullified = !!(opts.leatherArmor || opts.onFire || opts.inFireOrLava);
  if (freezingActive && !isFreezingImmune(type) && !nullified) {
    const beforeTicks = stats.freezeTicks || 0;
    stats.freezeTicks = Math.min(FREEZE_RAMP_TICKS, beforeTicks + dt * 20);
    if (stats.freezeTicks >= FREEZE_RAMP_TICKS) {
      // Only the part of this tick spent fully frozen counts to damage.
      const frozenSeconds = Math.max(0, dt - Math.max(0, FREEZE_RAMP_TICKS - beforeTicks) / 20);
      stats.freezeTimer = (stats.freezeTimer || 0) + frozenSeconds;
      while (stats.freezeTimer >= FREEZE_DAMAGE_INTERVAL) {
        stats.freezeTimer -= FREEZE_DAMAGE_INTERVAL;
        const mult = FREEZING_VULNERABLE.includes(type) ? 5 : 1;
        stats.health -= FREEZE_DAMAGE * mult;
        events.push('freezing');
      }
    }
  } else {
    // Leaving the cold, leather or fire: the frost fades back down.
    stats.freezeTicks = Math.max(0, (stats.freezeTicks || 0) - dt * 20);
    if (stats.freezeTicks < FREEZE_RAMP_TICKS) stats.freezeTimer = 0;
  }
  for (const [id, e] of Object.entries(stats.effects || {})) {
    e.seconds -= dt; e.timer = (e.timer || 0) + dt;
    const interval = id === 'regeneration' ? Math.max(0.05, 2.5 / (2 ** e.amplifier))
      : id === 'poison' || id === 'wither' ? Math.max(0.05, 1.25 / (2 ** e.amplifier)) : 0;
    if (interval) while (e.timer >= interval) { e.timer -= interval;
      if (id === 'regeneration') heal(stats, 1);
      else if (id === 'poison') stats.health = Math.max(1, stats.health - 1);
      else stats.health -= 1; }
    if (id === 'hunger') addExhaustion(stats, 0.1 * (e.amplifier + 1) * dt);
    if (e.seconds <= 0) delete stats.effects[id];
  }
  return events;
}
export function effectSpeedMultiplier(stats) {
  let m = 1;
  if (stats.effects?.speed) m *= 1 + 0.2 * (stats.effects.speed.amplifier + 1);
  if (stats.effects?.slowness) m *= Math.max(0, 1 - 0.15 * (stats.effects.slowness.amplifier + 1));
  m *= 1 - 0.5 * freezingProgress(stats);
  return m;
}
// Brewing basics: awkward base, then ingredient decides the potion.
export const BREW_RECIPES = {
  nether_wart: 'awkward', sugar: 'swiftness', rabbit_foot: 'leaping',
  blaze_powder: 'strength', glistering_melon: 'healing', spider_eye: 'poison',
  ghast_tear: 'regeneration', magma_cream: 'fire_resistance', pufferfish: 'water_breathing',
  golden_carrot: 'night_vision', turtle_shell: 'turtle_master', phantom_membrane: 'slow_falling',
  fermented_spider_eye: 'weakness', redstone: 'extended', glowstone: 'strong', gunpowder: 'splash',
  ice_ball: 'freezing',
};
export function brewPotion(current, ingredient) {
  // Gunpowder makes any potion splash, dragon breath makes a splash
  // potion lingering; the effect id rides along after the prefix.
  if (ingredient === 'gunpowder' && current &&
      !/^(splash|lingering)_/.test(current)) return 'splash_' + current;
  if (ingredient === 'dragon_breath' && /^splash_/.test(current || ''))
    return 'lingering_' + current.slice('splash_'.length);
  if (['gunpowder','dragon_breath'].includes(ingredient)) return current;
  if (current === 'water' && ingredient === 'nether_wart') return 'awkward';
  if (current === 'water' && ingredient === 'fermented_spider_eye') return 'weakness';
  if (current !== 'awkward' && !['redstone','glowstone','gunpowder'].includes(ingredient)) return current;
  return BREW_RECIPES[ingredient] || current;
}
// Brewing stand timing and fuel (0.21.0, wiki Brewing Stand page):
// one brew takes 20 seconds (400 game ticks) and processes up to
// three bottles at once for one ingredient. Blaze powder is fuel:
// one powder gives 20 brew charges, a charge is spent only when a
// brew actually starts, and an idle stand burns nothing. Bottles
// are potion ids (or null); ingredient and fuel are stacks.
export const BREW_TICKS = 400;
export const BREW_FUEL_PER_POWDER = 20;
export const BREW_BOTTLE_SLOTS = 3;
export function createBrewingStand(opts = {}) {
  const bottles = Array.from({ length: BREW_BOTTLE_SLOTS },
    (_, i) => (opts.bottles || [])[i] || null);
  return { bottles, ingredient: opts.ingredient || null,
    fuel: opts.fuel || null, fuelCharges: opts.fuelCharges || 0,
    brewTicks: 0, brewingId: null, frameAcc: 0 };
}
export function brewingStandCanBrew(stand) {
  if (!stand?.ingredient?.id || !(stand.ingredient.count > 0)) return false;
  return stand.bottles.some((b) => b &&
    brewPotion(b, stand.ingredient.id) !== b);
}
function brewHasFuel(stand) {
  return stand.fuelCharges > 0 ||
    (stand.fuel?.id === 'blaze_powder' && stand.fuel.count > 0);
}
// Advance the stand by whole game ticks. Returns counts plus state.
// Removing or swapping the ingredient, or emptying every valid
// bottle, resets progress; the spent fuel charge is not refunded.
export function tickBrewingStand(stand, ticks = 1) {
  let left = Math.max(0, Math.floor(Number(ticks) || 0));
  let brewed = 0, started = 0;
  while (left > 0) {
    if (stand.brewingId && stand.brewingId !== stand.ingredient?.id) {
      stand.brewTicks = 0; stand.brewingId = null; // swap restarts
    }
    if (!brewingStandCanBrew(stand)) {
      stand.brewTicks = 0; stand.brewingId = null; break;
    }
    if (!stand.brewingId) {
      if (!brewHasFuel(stand)) break;
      if (stand.fuelCharges <= 0) {
        stand.fuel.count -= 1;
        if (stand.fuel.count <= 0) stand.fuel = null;
        stand.fuelCharges += BREW_FUEL_PER_POWDER;
      }
      stand.fuelCharges -= 1;
      stand.brewingId = stand.ingredient.id;
      stand.brewTicks = 0; started += 1;
    }
    const step = Math.min(left, BREW_TICKS - stand.brewTicks);
    stand.brewTicks += step; left -= step;
    if (stand.brewTicks >= BREW_TICKS) {
      const id = stand.brewingId;
      stand.bottles = stand.bottles.map(
        (b) => (b ? brewPotion(b, id) : null));
      stand.ingredient.count -= 1;
      if (stand.ingredient.count <= 0) stand.ingredient = null;
      stand.brewTicks = 0; stand.brewingId = null; brewed += 1;
    }
  }
  return { brewed, started, brewing: !!stand.brewingId,
    brewTicks: stand.brewTicks, brewTotal: BREW_TICKS,
    fuelCharges: stand.fuelCharges };
}
// Frame-loop wiring: dt seconds to 20 TPS game ticks, hitch capped.
export function advanceBrewingStand(stand, dtSeconds, opts = {}) {
  const dt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? dtSeconds : 0;
  stand.frameAcc = (stand.frameAcc || 0) + dt * 20;
  const maxTicks = Math.max(1, opts.maxTicks ?? 5);
  let ticks = Math.floor(stand.frameAcc + 1e-9);
  if (ticks > maxTicks) { ticks = maxTicks; stand.frameAcc = 0; }
  else stand.frameAcc -= ticks;
  return { ticks, ...tickBrewingStand(stand, ticks) };
}
// Splash and lingering areas (0.22.0, wiki Splash Potion and
// Lingering Potion pages, Java model). Splash: entities within 4
// blocks of the impact (distance to the closest hitbox point) are
// hit, a direct hit is full, otherwise duration (or instant
// potency) falls linearly to 0 at 4 blocks, rounded to the nearest
// 1/20 second, and a result of 1 second or less is not applied.
// Lingering: after a 10 tick wait a cloud of radius 3 shrinks to 0
// over 600 ticks (30 s); standing in it reapplies every 20 ticks,
// each application cuts the radius by 0.5, timed effects last 1/4
// of the drinkable duration and instant effects are half potency.
export const SPLASH_RADIUS = 4;
export const LINGERING_RADIUS = 3;
export const LINGERING_WAIT_TICKS = 10;
export const LINGERING_TICKS = 600;
export const LINGERING_REAPPLY_TICKS = 20;
export const LINGERING_RADIUS_ON_USE = 0.5;
function potionEffectOut(effect, scale, secondsScale) {
  if (!effect || !(scale > 0)) return null;
  const out = { id: effect.id || null, amplifier: effect.amplifier || 0,
    scale };
  if (effect.instant) {
    out.instant = true;
    out.potency = (effect.potency ?? 1) * scale;
    if (!(out.potency > 0)) return null;
  } else {
    out.seconds = Math.round((effect.seconds || 0) * secondsScale * 20) / 20;
  }
  return out;
}
export function splashPotionEffect(effect, distance, opts = {}) {
  const d = Math.max(0, Number(distance) || 0);
  if (!opts.directHit && d >= SPLASH_RADIUS) return null;
  const scale = opts.directHit ? 1 : 1 - d / SPLASH_RADIUS;
  const out = potionEffectOut(effect, scale, scale);
  if (!out) return null;
  if (!out.instant && out.seconds <= 1) return null;
  return out;
}
// Closest-point distance from a point to an entity: entity.box is
// {min, max}, otherwise entity.pos is treated as a point.
export function entityDistanceTo(point, entity) {
  const b = entity?.box;
  const c = b ? { x: Math.max(b.min.x, Math.min(point.x, b.max.x)),
      y: Math.max(b.min.y, Math.min(point.y, b.max.y)),
      z: Math.max(b.min.z, Math.min(point.z, b.max.z)) }
    : (entity?.pos || entity || { x: 0, y: 0, z: 0 });
  return Math.hypot(point.x - c.x, point.y - (c.y ?? 0),
    (point.z ?? 0) - (c.z ?? 0));
}
export function splashPotionTargets(impact, entities, effect) {
  const hits = [];
  for (const e of entities || []) {
    const distance = entityDistanceTo(impact, e);
    const applied = splashPotionEffect(effect, distance,
      { directHit: !!e.directHit });
    if (applied) hits.push({ entity: e, distance, effect: applied });
  }
  return hits;
}
export function createLingeringCloud(effect, pos = { x: 0, y: 0, z: 0 },
    opts = {}) {
  return { effect, pos: { ...pos }, radius: opts.radius ?? LINGERING_RADIUS,
    ageTicks: 0, waitTicks: opts.waitTicks ?? LINGERING_WAIT_TICKS,
    durationTicks: opts.durationTicks ?? LINGERING_TICKS,
    lastApplied: {}, frameAcc: 0, expired: false };
}
// Advance the cloud; entities are rechecked every tick so a long
// step still reapplies on the 20 tick cadence and shrinks per use.
// Returns the applications made during this step.
export function tickLingeringCloud(cloud, ticks = 1, entities = []) {
  const applications = [];
  let left = Math.max(0, Math.floor(Number(ticks) || 0));
  const shrinkPerTick = LINGERING_RADIUS / cloud.durationTicks;
  while (left-- > 0 && !cloud.expired) {
    cloud.ageTicks += 1;
    if (cloud.ageTicks <= cloud.waitTicks) continue;
    cloud.radius -= shrinkPerTick;
    if (cloud.radius <= 1e-9 ||
        cloud.ageTicks - cloud.waitTicks >= cloud.durationTicks) {
      cloud.radius = 0; cloud.expired = true;
      break;
    }
    for (const e of entities || []) {
      const key = e.id ?? e;
      const last = cloud.lastApplied[key];
      if (last !== undefined &&
          cloud.ageTicks - last < LINGERING_REAPPLY_TICKS) continue;
      if (entityDistanceTo(cloud.pos, e) > cloud.radius) continue;
      const applied = potionEffectOut(cloud.effect,
        cloud.effect?.instant ? 0.5 : 1, 0.25);
      if (!applied || (!applied.instant && !(applied.seconds > 0))) continue;
      cloud.lastApplied[key] = cloud.ageTicks;
      cloud.radius -= LINGERING_RADIUS_ON_USE;
      applications.push({ entity: e, effect: applied,
        radius: Math.max(0, cloud.radius), ageTicks: cloud.ageTicks });
      if (cloud.radius <= 0) { cloud.radius = 0; cloud.expired = true; break; }
    }
  }
  return { applications, radius: cloud.radius, ageTicks: cloud.ageTicks,
    expired: cloud.expired };
}
// Frame-loop wiring: dt seconds to 20 TPS game ticks, hitch capped.
export function advanceLingeringCloud(cloud, dtSeconds, entities = [],
    opts = {}) {
  const dt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? dtSeconds : 0;
  cloud.frameAcc = (cloud.frameAcc || 0) + dt * 20;
  const maxTicks = Math.max(1, opts.maxTicks ?? 5);
  let ticks = Math.floor(cloud.frameAcc + 1e-9);
  if (ticks > maxTicks) { ticks = maxTicks; cloud.frameAcc = 0; }
  else cloud.frameAcc -= ticks;
  return { ticks, ...tickLingeringCloud(cloud, ticks, entities) };
}
// Thrown potion projectile (0.24.0, wiki Projectile and Splash
// Potion pages, Java model): a player throw starts at power 0.5
// blocks per tick, aimed 20 degrees above the look pitch (wiki
// pitch -20, positive pitch points down there; lookDirection here
// is positive up, so the offset is added). Each axis gets a
// triangular random nudge in [-0.0172275, 0.0172275] before the
// power scale, then the thrower velocity is added, except its Y
// component while the thrower stands on the ground. Flight ticks
// in acceleration, drag, position order: gravity 0.05 blocks per
// tick^2, drag keeps 0.99 of velocity, then the 0.25 block bottle
// moves. Impact with a solid cell or an entity (hitbox inflated
// 0.3) bursts it: splash applies splashPotionTargets at the
// impact point, lingering leaves a createLingeringCloud there.
export const POTION_THROW_POWER = 0.5;
export const POTION_THROW_PITCH_DEG = 20; // above look pitch
export const POTION_THROW_SPREAD = 0.0172275;
export const POTION_GRAVITY = 0.05;
export const POTION_DRAG = 0.99;
export const POTION_SIZE = 0.25;
export const POTION_ENTITY_INFLATE = 0.3;
export function throwPotion(effect, opts = {}) {
  const rng = opts.rng || Math.random;
  const spread = opts.spread === false ? 0 : POTION_THROW_SPREAD;
  const nudge = () => (rng() + rng() - 1) * spread;
  const dir = lookDirection(opts.yaw || 0,
    (opts.pitch || 0) + POTION_THROW_PITCH_DEG * Math.PI / 180);
  const tv = opts.throwerVel || { x: 0, y: 0, z: 0 };
  const vel = {
    x: (dir.x + nudge()) * POTION_THROW_POWER + (tv.x || 0),
    y: (dir.y + nudge()) * POTION_THROW_POWER +
      (opts.onGround ? 0 : (tv.y || 0)),
    z: (dir.z + nudge()) * POTION_THROW_POWER + (tv.z || 0) };
  return { id: (opts.kind || 'splash') + '_potion',
    kind: opts.kind || 'splash', effect: effect || null,
    pos: { x: 0, y: 0, z: 0, ...(opts.pos || {}) }, vel,
    ageTicks: 0, done: false, impact: null, frameAcc: 0 };
}
// Advance whole ticks. opts.isSolid(x, y, z) answers for integer
// cells, opts.entities are splash targets checked for a direct
// hit. Returns the impact (block or entity), splash hits or the
// lingering cloud, and how many ticks actually ran.
export function tickThrownPotion(potion, ticks = 1, opts = {}) {
  let left = Math.max(0, Math.floor(Number(ticks) || 0));
  let ran = 0, hits = [], cloud = null;
  while (left-- > 0 && !potion.done) {
    potion.vel.y -= POTION_GRAVITY;
    potion.vel.x *= POTION_DRAG;
    potion.vel.y *= POTION_DRAG;
    potion.vel.z *= POTION_DRAG;
    potion.pos.x += potion.vel.x;
    potion.pos.y += potion.vel.y;
    potion.pos.z += potion.vel.z;
    potion.ageTicks += 1; ran += 1;
    const cell = { x: Math.floor(potion.pos.x),
      y: Math.floor(potion.pos.y), z: Math.floor(potion.pos.z) };
    const direct = (opts.entities || []).find((e) =>
      entityDistanceTo(potion.pos, e) <= POTION_ENTITY_INFLATE);
    if (direct || opts.isSolid?.(cell.x, cell.y, cell.z)) {
      potion.done = true;
      potion.impact = direct
        ? { type: 'entity', entity: direct, pos: { ...potion.pos } }
        : { type: 'block', cell, pos: { ...potion.pos } };
      if (potion.kind === 'lingering') {
        cloud = createLingeringCloud(potion.effect, potion.pos);
      } else {
        const targets = (opts.entities || []).map((e) =>
          e === direct ? { ...e, directHit: true, ref: e } : e);
        hits = splashPotionTargets(potion.pos, targets,
          potion.effect).map((h) =>
            ({ ...h, entity: h.entity.ref || h.entity }));
      }
    }
  }
  return { impact: potion.impact, hits, cloud, ticks: ran,
    ageTicks: potion.ageTicks, pos: { ...potion.pos },
    vel: { ...potion.vel }, done: potion.done };
}
// Frame-loop wiring: dt seconds to 20 TPS game ticks, hitch capped.
export function advanceThrownPotion(potion, dtSeconds, opts = {}) {
  const dt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? dtSeconds : 0;
  potion.frameAcc = (potion.frameAcc || 0) + dt * 20;
  const maxTicks = Math.max(1, opts.maxTicks ?? 5);
  let ticks = Math.floor(potion.frameAcc + 1e-9);
  if (ticks > maxTicks) { ticks = maxTicks; potion.frameAcc = 0; }
  else potion.frameAcc -= ticks;
  return { ticks, ...tickThrownPotion(potion, ticks, opts) };
}
// Tipped arrows (0.23.0, wiki Tipped Arrow page, Java model):
// 8 plain arrows around 1 lingering potion craft 8 tipped arrows
// carrying that effect. On hit a timed effect lasts 1/8 of the
// drinkable potion duration, rounded down to whole ticks, and bow
// power does not change it; instant effects land at full potency.
// An arrow stuck in the ground loses its effect after 600 ticks
// (30 s). Different effects are different item ids, so they never
// stack together; same effect stacks like a plain arrow (64).
export const TIPPED_ARROW_COUNT = 8;
export const TIPPED_ARROW_FRACTION = 1 / 8;
export const TIPPED_ARROW_GROUND_TICKS = 600;
export function tippedArrowId(potionId) {
  if (!/^lingering_.+/.test(potionId || '')) return null;
  return 'tipped_arrow_' + potionId.slice('lingering_'.length);
}
export function tippedArrowEffect(effect, opts = {}) {
  if (!effect) return null;
  if (effect.instant) return { id: effect.id || null,
    amplifier: effect.amplifier || 0, instant: true,
    potency: effect.potency ?? 1, scale: 1 };
  const ticks = Math.floor((effect.seconds || 0) * 20 *
    TIPPED_ARROW_FRACTION);
  if (ticks <= 0) return null;
  return { id: effect.id || null, amplifier: effect.amplifier || 0,
    seconds: ticks / 20, ticks, scale: TIPPED_ARROW_FRACTION };
}
// craftTippedArrows(potionId, arrowCount) or a 9 slot grid with the
// lingering potion in the centre (slot 4) and arrows around it.
export function craftTippedArrows(potionOrGrid, arrowCount = 8) {
  let potionId = potionOrGrid, arrows = arrowCount;
  if (Array.isArray(potionOrGrid)) {
    potionId = potionOrGrid[4];
    arrows = potionOrGrid.filter((id, i) => i !== 4 && id === 'arrow')
      .length;
    if (potionOrGrid.some((id, i) => i !== 4 && id && id !== 'arrow'))
      return null;
  }
  const id = tippedArrowId(potionId);
  if (!id || !(arrows >= TIPPED_ARROW_COUNT)) return null;
  return { id, count: TIPPED_ARROW_COUNT,
    consumedArrows: TIPPED_ARROW_COUNT, consumedPotion: 1,
    effectId: potionId.slice('lingering_'.length) };
}
export function createTippedArrow(effect, pos = { x: 0, y: 0, z: 0 }) {
  return { id: 'tipped_arrow', effect: effect || null,
    pos: { ...pos }, inGround: false, groundTicks: 0 };
}
// Stuck arrows fade: after 600 ground ticks the tip is plain again.
export function tickTippedArrow(arrow, ticks = 1) {
  let effectLost = false;
  if (arrow.inGround && arrow.effect) {
    arrow.groundTicks = (arrow.groundTicks || 0) +
      Math.max(0, Math.floor(Number(ticks) || 0));
    if (arrow.groundTicks >= TIPPED_ARROW_GROUND_TICKS) {
      arrow.effect = null; effectLost = true;
    }
  }
  return { effectLost, effect: arrow.effect,
    groundTicks: arrow.groundTicks || 0 };
}
// Hit: apply the 1/8 effect to target stats (timed) and report it;
// instant effects are reported at full potency for the game to land.
export function hitTippedArrow(arrow, targetStats = null, opts = {}) {
  const applied = tippedArrowEffect(arrow?.effect, opts);
  if (applied && targetStats && !applied.instant && applied.id)
    applyEffect(targetStats, applied.id, applied.seconds,
      applied.amplifier);
  return applied;
}
// Brick Pass cosmetics (0.23.0, DAO cosmetic pass): a free earn-only
// season track shared by the derived games. Every reward is an own
// cosmetic (trail, hat, bed blanket, aura, banner, emote) with
// gameplay:false and price:null. There is no purchase, no premium
// lane and no lootbox: XP comes only from playing, and a bought or
// random source is refused. Equipping is per slot, claimed only.
export const BRICK_PASS_XP_SOURCES = { match_played: 20,
  match_won: 50, quest_done: 30, bed_broken: 15,
  island_milestone: 40, boss_down: 60 };
const brickCosmetic = (id, slot, name) => ({ id, slot, name,
  gameplay: false, price: null, own: true });
export const BRICK_PASS_TIERS = [
  { tier: 1, xp: 0, cosmetic: brickCosmetic('brick_trail_spark', 'trail', 'Brick Spark Trail') },
  { tier: 2, xp: 100, cosmetic: brickCosmetic('paw_cap_brick', 'hat', 'Brick Paw Cap') },
  { tier: 3, xp: 250, cosmetic: brickCosmetic('bed_blanket_moss', 'bed', 'Moss Bed Blanket') },
  { tier: 4, xp: 450, cosmetic: brickCosmetic('aura_kiln_ember', 'aura', 'Kiln Ember Aura') },
  { tier: 5, xp: 700, cosmetic: brickCosmetic('banner_antler_brick', 'banner', 'Antler Brick Banner') },
  { tier: 6, xp: 1000, cosmetic: brickCosmetic('trail_pawprints_glow', 'trail', 'Glow Pawprint Trail') },
  { tier: 7, xp: 1350, cosmetic: brickCosmetic('hat_deer_antler_brick', 'hat', 'Antler Brick Hat') },
  { tier: 8, xp: 1750, cosmetic: brickCosmetic('emote_brick_stack', 'emote', 'Brick Stack Emote') },
  { tier: 9, xp: 2200, cosmetic: brickCosmetic('aura_kintsugi_gold', 'aura', 'Kintsugi Gold Aura') },
  { tier: 10, xp: 2700, cosmetic: brickCosmetic('bed_blanket_star_brick', 'bed', 'Star Brick Bed Blanket') },
];
export function createBrickPass(opts = {}) {
  return { season: opts.season || 'brick-1',
    xp: Math.max(0, Math.floor(opts.xp || 0)),
    claimed: [...(opts.claimed || [])],
    equipped: { ...(opts.equipped || {}) } };
}
export function brickPassTier(passOrXp) {
  const xp = typeof passOrXp === 'number' ? passOrXp
    : (passOrXp?.xp || 0);
  let tier = 0;
  for (const t of BRICK_PASS_TIERS) if (xp >= t.xp) tier = t.tier;
  return tier;
}
export function awardBrickPassXp(pass, source) {
  const gained = BRICK_PASS_XP_SOURCES[source] || 0;
  const before = brickPassTier(pass);
  pass.xp += gained;
  const tier = brickPassTier(pass);
  const unlocked = BRICK_PASS_TIERS
    .filter((t) => t.tier > before && t.tier <= tier)
    .map((t) => t.cosmetic.id);
  return { gained, xp: pass.xp, tier, unlocked,
    refused: gained === 0 };
}
export function claimBrickPassTier(pass, tier) {
  const row = BRICK_PASS_TIERS.find((t) => t.tier === tier);
  if (!row || pass.xp < row.xp || pass.claimed.includes(tier))
    return null;
  pass.claimed.push(tier);
  return row.cosmetic;
}
export function brickPassCosmetics(pass) {
  return BRICK_PASS_TIERS.map((t) => ({ ...t.cosmetic,
    tier: t.tier, xp: t.xp, unlocked: pass.xp >= t.xp,
    claimed: pass.claimed.includes(t.tier),
    equipped: pass.equipped[t.cosmetic.slot] === t.cosmetic.id }));
}
export function equipCosmetic(pass, cosmeticId) {
  const row = BRICK_PASS_TIERS.find(
    (t) => t.cosmetic.id === cosmeticId);
  if (!row || !pass.claimed.includes(row.tier)) return null;
  pass.equipped[row.cosmetic.slot] = cosmeticId;
  return row.cosmetic;
}
export function unequipCosmetic(pass, slot) {
  const had = pass.equipped[slot] || null;
  delete pass.equipped[slot];
  return had;
}
// Potion of Freezing lasts 0:45, lingering 0:11, arrow 0:05 (wiki).
export const FREEZING_POTION_SECONDS = 45;
export const FREEZING_LINGERING_SECONDS = 11;
export const FREEZING_ARROW_SECONDS = 5;
// Ice ball (Deep Freeze): throwable, no use cooldown, stacks to 16,
// damage and knockback scale with throw speed, capped at 4 HP.
export const ICE_BALL = { id: 'ice_ball', stackSize: 16, cooldownSeconds: 0,
  maxDamage: 4, knockback: 0.4 };
export function iceBallDamage(speed) {
  return Math.max(0, Math.min(ICE_BALL.maxDamage, Math.abs(speed || 0) * 0.25));
}
export function throwIceBall(origin, dir, speed = 16) {
  const len = Math.hypot(dir.x, dir.y, dir.z || 0) || 1;
  const vel = { x: dir.x / len * speed, y: dir.y / len * speed,
    z: (dir.z || 0) / len * speed };
  return { id: 'ice_ball', pos: { ...origin }, vel, speed,
    damage: iceBallDamage(speed), knockback: ICE_BALL.knockback,
    cooldownSeconds: 0 };
}
// Frostbite (Deep Freeze): frozen zombie variant, 24 HP, 2 armor,
// melee applies Freezing for 3 s, about a quarter throw ice balls,
// drops rotten flesh 0-2 and ice balls 0-3 plus looting. Conversion:
// zombie in powder snow shakes then converts (leather prevents),
// frostbite underwater converts back after 30 s, husk and drowned
// become zombies in powder snow after 30 s. Own descriptor only, mob
// AI and spawning stay per game. Wiki: Deep Freeze, Frostbite pages.
export const FROSTBITE = { health: 24, armor: 2, meleeFreezingSeconds: 3,
  rangedChance: 0.25, rangedRange: 16,
  meleeDamage: { easy: 2.5, normal: 3, hard: 4.5 } };
export function createFrostbite(opts = {}) {
  const rng = opts.rng || Math.random;
  return { type: 'frostbite', health: FROSTBITE.health, armor: FROSTBITE.armor,
    baby: !!opts.baby, ranged: opts.ranged ?? rng() < FROSTBITE.rangedChance,
    convertTicks: 0 };
}
export function frostbiteMelee(targetStats, difficulty = 'normal') {
  const damage = FROSTBITE.meleeDamage[difficulty] ?? FROSTBITE.meleeDamage.normal;
  if (targetStats) {
    targetStats.health -= damage;
    applyEffect(targetStats, 'freezing', FROSTBITE.meleeFreezingSeconds);
  }
  return { damage, freezingSeconds: FROSTBITE.meleeFreezingSeconds };
}
export function frostbiteDrops(rng = Math.random, looting = 0) {
  const roll = (max) => Math.floor(rng() * (max + 1 + looting));
  return [{ id: 'rotten_flesh', count: roll(2) },
    { id: 'ice_ball', count: roll(3) }].filter((d) => d.count > 0);
}
// Advance a conversion timer. entity {type, convertTicks}; env
// {inPowderSnow, underwater, leatherArmor}; dt seconds. Returns the
// new type on the converting tick, else null. Shake starts at 7 s.
export function tickColdConversion(entity, env = {}, dt = 1) {
  const total = entity.type === 'frostbite' ? 30
    : entity.type === 'zombie' ? 22 : 30;
  const active = entity.type === 'frostbite' ? env.underwater
    : env.inPowderSnow && !env.leatherArmor;
  if (!active || !['zombie', 'frostbite', 'husk', 'drowned', 'skeleton'].includes(entity.type)) {
    entity.convertTicks = 0; entity.shaking = false; return null;
  }
  entity.convertTicks = (entity.convertTicks || 0) + dt;
  entity.shaking = entity.convertTicks >= 7;
  if (entity.convertTicks < total) return null;
  entity.convertTicks = 0; entity.shaking = false;
  entity.type = entity.type === 'zombie' ? 'frostbite'
    : entity.type === 'skeleton' ? 'stray' : 'zombie';
  return entity.type;
}
// Villager trading basics with stock and demand price moves.
export function createTrade(offer) { return { uses: 0, maxUses: 12, demand: 0, ...offer }; }
export function tradePrice(trade) {
  return Math.max(1, Math.round(trade.cost * (1 + trade.demand * 0.05)));
}
export function doTrade(trade) {
  if (trade.uses >= trade.maxUses) return null;
  trade.uses++; trade.demand++;
  return { give: trade.give, cost: tradePrice(trade) };
}
// Day cycle 24000 ticks, weather, sleeping, mob spawning light rules.
export const DAY_TICKS = 24000;
export function timeOfDay(tick) { const t = ((tick % DAY_TICKS) + DAY_TICKS) % DAY_TICKS;
  return { tick: t, phase: t < 12000 ? 'day' : t < 13000 ? 'sunset' : t < 23000 ? 'night' : 'sunrise',
    canSleep: t >= 12542 && t <= 23459 }; }
export function sleepSkip(tick) { return (Math.floor(tick / DAY_TICKS) + 1) * DAY_TICKS; }
export function weatherAt(seed, tick) {
  const x = Math.sin(seed * 999 + Math.floor(tick / 12000)) * 10000, r = x - Math.floor(x);
  return r < 0.65 ? 'clear' : r < 0.9 ? 'rain' : 'thunder';
}
export function canMobSpawn(opts = {}) {
  if (opts.hostile && (opts.light ?? 15) > 0 && !opts.spawner) return false;
  if ((opts.count ?? 0) >= (opts.cap ?? 70)) return false;
  if ((opts.distance ?? 32) < 24 && !opts.spawner) return false;
  return true;
}
// Blocks: hardness, blast resistance, harvest level.
export const BLOCK_PROPS = {
  stone: { hardness: 1.5, blast: 6, tool: 'pickaxe', level: 0 },
  cobblestone: { hardness: 2, blast: 6, tool: 'pickaxe', level: 0 },
  dirt: { hardness: 0.5, blast: 0.5, tool: 'shovel', level: 0 },
  obsidian: { hardness: 50, blast: 1200, tool: 'pickaxe', level: 3 },
  bedrock: { hardness: -1, blast: 3600000, tool: null, level: 99 },
  oak_log: { hardness: 2, blast: 2, tool: 'axe', level: 0 },
  iron_ore: { hardness: 3, blast: 3, tool: 'pickaxe', level: 1 },
  diamond_ore: { hardness: 3, blast: 3, tool: 'pickaxe', level: 2 },
  sand: { hardness: 0.5, blast: 0.5, tool: 'shovel', level: 0 },
  glass: { hardness: 0.3, blast: 0.3, tool: null, level: 0 },
  tnt: { hardness: 0, blast: 0, tool: null, level: 0 },
};
export function canHarvest(blockId, toolTier) {
  const b = BLOCK_PROPS[blockId]; if (!b) return true;
  if (b.hardness < 0) return false;
  return (TOOL_TIERS[toolTier]?.miningLevel ?? 0) >= b.level;
}
// Fluid flow, fire spread, TNT, beds, portals: compact wiki-model helpers.
export function fluidFlow(levels) { // levels: Map key->0..7 source 0
  const next = new Map(levels);
  for (const [k, level] of levels) { if (level >= 7) continue;
    const { x, y, z } = parseBlockKey(k);
    for (const n of neighbors6({ x, y, z })) { if (n.y > y) continue;
      const nk = blockKey(n.x, n.y, n.z), nl = n.y < y ? 0 : level + 1;
      if (!next.has(nk) || next.get(nk) > nl) next.set(nk, nl); } }
  return next;
}
// Lava and water contact, the cobblestone generator rules (wiki
// model, own code): water meeting a lava source makes obsidian,
// water meeting flowing lava makes cobblestone, and lava flowing
// down onto water from above makes stone. fluidContact(target,
// incoming, opts) answers for one cell being entered: target and
// incoming are {type:'water'|'lava', source:boolean} or plain type
// strings, opts.fromAbove says the incoming fluid falls into the
// target. Returns the formed block id or null.
export function fluidContact(target, incoming, opts = {}) {
  const t = typeof target === 'string' ? { type: target } : target;
  const i = typeof incoming === 'string' ? { type: incoming } : incoming;
  if (!t || !i || t.type === i.type) return null;
  if (t.type === 'lava' && i.type === 'water')
    return t.source ? 'obsidian' : 'cobblestone';
  if (t.type === 'water' && i.type === 'lava')
    return opts.fromAbove ? 'stone' : 'cobblestone';
  return null;
}
// One interaction tick over a fluid grid: cells is a Map of
// blockKey -> {type, source}. Every lava cell touching water (side
// or above/below) resolves by fluidContact; lava above water forms
// stone in the water cell, everything else forms in the lava cell,
// so a cobble generator keeps its lava source and only the flowing
// cell turns to cobble, ready to be mined and reflow. Returns
// {cells, formed:[{x,y,z,id,rule}]} with a fresh Map, input intact.
export function tickFluidInteractions(cells, opts = {}) {
  const only = opts.onlyKeys ? new Set(opts.onlyKeys) : null;
  const next = new Map(cells);
  const formed = [];
  const dirs = [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]];
  for (const [k, cell] of cells) {
    if (only && !only.has(k)) continue;
    if (cell.type !== 'lava') continue;
    const { x, y, z } = parseBlockKey(k);
    let best = null;
    for (const [dx, dy, dz] of dirs) {
      const n = cells.get(blockKey(x + dx, y + dy, z + dz));
      if (!n || n.type !== 'water') continue;
      // Water above lava falls onto it; lava above water (dy -1,
      // water below) flows down onto the water and makes stone.
      const id = dy === -1
        ? fluidContact(n, cell, { fromAbove: true })
        : fluidContact(cell, n, { fromAbove: dy === 1 });
      if (!id) continue;
      const at = dy === -1 ? { x: x + dx, y: y + dy, z: z + dz } : { x, y, z };
      const rule = id === 'obsidian' ? 'water-on-lava-source'
        : id === 'stone' ? 'lava-from-above-on-water' : 'flowing-lava-meets-water';
      const rank = id === 'obsidian' ? 3 : id === 'stone' ? 2 : 1;
      if (!best || rank > best.rank) best = { ...at, id, rule, rank };
    }
    if (best && next.has(blockKey(best.x, best.y, best.z))) {
      next.delete(blockKey(best.x, best.y, best.z));
      const { rank, ...entry } = best;
      formed.push(entry);
    }
  }
  return { cells: next, formed };
}
// Water source creation, the infinite water rule (wiki model, own
// code): a flowing water cell with at least two horizontally
// adjacent water sources becomes a source itself when the cell
// below is solid or a water source. Lava never creates sources
// this way. cells is a Map of blockKey -> {type, source}; solidity
// comes from opts.solid, a Set of blockKeys or a predicate
// (x, y, z) -> boolean. One tick reads a snapshot, so a new source
// only helps its neighbours on the next tick, like fluid updates
// propagating. Returns {cells, formed:[{x,y,z,id,rule}]} with a
// fresh Map, input intact.
export function tickFluidSources(cells, opts = {}) {
  const isSolid = typeof opts.solid === 'function' ? opts.solid
    : (x, y, z) => !!opts.solid?.has(blockKey(x, y, z));
  const next = new Map(cells);
  const formed = [];
  for (const [k, cell] of cells) {
    if (cell.type !== 'water' || cell.source) continue;
    const { x, y, z } = parseBlockKey(k);
    let sources = 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = cells.get(blockKey(x + dx, y, z + dz));
      if (n?.type === 'water' && n.source) sources++;
    }
    if (sources < 2) continue;
    const below = cells.get(blockKey(x, y - 1, z));
    const supported = isSolid(x, y - 1, z) ||
      (below?.type === 'water' && below.source);
    if (!supported) continue;
    next.set(k, { ...cell, source: true, level: 0 });
    formed.push({ x, y, z, id: 'water_source', rule: 'two-adjacent-sources' });
  }
  return { cells: next, formed };
}
// Fluid flow simulation step (wiki model, own code). cells is a
// Map of blockKey -> {type:'water'|'lava', source, level?}; source
// is level 0, flowing water reaches level 7, flowing lava level 3
// in the overworld and 7 in the nether (opts.dimension, or
// opts.maxLevel as a number or {water, lava}). Solidity comes
// from opts.solid, a Set of blockKeys or predicate (x,y,z).
// One snapshot tick: fluid falls into empty space below before
// spreading sideways, spreads level+1 only over solid or same
// fluid support, never enters solid, improves a weaker same-fluid
// cell, and entering the opposite fluid resolves by fluidContact
// instead of placing fluid (flowing lava + water = cobblestone,
// water + lava source = obsidian, lava falling onto water =
// stone). New cells do not spread until the next tick. Decay:
// a flowing cell with no feeder (no same fluid above and no
// horizontally adjacent same fluid at a stronger level) weakens
// by one level per tick and is removed past its max level, so
// cutting a source makes the trail recede instead of staying
// forever; sources never decay and a decaying cell does not
// spread that tick. Hole seeking (wiki slope model): before
// spreading sideways, each direction is scored by the shortest
// horizontal path, around corners and walls, to a hole, a cell
// whose below is neither solid nor the same fluid. Water looks
// 4 blocks ahead, lava 2 in the overworld and 4 in the nether
// (opts.holeSeek as a number or {water, lava} overrides). When
// any hole is in range only the directions tied for the closest
// hole receive fluid, so a stream bends toward a drop instead
// of spreading evenly; with no hole in range it spreads to
// every open side as before. Returns {cells, formed, flowed,
// decayed} with a fresh Map, input intact; decayed entries
// carry the new level, or null when the cell dried up. Not
// yet: full block update propagation.
export function tickFluidFlow(cells, opts = {}) {
  const isSolid = typeof opts.solid === 'function' ? opts.solid
    : (x, y, z) => !!opts.solid?.has(blockKey(x, y, z));
  const maxFor = (type) => typeof opts.maxLevel === 'number' ? opts.maxLevel
    : opts.maxLevel?.[type] ?? (type === 'water' ? 7
      : opts.dimension === 'nether' ? 7 : 3);
  const levelOf = (c) => c.source ? 0 : (c.level ?? 1);
  const holeSeekFor = (type) => typeof opts.holeSeek === 'number' ? opts.holeSeek
    : opts.holeSeek?.[type] ?? (type === 'water' ? 4
      : opts.dimension === 'nether' ? 4 : 2);
  // Shortest path from a candidate cell to a hole at the same y,
  // counting the candidate as step 1, or Infinity when no hole is
  // within the seek range. The search walks around walls through
  // empty or same-fluid cells; opposite fluid is never walked
  // through, since entering it forms a block instead.
  const slopeDistance = (sx, y, sz, type, ox, oz) => {
    const range = holeSeekFor(type);
    if (range < 1) return Infinity;
    const isHole = (x, z) => {
      if (isSolid(x, y - 1, z)) return false;
      const below = cells.get(blockKey(x, y - 1, z));
      return !below || below.type !== type;
    };
    // The spreading cell itself is never walked back through, or
    // every direction would find the hole behind the source.
    const seen = new Set([blockKey(sx, y, sz), blockKey(ox, y, oz)]);
    let frontier = [[sx, sz]];
    for (let step = 1; step <= range; step++) {
      const nextFrontier = [];
      for (const [x, z] of frontier) {
        if (isHole(x, z)) return step;
        if (step === range) continue;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, nz = z + dz, nk = blockKey(nx, y, nz);
          if (seen.has(nk) || isSolid(nx, y, nz)) continue;
          const n = cells.get(nk);
          if (n && n.type !== type) continue;
          seen.add(nk); nextFrontier.push([nx, nz]);
        }
      }
      frontier = nextFrontier;
      if (!frontier.length) break;
    }
    return Infinity;
  };
  const next = new Map([...cells].map(([k, c]) => [k, { ...c }]));
  const formed = [], flowed = [], decayed = [], formedKeys = new Set();
  const fed = (x, y, z, cell, level) => {
    const above = cells.get(blockKey(x, y + 1, z));
    if (above?.type === cell.type) return true;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = cells.get(blockKey(x + dx, y, z + dz));
      if (n?.type === cell.type && levelOf(n) < level) return true;
    }
    return false;
  };
  const form = (x, y, z, id) => {
    const k = blockKey(x, y, z);
    if (formedKeys.has(k)) return;
    formedKeys.add(k); next.delete(k);
    const di = decayed.findIndex((d) => d.x === x && d.y === y && d.z === z);
    if (di >= 0) decayed.splice(di, 1);
    const rule = id === 'obsidian' ? 'water-on-lava-source'
      : id === 'stone' ? 'lava-from-above-on-water' : 'flowing-lava-meets-water';
    formed.push({ x, y, z, id, rule });
  };
  const place = (x, y, z, type, level, falling) => {
    const k = blockKey(x, y, z), cur = next.get(k);
    if (cur) {
      if (cur.type !== type || cur.source || levelOf(cur) <= level) return;
      next.set(k, { ...cur, level, falling: !!falling });
    } else {
      if (formedKeys.has(k)) return;
      next.set(k, { type, source: false, level, falling: !!falling });
    }
    flowed.push({ x, y, z, type, level });
  };
  const only = opts.onlyKeys ? new Set(opts.onlyKeys) : null;
  for (const [k, cell] of cells) {
    if (only && !only.has(k)) continue;
    if (cell.type !== 'water' && cell.type !== 'lava') continue;
    if (formedKeys.has(k)) continue; // already turned to solid
    const { x, y, z } = parseBlockKey(k), level = levelOf(cell);
    const below = cells.get(blockKey(x, y - 1, z));
    if (below && below.type !== cell.type) {
      form(x, y - 1, z, fluidContact(below, cell, { fromAbove: true }));
      continue;
    }
    if (!cell.source && !fed(x, y, z, cell, level)) {
      const weaker = level + 1;
      if (weaker > maxFor(cell.type)) {
        next.delete(k);
        decayed.push({ x, y, z, type: cell.type, level: null });
      } else {
        next.set(k, { ...cell, level: weaker });
        decayed.push({ x, y, z, type: cell.type, level: weaker });
      }
      continue;
    }
    if (!below && !isSolid(x, y - 1, z)) {
      place(x, y - 1, z, cell.type, level === 0 ? 1 : level, true);
      continue;
    }
    const nl = level + 1;
    if (nl > maxFor(cell.type)) continue;
    const sides = [];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz;
      if (isSolid(nx, y, nz)) continue;
      sides.push({ nx, nz, slope: slopeDistance(nx, y, nz, cell.type, x, z) });
    }
    // Hole seeking: with a hole in range, only the directions
    // tied for the closest one get fluid this tick.
    const closest = Math.min(...sides.map((s) => s.slope));
    for (const { nx, nz, slope } of sides) {
      if (slope !== closest) continue;
      const target = cells.get(blockKey(nx, y, nz));
      if (target && target.type !== cell.type)
        form(nx, y, nz, fluidContact(target, cell));
      else place(nx, y, nz, cell.type, nl, false);
    }
  }
  return { cells: next, formed, flowed, decayed };
}

// Fluid tick scheduling in a world (wiki model, own code):
// water acts every 5 game ticks, lava every 30 in the
// overworld and every 10 in the nether, so lava creeps while
// water races. A fluid world is stateful: {tick, cells,
// scheduled, dimension, solid}. Games call tickFluidWorld
// once per game tick (20 per second); only cells whose
// scheduled tick arrived act, via tickFluidInteractions,
// tickFluidFlow and, on water ticks, tickFluidSources for
// infinite water. Neighbour updates drive the schedule, like
// block updates in the wiki model: a cell is scheduled only
// when it is placed, when it or a neighbour changed (flowed,
// decayed, formed a block, became a source), or when the
// game reports a block change beside it through
// notifyFluidNeighborUpdate (wall mined or placed, cobble
// mined). A settled pool schedules nothing and costs no
// ticks until something beside it changes; a cell already
// scheduled earlier keeps that tick, never pushed later.
// Placing or removing fluid goes through setFluidCell, which
// schedules the cell and notifies its neighbours, so cutting
// a source starts the trail decaying one rate later.
// opts.tickRate overrides as a number or {water, lava};
// opts.solid and opts.dimension on the world or per call pass
// through to the flow step. Returns {tick, due, formed,
// flowed, decayed, sources} aggregated over opts.ticks game
// ticks (default 1). Honest gaps: no update order parity
// inside one tick, and the game must report solid block
// changes beside fluid itself. advanceFluidWorld wires it
// into a frame loop.
export const FLUID_TICK_RATES = { water: 5, lava: 30, lavaNether: 10 };
export function fluidTickRate(type, opts = {}) {
  if (typeof opts.tickRate === 'number') return opts.tickRate;
  if (opts.tickRate?.[type]) return opts.tickRate[type];
  if (type === 'water') return FLUID_TICK_RATES.water;
  return opts.dimension === 'nether'
    ? FLUID_TICK_RATES.lavaNether : FLUID_TICK_RATES.lava;
}
export function createFluidWorld(opts = {}) {
  const world = { tick: 0, frameAcc: 0, cells: new Map(opts.cells || []),
    scheduled: new Map(), dimension: opts.dimension,
    solid: opts.solid, tickRate: opts.tickRate };
  for (const [k, cell] of world.cells)
    world.scheduled.set(k, fluidTickRate(cell.type, world));
  return world;
}
const FLUID_DIRS6 = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
// Schedule one fluid cell one rate from now, unless it is
// already scheduled sooner (a pending tick is never delayed).
function scheduleFluidCell(world, k, rateOpts = {}) {
  const cell = world.cells.get(k);
  if (!cell) { world.scheduled.delete(k); return false; }
  const at = world.tick + fluidTickRate(cell.type, rateOpts);
  if ((world.scheduled.get(k) ?? Infinity) <= at) return false;
  world.scheduled.set(k, at);
  return true;
}
// Block update beside fluid: the game calls this when a solid
// block next to fluid is mined or placed, so the fluid reacts
// one rate later instead of on a periodic timer. Only the six
// neighbours of (x, y, z) are considered, the cell itself is
// not. Returns the cells newly scheduled as {x, y, z, type, at}.
export function notifyFluidNeighborUpdate(world, x, y, z, opts = {}) {
  const rateOpts = { dimension: opts.dimension ?? world.dimension,
    tickRate: opts.tickRate ?? world.tickRate };
  const scheduled = [];
  for (const [dx, dy, dz] of FLUID_DIRS6) {
    const nx = x + dx, ny = y + dy, nz = z + dz;
    const k = blockKey(nx, ny, nz);
    if (scheduleFluidCell(world, k, rateOpts))
      scheduled.push({ x: nx, y: ny, z: nz,
        type: world.cells.get(k).type, at: world.scheduled.get(k) });
  }
  return scheduled;
}
export function setFluidCell(world, x, y, z, cell) {
  const k = blockKey(x, y, z);
  if (!cell) { world.cells.delete(k); world.scheduled.delete(k); }
  else {
    world.cells.set(k, { ...cell });
    world.scheduled.set(k,
      world.tick + fluidTickRate(cell.type, world));
  }
  // Placement and removal are block updates for the neighbours:
  // removing a source wakes the trail so it starts decaying,
  // placing fluid wakes the opposite fluid beside it.
  notifyFluidNeighborUpdate(world, x, y, z);
  return world;
}
export function tickFluidWorld(world, opts = {}) {
  const solid = opts.solid ?? world.solid;
  const dimension = opts.dimension ?? world.dimension;
  const rateOpts = { dimension, tickRate: opts.tickRate ?? world.tickRate };
  const out = { tick: world.tick, due: [], formed: [],
    flowed: [], decayed: [], sources: [] };
  const steps = Math.max(1, opts.ticks ?? 1);
  for (let step = 0; step < steps; step++) {
    world.tick++;
    const due = [];
    for (const [k, at] of world.scheduled)
      if (at <= world.tick && world.cells.has(k)) due.push(k);
    // Due cells leave the schedule before acting; only a
    // change below puts a cell (or its neighbours) back in.
    for (const k of due) world.scheduled.delete(k);
    if (!due.length) continue;
    out.due.push(...due.map((k) => ({ ...parseBlockKey(k),
      type: world.cells.get(k).type, tick: world.tick })));
    const inter = tickFluidInteractions(world.cells, { onlyKeys: due });
    world.cells = inter.cells;
    out.formed.push(...inter.formed);
    const flow = tickFluidFlow(world.cells,
      { solid, dimension, onlyKeys: due, ...opts.flow });
    world.cells = flow.cells;
    out.formed.push(...flow.formed);
    out.flowed.push(...flow.flowed);
    out.decayed.push(...flow.decayed);
    let newSources = [];
    if (due.some((k) => world.cells.get(k)?.type === 'water') ||
        flow.flowed.some((f) => f.type === 'water')) {
      const src = tickFluidSources(world.cells, { solid });
      world.cells = src.cells;
      newSources = src.formed;
      out.sources.push(...newSources);
    }
    // Neighbour-update rescheduling: every cell this tick
    // changed (flowed into, decayed, formed a block, became a
    // source) wakes itself if fluid remains and its six
    // neighbours, one rate from now. A due cell that changed
    // nothing is not rescheduled, so settled fluid goes quiet.
    const changed = [...inter.formed, ...flow.formed,
      ...flow.flowed, ...flow.decayed, ...newSources];
    for (const f of changed) {
      scheduleFluidCell(world, blockKey(f.x, f.y, f.z), rateOpts);
      notifyFluidNeighborUpdate(world, f.x, f.y, f.z, rateOpts);
    }
  }
  out.tick = world.tick;
  return out;
}
// Game-loop wiring for the fluid world: games call
// advanceFluidWorld(world, dtSeconds) once per rendered frame
// and it converts frame time into whole game ticks at 20 per
// second, carrying the sub-tick remainder on world.frameAcc,
// so water still acts every 5 ticks and lava every 30 (10
// nether) no matter the frame rate. A long frame (tab switch,
// hitch) runs at most opts.maxTicks ticks (default 5, a quarter
// second) and drops the rest instead of spiralling; negative
// or non-finite dt counts as zero. Returns the tickFluidWorld
// aggregate plus ticks, how many game ticks this frame ran.
export const GAME_TICKS_PER_SECOND = 20;
export function advanceFluidWorld(world, dtSeconds, opts = {}) {
  const dt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? dtSeconds : 0;
  world.frameAcc = (world.frameAcc || 0) + dt * GAME_TICKS_PER_SECOND;
  const maxTicks = Math.max(1, opts.maxTicks ?? 5);
  let ticks = Math.floor(world.frameAcc + 1e-9);
  if (ticks > maxTicks) { ticks = maxTicks; world.frameAcc = 0; }
  else world.frameAcc -= ticks;
  if (!ticks) return { ticks: 0, tick: world.tick, due: [],
    formed: [], flowed: [], decayed: [], sources: [] };
  return { ticks, ...tickFluidWorld(world, { ...opts, ticks }) };
}
export function fireSpreadChance(opts = {}) {
  if (opts.rain) return 0;
  return Math.min(1, (opts.flammability ?? 5) / 300 * (opts.humid ? 0.5 : 1) * 10);
}
export const TNT_FUSE_TICKS = 80, TNT_POWER = 4;
export function explosionDamage(distance, power = TNT_POWER) {
  const radius = power * 2;
  if (distance >= radius) return 0;
  const impact = 1 - distance / radius;
  return Math.floor(((impact * impact + impact) / 2) * 7 * radius + 1);
}
export function setRespawn(player, bedPos, opts = {}) {
  if (opts.dimension && opts.dimension !== 'overworld') return { ok: false, explodes: true };
  player.spawn = { ...bedPos }; return { ok: true, explodes: false };
}
export function portalFrameValid(width, height) {
  return width >= 2 && width <= 21 && height >= 3 && height <= 21;
}


// ------------------------------------------------- falling blocks 0.18.0
// Gravity-affected blocks (wiki model, own code):
// https://minecraft.wiki/w/Falling_block - sand, red sand, gravel,
// suspicious sand/gravel, dragon egg, anvils and every
// *_concrete_powder fall when the block below is replaceable
// (air, water, torch and friends), becoming a falling-block
// entity with item gravity 0.04 blocks/tick^2 and 0.02 drag
// (terminal about 2 blocks/tick). It lands as a block again on
// the first solid top surface; landing on a non-full block such
// as a torch breaks it into an item drop instead. Concrete
// powder touching water solidifies into concrete, mid-fall or
// on landing. Suspicious blocks break on landing and drop
// nothing. A falling anvil hurts entities in the landing cell
// for 2 HP per block fallen after the first, capped at 40, a
// helmet cuts that by a quarter, and a fall over 1 block may
// degrade the anvil one stage (5 percent per block fallen in
// this model; a damaged anvil that would degrade breaks).
// Pointed dripstone deals 6 per block after the first, same cap.
// An entity alive over 600 ticks, or 100 ticks in the void,
// destroys itself and drops as an item. Not yet: scaffolding
// sideways fall, dragon egg teleport, stalactite chains, and
// games wiring this into their worlds.
export const GRAVITY_BLOCKS = ['sand', 'red_sand', 'gravel',
  'suspicious_sand', 'suspicious_gravel', 'dragon_egg', 'anvil',
  'chipped_anvil', 'damaged_anvil', 'pointed_dripstone'];
export const REPLACEABLE_BLOCKS = ['air', 'water', 'lava', 'torch',
  'redstone_wire', 'grass', 'fern', 'snow_layer', 'fire'];
export const FALLING_GRAVITY = 0.04; // blocks per tick^2
export const FALLING_DRAG = 0.02; // fraction of velocity lost
export const FALLING_MAX_AGE_TICKS = 600; // 30 seconds
export const FALLING_VOID_AGE_TICKS = 100; // 5 seconds in void
export function isGravityBlock(id) {
  return GRAVITY_BLOCKS.includes(id) ||
    (typeof id === 'string' && id.endsWith('_concrete_powder'));
}
export function isConcretePowder(id) {
  return typeof id === 'string' && id.endsWith('_concrete_powder');
}
export function concreteForPowder(id) {
  return isConcretePowder(id) ? id.slice(0, -'_powder'.length) : null;
}
export function fallingBlockDamage(id, fallDistance, opts = {}) {
  const per = ['anvil', 'chipped_anvil', 'damaged_anvil'].includes(id) ? 2
    : id === 'pointed_dripstone' ? 6 : 0;
  if (!per) return 0;
  const blocks = Math.floor(Math.max(0, fallDistance || 0));
  let dmg = Math.min(40, per * Math.max(0, blocks - 1));
  if (opts.helmet && per === 2) dmg = Math.floor(dmg * 0.75);
  return dmg;
}
const ANVIL_STAGES = ['anvil', 'chipped_anvil', 'damaged_anvil'];
export function anvilAfterFall(id, fallDistance, rng = Math.random) {
  const stage = ANVIL_STAGES.indexOf(id);
  if (stage < 0) return { id, degraded: false, broke: false };
  const blocks = Math.floor(Math.max(0, fallDistance || 0));
  if (blocks <= 1 || rng() >= Math.min(1, 0.05 * blocks))
    return { id, degraded: false, broke: false };
  if (stage === ANVIL_STAGES.length - 1)
    return { id: null, degraded: true, broke: true };
  return { id: ANVIL_STAGES[stage + 1], degraded: true, broke: false };
}
// A gravity world: blocks is a Map of blockKey -> block id for
// blocks the sim owns, opts.solid(x, y, z) reports terrain the
// game owns, opts.water(x, y, z) or a Set of blockKeys reports
// water cells. falling holds live entities {id, x, y, z, vy,
// age, fallDistance} where y is the float bottom of the block.
export function createGravityWorld(opts = {}) {
  return { blocks: opts.blocks ? new Map(opts.blocks) : new Map(),
    falling: [], tick: 0, frameAcc: 0,
    solid: opts.solid || null, water: opts.water || null,
    voidY: opts.voidY ?? -64 };
}
function gravitySolid(world, x, y, z) {
  const id = world.blocks.get(blockKey(x, y, z));
  if (id) return !REPLACEABLE_BLOCKS.includes(id);
  return typeof world.solid === 'function' ? !!world.solid(x, y, z)
    : !!world.solid?.has(blockKey(x, y, z));
}
function gravityWater(world, x, y, z) {
  if (world.blocks.get(blockKey(x, y, z)) === 'water') return true;
  return typeof world.water === 'function' ? !!world.water(x, y, z)
    : !!world.water?.has(blockKey(x, y, z));
}
// One game tick: unsupported gravity blocks become entities,
// entities fall, land, solidify, break or drop. opts.entities
// is a list of {x, y, z, helmet?, health?} hurt in a landing
// cell (health is reduced in place when present). opts.rng
// drives anvil degradation. Returns {tick, spawned, landed,
// dropped, broken, solidified, hurt} for this tick; landed and
// solidified entries carry the placed id, dropped entries are
// item drops the game should spawn, hurt entries {entity,
// damage, by}. opts.ticks runs several ticks and aggregates.
export function tickGravityWorld(world, opts = {}) {
  const agg = { tick: world.tick, spawned: [], landed: [],
    dropped: [], broken: [], solidified: [], hurt: [] };
  const ticks = Math.max(1, opts.ticks ?? 1);
  for (let t = 0; t < ticks; t++) {
    world.tick++;
    // Spawn: a gravity block over a replaceable cell falls.
    // Snapshot keys so a column cascades one block per tick.
    const toSpawn = [];
    for (const [k, id] of [...world.blocks]) {
      if (!isGravityBlock(id)) continue;
      const { x, y, z } = parseBlockKey(k);
      if (gravitySolid(world, x, y - 1, z)) continue;
      toSpawn.push([k, id, x, y, z]);
    }
    for (const [k, id, x, y, z] of toSpawn) {
      world.blocks.delete(k);
      const e = { id, x, y, z, vy: 0, age: 0, voidAge: 0,
        fallDistance: 0 };
      world.falling.push(e);
      agg.spawned.push({ id, x, y, z });
    }
    const still = [];
    for (const e of world.falling) {
      e.age++;
      const cellY = Math.floor(e.y);
      // Concrete powder touching water solidifies where it is.
      if (isConcretePowder(e.id) && gravityWater(world, e.x, cellY, e.z)) {
        const id = concreteForPowder(e.id);
        if (!gravitySolid(world, e.x, cellY, e.z))
          world.blocks.set(blockKey(e.x, cellY, e.z), id);
        agg.solidified.push({ id, x: e.x, y: cellY, z: e.z,
          fallDistance: e.fallDistance });
        continue;
      }
      if (e.y < world.voidY) e.voidAge++; else e.voidAge = 0;
      if (e.age > FALLING_MAX_AGE_TICKS ||
          e.voidAge > FALLING_VOID_AGE_TICKS) {
        agg.dropped.push({ id: e.id, x: e.x, y: e.y, z: e.z,
          rule: e.voidAge > FALLING_VOID_AGE_TICKS ? 'void' : 'age' });
        continue;
      }
      e.vy = (e.vy - FALLING_GRAVITY) * (1 - FALLING_DRAG);
      const newY = e.y + e.vy;
      // Highest solid top the fall crosses this tick is the
      // landing surface, so a fast fall cannot tunnel a floor.
      let landY = null;
      for (let s = Math.floor(e.y - 1e-9); s >= Math.floor(newY) - 1; s--) {
        if (s + 1 > e.y + 1e-9) continue;
        if (gravitySolid(world, e.x, s, e.z)) { landY = s + 1; break; }
      }
      if (landY === null || newY > landY) {
        e.fallDistance += e.y - newY;
        e.y = newY;
        still.push(e);
        continue;
      }
      e.fallDistance += e.y - landY;
      e.y = landY;
      const at = { x: e.x, y: landY, z: e.z,
        fallDistance: e.fallDistance };
      // Entities in the landing cell take the landing damage;
      // touching a falling block mid-air hurts nobody.
      for (const ent of opts.entities || []) {
        if (Math.floor(ent.x) !== e.x || Math.floor(ent.y) !== landY ||
            Math.floor(ent.z) !== e.z) continue;
        const damage = fallingBlockDamage(e.id, e.fallDistance,
          { helmet: ent.helmet });
        if (!damage) continue;
        if (typeof ent.health === 'number') ent.health -= damage;
        agg.hurt.push({ entity: ent, damage, by: e.id, ...at });
      }
      const occupant = world.blocks.get(blockKey(e.x, landY, e.z));
      if (occupant && REPLACEABLE_BLOCKS.includes(occupant) &&
          occupant !== 'water' && occupant !== 'lava') {
        // Lands on a torch-like non-full block: breaks to item.
        agg.dropped.push({ id: e.id, ...at, rule: 'non-full-landing' });
        continue;
      }
      if (e.id === 'suspicious_sand' || e.id === 'suspicious_gravel') {
        agg.broken.push({ id: e.id, ...at, rule: 'suspicious-landing' });
        continue;
      }
      let placed = e.id;
      if (isConcretePowder(e.id) &&
          (gravityWater(world, e.x, landY, e.z) ||
           gravityWater(world, e.x, landY - 1, e.z) ||
           [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) =>
             gravityWater(world, e.x + dx, landY, e.z + dz)))) {
        placed = concreteForPowder(e.id);
        agg.solidified.push({ id: placed, ...at });
      }
      if (ANVIL_STAGES.includes(e.id)) {
        const after = anvilAfterFall(e.id, e.fallDistance,
          opts.rng || Math.random);
        if (after.broke) {
          agg.broken.push({ id: e.id, ...at, rule: 'anvil-degraded' });
          continue;
        }
        placed = after.id;
      }
      world.blocks.set(blockKey(e.x, landY, e.z), placed);
      agg.landed.push({ id: placed, from: e.id, ...at });
    }
    world.falling = still;
  }
  agg.tick = world.tick;
  return agg;
}
// Frame-loop wiring, same contract as advanceFluidWorld: dt
// seconds become whole 20 TPS game ticks, remainder carried,
// hitch capped at opts.maxTicks (default 5), bad dt is zero.
export function advanceGravityWorld(world, dtSeconds, opts = {}) {
  const dt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? dtSeconds : 0;
  world.frameAcc = (world.frameAcc || 0) + dt * GAME_TICKS_PER_SECOND;
  const maxTicks = Math.max(1, opts.maxTicks ?? 5);
  let ticks = Math.floor(world.frameAcc + 1e-9);
  if (ticks > maxTicks) { ticks = maxTicks; world.frameAcc = 0; }
  else world.frameAcc -= ticks;
  if (!ticks) return { ticks: 0, tick: world.tick, spawned: [],
    landed: [], dropped: [], broken: [], solidified: [], hurt: [] };
  return { ticks, ...tickGravityWorld(world, { ...opts, ticks }) };
}

// ------------------------------------------------------------ redstone 0.5.0
// Power 0-15, dust loses 1 per block, repeaters refresh to 15 with
// 1-4 redstone tick delay (2-8 game ticks) and side locking,
// comparators compare/subtract and read containers, torches invert
// with burnout, pistons push 12, observers pulse, hoppers move one
// item per 8 game ticks and lock when powered. Strong power: a
// repeater, comparator or torch strongly powers the block it faces
// or sits under, and that block powers adjacent dust. Weak power:
// dust powers adjacent mechanisms but not through solid blocks.
// Quasi-connectivity: pistons, dispensers and droppers also check
// the block above when opts.quasiConnectivity is on (Java model).
export const REDSTONE_MAX = 15;
const RS_DIRS = { north: [0,0,-1], south: [0,0,1], west: [-1,0,0], east: [1,0,0], up: [0,1,0], down: [0,-1,0] };
export function createRedstone(opts = {}) {
  return { cells: new Map(), tick: 0, quasiConnectivity: opts.quasiConnectivity !== false, events: [] };
}
export function rsSet(world, x, y, z, type, opts = {}) {
  const cell = { x, y, z, type, facing: opts.facing || 'east', delay: opts.delay || 1,
    mode: opts.mode || 'compare', on: !!opts.on, power: 0, strong: 0, weak: 0,
    output: 0, locked: false, extended: false, container: opts.container || null,
    items: opts.items || [], cooldown: 0, toggles: [], burnedOut: false,
    scheduled: [], lastInput: false, pulseUntil: -1, sticky: type === 'sticky_piston' };
  world.cells.set(blockKey(x, y, z), cell);
  if (type === 'observer') cell.pulseUntil = world.tick + 2;
  return cell;
}
// Piston push classes (0.19.0, Java model, wiki Piston page):
// immovable blocks stop the piston, fragile blocks break into a
// drop instead of moving, glazed terracotta pushes but a sticky
// piston cannot pull it, rails and carpets push only onto support.
// Block entity holders (chest, furnace, hopper and friends) are
// immovable in Java. A static anvil is immovable too; only a
// falling anvil can be pushed, and that is an entity, not a cell.
export const PISTON_IMMOVABLE = new Set([
  'barrier', 'beacon', 'bedrock', 'calibrated_sculk_sensor',
  'command_block', 'creaking_heart', 'crying_obsidian',
  'enchanting_table', 'end_gateway', 'end_portal', 'end_portal_frame',
  'ender_chest', 'grindstone', 'jigsaw_block', 'jukebox', 'light',
  'lodestone', 'spawner', 'monster_spawner', 'moving_piston',
  'nether_portal', 'obsidian', 'piston_head', 'reinforced_deepslate',
  'respawn_anchor', 'sculk_catalyst', 'sculk_sensor', 'sculk_shrieker',
  'structure_block', 'trial_spawner', 'vault', 'anvil',
  'chipped_anvil', 'damaged_anvil',
  // block entity holders, Java model
  'barrel', 'beehive', 'bee_nest', 'blast_furnace', 'brewing_stand',
  'chest', 'trapped_chest', 'chiseled_bookshelf', 'conduit',
  'crafter', 'daylight_detector', 'dispenser', 'dropper', 'furnace',
  'hopper', 'lectern', 'smoker', 'container',
]);
export const PISTON_BREAKS = new Set([
  'torch', 'wall_torch', 'soul_torch', 'redstone_torch', 'copper_torch',
  'dust', 'redstone_dust', 'repeater', 'comparator', 'lever',
  'ladder', 'scaffolding', 'dragon_egg', 'suspicious_sand',
  'suspicious_gravel', 'pointed_dripstone', 'amethyst_cluster',
  'bamboo', 'cactus', 'sugar_cane', 'kelp', 'cobweb', 'snow',
  'lily_pad', 'fern', 'short_grass', 'tall_grass', 'dead_bush',
  'dandelion', 'poppy', 'wheat', 'carrots', 'potatoes', 'beetroots',
  'nether_wart', 'cocoa', 'chorus_flower', 'chorus_plant', 'vine',
  'cave_vines', 'twisting_vines', 'weeping_vines', 'glow_lichen',
  'sculk_vein', 'sea_pickle', 'pink_petals', 'moss_carpet',
  'pale_moss_carpet', 'flower_pot', 'cake', 'bell', 'lantern',
  'soul_lantern', 'copper_lantern', 'campfire', 'soul_campfire',
  'shulker_box', 'fire', 'soul_fire', 'water', 'lava', 'tripwire',
  'tripwire_hook', 'melon_stem', 'pumpkin_stem', 'torchflower',
  'torchflower_crop', 'frogspawn', 'turtle_egg', 'decorated_pot',
  'resin_clump', 'structure_void', 'brown_mushroom', 'red_mushroom',
  'carved_pumpkin', 'jack_o_lantern', 'pumpkin', 'melon',
]);
export function pistonPushClass(id, cell = null) {
  if (!id || id === 'air') return 'air';
  if (id === 'glazed_terracotta' || id.endsWith('_glazed_terracotta'))
    return 'push-no-pull';
  if (PISTON_IMMOVABLE.has(id)) return 'immovable';
  if ((id === 'piston' || id === 'sticky_piston') && cell?.extended)
    return 'immovable';
  if (PISTON_BREAKS.has(id)) return 'break';
  if (/(^|_)(button|pressure_plate|sapling|door|bed|sign|banner|head|skull|leaves)$/.test(id))
    return 'break';
  if (id === 'rail' || id.endsWith('_rail') || id.endsWith('_carpet'))
    return 'push-supported';
  return 'push';
}
export function pistonCanPull(id, cell = null) {
  return pistonPushClass(id, cell) === 'push' ||
    pistonPushClass(id, cell) === 'push-supported';
}
// Slime and honey structures (0.20.0, Java model, wiki Slime Block
// and Honey Block pages): a moved slime or honey block attempts to
// move every adjacent block a sticky piston could pull, chained
// through more of the same sticky block. Slime and honey never
// stick to each other, glazed terracotta never sticks, and
// immovable or fragile neighbours are ignored and stay. A moved
// block in turn pushes the block in front of it (fragile breaks,
// immovable stops everything), and the 12 block limit counts the
// whole structure. A normal block moved beside slime or honey
// does not drag it: stickiness only spreads from a sticky block
// that is itself moving.
export const STICKY_BLOCKS = new Set(['slime_block', 'honey_block']);
export function stickySticksTo(stickyId, otherId, otherCell = null) {
  if (!STICKY_BLOCKS.has(stickyId)) return false;
  if (STICKY_BLOCKS.has(otherId) && otherId !== stickyId) return false;
  return pistonCanPull(otherId, otherCell);
}
// Collect what one piston stroke would move. seed is the first
// cell, dir the movement direction, opts.pull for a sticky retract
// (glazed in the way blocks instead of being pushed), opts.exclude
// the acting piston cell. Returns {ok, moving, broken, blocker}.
export function pistonStructure(world, seed, dir, opts = {}) {
  const moving = new Map(), broken = new Map(), queue = [seed];
  const fail = (blocker) => ({ ok: false, moving: [], broken: [], blocker });
  while (queue.length) {
    const b = queue.shift();
    const key = blockKey(b.x, b.y, b.z);
    if (moving.has(key) || broken.has(key)) continue;
    const cls = pistonPushClass(b.type, b);
    if (cls === 'break') { broken.set(key, b); continue; }
    if (cls === 'immovable') return fail(b.type);
    if (cls === 'push-no-pull' && opts.pull) return fail(b.type);
    moving.set(key, b);
    if (moving.size > 12) return fail('push-limit-12');
    const front = rsGet(world, b.x + dir[0], b.y + dir[1], b.z + dir[2]);
    if (front && front !== opts.exclude &&
        !moving.has(blockKey(front.x, front.y, front.z)))
      queue.push(front);
    else if (front && front === opts.exclude) return fail(front.type);
    if (STICKY_BLOCKS.has(b.type))
      for (const [dx, dy, dz] of Object.values(RS_DIRS)) {
        const n = rsGet(world, b.x + dx, b.y + dy, b.z + dz);
        if (n && n !== opts.exclude && stickySticksTo(b.type, n.type, n))
          queue.push(n);
      }
  }
  return { ok: true, moving: [...moving.values()],
    broken: [...broken.values()], blocker: null };
}
function applyPistonStructure(world, structure, dir) {
  const broken = [...structure.broken];
  for (const b of broken) world.cells.delete(blockKey(b.x, b.y, b.z));
  for (const b of structure.moving)
    world.cells.delete(blockKey(b.x, b.y, b.z));
  for (const b of structure.moving) {
    b.x += dir[0]; b.y += dir[1]; b.z += dir[2];
    world.cells.set(blockKey(b.x, b.y, b.z), b);
  }
  // Rails and carpets moved off their support break, cascading.
  let changed = true;
  while (changed) {
    changed = false;
    for (const b of structure.moving)
      if (world.cells.get(blockKey(b.x, b.y, b.z)) === b &&
          pistonPushClass(b.type, b) === 'push-supported' &&
          !rsGet(world, b.x, b.y - 1, b.z)) {
        world.cells.delete(blockKey(b.x, b.y, b.z));
        broken.push(b); changed = true;
      }
  }
  const moved = structure.moving.filter(
    (b) => world.cells.get(blockKey(b.x, b.y, b.z)) === b).length;
  return { moved, broken };
}
export function rsGet(world, x, y, z) { return world.cells.get(blockKey(x, y, z)) || null; }
export function containerSignal(container) {
  if (!container) return 0;
  const slots = Array.isArray(container) ? container : container.slots || [];
  if (!slots.length) return 0;
  let fullness = 0, any = false;
  for (const s of slots) if (s) { any = true; fullness += s.count / (s.maxStack || 64); }
  return any ? Math.floor(14 * (fullness / slots.length)) + 1 : 0;
}
function rsNeighbors(world, c) {
  return Object.values(RS_DIRS).map(([dx,dy,dz]) => rsGet(world, c.x+dx, c.y+dy, c.z+dz)).filter(Boolean);
}
function rsFacingCell(world, c) { const d = RS_DIRS[c.facing] || RS_DIRS.east;
  return rsGet(world, c.x+d[0], c.y+d[1], c.z+d[2]); }
function rsBackCell(world, c) { const d = RS_DIRS[c.facing] || RS_DIRS.east;
  return rsGet(world, c.x-d[0], c.y-d[1], c.z-d[2]); }
function rsSideCells(world, c) {
  const horiz = ['north','south'].includes(c.facing) ? ['west','east'] : ['north','south'];
  return horiz.map(name => { const d = RS_DIRS[name]; return rsGet(world, c.x+d[0], c.y, c.z+d[2]); }).filter(Boolean);
}
function rsEmitted(world, c, toward) {
  if (!c) return 0;
  if (c.type === 'source' || c.type === 'lever' || c.type === 'button' || c.type === 'redstone_block')
    return c.on || c.type === 'redstone_block' ? 15 : 0;
  if (c.type === 'torch') return c.output;
  if (c.type === 'repeater' || c.type === 'comparator') {
    const f = rsFacingCell(world, c);
    return toward && f === toward ? c.output : 0;
  }
  if (c.type === 'observer') { const f = rsFacingCell(world, c);
    return toward && f === toward && world.tick < c.pulseUntil ? 15 : 0; }
  if (c.type === 'dust') return c.power;
  if (c.type === 'solid') return Math.max(c.strong, 0);
  return 0;
}
function rsInputPower(world, c) {
  let best = 0;
  for (const n of rsNeighbors(world, c)) best = Math.max(best, rsEmitted(world, n, c));
  return best;
}
function rsRecompute(world) {
  // Dust and solid power settle instantly; delayed parts use output.
  for (let pass = 0; pass < 40; pass++) {
    let changed = false;
    for (const c of world.cells.values()) {
      if (c.type === 'solid') {
        let strong = 0, weak = 0;
        for (const n of rsNeighbors(world, c)) {
          const e = rsEmitted(world, n, c);
          if (['repeater','comparator'].includes(n.type) && e) strong = Math.max(strong, e);
          else if (n.type === 'torch' && n.y === c.y - 1) strong = Math.max(strong, e);
          else weak = Math.max(weak, e);
        }
        if (strong !== c.strong || weak !== c.weak) { c.strong = strong; c.weak = weak; changed = true; }
      }
      if (c.type === 'dust') {
        let best = 0;
        for (const n of rsNeighbors(world, c)) {
          if (n.type === 'dust') best = Math.max(best, n.power - 1);
          else if (n.type === 'solid') best = Math.max(best, n.strong);
          else best = Math.max(best, rsEmitted(world, n, c));
        }
        best = Math.max(0, Math.min(15, best));
        if (best !== c.power) { c.power = best; changed = true; }
      }
    }
    if (!changed) break;
  }
  for (const c of world.cells.values()) {
    if (['lamp','door','trapdoor','note_block','tnt','rail','powered_rail','activator_rail','detector_rail'].includes(c.type))
      c.powered = rsInputPower(world, c) > 0 || (world.quasiConnectivity && false);
    if (['piston','sticky_piston','dispenser','dropper'].includes(c.type)) {
      let input = rsInputPower(world, c) > 0;
      if (!input && world.quasiConnectivity) {
        const above = rsGet(world, c.x, c.y + 1, c.z);
        if (above) input = rsInputPower(world, above) > 0 || rsEmitted(world, above, c) > 0;
      }
      c.powered = input;
    }
    if (c.type === 'hopper') c.locked = rsInputPower(world, c) > 0;
  }
}
export function rsPower(world, x, y, z) {
  rsRecompute(world);
  const c = rsGet(world, x, y, z);
  if (!c) return 0;
  if (c.type === 'dust') return c.power;
  if (c.type === 'solid') return Math.max(c.strong, c.weak);
  return Math.max(c.output || 0, rsInputPower(world, c));
}
function rsSchedule(world, c, atTick, value) {
  c.scheduled = c.scheduled.filter(s => s.at !== atTick);
  c.scheduled.push({ at: atTick, value });
}
export function rsTick(world, ticks = 1) {
  const events = [];
  for (let i = 0; i < ticks; i++) {
    world.tick++;
    rsRecompute(world);
    for (const c of world.cells.values()) {
      // Delayed outputs land.
      for (const s of [...c.scheduled]) if (s.at <= world.tick) {
        c.output = s.value; c.scheduled = c.scheduled.filter(x => x !== s);
        if (c.type === 'torch') { c.toggles.push(world.tick);
          c.toggles = c.toggles.filter(t => world.tick - t <= 60);
          if (c.toggles.length > 8) { c.burnedOut = true; c.output = 0; events.push({ type: 'torch-burnout', x: c.x, y: c.y, z: c.z }); } }
      }
    }
    rsRecompute(world);
    for (const c of world.cells.values()) {
      if (c.type === 'torch') {
        const attached = rsBackCell(world, c) || rsGet(world, c.x, c.y - 1, c.z);
        const powered = attached ? Math.max(rsInputPower(world, attached),
          attached.type === 'solid' ? Math.max(attached.strong, attached.weak) : 0) > 0 : false;
        const want = !powered && !c.burnedOut ? 15 : 0;
        if (want !== c.output && !c.scheduled.length) rsSchedule(world, c, world.tick + 2, want);
        if (c.burnedOut && world.tick - (c.toggles[c.toggles.length-1] || 0) > 60) c.burnedOut = false;
      }
      if (c.type === 'repeater') {
        const sideLock = rsSideCells(world, c).some(s =>
          ['repeater','comparator'].includes(s.type) && rsEmitted(world, s, c) > 0);
        c.locked = sideLock;
        if (!sideLock) {
          const back = rsBackCell(world, c);
          const input = back ? rsEmitted(world, back, c) : 0;
          const want = input > 0 ? 15 : 0;
          const pending = c.scheduled[c.scheduled.length - 1]?.value;
          if (want !== (pending ?? c.output)) rsSchedule(world, c, world.tick + c.delay * 2, want);
        }
      }
      if (c.type === 'comparator') {
        const back = rsBackCell(world, c);
        let rear = back ? rsEmitted(world, back, c) : 0;
        if (back?.container || back?.type === 'container') rear = containerSignal(back.container || back);
        if (c.container) rear = containerSignal(c.container);
        const side = Math.max(0, ...rsSideCells(world, c).map(s => rsEmitted(world, s, c)));
        const want = c.mode === 'subtract' ? Math.max(0, rear - side) : (rear >= side ? rear : 0);
        const pending = c.scheduled[c.scheduled.length - 1]?.value;
        if (want !== (pending ?? c.output)) rsSchedule(world, c, world.tick + 2, want);
      }
      if (['piston','sticky_piston'].includes(c.type)) {
        const want = !!c.powered;
        if (want && !c.extended) {
          const d = RS_DIRS[c.facing] || RS_DIRS.east;
          const seed = rsGet(world, c.x + d[0], c.y + d[1], c.z + d[2]);
          const structure = !seed || seed.type === 'air'
            ? { ok: true, moving: [], broken: [], blocker: null }
            : pistonStructure(world, seed, d, { exclude: c });
          if (!structure.ok)
            events.push({ type: 'piston-blocked', x: c.x, y: c.y, z: c.z,
              blocker: structure.blocker });
          else {
            const { moved, broken } = applyPistonStructure(world, structure, d);
            c.extended = true;
            events.push({ type: 'piston-extend', pushed: moved,
              broken: broken.map((b) => ({ id: b.type, x: b.x, y: b.y, z: b.z, drop: b.type })) }); }
        } else if (!want && c.extended) {
          c.extended = false;
          let pulled = null, pulledCount = 0, blocker = null, broken = [];
          if (c.sticky) { const d = RS_DIRS[c.facing] || RS_DIRS.east;
            const b = rsGet(world, c.x + d[0] * 2, c.y + d[1] * 2, c.z + d[2] * 2);
            // Glazed terracotta, immovable and fragile blocks stay.
            // Slime or honey pulls its whole structure back; if the
            // structure cannot move, the piston retracts empty.
            if (b && pistonCanPull(b.type, b)) {
              const back = [-d[0], -d[1], -d[2]];
              const structure = pistonStructure(world, b, back,
                { pull: true, exclude: c });
              if (structure.ok) {
                const done = applyPistonStructure(world, structure, back);
                pulled = b.type; pulledCount = done.moved;
                broken = done.broken.map((x) => ({ id: x.type, x: x.x,
                  y: x.y, z: x.z, drop: x.type }));
              } else blocker = structure.blocker;
            } }
          events.push({ type: 'piston-retract', pulled, pulledCount,
            blocker, broken });
        }
      }
      if (c.type === 'hopper') {
        if (c.cooldown > 0) c.cooldown--;
        else if (!c.locked && c.items.length) {
          const d = RS_DIRS[c.facing] || [0,-1,0];
          const target = rsGet(world, c.x + d[0], c.y + d[1], c.z + d[2]);
          if (target && (target.items || target.container)) {
            const item = c.items.shift();
            (target.items = target.items || []).push(item);
            c.cooldown = 8; events.push({ type: 'hopper-move', item });
          }
        }
      }
      if (['dispenser','dropper','note_block','tnt'].includes(c.type)) {
        const input = !!c.powered || rsInputPower(world, c) > 0;
        if (input && !c.lastInput) events.push({ type: c.type + '-trigger', x: c.x, y: c.y, z: c.z,
          fuseTicks: c.type === 'tnt' ? TNT_FUSE_TICKS : undefined });
        c.lastInput = input;
      }
    }
    rsRecompute(world);
  }
  world.events.push(...events);
  return events;
}
export function rsObserve(world, x, y, z) {
  const c = rsGet(world, x, y, z);
  if (c?.type === 'observer') c.pulseUntil = world.tick + 2;
  return c;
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

// ---------------------------------------------------------------- villagers
// NPC model following the public wiki: https://minecraft.wiki/w/Villager
// https://minecraft.wiki/w/Trading https://minecraft.wiki/w/Gossip
// https://minecraft.wiki/w/Raid https://minecraft.wiki/w/Wandering_Trader
// Factual numbers only, own names and hand drawn design, no copied assets.
export const VILLAGER_LEVELS = ['novice', 'apprentice', 'journeyman', 'expert', 'master'];
export const VILLAGER_LEVEL_XP = [0, 10, 70, 150, 250]; // total XP to reach level 1..5
export const VILLAGER_LEVEL_BADGES = ['stone', 'iron', 'gold', 'emerald', 'diamond'];
export const VILLAGER_HEALTH = 20;
export const VILLAGER_BIOMES = ['plains', 'desert', 'savanna', 'snowy', 'taiga', 'jungle', 'swamp'];
export const VILLAGER_PROFESSIONS = {
  armorer: 'blast_furnace', butcher: 'smoker', cartographer: 'cartography_table',
  cleric: 'brewing_stand', farmer: 'composter', fisherman: 'barrel',
  fletcher: 'fletching_table', leatherworker: 'cauldron', librarian: 'lectern',
  mason: 'stonecutter', shepherd: 'loom', toolsmith: 'smithing_table',
  weaponsmith: 'grindstone',
};
export const VILLAGER_ROBE_COLORS = {
  none: '#6b4a2f', nitwit: '#3f7a3a', armorer: '#3a3f45', butcher: '#e8e0cc',
  cartographer: '#8a6a3b', cleric: '#5a3a7a', farmer: '#8a6a2b',
  fisherman: '#2e6b7a', fletcher: '#5d7a3a', leatherworker: '#7a4a2b',
  librarian: '#e8e0cc', mason: '#6e6e6e', shepherd: '#a03a2e',
  toolsmith: '#4a4a52', weaponsmith: '#2b2b33', wandering_trader: '#2e5a8a',
};
export const VILLAGER_BIOME_ROBES = {
  plains: '#6b4a2f', desert: '#d9c08a', savanna: '#b06a2e', snowy: '#dfe8ee',
  taiga: '#4a5d3a', jungle: '#3a7a3a', swamp: '#4a5d4a',
};
// Default offer pools per profession and level (1..5). Cost is emeralds
// unless buy names an item the player sells. Games may pass own offers.
const V = (level, cost, give, giveCount = 1, maxUses = 12, xp = 2) =>
  ({ level, cost, give, giveCount, maxUses, xp });
const S = (level, buy, buyCount, xp = 2, maxUses = 12) =>
  ({ level, cost: 0, buy, buyCount, give: 'emerald', giveCount: 1, maxUses, xp });
export const VILLAGER_OFFERS = {
  farmer: [S(1, 'wheat', 20), S(1, 'potato', 26), V(1, 1, 'bread', 6), V(2, 1, 'pumpkin_pie', 4),
    S(2, 'pumpkin', 6), V(3, 1, 'apple', 4), S(3, 'melon', 4), V(4, 3, 'cookie', 18),
    V(4, 1, 'cake', 1), V(5, 3, 'golden_carrot', 3), V(5, 4, 'glistering_melon_slice', 1)],
  librarian: [S(1, 'paper', 24), V(1, 9, 'bookshelf', 1), V(1, 5, 'enchanted_book', 1, 12, 5),
    V(2, 1, 'lantern', 1), S(2, 'book', 4), V(3, 1, 'glass', 4), V(3, 20, 'enchanted_book', 1, 12, 10),
    S(4, 'ink_sac', 5), V(4, 5, 'clock', 1), V(5, 20, 'name_tag', 1, 12, 30)],
  cleric: [S(1, 'rotten_flesh', 32), V(1, 1, 'redstone', 2), V(2, 1, 'lapis_lazuli', 1),
    V(2, 1, 'glowstone', 1), S(3, 'rabbit_foot', 2), V(3, 5, 'bottle_o_enchanting', 1, 12, 10),
    S(4, 'turtle_scute', 4), V(4, 4, 'ender_pearl', 1), V(5, 3, 'nether_wart', 1)],
  armorer: [S(1, 'coal', 15), V(1, 5, 'iron_leggings', 1), V(2, 4, 'iron_boots', 1),
    S(2, 'iron_ingot', 4), V(3, 36, 'chainmail_chestplate', 1), V(4, 19, 'diamond_leggings', 1, 12, 15),
    S(4, 'lava_bucket', 1), V(5, 13, 'diamond_boots', 1, 12, 30), V(5, 21, 'diamond_chestplate', 1, 12, 30)],
  weaponsmith: [S(1, 'coal', 15), V(1, 3, 'iron_axe', 1), S(2, 'iron_ingot', 4),
    V(2, 7, 'iron_sword', 1), V(3, 36, 'bell', 1), V(4, 13, 'diamond_axe', 1, 12, 15),
    S(4, 'flint', 24), V(5, 13, 'diamond_sword', 1, 12, 30)],
  toolsmith: [S(1, 'coal', 15), V(1, 1, 'stone_axe', 1), V(2, 1, 'stone_pickaxe', 1),
    S(2, 'iron_ingot', 4), V(3, 36, 'bell', 1), V(4, 8, 'diamond_hoe', 1, 12, 15),
    V(5, 13, 'diamond_pickaxe', 1, 12, 30)],
  butcher: [S(1, 'chicken', 14), S(1, 'porkchop', 7), V(1, 1, 'rabbit_stew', 1),
    S(2, 'coal', 15), V(2, 1, 'cooked_porkchop', 5), S(3, 'mutton', 7),
    V(3, 1, 'cooked_chicken', 8), S(4, 'sweet_berries', 10), V(5, 1, 'cooked_beef', 3)],
  cartographer: [S(1, 'paper', 24), V(1, 7, 'map', 1), V(2, 14, 'ocean_explorer_map', 1, 12, 5),
    V(3, 14, 'woodland_explorer_map', 1, 12, 10), S(3, 'glass_pane', 11),
    V(4, 7, 'item_frame', 1), V(5, 8, 'globe_banner_pattern', 1)],
  fisherman: [S(1, 'string', 20), S(1, 'coal', 10), V(1, 1, 'cooked_cod', 6),
    V(2, 1, 'campfire', 1), S(2, 'cod', 15), V(3, 1, 'cooked_salmon', 6),
    S(3, 'salmon', 13), V(4, 3, 'fishing_rod', 1), V(5, 8, 'boat', 1)],
  fletcher: [S(1, 'stick', 32), V(1, 1, 'arrow', 16), S(2, 'flint', 26),
    V(2, 2, 'bow', 1), S(3, 'string', 14), V(3, 3, 'crossbow', 1),
    V(4, 2, 'tipped_arrow', 5), V(5, 8, 'bow', 1, 12, 30)],
  leatherworker: [S(1, 'leather', 6), V(1, 3, 'leather_leggings', 1), V(2, 5, 'leather_chestplate', 1),
    S(2, 'flint', 26), V(3, 4, 'leather_helmet', 1), V(4, 6, 'leather_horse_armor', 1),
    S(4, 'rabbit_hide', 9), V(5, 5, 'saddle', 1, 12, 30)],
  mason: [S(1, 'clay_ball', 10), V(1, 1, 'brick', 10), S(2, 'stone', 20),
    V(2, 1, 'chiseled_stone_bricks', 4), S(3, 'granite', 16), V(3, 1, 'polished_granite', 4),
    V(4, 1, 'terracotta', 1), V(5, 1, 'quartz_block', 1)],
  shepherd: [S(1, 'white_wool', 18), V(1, 2, 'shears', 1), V(2, 1, 'white_wool', 1),
    S(2, 'white_dye', 12), V(3, 1, 'white_carpet', 4), V(4, 1, 'white_bed', 1),
    S(4, 'white_bed', 1), V(5, 2, 'painting', 3)],
};
export const WANDERING_TRADER_OFFERS = [
  V(1, 1, 'fern', 1), V(1, 1, 'dandelion', 1), V(1, 5, 'blue_ice', 1),
  V(1, 3, 'podzol', 3), V(1, 1, 'packed_ice', 1), V(1, 1, 'cactus', 1),
  V(1, 1, 'sugar_cane', 1), V(1, 1, 'kelp', 1), V(1, 5, 'coral_block', 1),
  V(1, 1, 'sea_pickle', 1), V(1, 1, 'nautilus_shell', 1),
];
let villagerSeq = 0;
export function villagerLevelForXp(xp) {
  let level = 1;
  for (let i = 0; i < VILLAGER_LEVEL_XP.length; i++)
    if (xp >= VILLAGER_LEVEL_XP[i]) level = i + 1;
  return level;
}
export function createVillager(opts = {}) {
  const profession = opts.profession || 'none';
  const v = {
    id: opts.id ?? ('villager-' + (++villagerSeq)),
    name: opts.name || null,
    profession, biome: opts.biome || 'plains',
    baby: !!opts.baby, ageTicks: opts.ageTicks || 0,
    health: VILLAGER_HEALTH, xp: opts.xp || 0,
    workstation: VILLAGER_PROFESSIONS[profession] || null,
    bed: opts.bed || null, foodPoints: opts.foodPoints || 0,
    willing: false, breedCooldownTicks: 0, restocksToday: 0,
    lastRestockDay: -1, gossip: {}, curedBy: opts.curedBy || null,
    cureCount: opts.cureCount || 0, traded: false, zombie: false,
    offers: [], schedule: 'wander',
  };
  v.level = villagerLevelForXp(v.xp);
  if (profession !== 'none' && profession !== 'nitwit')
    v.offers = (opts.offers || VILLAGER_OFFERS[profession] || [])
      .map((o) => ({ uses: 0, demand: 0, ...o }));
  if (profession === 'wandering_trader')
    v.offers = WANDERING_TRADER_OFFERS.map((o) => ({ uses: 0, demand: 0, ...o }));
  return v;
}
export function villagerBadge(v) { return VILLAGER_LEVEL_BADGES[(v.level || 1) - 1]; }
export function villagerCanTrade(v) {
  return !v.baby && !v.zombie && v.profession !== 'none' && v.profession !== 'nitwit';
}
// Claim a workstation: unemployed adult takes the matching profession.
// Nitwits and babies never take a job. Traded villagers keep theirs.
export function villagerClaimWorkstation(v, blockId) {
  if (v.baby || v.profession === 'nitwit' || v.traded) return false;
  const prof = Object.keys(VILLAGER_PROFESSIONS)
    .find((p) => VILLAGER_PROFESSIONS[p] === blockId);
  if (!prof) return false;
  v.profession = prof; v.workstation = blockId;
  v.offers = (VILLAGER_OFFERS[prof] || []).map((o) => ({ uses: 0, demand: 0, ...o }));
  return true;
}
export function villagerLoseWorkstation(v) {
  if (v.traded || v.profession === 'nitwit') return false;
  v.profession = 'none'; v.workstation = null; v.offers = [];
  return true;
}
// Price model: base, demand move, gossip reputation, cure discount and
// Hero of the Village discount. Reputation -100..100 scales price by
// reputation/100 of base in the wiki model, clamped so price stays >= 1.
export function villagerReputation(v, playerId) {
  const g = v.gossip[playerId] || {};
  return Math.max(-100, Math.min(100,
    (g.majorPositive || 0) * 5 + (g.minorPositive || 0) +
    (g.trading || 0) + (g.majorNegative || 0) * -5 + (g.minorNegative || 0) * -1));
}
export function villagerOfferPrice(v, offer, opts = {}) {
  if (offer.buy) return 1; // player sells, always 1 emerald out
  let price = offer.cost + Math.max(0, Math.floor(offer.cost * (offer.demand || 0) * 0.05));
  const rep = villagerReputation(v, opts.playerId || 'player');
  price -= Math.floor(offer.cost * rep / 100);
  if (v.curedBy && v.curedBy === (opts.playerId || 'player'))
    price -= Math.floor(offer.cost * 0.5); // cure discount, first cure strongest
  const hero = opts.heroLevel || 0;
  if (hero > 0) price -= Math.floor(offer.cost * (0.3 + (hero - 1) * 0.0625));
  return Math.max(1, price);
}
export function villagerAvailableOffers(v) {
  if (!villagerCanTrade(v)) return [];
  return v.offers.filter((o) => o.level <= v.level);
}
// Do one trade. Returns {give, giveCount, cost, xpOrbs} or null when
// locked, under level, or the villager cannot trade.
export function villagerTrade(v, offerIndex, opts = {}) {
  const offer = v.offers[offerIndex];
  if (!offer || !villagerCanTrade(v) || offer.level > v.level) return null;
  if (offer.uses >= offer.maxUses) return null;
  const cost = villagerOfferPrice(v, offer, opts);
  offer.uses++; offer.demand = Math.min(10, (offer.demand || 0) + 1);
  v.traded = true;
  const before = v.level;
  v.xp += offer.xp || 2;
  v.level = villagerLevelForXp(v.xp);
  villagerGossip(v, opts.playerId || 'player', 'trading', 1);
  return { give: offer.give, giveCount: offer.giveCount || 1, cost,
    buy: offer.buy || null, buyCount: offer.buyCount || 0,
    xpOrbs: 3 + Math.floor(Math.random() * 4), leveledUp: v.level > before };
}
// Restock at the workstation, at most twice per day. Demand decays.
export function villagerRestock(v, day) {
  if (!villagerCanTrade(v) || !v.workstation) return false;
  if (v.lastRestockDay !== day) { v.lastRestockDay = day; v.restocksToday = 0; }
  if (v.restocksToday >= 2) return false;
  v.restocksToday++;
  for (const o of v.offers) {
    o.uses = 0;
    o.demand = Math.max(0, (o.demand || 0) - 1);
  }
  return true;
}
export const GOSSIP_TYPES = ['major_positive', 'minor_positive', 'trading',
  'major_negative', 'minor_negative'];
export function villagerGossip(v, playerId, type, amount = 1) {
  const key = { major_positive: 'majorPositive', minor_positive: 'minorPositive',
    trading: 'trading', major_negative: 'majorNegative',
    minor_negative: 'minorNegative' }[type] || type;
  const g = v.gossip[playerId] = v.gossip[playerId] || {};
  g[key] = Math.min(100, (g[key] || 0) + amount);
  return villagerReputation(v, playerId);
}
// Villagers share gossip with nearby villagers, weaker each hop.
export function villagerShareGossip(from, to, playerId) {
  const g = from.gossip[playerId]; if (!g) return false;
  for (const [k, val] of Object.entries(g)) {
    const t = to.gossip[playerId] = to.gossip[playerId] || {};
    t[k] = Math.max(t[k] || 0, Math.floor(val / 2));
  }
  return true;
}
// Breeding: 12 food points (bread 4, carrot/potato/beetroot 1) makes a
// villager willing. A free bed with headroom is required for the baby.
export const VILLAGER_FOOD_POINTS = { bread: 4, carrot: 1, potato: 1, beetroot: 1 };
export function villagerFeed(v, itemId, count = 1) {
  const pts = (VILLAGER_FOOD_POINTS[itemId] || 0) * count;
  v.foodPoints = Math.min(24, v.foodPoints + pts);
  v.willing = v.foodPoints >= 12;
  return v.willing;
}
export function villagerCanBreed(a, b, freeBeds) {
  return !a.baby && !b.baby && a.willing && b.willing &&
    a.breedCooldownTicks <= 0 && b.breedCooldownTicks <= 0 && freeBeds > 0;
}
export function villagerBreed(a, b, freeBeds, rng = Math.random) {
  if (!villagerCanBreed(a, b, freeBeds)) return null;
  for (const v of [a, b]) {
    v.foodPoints = Math.max(0, v.foodPoints - 12);
    v.willing = v.foodPoints >= 12;
    v.breedCooldownTicks = 6000; // 5 minutes
  }
  const baby = createVillager({ baby: true,
    biome: rng() < 0.5 ? a.biome : b.biome,
    profession: rng() < 0.05 ? 'nitwit' : 'none' });
  return baby;
}
export const BABY_GROW_TICKS = 24000; // 20 minutes
export function tickVillager(v, ticks = 1) {
  if (v.breedCooldownTicks > 0) v.breedCooldownTicks -= ticks;
  if (v.baby) {
    v.ageTicks += ticks;
    if (v.ageTicks >= BABY_GROW_TICKS) { v.baby = false; return 'grew_up'; }
  }
  return null;
}
// Daily schedule by tick of day (24000 tick day, dawn at 0).
export function villagerSchedule(tickOfDay) {
  const t = ((tickOfDay % DAY_TICKS) + DAY_TICKS) % DAY_TICKS;
  if (t < 2000) return 'wander';
  if (t < 9000) return 'work';
  if (t < 11000) return 'gather';
  if (t < 12000) return 'wander';
  return 'sleep';
}
// Iron golem: villagers that slept and gossiped recently summon one when
// at least 3 villagers panic or gather, simplified to a helper check.
export function villageCanSummonGolem(villagers, opts = {}) {
  const adults = villagers.filter((v) => !v.baby);
  const slept = adults.filter((v) => v.sleptRecently).length;
  return adults.length >= 3 && slept >= 3 && !(opts.golemNearby);
}
// Zombie conversion chance by difficulty, then curing with weakness
// effect plus a golden apple. Cure takes 3600 to 6000 ticks.
export const ZOMBIE_CONVERSION = { peaceful: 0, easy: 0, normal: 0.5, hard: 1 };
export function villagerZombieConvert(v, difficulty = 'normal', rng = Math.random) {
  if (rng() >= (ZOMBIE_CONVERSION[difficulty] ?? 0.5)) return false;
  v.zombie = true; return true;
}
export function villagerCure(v, opts = {}) {
  if (!v.zombie || !opts.weakness || !opts.goldenApple) return null;
  v.zombie = false;
  v.curedBy = opts.playerId || 'player';
  v.cureCount++;
  villagerGossip(v, v.curedBy, 'major_positive', 20);
  return { cureTicks: 3600 + Math.floor((opts.rng || Math.random)() * 2400) };
}
// Raids: waves by difficulty, Bad Omen level adds waves. Winning grants
// Hero of the Village, discount 30 percent at I up to 55 percent at V.
export const RAID_WAVES = { easy: 3, normal: 5, hard: 7 };
export function raidWaves(difficulty = 'normal', badOmenLevel = 1) {
  return (RAID_WAVES[difficulty] || 5) + Math.max(0, badOmenLevel - 1);
}
export function heroDiscount(heroLevel) {
  if (!heroLevel) return 0;
  return 0.3 + (Math.min(5, heroLevel) - 1) * 0.0625;
}
export function createWanderingTrader(opts = {}) {
  const v = createVillager({ ...opts, profession: 'wandering_trader' });
  v.llamas = 2; v.despawnTicks = 48000; // 40 minutes
  return v;
}
// Design descriptor for renderers: big nose, unibrow, robe by profession
// over biome robe, arms crossed, level badge. Own hand drawn shapes.
export function villagerDesign(v) {
  return {
    nose: 'big', unibrow: true, arms: 'crossed',
    robe: VILLAGER_ROBE_COLORS[v.profession] || VILLAGER_ROBE_COLORS.none,
    biomeRobe: VILLAGER_BIOME_ROBES[v.biome] || VILLAGER_BIOME_ROBES.plains,
    badge: villagerCanTrade(v) ? villagerBadge(v) : null,
    hat: v.profession === 'farmer' ? 'straw' :
      v.profession === 'librarian' ? 'glasses' :
      v.profession === 'cleric' ? 'hood' : null,
    baby: !!v.baby, zombie: !!v.zombie,
  };
}
// Hmm sound synth parameters, own synthesis, no samples.
export function villagerHmm(kind = 'idle', rng = Math.random) {
  const base = { idle: 140, trade: 180, hurt: 220, deny: 110, celebrate: 200 }[kind] || 140;
  return { freq: base * (0.9 + rng() * 0.2), durationMs: 180 + rng() * 120,
    type: 'sawtooth', lowpassHz: 600 };
}
