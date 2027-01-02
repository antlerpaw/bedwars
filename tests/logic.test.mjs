import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { MODES, modeById } from '../modes.js';
import { readQuickHistory, quickHistoryStats, saveQuickResult, clearQuickHistory, roomCode, pickHost, matchGroup, validateQueueEntry, validateQueueMatch, liveQueueEntries, QUEUE_ENTRY_TTL_MS, assignSlots, canRespawn, winner, validateMatchHistoryEntry, aggregateMatchHistory, validateMatchSummary, exportMatchSummary, importMatchSummary, QUALITY_LEVELS, initialQuality, nextQuality, attackDamage, shouldRespawn, isTerrainCell, resolvePlacementTarget, scaffoldTarget, portraitBlocked, validateMatchStack, validateMatchPlayer, validateMatchState, validateMatchHit, MAX_MATCH_HIT_DAMAGE, safeTickDelta, acceptsMatchSequence } from '../logic.mjs';
assert.ok(MODES.length >= 24, 'at least 24 handcrafted modes');
assert.equal(new Set(MODES.map(m=>m.id)).size, MODES.length, 'unique mode ids');
for (const m of MODES) { assert.ok(m.name && m.desc && m.bots >= 1, m.id); assert.ok(!m.desc.includes('—')); }
assert.equal(modeById('classic').name, 'Classic Solo');
assert.equal(roomCode(()=>0).length, 6);
assert.equal(pickHost(['b','a','c']), 'a');
const g = matchGroup([{peerId:'b',mode:'classic'},{peerId:'a',mode:'classic'},{peerId:'c',mode:'duel'}], 'classic');
assert.equal(g.ready, true); assert.equal(g.host, 'a'); assert.equal(g.players.length, 2);
assert.equal(matchGroup([{peerId:'a',mode:'classic'}], 'classic').ready, false);
{
  const now=50_000;
  const entry={type:'queue',peerId:'peer_1',mode:'classic',nick:' puppy ',sentAt:now};
  assert.deepEqual(validateQueueEntry(entry,now),{peerId:'peer_1',mode:'classic',nick:'puppy',sentAt:now},'valid queue entry is normalized');
  for(const bad of [null,[],{...entry,peerId:''},{...entry,peerId:'x'.repeat(65)},
    {...entry,mode:3},{...entry,nick:''},{...entry,nick:'x'.repeat(17)},
    {...entry,sentAt:NaN},{...entry,sentAt:now+5001},{...entry,sentAt:now-QUEUE_ENTRY_TTL_MS-1}])
    assert.equal(validateQueueEntry(bad,now),null,'malformed, future or stale queue entry rejected');
  assert.equal(validateQueueEntry({...entry,sentAt:now-QUEUE_ENTRY_TTL_MS},now).peerId,'peer_1','entry at expiry boundary remains valid');
  assert.deepEqual(liveQueueEntries([entry,{...entry,peerId:'old',sentAt:now-QUEUE_ENTRY_TTL_MS-1},null],now).map(e=>e.peerId),['peer_1'],'live queue pruning removes stale and malformed entries');
}
{
  const now=50_000, mode='classic';
  const entries=['a','b','c'].map(peerId=>({peerId,nick:'puppy',mode,sentAt:now}));
  const match={type:'match',mode,code:'ABC234',host:'a',players:['a','b']};
  assert.deepEqual(validateQueueMatch(match,'b',mode,entries,now),{code:'ABC234',players:['a','b'],host:'a'});
  assert.equal(validateQueueMatch(match,'c',mode,entries,now),null,'unselected peer stays in queue');
  assert.ok(validateQueueMatch(match,'b',mode,[entries[1]],now),'host announcement need not arrive first');
  for(const bad of [{...match,host:'b'},{...match,players:['a','a']},
    {...match,players:['a','bad id']},{...match,code:'BAD!'}, {...match,mode:'duel'}])
    assert.equal(validateQueueMatch(bad,'b',mode,entries,now),null);
  assert.equal(validateQueueMatch(match,'b',mode,entries,now+QUEUE_ENTRY_TTL_MS+1),null,'stale queue entries cannot match');
}
{
  const values = new Map();
  const storage = {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key)};
  const modes = ['classic', 'duel'];
  assert.deepEqual(readQuickHistory(storage, modes), []);
  for (let i=0; i<12; i++) assert.equal(saveQuickResult(storage, modes, {mode:'classic', result:i%2?'win':'loss', playedAt:i, nick:'private'}), true);
  const rows = readQuickHistory(storage, modes);
  assert.equal(rows.length, 10);
  assert.deepEqual(rows.map(row=>row.playedAt), [11,10,9,8,7,6,5,4,3,2]);
  assert.deepEqual(rows[0], {mode:'classic', result:'win', playedAt:11});
  assert.equal(saveQuickResult(storage, modes, {mode:'unknown',result:'win',playedAt:20}), false);
  assert.equal(saveQuickResult(storage, modes, {mode:'duel',result:'draw',playedAt:20}), true);
  assert.equal(readQuickHistory(storage, modes)[0].result, 'draw');
  storage.setItem('bedwars.quickHistory', JSON.stringify([null, {mode:'classic',result:'win',playedAt:Infinity}, {mode:'duel',result:'draw',playedAt:1}]));
  assert.deepEqual(readQuickHistory(storage, modes), [{mode:'duel',result:'draw',playedAt:1}]);
  storage.setItem('bedwars.quickHistory', '{');
  assert.deepEqual(readQuickHistory(storage, modes), []);
  assert.equal(clearQuickHistory(storage), true);
  assert.deepEqual(readQuickHistory(storage, modes), []);
  const blocked = {getItem(){throw Error();}, setItem(){throw Error();}, removeItem(){throw Error();}};
  assert.deepEqual(readQuickHistory(blocked, modes), []);
  assert.equal(saveQuickResult(blocked, modes, {mode:'classic',result:'win',playedAt:1}), false);
  assert.equal(clearQuickHistory(blocked), false);
}
{
  const rows = results => results.map(result => ({result}));
  assert.deepEqual(quickHistoryStats([]), {wins:0,losses:0,streak:0,streakResult:null});
  assert.deepEqual(quickHistoryStats(rows(['win','win','loss','draw','win'])), {wins:3,losses:1,streak:2,streakResult:'win'});
  assert.deepEqual(quickHistoryStats(rows(['loss','loss','win'])), {wins:1,losses:2,streak:2,streakResult:'loss'});
  assert.deepEqual(quickHistoryStats(rows(['draw','win'])), {wins:1,losses:0,streak:0,streakResult:null});
  assert.deepEqual(quickHistoryStats(rows(['win','draw','win'])), {wins:2,losses:0,streak:1,streakResult:'win'});
}
const slots = assignSlots(['p2','p1'], 4);
assert.equal(slots.length, 4);
assert.equal(slots[0].human, 'p1'); assert.equal(slots[1].human, 'p2');
assert.equal(slots[2].bot, true); assert.equal(slots[3].bot, true);
assert.equal(assignSlots(['a','b','c','d','e','f','g','h','i'], 4).length, 8);
assert.equal(canRespawn(true), true); assert.equal(canRespawn(false), false);
assert.equal(winner([2]), 2); assert.equal(winner([1,2]), null);
{
  const modes = ['classic', 'duel'];
  const history = [{mode:'classic',result:'win',eliminations:4,beds:1}, {mode:'classic',result:'loss',eliminations:2,beds:0}, {mode:'duel',result:'win',eliminations:1,beds:2}, {mode:'unknown',result:'win',eliminations:99,beds:99}, {mode:'duel',result:'loss',eliminations:-1,beds:0}];
  assert.deepEqual(validateMatchHistoryEntry(history[0], modes), history[0]);
  for (const bad of [null, [], {...history[0],mode:'missing'}, {...history[0],result:'draw'}, {...history[0],eliminations:1.5}, {...history[0],eliminations:NaN}, {...history[0],beds:-1}, {...history[0],beds:Number.MAX_SAFE_INTEGER+1}]) assert.equal(validateMatchHistoryEntry(bad, modes), null, 'invalid history record rejected');
  assert.deepEqual(aggregateMatchHistory(history, modes), {matches:3,wins:2,losses:1,eliminations:7,beds:3,winrate:2/3,perMode:{classic:{matches:2,wins:1,losses:1,eliminations:6,beds:1,winrate:0.5},duel:{matches:1,wins:1,losses:0,eliminations:1,beds:2,winrate:1}}});
  assert.equal(aggregateMatchHistory([], modes).winrate, 0, 'empty history has zero winrate');
  assert.throws(() => aggregateMatchHistory(null, modes), TypeError, 'invalid history collection rejected');
}
{
  const modes = MODES.map(m => m.id);
  for (const result of ['win', 'loss', 'draw']) {
    const summary = {version:1, mode:'classic', result, durationSeconds:123.5, eliminations:2, beds:1};
    const json = exportMatchSummary({...summary, nickname:'private'}, modes);
    assert.deepEqual(importMatchSummary(json, modes), summary, 'summary round-trips without identity fields');
    assert.equal(json.includes('private'), false);
  }
  const good = {version:1, mode:'classic', result:'win', durationSeconds:0, eliminations:0, beds:0};
  assert.deepEqual(validateMatchSummary(good, modes), good);
  for (const bad of [null, [], {}, {...good,version:2}, {...good,mode:'unknown'},
    {...good,result:'other'}, {...good,durationSeconds:-1}, {...good,durationSeconds:Infinity},
    {...good,eliminations:1.5}, {...good,eliminations:-1}, {...good,beds:Number.MAX_SAFE_INTEGER+1},
    {...good,beds:'1'}]) {
    assert.equal(validateMatchSummary(bad, modes), null);
    assert.throws(() => exportMatchSummary(bad, modes), TypeError);
    assert.equal(importMatchSummary(JSON.stringify(bad), modes), null);
  }
  for (const bad of [null, 1, '', '{', 'null', '[]']) assert.equal(importMatchSummary(bad, modes), null);
  assert.equal(importMatchSummary(exportMatchSummary(good, modes), []), null);
}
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
assert.ok(html.includes('id="cancelQueue"') && html.includes("$('cancelQueue').onclick"), 'quick match has a reachable leave queue action');
assert.ok(html.includes('validateQueueEntry(d,Date.now())') && html.includes('liveQueueEntries'), 'public queue validates announcements and expires stale peers');
assert.ok(!html.includes('preserveDrawingBuffer'), 'no preserveDrawingBuffer on mobile');
assert.ok(html.includes('id="joy"'), 'virtual joystick exists');
assert.ok(html.includes('btnJump') && html.includes('btnAtk') && html.includes('btnBlock') && html.includes('btnShop'), 'controller buttons exist');
assert.ok(html.includes('id="hotbar"'), 'minecraft style hotbar exists');
assert.ok(html.includes('computeGhost'), 'block placement ghost preview exists');
assert.ok(html.includes('orientation:landscape'), 'landscape controller layout exists');
assert.equal(attackDamage(1), 5, 'wooden sword damage');
assert.deepEqual([1,2,3,4].map(t => attackDamage(t)), [5,6,7,8], 'Hypixel sword damage table');
assert.equal(attackDamage(1, 1), 6.25, 'Sharpness I adds 1.25');
assert.equal(attackDamage(4, 1), 9.25, 'diamond sword with sharpness');
assert.equal(shouldRespawn(true, 0), true, 'bed alive respawns');
assert.equal(shouldRespawn(false, 0), false, 'no bed at death means final kill');
assert.equal(shouldRespawn(false, 0, true), true, 'bed breaks while dead, respawn once');
assert.equal(shouldRespawn(false, 2, true), false, 'respawn once still waits out the timer');
assert.equal(shouldRespawn(true, 2), false, 'timer not finished yet');
assert.ok(html.includes('typingTarget'), 'space and WASD work in nick and room code fields');
assert.ok(/addEventListener\('keyup',e=>\{\n  const k=e\.key\.toLowerCase\(\); keys\[k\]=false;/.test(html), 'keyup always clears stuck keys (#402)');
assert.ok(html.includes('HIT / left click always melee'), 'HIT with wool selected must hit, not place');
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
assert.ok(html.includes('#msg{bottom:118px;font-size:13px;padding:0 212px 0 158px}'), '740x360 msg clears joystick and SHOP pad button');
assert.ok(html.includes('#resBar{left:calc(50% - 36px)'), '740x360 resource bar clears USE pad button');
assert.ok(html.includes('#btnPadMode{left:56px;bottom:152px}'), 'D-PAD toggle above joystick, not over hotbar slots 1-2');
assert.ok(html.includes('#hotbar{left:calc(50% - 18px)}.slot{width:40px;height:40px}'), '740x360 hotbar slot 9 clear of SNEAK');
assert.ok(html.includes('#padBtns{right:14px;grid-template-columns:repeat(3,54px);grid-template-rows:repeat(3,54px)}'), '740x360 pad grid starts right of hotbar');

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
{
  const ids = new Set(MODES.map(m => m.id));
  const good = { mode:'classic', matchT:12, players:[{id:'p1',team:0,x:-2,y:3,z:4,hp:20,alive:true}], beds:[{team:0,alive:true,hp:1}] };
  assert.equal(validateMatchState(good,{modeIds:ids}).ok,true,'valid snapshot accepted and copied');
  assert.equal(validateMatchState({...good,players:[...good.players,{...good.players[0],id:'p2'}]},{modeIds:ids}).ok,true,'multiple players on a team are allowed');
  for (const axis of ['x','y','z']) {
    const partial = {...good.players[0]};
    delete partial[axis];
    assert.equal(validateMatchPlayer(partial).ok,false,`remote player missing ${axis} is rejected`);
  }
  for (const bad of [
    {...good,matchT:NaN}, {...good,matchT:-1}, {...good,mode:'unknown'},
    {...good,players:[{...good.players[0],x:Infinity}]},
    {...good,players:[{...good.players[0],team:-1}]},
    {...good,players:[{...good.players[0],alive:'yes'}]},
    {...good,beds:[{team:0,alive:true,hp:NaN}]},
    {...good,players:[{...good.players[0],inventory:[{id:'not-an-item',count:1}]}]},
    {...good,players:[{...good.players[0],inventory:[{id:'pearl',count:17}]}]},
    {...good,players:[{...good.players[0],inventory:[{id:'sword',count:2}]}]},
    {...good,players:[...good.players,{...good.players[0]}]},
    {...good,beds:[...good.beds,{team:0,alive:false}]},
    {...good,players:[{...good.players[0],team:1}]},
  ]) assert.equal(validateMatchState(bad,{modeIds:ids}).ok,false,'invalid snapshot rejected');
  assert.equal(validateMatchStack({id:'wool',count:64}).ok,true,'valid full stack accepted');
  assert.equal(validateMatchStack({id:'wool',count:65}).ok,false,'oversized stack rejected');
  assert.equal(validateMatchPlayer({...good.players[0],deadT:-1}).ok,false,'negative death timer rejected');
  assert.equal(safeTickDelta(0),0,'zero dt is an exact no-op');
  assert.equal(safeTickDelta(-1),0,'negative dt is ignored');
  assert.equal(safeTickDelta(NaN),0,'non-finite dt is ignored');
  assert.equal(safeTickDelta(100),.1,'large dt is capped to one simulation frame');
  assert.equal(acceptsMatchSequence(null,0),true,'first sequence is accepted');
  assert.equal(acceptsMatchSequence(4,5),true,'new sequence is accepted');
  assert.equal(acceptsMatchSequence(5,5),false,'duplicate sequence is rejected');
  assert.equal(acceptsMatchSequence(5,4),false,'late sequence is rejected');
  for (const badSeq of [-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,'6',null])
    assert.equal(acceptsMatchSequence(5,badSeq),false,'invalid sequence is rejected');
  assert.equal(acceptsMatchSequence(-1,0),false,'invalid stored sequence fails closed');
  assert.equal(MAX_MATCH_HIT_DAMAGE,10,'hit ceiling covers diamond sword with Sharpness I');
  assert.deepEqual(validateMatchHit({type:'hit',target:'p1',from:'peer_2',dmg:9.25}),
    {ok:true,value:{target:'p1',from:'peer_2',dmg:9.25}},'valid remote sword hit is normalized');
  for (const bad of [null, [], {target:'p1',from:'p2',dmg:0},
    {target:'p1',from:'p1',dmg:1}, {target:'p1',from:'p2',dmg:10.01},
    {target:'p1',from:'p2',dmg:Infinity}, {target:'',from:'p2',dmg:1},
    {target:'p1',from:'x'.repeat(129),dmg:1}, {target:'p1',from:'p2',dmg:NaN}])
    assert.equal(validateMatchHit(bad).ok,false,'invalid remote hit rejected');
}
assert.ok(html.includes('acceptsMatchSequence(p?.netSeq,d.seq)'), 'remote snapshots reject duplicates and out-of-order packets');
assert.ok(html.includes('const hit=validateMatchHit(d); if(!hit.ok) return'), 'network hit events are validated before damage');
assert.ok(html.includes('seq,nick:me.nick'), 'outgoing snapshots carry sequence numbers');
assert.ok(html.includes('landscape only') && html.includes('portraitBlock'), 'portrait rotate screen, landscape only');
assert.ok(html.includes('orientation:portrait') && html.includes('#portraitBlock{display:flex}'), 'portrait overlay covers the game');
assert.ok(!html.includes('portrait is playable'), 'portrait is not playable anymore');

assert.ok(html.includes('let joyVec={x:0,y:0}, sprintTouch=false'), 'joystick state declared, not swallowed by a comment');
console.log('bedwars tests passed');

// Hypixel Bed Wars model
import { RESPAWN_SECONDS, RESPAWN_INVULN_SECONDS, RESOURCE_IDS, applyDeathRules, ARMOR_POINTS, mitigatedDamage, SWORD_TIERS, ARMOR_TIERS, BLOCK_TYPES, breakTime, blastBreaks, ITEM_SHOP, SWORD_PRICES, ARMOR_PRICES, TEAM_UPGRADES, FORGE_MULTIPLIERS, EVENT_SCHEDULE, nextEvent, formatClock, generatorInterval, GENERATOR_CAPS, scaledCost, canPurchase, cappedResourceCount } from '../logic.mjs';
assert.equal(RESPAWN_SECONDS, 5, 'Hypixel respawn is 5 seconds');
assert.equal(RESPAWN_INVULN_SECONDS, 1.5, 'respawn invulnerability is 1.5 seconds');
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
assert.deepEqual(ARMOR_PRICES, [{ cost: 24, res: 'iron' }, { cost: 12, res: 'gold' }, { cost: 6, res: 'emerald' }], 'chain 24 iron solo/doubles, iron, diamond armor prices');
assert.deepEqual([shopItem('armor').cost, shopItem('armor').res], [24, 'iron'], 'chain armor shop slot 24 iron');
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
assert.equal(formatClock(NaN), '0:00', 'non-finite clock falls back to 0:00');
assert.equal(formatClock(-5), '0:00', 'negative clock clamps to 0:00');
assert.deepEqual([0,1,2].map(t => generatorInterval('diamond', t)), [30,23,12], 'diamond generator 30/23/12 seconds');
assert.deepEqual([0,1,2].map(t => generatorInterval('emerald', t)), [65,50,35], 'emerald generator slower at 65/50/35 seconds');
assert.equal(generatorInterval('diamond', 1.5), 23, 'fractional tier stays on the lower unlocked generator tier');
assert.equal(generatorInterval('emerald', -1), 65, 'negative tier clamps to the base generator tier');
assert.equal(generatorInterval('diamond', Infinity), 30, 'non-finite tier falls back to the base generator tier');
assert.equal(generatorInterval('diamond', 99), 12, 'tiers above the table clamp to the final generator tier');
assert.equal(generatorInterval('iron'), 1, 'forge iron every second');
assert.equal(generatorInterval('gold'), 6, 'forge gold every 6 seconds');
assert.equal(generatorInterval('forgeEmerald'), 60, 'emerald forge once a minute');
assert.deepEqual(GENERATOR_CAPS, { iron: 48, gold: 16, diamond: 4, emerald: 2, forgeEmerald: 3 }, 'generator pile caps');
assert.equal(scaledCost(4, 1.25), 5, 'valid scaled shop prices round up');
for (const [cost, mult] of [[-1,1],[0,1],[1,-1],[1,NaN],[Infinity,1],[Number.MAX_SAFE_INTEGER,2]])
  assert.equal(scaledCost(cost, mult), null, 'reject invalid or overflowing price');
assert.equal(canPurchase({alive:true,balance:5,cost:5}), true, 'exact balance can purchase');
assert.equal(canPurchase({alive:true,balance:4,cost:5}), false, 'insufficient balance cannot purchase');
assert.equal(canPurchase({alive:false,balance:99,cost:1}), false, 'dead player cannot purchase');
assert.equal(canPurchase({alive:true,ended:true,balance:99,cost:1}), false, 'ended match cannot purchase');
assert.equal(canPurchase({alive:true,balance:99,cost:-1}), false, 'negative cost cannot mint resources');
assert.equal(canPurchase({alive:true,balance:99,cost:1,level:2,maxLevel:2}), false, 'maxed upgrade cannot be bought twice');
assert.equal(cappedResourceCount(9999), 2304, 'replicated loot is capped');
assert.equal(cappedResourceCount(-4), 0, 'negative replicated loot is ignored');
assert.equal(cappedResourceCount(Infinity), 0, 'non-finite replicated loot is ignored');
console.log('hypixel model tests passed');

// Hypixel death rules, respawn kit and percentage combat
{
  const slots = Array(41).fill(null);
  slots[0] = { id: 'sword', count: 1, tier: 4 };
  slots[1] = { id: 'pick', count: 1, tier: 1 };
  slots[2] = { id: 'axe', count: 1, tier: 4 };
  slots[3] = { id: 'shears', count: 1 };
  slots[9] = { id: 'armor', count: 1, tier: 2 };
  slots[10] = { id: 'wool', count: 64 };
  slots[11] = { id: 'heal', count: 3 };
  slots[12] = { id: 'kb', count: 1 };
  slots[13] = { id: 'pearl', count: 2 };
  slots[14] = { id: 'iron', count: 30 };
  slots[15] = { id: 'iron', count: 20 };
  slots[16] = { id: 'gold', count: 7 };
  slots[17] = { id: 'diamond', count: 2 };
  slots[18] = { id: 'emerald', count: 1 };
  slots[40] = { id: 'shield', count: 1 };
  const loot = applyDeathRules(slots, [], 37);
  assert.deepEqual(loot, { iron: 50, gold: 7, diamond: 2, emerald: 1 }, 'resources go to the killer');
  assert.equal(slots[0].tier, 1, 'bought diamond sword lost back to wooden');
  assert.equal(slots[1].tier, 1, 'tier I pickaxe is permanent');
  assert.equal(slots[2].tier, 3, 'diamond axe drops one tier');
  assert.equal(slots[3].id, 'shears', 'shears are permanent');
  assert.deepEqual(slots[37], { id: 'armor', count: 1, tier: 2 }, 'best armor worn again, permanent');
  for (const i of [9,10,11,12,13,14,15,16,17,18,40])
    assert.equal(slots[i], null, 'blocks, consumables and resources do not drop, slot ' + i);
  // Crafting grid and cursor stacks follow the same rules
  const slots2 = Array(41).fill(null);
  const loot2 = applyDeathRules(slots2,
    [{ id: 'emerald', count: 3 }, { id: 'pick', count: 1, tier: 2 },
     { id: 'wool', count: 16 }], 37);
  assert.equal(loot2.emerald, 3, 'cursor and grid resources reach the killer');
  assert.equal(slots2.find(st => st && st.id === 'pick').tier, 1, 'tier II tool drops to permanent tier I');
  assert.equal(slots2.find(st => st && st.id === 'sword').tier, 1, 'respawn kit gives a wooden sword');
  assert.deepEqual(slots2[37], { id: 'armor', count: 1, tier: 0 }, 'respawn kit gives leather armor');
  assert.ok(!slots2.some(st => st && st.id === 'wool'), 'grid blocks are lost, not dropped');
  assert.deepEqual(RESOURCE_IDS, ['iron','gold','diamond','emerald']);
  const close = (a, b, label) => assert.ok(Math.abs(a - b) < 1e-9, label + ': ' + a);
  assert.deepEqual(ARMOR_POINTS, [7,9,11,13], 'leather, chain, iron, diamond armor points');
  close(mitigatedDamage(5, 0), 3.6, 'leather blocks 28 percent');
  close(mitigatedDamage(5, 1), 3.2, 'chain blocks 36 percent');
  close(mitigatedDamage(5, 2), 2.8, 'iron blocks 44 percent');
  close(mitigatedDamage(5, 3), 2.4, 'diamond blocks 52 percent');
  close(mitigatedDamage(5, 0, 1), 3.024, 'Protection I on four pieces blocks 16 percent of the rest');
  close(mitigatedDamage(5, 3, 4), 0.864, 'diamond plus Protection IV');
  close(mitigatedDamage(5, 3, 0, { bypassArmor: true }), 5, 'fall damage bypasses armor points');
  close(mitigatedDamage(5, -1), 5, 'no armor worn, no reduction');
}
console.log('hypixel death and combat tests passed');

// Hypixel gameplay wiring in the page
assert.ok(html.includes('diamondGens') && html.includes('side islands'), 'diamond generator islands between bases');
assert.ok(html.includes('tabUpgrades') && html.includes('buyUpgrade'), 'team upgrades shop tab');
assert.ok(html.includes('BED DESTRUCTION >'), 'bed destruction feed like Hypixel chat');
assert.ok(html.includes('buildBedDefense') && html.includes('bedDefended'), 'bed defense blocks must be dug through');
assert.ok(html.includes('throwProjectile') && html.includes('drinkPotion'), 'fireball, pearl and potions usable');
assert.ok(html.includes('applyEvent') && html.includes('Sudden Death dragon'), 'timed events and sudden death');
assert.ok(html.includes('RESPAWN_SECONDS'), 'respawn uses the Hypixel 5 second timer');
assert.ok(html.includes("jumpMultiplier:effects.jumpUntil>matchT?1.35:1"), 'jump potion multiplier wired into tickMovement');
assert.ok(html.includes('tickMovement(body,'), 'local player loop calls PawCraft tickMovement');
assert.ok(html.includes('sneak:!!sneaking,sprint:!!sprint'), 'sprint and sneak inputs wired');
assert.ok(html.includes('mv.fallDamage>0'), 'fall damage from tickMovement wired');
assert.ok(html.includes("k>='1'&&k<='9'"), 'nine slot hotbar keys');
assert.ok(html.includes('applyDeathRules(inventory.slots,extras,ARMOR_START+1)'), 'death rules wired, grid and cursor included');
assert.ok(html.includes('resources go to the killer or vanish'), 'resources to killer or vanish, never drop');
assert.ok(!html.includes('drop as item entities where you died'), 'death loot no longer drops on the ground');
assert.ok(html.includes('sendLoot') && html.includes("d.type==='loot'"), 'killer loot sent to a human killer');
assert.ok(html.includes('respawnOnce') && html.includes('You respawn once, next death is final'), 'respawn once if the bed breaks while dead');
assert.ok(html.includes('p.invuln=RESPAWN_INVULN_SECONDS'), '1.5 second respawn invulnerability wired');
assert.ok(html.includes('One mining action breaks an exposed bed'), 'exposed bed breaks in one mining action');
assert.ok(html.includes('Explosions break defense blocks, they never damage the bed'), 'explosions do not damage the bed directly');
assert.ok(!html.includes('bedDefended(bed)){ bed.hitCd'), 'no explosion bed damage loop left');
assert.ok(html.includes('GENERATOR_CAPS.diamond') && html.includes('GENERATOR_CAPS.emerald'), 'generator caps wired');
assert.ok(html.includes('mitigatedDamage(dmg'), 'percentage armor and protection wired');
assert.ok(html.includes('attackDamage(st.tier??1,upgrades.sharp)'), 'sword table plus sharpness wired');
console.log('hypixel wiring tests passed');

// Minecraft inventory UI and Hypixel base
assert.ok(html.includes('#c6c6c6') && html.includes('repeat(9,52px)'), 'Minecraft gray panel, 9 column slot grid');
assert.ok(html.includes('data-buy') || html.includes('dataset.buy'), 'shop slots keep data-buy');
assert.ok(html.includes('dataset.upgrade'), 'upgrade slots keep data-upgrade');
assert.ok(html.includes('SHOP_CATS') && html.includes("'Blocks','Melee','Armor','Tools','Utility','Potions'"), 'Hypixel category row');
assert.ok(html.includes('showTip') && html.includes('ITEM_DESC'), 'tooltip lore on hover, focus and tap');
assert.ok(html.includes('shopInv') && html.includes('actual hotbar slots 0-8'), 'shop bottom shows actual hotbar slots');
assert.ok(html.includes('shopClose') && html.includes("e.key==='Escape'"), 'close button and Esc close the shop');
assert.ok(!html.includes('#fffdf5f2'), 'no rounded pastel shop panel');
assert.ok(html.includes('makeBase') && html.includes('ITEM SHOP') && html.includes('TEAM UPGRADES'), 'shopkeeper NPCs with labels');
assert.ok(html.includes('local to this match on your screen only (no network sync yet)'), 'team chest local limit readable in UI (#723)');
assert.ok(html.includes('makeVillager') && html.includes('makeChest') && html.includes('ender'), 'villagers, ender chest and team chest');
assert.ok(html.includes('forge shelter behind spawn') && html.includes('chimney'), 'forge shelter at the back of the base');
assert.ok(html.includes('npcPrompt') && html.includes('shopkeeper proximity prompt'), 'NPC proximity prompt');
assert.ok(html.includes('bed exposed at the front'), 'bed at the front like Hypixel');
console.log('minecraft UI and base tests passed');


// PawCraft canonical core, vendored byte-identical from antlerpaw/pawcraft.
// Slot layout: 0-8 hotbar, 9-35 main, 36-39 armor, 40 offhand.
import * as paw from '../pawcraft.js';
import { createInventory as logicCreateInventory } from '../logic.mjs';
assert.equal(logicCreateInventory, paw.createInventory, 'logic.mjs re-exports PawCraft');
assert.equal(paw.PAWCRAFT_VERSION, '0.73.0');
for (const fn of ['maxStack', 'createInventory', 'addItem', 'removeItem', 'countItem',
  'clickSlot', 'shiftClick', 'gatherStack', 'matchRecipe', 'craftFromGrid',
  'mergeItemEntities', 'tickItemEntities', 'pickupItemEntities', 'createItemEntity',
  'dropSelected', 'selectedStack', 'canFit'])
  assert.equal(typeof paw[fn], 'function', 'PawCraft API ' + fn);
assert.equal(paw.PICKUP_DELAY_DROP, 0.5, 'dropped pickup delay 10 ticks');
assert.equal(paw.PICKUP_DELAY_THROW, 2, 'thrown pickup delay 40 ticks');
assert.equal(paw.ITEM_DESPAWN_SECONDS, 300, 'despawn after 6000 ticks, 5 minutes');
assert.equal(paw.ITEM_MERGE_RADIUS, 0.75);
assert.deepEqual([paw.ARMOR_START, paw.OFFHAND_SLOT, paw.SLOT_COUNT], [36, 40, 41]);
// Bedwars item defs, same shape the game passes to the core
const DEFS = {};
for (const id of ['wool','clay','glass','endstone','wood','obsidian','tnt','heal',
  'fireball','iron','gold','diamond','emerald','stick','crafting_table'])
  DEFS[id] = { id, maxStack: 64 };
for (const id of ['sword','pick','axe','shears','kb','armor','speed','jump','invis'])
  DEFS[id] = { id, maxStack: 1 };
DEFS.pearl = { id: 'pearl', maxStack: 16 };
assert.equal(paw.maxStack('wool', DEFS), 64, 'blocks stack to 64');
assert.equal(paw.maxStack('pearl', DEFS), 16, 'ender pearls stack to 16');
assert.equal(paw.maxStack('sword', DEFS), 1, 'weapons do not stack');
assert.equal(paw.maxStack('speed', DEFS), 1, 'potions do not stack');
assert.equal(paw.maxStack('pick', DEFS), 1);
const inv0 = paw.createInventory();
assert.equal(inv0.slots.length, 41, '9 hotbar, 27 main, 4 armor, offhand');
assert.ok(inv0.slots.every(s => !s), 'canonical inventory starts empty, game adds gear');
// addItem merges existing, then empty hotbar, then main, returns leftover
const inv1 = paw.createInventory();
assert.equal(paw.addItem(inv1, 'wool', 16, { defs: DEFS }), 0);
assert.equal(inv1.slots[0].count, 16, 'first pickup lands in empty hotbar slot');
assert.equal(paw.addItem(inv1, 'wool', 60, { defs: DEFS }), 0);
assert.equal(inv1.slots[0].count, 64, 'merges into existing stack first');
assert.equal(inv1.slots[1].count, 12, 'overflow takes next empty hotbar slot');
assert.equal(paw.addItem(inv1, 'pearl', 20, { defs: DEFS }), 0);
assert.equal(inv1.slots[2].count, 16, 'pearl stack caps at 16');
assert.equal(inv1.slots[3].count, 4);
const invFull = paw.createInventory();
for (let i = 0; i < 36; i++) invFull.slots[i] = paw.makeStack('wool', 64);
assert.equal(paw.addItem(invFull, 'iron', 5, { defs: DEFS }), 5, 'full inventory returns leftover');
assert.equal(paw.canFit(invFull, 'iron', 1, DEFS), false);
assert.equal(paw.countItem(inv1, 'wool'), 76);
assert.equal(paw.removeItem(inv1, 'wool', 70), 70, 'removeItem returns removed count');
assert.equal(paw.countItem(inv1, 'wool'), 6);
// clickSlot returns the cursor: left whole, merge, swap
const inv2 = paw.createInventory();
inv2.slots[1] = paw.makeStack('wool', 16); inv2.slots[2] = paw.makeStack('iron', 5);
let cursor = paw.clickSlot(inv2, 1, 0, null, DEFS);
assert.equal(cursor.count, 16); assert.equal(inv2.slots[1], null, 'left click picks whole stack');
cursor = paw.clickSlot(inv2, 2, 0, cursor, DEFS);
assert.equal(inv2.slots[2].id, 'wool', 'left click on different stack swaps');
assert.equal(cursor.id, 'iron');
cursor = paw.clickSlot(inv2, 9, 0, cursor, DEFS);
assert.equal(inv2.slots[9].id, 'iron'); assert.equal(cursor, null, 'left click places whole stack');
inv2.slots[10] = paw.makeStack('wool', 60);
cursor = paw.clickSlot(inv2, 10, 0, paw.makeStack('wool', 16), DEFS);
assert.equal(inv2.slots[10].count, 64, 'left click merges up to 64');
assert.equal(cursor.count, 12, 'merge leftover stays on cursor');
// right click split half, odd stack cursor gets larger half, place one
const inv3 = paw.createInventory();
inv3.slots[1] = paw.makeStack('wool', 15);
cursor = paw.clickSlot(inv3, 1, 2, null, DEFS);
assert.equal(cursor.count, 8, 'odd split, cursor gets larger half');
assert.equal(inv3.slots[1].count, 7, 'slot keeps smaller half');
cursor = paw.clickSlot(inv3, 2, 2, cursor, DEFS);
assert.equal(inv3.slots[2].count, 1, 'right click places exactly one');
assert.equal(cursor.count, 7);
cursor = paw.clickSlot(inv3, 2, 2, cursor, DEFS);
assert.equal(inv3.slots[2].count, 2, 'right click adds one to matching stack');
// armor and offhand are plain slots 36-39 and 40
cursor = paw.clickSlot(inv3, 37, 0, paw.makeStack('armor', 1, 0), DEFS, (id)=>id==='armor'?1:-1);
assert.equal(inv3.slots[37].id, 'armor', 'chestplate slot 37');
cursor = paw.clickSlot(inv3, 40, 0, paw.makeStack('wool', 4), DEFS);
assert.equal(inv3.slots[40].count, 4, 'offhand slot 40');
// shift click hotbar to main and back, merging first
const inv4 = paw.createInventory();
inv4.slots[1] = paw.makeStack('wool', 16); inv4.slots[9] = paw.makeStack('wool', 60);
paw.shiftClick(inv4, 1, DEFS);
assert.equal(inv4.slots[9].count, 64, 'shift click merges into main first');
assert.equal(inv4.slots[10].count, 12, 'shift click overflow to empty main slot');
assert.equal(inv4.slots[1], null);
paw.shiftClick(inv4, 10, DEFS);
assert.equal(inv4.slots[0].count, 12, 'shift click back lands in first empty hotbar slot');
// double click gather, Q drop one and whole stack
const inv5 = paw.createInventory();
inv5.slots[1] = paw.makeStack('iron', 10); inv5.slots[12] = paw.makeStack('iron', 20);
inv5.slots[20] = paw.makeStack('iron', 50);
cursor = paw.gatherStack(inv5, 1, null, DEFS);
assert.equal(cursor.count, 64, 'double click gathers up to a full stack');
assert.equal(paw.countItem(inv5, 'iron'), 16, 'gather leftover stays in slots');
const inv6 = paw.createInventory();
inv6.slots[1] = paw.makeStack('wool', 16); inv6.selected = 1;
assert.equal(paw.dropSelected(inv6, false).count, 1, 'Q drops one');
assert.equal(inv6.slots[1].count, 15);
assert.equal(paw.dropSelected(inv6, true).count, 15, 'Ctrl+Q drops whole stack');
assert.equal(inv6.slots[1], null);
assert.equal(paw.dropSelected(inv6, false), null, 'empty hand drops nothing');
// crafting: shaped slides and mirrors, 2x2 and 3x3, game recipes
const RECIPES = [
  { output: { id: 'stick', count: 4 }, shape: [['wood'], ['wood']] },
  { output: { id: 'crafting_table', count: 1 }, shape: [['wood','wood'],['wood','wood']] },
  { output: { id: 'pick', count: 1, tier: 1 },
    shape: [['wood','wood','wood'],[null,'stick',null],[null,'stick',null]] },
  { output: { id: 'axe', count: 1, tier: 1 },
    shape: [['wood','wood'],['wood','stick'],[null,'stick']] },
];
const st = id => paw.makeStack(id, 1);
assert.equal(paw.matchRecipe([null, st('wood'), null, st('wood')], 2, RECIPES).output.id,
  'stick', 'two planks vertical make sticks, slid right');
const gridSticks = [paw.makeStack('wood', 3), null, paw.makeStack('wood', 3), null];
assert.deepEqual(paw.craftFromGrid(gridSticks, 2, RECIPES), { id: 'stick', count: 4 });
assert.equal(gridSticks[0].count, 2, 'crafting consumes one per occupied slot');
assert.equal(paw.matchRecipe([st('wood'),st('wood'),st('wood'),st('wood')], 2, RECIPES).output.id,
  'crafting_table', 'four planks make a crafting table');
assert.equal(paw.matchRecipe([st('wood'),st('wood'),st('wood'),
  null,st('stick'),null,null,st('stick'),null], 3, RECIPES).output.id, 'pick', '3x3 wooden pickaxe');
assert.equal(paw.matchRecipe([null,st('wood'),st('wood'),
  null,st('stick'),st('wood'),null,st('stick'),null], 3, RECIPES).output.id, 'axe',
  'shaped recipes mirror horizontally');
assert.equal(paw.matchRecipe([st('wood'),null,null,null], 2, RECIPES), null, 'one plank crafts nothing');
assert.equal(paw.craftFromGrid([null,null,null,null], 2, RECIPES), null, 'empty grid crafts nothing');
// item entities: create, tick with ground and merge, pickup partial
const ents = [
  paw.createItemEntity('iron', 10, { x: 0, y: 2, z: 0 }),
  paw.createItemEntity('iron', 5, { x: 0.4, y: 2, z: 0 }),
  paw.createItemEntity('gold', 1, { x: 5, y: 2, z: 5 }, { age: 299.9 }),
];
assert.equal(ents[0].pickupDelay, 0.5, 'dropped delay');
assert.equal(paw.createItemEntity('iron', 1, {x:0,y:0,z:0}, { thrown: true }).pickupDelay, 2,
  'thrown delay');
paw.tickItemEntities(ents, 0.2, { groundY: () => 0.25, merge: true, defs: DEFS });
assert.equal(ents.length, 1, 'nearby iron merged, old gold despawned at 5 minutes');
assert.equal(ents[0].count, 15);
for (let i = 0; i < 40; i++)
  paw.tickItemEntities(ents, 0.1, { groundY: () => 0.25, merge: true, defs: DEFS });
assert.ok(Math.abs(ents[0].pos.y - 0.25) < 0.01, 'item entity rests on the ground');
const invPick = paw.createInventory();
assert.equal(paw.pickupItemEntities(ents, { x: 0, y: 1, z: 0 }, invPick, { defs: DEFS }), 15,
  'pickup takes the stack');
assert.equal(paw.countItem(invPick, 'iron'), 15);
const delayed = [paw.createItemEntity('iron', 3, { x: 0, y: 0.5, z: 0 }, { thrown: true })];
assert.equal(paw.pickupItemEntities(delayed, { x: 0, y: 1, z: 0 }, invPick, { defs: DEFS }), 0,
  'thrown item waits out pickup delay');
const invNearFull = paw.createInventory();
for (let i = 0; i < 36; i++) invNearFull.slots[i] = paw.makeStack('wool', 64);
invNearFull.slots[1] = paw.makeStack('iron', 60);
const bigDrop = [paw.createItemEntity('iron', 10, { x: 0, y: 0.5, z: 0 }, { pickupDelay: 0 })];
assert.equal(paw.pickupItemEntities(bigDrop, { x: 0, y: 1, z: 0 }, invNearFull, { defs: DEFS }), 4,
  'pickup only what fits');
assert.equal(bigDrop[0].count, 6, 'partial leftover stays in the world');
console.log('pawcraft canonical core tests passed');

// Minecraft mechanics wiring in the page, no preset equipment
assert.ok(!html.includes('const SLOTS='), 'preset hotbar slots are gone');
assert.ok(!html.includes('wool:16'), 'no preset starting wool');
assert.ok(!html.includes('cycleSelected'), 'Q no longer cycles preset types');
assert.ok(html.includes('createInventory()'), 'real PawCraft inventory state');
assert.ok(html.includes('ARMOR_START+1'), 'leather armor in chestplate slot 37');
assert.ok(html.includes("toggleInventory(2)"), 'E opens the inventory');
assert.ok(html.includes('dropSelected(e.ctrlKey)'), 'Q drops one, Ctrl+Q the stack');
assert.ok(html.includes('spawnItemEntity'), 'generators and drops spawn item entities');
assert.ok(html.includes('updateItemEntities(dt)'), 'item entities tick every frame');
assert.ok(html.includes('pickupItemEntities(itemEntities,me.pos,inventory'), 'pickup into real slots');
assert.ok(html.includes('removeItem(inventory,res,cost)===cost'), 'shop consumes resource stacks');
assert.ok(html.includes('Inventory full'), 'full inventory blocks buying without charging');
assert.ok(html.includes('invPanel') && html.includes('invArmor') && html.includes('invOffhand'),
  'inventory screen has armor and offhand');
assert.ok(html.includes('invMain') && html.includes('invCraft') && html.includes('invOutput'),
  'inventory screen has storage and crafting');
assert.ok(html.includes('heldCursor=clickSlot(inventory,invIdx,button,heldCursor,ITEM_DEFS,armorSlotFor)'),
  'canonical clickSlot returns the cursor');
assert.ok(html.includes('cursorStack'), 'held stack follows the mouse');
assert.ok(html.includes('long press is right click'), 'touch long press is right click');
assert.ok(html.includes('nearCraftingTable'), 'placed crafting table opens 3x3');
assert.ok(html.includes('consumeSelected()'), 'placing and using consume the selected stack');
assert.ok(html.includes('Broken blocks drop as item entities'), 'broken blocks drop items');
assert.ok(html.includes('permanent Hypixel gear, it cannot be dropped'), 'permanent gear cannot be dropped');
assert.ok(html.includes('slots:inventory.slots.map'), 'debug state exposes real slots');
assert.ok(html.includes('landscape only') && html.includes('portraitBlock'), 'portrait block stays');
console.log('minecraft mechanics wiring tests passed');

// Wiki audit: recipe book, drag, shift craft, shield recipe
{
  const inv = paw.createInventory();
  paw.addItem(inv, 'wood', 10, { defs: { wood: { maxStack: 64 } } });
  const stick = { output: { id: 'stick', count: 4 }, shape: [['wood'], ['wood']] };
  const grid = Array(4).fill(null);
  const r = paw.fillRecipeGrid(inv, grid, 2, stick, { all: true });
  assert.equal(r.filled, 5);
  const t = paw.takeCraftOutput(inv, grid, 2, [stick], { shift: true });
  assert.equal(paw.countItem(inv, 'stick'), 20);
  const slots = Array(9).fill(null);
  const cursor = paw.dragDistribute({ id: 'wood', count: 10 },
    [0, 1, 2].map((index) => ({ slots, index, key: 'x' + index })), 0);
  assert.equal(cursor.count, 1);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const needle of ['invBookBtn', 'canPlaceInArmor', 'swapHands(inventory)',
    "id:'shield'", 'invPreview', 'dragDistribute(heldCursor'])
    assert.ok(html.includes(needle), 'missing wiring: ' + needle);
  assert.ok(!html.includes("placeholder:'?'"), 'empty output must stay blank');
}

// PawCraft 0.4.0 physics helpers re-exported through logic.mjs (DAO #431)
import { PAWCRAFT_VERSION as PCV, voxelRaycast, tickMining, createMiningState, playerAABB, PLAYER_HEIGHT } from '../logic.mjs';
assert.equal(PCV, '0.73.0');
assert.equal(PLAYER_HEIGHT, 1.8);
assert.equal(playerAABB({x:0,y:0,z:0}).max.y, 1.8);
const pcHit = voxelRaycast({x:.5,y:.5,z:.5},{x:1,y:0,z:0},4.5,(x,y,z)=>x===2&&y===0&&z===0);
assert.deepEqual(pcHit.normal, {x:-1,y:0,z:0});
const pcMine = createMiningState();
assert.equal(tickMining(pcMine,'k',.38,1).done, false);
assert.equal(tickMining(pcMine,'k',1,1).done, true);
console.log('pawcraft 0.5.0 helpers ok');

// DAO #343/#344: joystick + multitouch (pedal), landscape/HUD (cwel) regression
{
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const needle of [
    'joyEl.setPointerCapture(e.pointerId)',       // joystick owns its finger
    'if(joyPointer!==null) return',               // second finger cannot steal joystick
    'lostpointercapture',                         // joystick/buttons release cleanly
    'const pointers=new Map()',                   // multitouch camera tracking
    'pointers.size===2',                          // pinch zoom path
    'const tapTrack=new Map()',                   // tap hit / hold place per finger
    'active=new Set()',                     // buttons are multitouch-safe
    'id="portraitBlock"',                         // landscape-only rotate screen
    "screen.orientation?.lock?.('landscape')",    // best-effort landscape lock
    'orientation:portrait',                       // portrait HUD block
    'orientation:landscape',                      // landscape HUD layout
  ]) assert.ok(html.includes(needle), 'missing #343/#344 wiring: ' + needle);
  console.log('joystick multitouch landscape tests passed (#343/#344)');
}

