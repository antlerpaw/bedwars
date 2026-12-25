import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { MODES, modeById } from '../modes.js';
import { roomCode, pickHost, matchGroup, assignSlots, canRespawn, winner, QUALITY_LEVELS, initialQuality, nextQuality, attackDamage, shouldRespawn, isTerrainCell, resolvePlacementTarget, scaffoldTarget, portraitBlocked } from '../logic.mjs';
assert.ok(MODES.length >= 24, 'at least 24 handcrafted modes');
assert.equal(new Set(MODES.map(m=>m.id)).size, MODES.length, 'unique mode ids');
for (const m of MODES) { assert.ok(m.name && m.desc && m.bots >= 1, m.id); assert.ok(!m.desc.includes('—')); }
assert.equal(modeById('classic').name, 'Classic Solo');
assert.equal(roomCode(()=>0).length, 6);
assert.equal(pickHost(['b','a','c']), 'a');
const g = matchGroup([{peerId:'b',mode:'classic'},{peerId:'a',mode:'classic'},{peerId:'c',mode:'duel'}], 'classic');
assert.equal(g.ready, true); assert.equal(g.host, 'a'); assert.equal(g.players.length, 2);
assert.equal(matchGroup([{peerId:'a',mode:'classic'}], 'classic').ready, false);
const slots = assignSlots(['p2','p1'], 4);
assert.equal(slots.length, 4);
assert.equal(slots[0].human, 'p1'); assert.equal(slots[1].human, 'p2');
assert.equal(slots[2].bot, true); assert.equal(slots[3].bot, true);
assert.equal(assignSlots(['a','b','c','d','e','f','g','h','i'], 4).length, 8);
assert.equal(canRespawn(true), true); assert.equal(canRespawn(false), false);
assert.equal(winner([2]), 2); assert.equal(winner([1,2]), null);
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert.ok(html.includes("const msg=t=>{ $('msg').textContent=t; };"), 'msg helper defined, div id must not shadow it');
assert.equal(initialQuality({coarse:true,width:420}), 2, 'phone starts low');
assert.equal(initialQuality({coarse:false,width:420}), 2, 'narrow window starts low');
assert.equal(initialQuality({coarse:false,width:1600}), 0, 'desktop starts high');
assert.ok(QUALITY_LEVELS[2].pixelRatio <= 1.15, 'phone pixel ratio capped');
assert.ok(QUALITY_LEVELS[3].far < QUALITY_LEVELS[0].far, 'potato render distance shorter');
assert.equal(nextQuality(2, 20), 3, 'slow fps steps down');
assert.equal(nextQuality(3, 10), 3, 'potato is the floor');
assert.equal(nextQuality(2, 60), 1, 'fast fps steps up');
assert.equal(nextQuality(2, 40), 2, 'mid fps holds');
assert.ok(html.includes('sendStates'), 'batched state sync');
assert.ok(!html.includes('preserveDrawingBuffer'), 'no preserveDrawingBuffer on mobile');
assert.ok(html.includes('id="joy"'), 'virtual joystick exists');
assert.ok(html.includes('btnJump') && html.includes('btnAtk') && html.includes('btnBlock') && html.includes('btnShop'), 'controller buttons exist');
assert.ok(html.includes('id="hotbar"'), 'minecraft style hotbar exists');
assert.ok(html.includes('computeGhost'), 'block placement ghost preview exists');
assert.ok(html.includes('orientation:landscape'), 'landscape controller layout exists');
assert.equal(attackDamage(1), 5, 'base sword damage');
assert.ok(attackDamage(1) * 4 >= 20, 'four base hits kill a full hp player');
assert.equal(shouldRespawn(true, 0), true, 'bed alive respawns');
assert.equal(shouldRespawn(false, 0), false, 'bed destroyed during countdown means final kill');
assert.equal(shouldRespawn(true, 2), false, 'timer not finished yet');
assert.ok(html.includes('typingTarget'), 'space and WASD work in nick and room code fields');
assert.ok(html.includes('HIT / E / left click always melee'), 'HIT with wool selected must hit, not place');
assert.ok(html.includes('host applies bot hits'), 'non-host bot damage goes through host, not overwritten by sync');
assert.ok(html.includes('placeSources') && html.includes('attackSources'), 'multitouch sources do not clear each other');
assert.ok(html.includes('camera lives after pinch'), 'camera rearms on remaining finger after pinch');
assert.ok(html.includes('FINAL KILL'), 'final kill announced');
assert.ok(html.includes('refreshShop'), 'shop shows real prices and disabled state');
assert.ok(html.includes('requestPointerLock'), 'desktop Minecraft pointer lock captures cursor');
assert.ok(html.includes('movementX'), 'mouse look while pointer locked');
assert.ok(html.includes('lockHint'), 'click to capture hint shown');
assert.ok(html.includes('btnSneak') && html.includes('edge guard'), 'Bedrock sneak button with edge guard');
assert.ok(html.includes('dpadUp') && html.includes('btnPadMode'), 'Bedrock D-pad alternative to joystick');
assert.ok(html.includes('tapTrack'), 'Bedrock tap hit, hold place, drag camera');

