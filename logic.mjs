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
export function canRespawn(bedAlive) { return bedAlive === true; }
// Melee damage by sword level. Level 1 kills a 20 hp player in 4 hits.
export function attackDamage(swordLevel) { return 3 + Math.max(1, swordLevel) * 2; }
// Respawn is decided when the timer ends, not when the player died:
// a bed destroyed during the countdown means final elimination.
export function shouldRespawn(bedAlive, deadT) { return bedAlive === true && deadT <= 0; }
export function winner(aliveTeams) { return aliveTeams.length === 1 ? aliveTeams[0] : null; }