// DAO #434: Hypixel bedwars core loop audit (pedal) - generators, shop,
// team upgrades, respawn while bed lives, elimination after bed loss.
{
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const needle of [
    "generatorInterval('iron')", "generatorInterval('gold')",
    "generatorInterval('diamond',diaTier)", "generatorInterval('emerald',emTier)",
    'GENERATOR_CAPS.iron', 'GENERATOR_CAPS.gold',
    'GENERATOR_CAPS.diamond', 'GENERATOR_CAPS.emerald',
    'applyEvent(EVENT_SCHEDULE[eventIdx])',       // timed generator/bed events
    'function buyItem(id)', 'if(!pay(cost,price.res)) return false;',
    'function buyUpgrade(id)', "removeItem(inventory,'diamond',cost)",
    'p.respawnOnce=!!(bed&&bed.alive)',           // respawn only while bed lives
    'p.eliminated=true',                          // final kill eliminates
    'aliveTeams.length===1',                      // last team standing wins
    'assignSlots(',                               // teams assigned, bots fill
  ]) assert.ok(html.includes(needle), 'missing #434 wiring: ' + needle);
  assert.ok(html.includes('scaledCost(price.cost,mode.shop)'), 'shop rejects invalid and overflowing scaled costs');
  assert.ok(html.includes('matchEnded=true') && html.includes('ended:matchEnded'), 'game end permanently blocks purchases');
  assert.ok(html.includes('Number.isSafeInteger(cost)&&cost>0'), 'payment rejects invalid and negative costs');
  assert.ok(html.includes('cappedResourceCount(d.resources[r])'), 'replicated loot has finite nonnegative cap');
  assert.ok(html.includes('safeTickDelta(clock.getDelta())'), 'large frame delta is bounded by shared tick policy');
  // every shop price is payable in a real resource, diamonds buy upgrades only
  for (const item of ITEM_SHOP) assert.ok(RESOURCE_IDS.includes(item.res) && item.res !== 'diamond', item.id + ' not diamond-priced');
  for (const up of TEAM_UPGRADES) assert.ok(up.costs.length >= 1 && up.costs.every(c => c > 0), up.id + ' diamond costs');
  assert.equal(canRespawn(true), true); assert.equal(canRespawn(false), false);
  console.log('hypixel bedwars core loop tests passed (#434)');
}