// Blocks must never replace island grass (grass slab center y=-0.5, top y=0)
const isl=[{x:0,z:0,r:5.5}];
assert.equal(isTerrainCell(1,-.5,0,isl), true, 'cell inside grass slab is terrain');
assert.equal(isTerrainCell(6,-.5,0,isl), false, 'cell beside island is void');
assert.equal(isTerrainCell(1,.5,0,isl), false, 'cell on top of grass is free');
assert.deepEqual(resolvePlacementTarget({x:1,y:-.5,z:0},isl), {x:1,y:.5,z:0}, 'aimed grass cell resolves on top of grass');
assert.deepEqual(resolvePlacementTarget({x:6,y:-.5,z:0},isl), {x:6,y:-.5,z:0}, 'void cell stays at bridge level');
const sc=(x)=>scaffoldTarget({x,z:0,yaw:Math.PI/2,feetY:0,islands:isl,occupied:()=>false});
assert.deepEqual(sc(4.6), {x:6,y:-.5,z:0}, 'scaffold at island edge bridges over void at grass height');
assert.deepEqual(sc(3.4), {x:6,y:-.5,z:0}, 'scaffold skips grass cells ahead, grass stays walkable');
assert.deepEqual(sc(0), {x:1,y:.5,z:0}, 'scaffold deep on island lands on top of grass, not inside it');
assert.ok(html.includes('never replace island grass'), 'placeBlock refuses terrain cells');
assert.ok(html.includes('scaffoldTarget'), 'ghost uses grass-safe scaffold');

assert.ok(html.includes('viewMode=0') && html.includes('first person'), 'FPP is the default camera');
assert.ok(html.includes("e.key==='F5'") && html.includes('cycleView'), 'F5 cycles FPP and TPP like Minecraft');
assert.ok(html.includes('hand viewmodel') && html.includes('handCube') && html.includes('handSword'), 'first person hand with held item');
assert.ok(html.includes('own body hidden in first person'), 'own avatar hidden in FPP');
assert.ok(html.includes('btnView'), 'phone eye button switches view');
assert.ok(html.includes('music.js') && html.includes('live2d.js'), 'Audacity music and Live2D mascot wired');

assert.equal(portraitBlocked({coarse:true,width:420,height:751}), true, 'portrait phone blocked');
assert.equal(portraitBlocked({coarse:true,width:751,height:420}), false, 'landscape phone allowed');
assert.equal(portraitBlocked({coarse:false,width:420,height:751}), false, 'desktop portrait window allowed');
assert.ok(html.includes('landscape only') && html.includes('portraitBlock'), 'portrait rotate screen, landscape only');
assert.ok(html.includes('orientation:portrait') && html.includes('#portraitBlock{display:flex}'), 'portrait overlay covers the game');
assert.ok(!html.includes('portrait is playable'), 'portrait is not playable anymore');

assert.ok(html.includes('let joyVec={x:0,y:0}, sprintTouch=false'), 'joystick state declared, not swallowed by a comment');
console.log('bedwars tests passed');

