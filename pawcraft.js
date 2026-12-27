// PawCraft 0.23.0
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

export const PAWCRAFT_VERSION = '0.23.0';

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