// Shared PawCraft pixel icons for tools, armor and food.
{
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../pawcraft-ui.js', import.meta.url), 'utf8');
  assert.match(html, /import \{ createContainerUI, itemIconHTML, hasItemIcon \} from '.\/pawcraft-ui\.js'/);
  assert.match(html, /function shopIcon\(id\)/);
  assert.match(html, /b\.innerHTML=shopIcon\(icon\)/);
  assert.match(ui, /export function itemIconPixels/);
  assert.match(ui, /golden_apple: 'apple'/);
  const { itemIconPixels } = await import('../pawcraft-ui.js');
  for (const [id, tier, mat] of [['sword',1,'wooden'],['sword',4,'diamond'],
      ['pick',3,'iron'],['axe',2,'stone'],['armor',0,'leather'],['armor',3,'diamond'],
      ['heal',undefined,'food'],['kb',undefined,'iron'],['shears',undefined,'iron']]) {
    const p = itemIconPixels(id, { tier });
    assert.ok(p, id); assert.equal(p.material, mat, id);
    assert.equal(p.rows.length, 16);
  }
}

// PawCraft 0.10.1 movement and fluid rules through Bedwars logic
{
  const logic = await import('../logic.mjs');
  const ground = (x, y, z) => y < 0;
  const body = () => ({ pos: { x: .5, y: 0, z: .5 }, vel: { x: 0, y: 0, z: 0 }, onGround: true });
  assert.equal(logic.tickMovement(body(), { z: -1, sprint: true }, .1, ground, {}).speed, 5.612, 'sprint speed');
  assert.equal(logic.tickMovement(body(), { z: -1, sneak: true }, .1, ground, {}).speed, 1.295, 'sneak speed');
  const edge = body(); edge.pos.z = .35;
  const platform = (x, y, z) => y < 0 && z >= 0;
  for (let i = 0; i < 30; i++) logic.tickMovement(edge, { z: -1, sneak: true }, .05, platform, {});
  assert.ok(edge.pos.z > 0 && edge.pos.y === 0, 'sneak edge guard holds for bridging');
  const drop = body(); drop.pos.y = 10; drop.onGround = false; drop.peakY = 10;
  let r = { fallDamage: 0 };
  for (let i = 0; i < 200 && !drop.onGround; i++) r = logic.tickMovement(drop, {}, .05, ground, {});
  assert.equal(r.fallDamage, 7, 'fall damage 10 blocks');
  assert.equal(logic.fluidContact({ type: 'lava', source: false }, 'water'), 'cobblestone');
  assert.equal(logic.fluidContact({ type: 'lava', source: true }, 'water'), 'obsidian');
  assert.equal(logic.fluidContact('water', 'lava', { fromAbove: true }), 'stone');
  console.log('pawcraft movement and fluid tests passed');
}