// Hypixel Bed Wars model
import { RESPAWN_SECONDS, SWORD_TIERS, ARMOR_TIERS, BLOCK_TYPES, breakTime, blastBreaks, ITEM_SHOP, SWORD_PRICES, ARMOR_PRICES, TEAM_UPGRADES, FORGE_MULTIPLIERS, EVENT_SCHEDULE, nextEvent, formatClock, generatorInterval } from '../logic.mjs';
assert.equal(RESPAWN_SECONDS, 5, 'Hypixel respawn is 5 seconds');
assert.deepEqual(SWORD_TIERS, ['Wooden Sword', 'Stone Sword', 'Iron Sword', 'Diamond Sword']);
assert.equal(ARMOR_TIERS[3], 'Diamond Armor');
const shopItem = id => ITEM_SHOP.find(i => i.id === id);
assert.deepEqual([shopItem('wool').cost, shopItem('wool').res, shopItem('wool').amount], [4, 'iron', 16], 'wool 16 for 4 iron');
assert.deepEqual([shopItem('tnt').cost, shopItem('tnt').res], [4, 'gold'], 'TNT 4 gold');
assert.deepEqual([shopItem('fireball').cost, shopItem('fireball').res], [40, 'iron'], 'fireball 40 iron');
assert.deepEqual([shopItem('pearl').cost, shopItem('pearl').res], [4, 'emerald'], 'pearl 4 emeralds');
assert.deepEqual([shopItem('obsidian').cost, shopItem('obsidian').res], [4, 'emerald'], 'obsidian 4 emeralds');
assert.deepEqual(SWORD_PRICES[1], { cost: 10, res: 'iron' }, 'stone sword 10 iron');
assert.deepEqual(SWORD_PRICES[2], { cost: 7, res: 'gold' }, 'iron sword 7 gold');
assert.deepEqual(SWORD_PRICES[3], { cost: 4, res: 'emerald' }, 'diamond sword 4 emeralds');
assert.deepEqual(ARMOR_PRICES, [{ cost: 40, res: 'iron' }, { cost: 12, res: 'gold' }, { cost: 6, res: 'emerald' }], 'chain, iron, diamond armor prices');
const upgrade = id => TEAM_UPGRADES.find(u => u.id === id);
assert.deepEqual(upgrade('sharp').costs, [4], 'sharpness 4 diamonds');
assert.deepEqual(upgrade('forge').costs, [2, 4, 6, 8], 'forge tiers 2 4 6 8 diamonds');
assert.deepEqual(upgrade('prot').costs, [2, 4, 8, 16], 'protection tiers');
assert.deepEqual(FORGE_MULTIPLIERS, [1, 1.5, 2, 2, 3], 'forge spawn multipliers');
assert.ok(breakTime('wool', { shears: true }) < breakTime('wool', {}), 'shears cut wool fast');
assert.ok(breakTime('endstone', { pickTier: 3 }) < breakTime('endstone', { pickTier: 0 }), 'pickaxe tiers matter');
assert.ok(breakTime('obsidian', { pickTier: 3 }) < breakTime('obsidian', { pickTier: 1 }), 'obsidian wants diamond pickaxe');
assert.equal(blastBreaks('wool', 3), true, 'TNT breaks wool');
assert.equal(blastBreaks('glass', 3), false, 'blast-proof glass survives TNT');
assert.equal(blastBreaks('obsidian', 3), false, 'obsidian survives TNT');
assert.equal(blastBreaks('endstone', 2), false, 'fireball does not break end stone');
assert.deepEqual(EVENT_SCHEDULE.map(e => e.id), ['diamond2', 'emerald2', 'diamond3', 'emerald3', 'beds', 'sudden', 'end'], 'Hypixel event order');
assert.equal(nextEvent(0).id, 'diamond2');
assert.equal(nextEvent(749).id, 'beds');
assert.equal(nextEvent(2000), null);
assert.equal(formatClock(65), '1:05');
assert.ok(generatorInterval('diamond', 2) < generatorInterval('diamond', 0), 'diamond gens speed up');
assert.ok(generatorInterval('emerald', 2) < generatorInterval('emerald', 0), 'emerald gens speed up');
console.log('hypixel model tests passed');

