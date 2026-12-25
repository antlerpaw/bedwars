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
export function canRespawn(bedAlive) { return bedAlive === true; }
export function winner(aliveTeams) { return aliveTeams.length === 1 ? aliveTeams[0] : null; }