{
  // PawCraft 0.21.0 brewing stand, vendored and re-exported.
  const { createBrewingStand, tickBrewingStand, BREW_TICKS,
    BREW_FUEL_PER_POWDER } = await import('../logic.mjs');
  assert.equal(BREW_TICKS, 400);
  assert.equal(BREW_FUEL_PER_POWDER, 20);
  const s = createBrewingStand({ bottles: ['water', 'water'],
    ingredient: { id: 'nether_wart', count: 1 },
    fuel: { id: 'blaze_powder', count: 1 } });
  assert.equal(tickBrewingStand(s, 399).brewed, 0);
  assert.equal(tickBrewingStand(s, 1).brewed, 1);
  assert.deepEqual(s.bottles, ['awkward', 'awkward', null]);
  assert.equal(s.fuelCharges, 19);
  console.log('pawcraft 0.21.0 brewing stand tests passed');
}

{
  // PawCraft 0.22.0 splash and lingering, vendored and re-exported.
  const logic = await import('../logic.mjs');
  assert.equal(logic.SPLASH_RADIUS, 4);
  assert.equal(logic.LINGERING_RADIUS, 3);
  assert.equal(logic.LINGERING_TICKS, 600);
  const speed = { id: 'speed', seconds: 180 };
  assert.equal(logic.splashPotionEffect(speed, 2).seconds, 90);
  assert.equal(logic.splashPotionEffect(speed, 4), null);
  const cloud = logic.createLingeringCloud(speed, { x: 0, y: 0, z: 0 });
  const r = logic.tickLingeringCloud(cloud, 11,
    [{ id: 'a', pos: { x: 1, y: 0, z: 0 } }]);
  assert.equal(r.applications.length, 1);
  assert.equal(r.applications[0].effect.seconds, 45);
  console.log('pawcraft 0.22.0 splash and lingering tests passed');
}