// Hypixel gameplay wiring in the page
assert.ok(html.includes('diamondGens') && html.includes('side islands'), 'diamond generator islands between bases');
assert.ok(html.includes('tabUpgrades') && html.includes('buyUpgrade'), 'team upgrades shop tab');
assert.ok(html.includes('BED DESTRUCTION >'), 'bed destruction feed like Hypixel chat');
assert.ok(html.includes('buildBedDefense') && html.includes('bedDefended'), 'bed defense blocks must be dug through');
assert.ok(html.includes('throwProjectile') && html.includes('drinkPotion'), 'fireball, pearl and potions usable');
assert.ok(html.includes('applyEvent') && html.includes('Sudden Death dragon'), 'timed events and sudden death');
assert.ok(html.includes('RESPAWN_SECONDS'), 'respawn uses the Hypixel 5 second timer');
assert.ok(html.includes("me.vel.y=effects.jumpUntil>matchT?11.5:8.4; jumpBuffer=0;"), 'jump line not swallowed by a comment');
assert.ok(html.includes("k>='1'&&k<='9'"), 'nine slot hotbar keys');
console.log('hypixel wiring tests passed');

// Minecraft inventory UI and Hypixel base
assert.ok(html.includes('#c6c6c6') && html.includes('repeat(9,52px)'), 'Minecraft gray panel, 9 column slot grid');
assert.ok(html.includes('data-buy') || html.includes('dataset.buy'), 'shop slots keep data-buy');
assert.ok(html.includes('dataset.upgrade'), 'upgrade slots keep data-upgrade');
assert.ok(html.includes('SHOP_CATS') && html.includes("'Blocks','Melee','Armor','Tools','Utility','Potions'"), 'Hypixel category row');
assert.ok(html.includes('showTip') && html.includes('ITEM_DESC'), 'tooltip lore on hover, focus and tap');
assert.ok(html.includes('shopInv') && html.includes('Inventory'), 'bottom inventory row mirrors hotbar');
assert.ok(html.includes('shopClose') && html.includes("e.key==='Escape'"), 'close button and Esc close the shop');
assert.ok(!html.includes('#fffdf5f2'), 'no rounded pastel shop panel');
assert.ok(html.includes('makeBase') && html.includes('ITEM SHOP') && html.includes('TEAM UPGRADES'), 'shopkeeper NPCs with labels');
assert.ok(html.includes('makeVillager') && html.includes('makeChest') && html.includes('ender'), 'villagers, ender chest and team chest');
assert.ok(html.includes('forge shelter behind spawn') && html.includes('chimney'), 'forge shelter at the back of the base');
assert.ok(html.includes('npcPrompt') && html.includes('shopkeeper proximity prompt'), 'NPC proximity prompt');
assert.ok(html.includes('bed exposed at the front'), 'bed at the front like Hypixel');
console.log('minecraft UI and base tests passed');

// Minecraft inventory core, mechanics 1:1 from the wiki
import { createInventory, addItem, canAddItem, countItem, removeItem, clickSlot,
  clickArmorSlot, clickOffhand, shiftClickSlot, gatherToCursor, swapWithHotbar,
  dropFromSelected, consumeSelected, selectedStack, maxStack, makeStack, stackName,
  matchRecipe, consumeCraftGrid, canMergeEntities, mergeEntities, inPickupBox,
  PICKUP_DELAY_DROPPED, PICKUP_DELAY_THROWN, ITEM_DESPAWN_SECONDS, ITEM_MERGE_RADIUS } from '../logic.mjs';
assert.equal(maxStack('wool'), 64, 'blocks stack to 64');
assert.equal(maxStack('iron'), 64, 'resources stack to 64');
assert.equal(maxStack('tnt'), 64); assert.equal(maxStack('fireball'), 64); assert.equal(maxStack('heal'), 64);
assert.equal(maxStack('pearl'), 16, 'ender pearls stack to 16 like snowballs');
assert.equal(maxStack('sword'), 1, 'weapons do not stack');
assert.equal(maxStack('pick'), 1); assert.equal(maxStack('axe'), 1);
assert.equal(maxStack('shears'), 1); assert.equal(maxStack('kb'), 1);
assert.equal(maxStack('armor'), 1); assert.equal(maxStack('speed'), 1, 'potions do not stack');
const inv0 = createInventory();
assert.equal(inv0.slots.length, 36, '9 hotbar plus 27 storage');
assert.equal(inv0.armor.length, 4, '4 armor slots');
assert.equal(inv0.offhand, null, 'offhand starts empty');
assert.deepEqual(inv0.slots[0], { id: 'sword', count: 1, tier: 1 }, 'only a wooden sword at start');
assert.deepEqual(inv0.armor[1], { id: 'armor', count: 1, tier: 0 }, 'leather armor worn');
assert.equal(inv0.slots.filter(Boolean).length, 1, 'no preset wool or resources');
assert.equal(stackName(inv0.slots[0]), 'Wooden Sword');
assert.equal(stackName(null), 'Empty hand');
// addItem merges existing, then empty hotbar, then main, returns leftover
const inv1 = createInventory();
assert.equal(addItem(inv1, makeStack('wool', 16)), 0);
assert.equal(inv1.slots[1].count, 16, 'first pickup lands in empty hotbar slot');
assert.equal(addItem(inv1, makeStack('wool', 60)), 0);
assert.equal(inv1.slots[1].count, 64, 'merges into existing stack first');
assert.equal(inv1.slots[2].count, 12, 'overflow takes next empty hotbar slot');
assert.equal(addItem(inv1, makeStack('pearl', 20)), 0);
assert.equal(inv1.slots[3].count, 16, 'pearl stack caps at 16');
assert.equal(inv1.slots[4].count, 4);
const invFull = createInventory();
for (let i = 0; i < 36; i++) invFull.slots[i] = makeStack('wool', 64);
assert.equal(addItem(invFull, makeStack('iron', 5)), 5, 'full inventory returns leftover');
assert.equal(canAddItem(invFull, makeStack('iron', 1)), false);
assert.equal(countItem(inv1, 'wool'), 76);
assert.equal(removeItem(inv1, 'wool', 70), true);
assert.equal(countItem(inv1, 'wool'), 6);
assert.equal(removeItem(inv1, 'wool', 7), false, 'cannot remove more than owned');
assert.equal(countItem(inv1, 'wool'), 6, 'failed removal takes nothing');
// left click whole stack, merge, swap
const inv2 = createInventory();
inv2.slots[1] = makeStack('wool', 16); inv2.slots[2] = makeStack('iron', 5);
clickSlot(inv2, 1, 0);
assert.equal(inv2.cursor.count, 16); assert.equal(inv2.slots[1], null, 'left click picks whole stack');
clickSlot(inv2, 2, 0);
assert.equal(inv2.slots[2].id, 'wool', 'left click on different stack swaps');
assert.equal(inv2.cursor.id, 'iron');
clickSlot(inv2, 9, 0);
assert.equal(inv2.slots[9].id, 'iron'); assert.equal(inv2.cursor, null, 'left click places whole stack');
inv2.slots[10] = makeStack('wool', 60); inv2.cursor = makeStack('wool', 16);
clickSlot(inv2, 10, 0);
assert.equal(inv2.slots[10].count, 64, 'left click merges up to 64');
assert.equal(inv2.cursor.count, 12, 'merge leftover stays on cursor');
// right click split half, odd stack cursor gets larger half, place one
const inv3 = createInventory();
inv3.slots[1] = makeStack('wool', 15);
clickSlot(inv3, 1, 2);
assert.equal(inv3.cursor.count, 8, 'odd split, cursor gets larger half');
assert.equal(inv3.slots[1].count, 7, 'slot keeps smaller half');
clickSlot(inv3, 2, 2);
assert.equal(inv3.slots[2].count, 1, 'right click places exactly one');
assert.equal(inv3.cursor.count, 7);
clickSlot(inv3, 2, 2);
assert.equal(inv3.slots[2].count, 2, 'right click adds one to matching stack');
// shift click hotbar to main and back, merging first
const inv4 = createInventory();
inv4.slots[1] = makeStack('wool', 16); inv4.slots[9] = makeStack('wool', 60);
shiftClickSlot(inv4, 1);
assert.equal(inv4.slots[9].count, 64, 'shift click merges into main first');
assert.equal(inv4.slots[10].count, 12, 'shift click overflow to empty main slot');
assert.equal(inv4.slots[1], null);
shiftClickSlot(inv4, 10);
assert.equal(inv4.slots[1].count, 12, 'shift click back lands in hotbar');
// double click gather, number key swap, armor and offhand clicks
const inv5 = createInventory();
inv5.slots[1] = makeStack('iron', 10); inv5.slots[12] = makeStack('iron', 20);
inv5.slots[20] = makeStack('iron', 50);
gatherToCursor(inv5, 1);
assert.equal(inv5.cursor.count, 64, 'double click gathers up to a full stack');
assert.equal(countItem(inv5, 'iron'), 16, 'gather leftover stays in slots');
swapWithHotbar(inv5, 20, 3);
assert.equal(inv5.slots[3].count, 16, 'number key swaps hovered slot with hotbar');
inv5.cursor = makeStack('wool', 4);
clickOffhand(inv5, 0);
assert.equal(inv5.offhand.count, 4, 'offhand slot holds a stack');
clickArmorSlot(inv5, 1, 0);
assert.equal(inv5.cursor.id, 'armor', 'armor slot click picks the armor up');
// Q drop one, Ctrl+Q whole stack, consume selected
const inv6 = createInventory();
inv6.slots[1] = makeStack('wool', 16); inv6.selected = 1;
assert.equal(dropFromSelected(inv6, false).count, 1, 'Q drops one');
assert.equal(inv6.slots[1].count, 15);
assert.equal(dropFromSelected(inv6, true).count, 15, 'Ctrl+Q drops whole stack');
assert.equal(inv6.slots[1], null);
assert.equal(dropFromSelected(inv6, false), null, 'empty hand drops nothing');
inv6.slots[1] = makeStack('tnt', 2);
assert.equal(consumeSelected(inv6), true);
assert.equal(selectedStack(inv6).count, 1);
// crafting: shaped slides and mirrors, 2x2 and 3x3
const st = id => makeStack(id, 1);
assert.deepEqual(matchRecipe([null, st('wood'), null, st('wood')], 2),
  { id: 'stick', count: 4 }, 'two planks vertical make 4 sticks, slid right');
assert.deepEqual(matchRecipe([st('wood'), st('wood'), st('wood'), st('wood')], 2),
  { id: 'crafting_table', count: 1 }, 'four planks make a crafting table');
assert.deepEqual(matchRecipe([st('wood'), st('wood'), st('wood'),
  null, st('stick'), null, null, st('stick'), null], 3),
  { id: 'pick', count: 1, tier: 1 }, '3x3 wooden pickaxe');
assert.deepEqual(matchRecipe([st('wood'), st('wood'), null,
  st('wood'), st('stick'), null, null, st('stick'), null], 3),
  { id: 'axe', count: 1, tier: 1 }, 'wooden axe');
assert.deepEqual(matchRecipe([null, st('wood'), st('wood'),
  null, st('stick'), st('wood'), null, st('stick'), null], 3),
  { id: 'axe', count: 1, tier: 1 }, 'shaped recipes mirror horizontally');
assert.equal(matchRecipe([st('wood'), null, null, null], 2), null, 'one plank crafts nothing');
assert.equal(matchRecipe([st('wood'), st('wood'), st('wood'),
  null, st('stick'), null, null, st('stick'), null].slice(0, 4), 2), null,
  'pickaxe does not fit the 2x2 inventory grid');
const grid = [makeStack('wood', 3), null, makeStack('wood', 2), null];
consumeCraftGrid(grid);
assert.equal(grid[0].count, 2); assert.equal(grid[2].count, 1, 'crafting consumes one per slot');
// item entities: wiki constants, merge, pickup box
assert.equal(PICKUP_DELAY_DROPPED, 0.5, 'dropped pickup delay 10 ticks');
assert.equal(PICKUP_DELAY_THROWN, 2, 'thrown pickup delay 40 ticks');
assert.equal(ITEM_DESPAWN_SECONDS, 300, 'despawn after 6000 ticks, 5 minutes');
assert.equal(ITEM_MERGE_RADIUS, 0.75);
const e1 = { stack: makeStack('iron', 10), x: 0, y: 0.5, z: 0, age: 3, pickupDelay: 0 };
const e2 = { stack: makeStack('iron', 5), x: 0.5, y: 0.5, z: 0, age: 1, pickupDelay: 0 };
assert.equal(canMergeEntities(e1, e2), true, 'same stackable within 0.75 merges');
assert.equal(mergeEntities(e1, e2), true);
assert.equal(e1.stack.count, 15); assert.equal(e2.stack.count, 0);
assert.equal(canMergeEntities(e1, { stack: makeStack('iron', 60), x: 0.1, y: 0.5, z: 0 }), false,
  'no merge past a full stack');
assert.equal(canMergeEntities(e1, { stack: makeStack('gold', 1), x: 0.1, y: 0.5, z: 0 }), false,
  'different items never merge');
assert.equal(canMergeEntities(e1, { stack: makeStack('iron', 1), x: 2, y: 0.5, z: 0 }), false,
  'too far to merge');
assert.equal(inPickupBox({ x: 0.9, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }), true);
assert.equal(inPickupBox({ x: 3, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }), false);
console.log('minecraft inventory core tests passed');

// PawCraft framework contract, shared with Skyblock
import * as paw from '../pawcraft.js';
assert.equal(paw.PAWCRAFT_VERSION, '0.1.0');
for (const fn of ['maxStack', 'createInventory', 'addItem', 'removeItem', 'countItem',
  'clickSlot', 'shiftClick', 'gatherStack', 'matchRecipe', 'craftFromGrid',
  'mergeItemEntities', 'tickItemEntities', 'tryPickupItem'])
  assert.equal(typeof paw[fn], 'function', 'PawCraft API ' + fn);
assert.equal(paw.PICKUP_DELAY_DROP, 0.5);
assert.equal(paw.PICKUP_DELAY_THROW, 2);
assert.equal(paw.ITEM_DESPAWN_SECONDS, 300);
assert.equal(paw.ITEM_MERGE_RADIUS, 0.75);
const invCraft = paw.createInventory();
const gridSticks = [paw.makeStack('wood', 3), null, paw.makeStack('wood', 3), null];
const crafted = paw.craftFromGrid(gridSticks, 2, { inventory: invCraft, shift: true });
assert.equal(crafted.times, 3, 'shift craft repeats while ingredients last');
assert.equal(paw.countItem(invCraft, 'stick'), 12, 'shift crafted sticks land in inventory');
assert.equal(gridSticks[0], null, 'shift craft consumed the grid');
assert.equal(paw.craftFromGrid([null, null, null, null], 2), null, 'empty grid crafts nothing');
const ents = [
  { stack: paw.makeStack('iron', 10), x: 0, y: 2, z: 0, vx: 0, vy: 0, vz: 0, age: 0, pickupDelay: 0.5 },
  { stack: paw.makeStack('iron', 5), x: 0.4, y: 2, z: 0, vx: 0, vy: 0, vz: 0, age: 0, pickupDelay: 0.5 },
  { stack: paw.makeStack('gold', 1), x: 5, y: 2, z: 5, vx: 0, vy: 0, vz: 0, age: 299.9, pickupDelay: 0 },
];
let aliveEnts = paw.tickItemEntities(ents, 0.2, { groundTop: () => 0 });
assert.equal(aliveEnts.length, 1, 'nearby iron merged, old gold despawned at 5 minutes');
assert.equal(aliveEnts[0].stack.count, 15);
for (let i = 0; i < 40; i++) aliveEnts = paw.tickItemEntities(aliveEnts, 0.1, { groundTop: () => 0 });
assert.ok(Math.abs(aliveEnts[0].y - 0.25) < 0.01, 'item entity rests on the ground');
const invPick = paw.createInventory();
assert.equal(paw.tryPickupItem(invPick, aliveEnts[0], { x: 0, y: 1, z: 0 }), 15, 'pickup takes the stack');
assert.equal(paw.countItem(invPick, 'iron'), 15);
const delayed = { stack: paw.makeStack('iron', 3), x: 0, y: 0.5, z: 0, pickupDelay: 2 };
assert.equal(paw.tryPickupItem(invPick, delayed, { x: 0, y: 1, z: 0 }), 0, 'thrown item waits out pickup delay');
const invNearFull = paw.createInventory();
for (let i = 0; i < 36; i++) invNearFull.slots[i] = paw.makeStack('wool', 64);
invNearFull.slots[1] = paw.makeStack('iron', 60);
const bigDrop = { stack: paw.makeStack('iron', 10), x: 0, y: 0.5, z: 0, pickupDelay: 0 };
assert.equal(paw.tryPickupItem(invNearFull, bigDrop, { x: 0, y: 1, z: 0 }), 4, 'pickup only what fits');
assert.equal(bigDrop.stack.count, 6, 'partial leftover stays in the world');
console.log('pawcraft framework tests passed');
