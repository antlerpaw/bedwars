# Hypixel Bed Wars research notes

Studied 2026-12-25 for the Hypixel pass: gameplay video transcripts and
community guides, then compared against our game. What the films show,
over and over:

- First rush decides solo games. Wait for 8, 12 or 16 iron, buy wool,
  bridge straight to the neighbour, fight on their island, break the bed.
  Doubles splits roles: one rushes, one defends and builds the bed defense.
- Diamonds are a separate economy. Diamond generator islands sit between
  bases and diamonds only buy team upgrades: Sharpened Swords, Reinforced
  Armor, Maniac Miner, Forge, Heal Pool, traps. Players detour for 4
  diamonds and buy sharpness or protection before the next fight.
- Emeralds live in the middle and buy the endgame: diamond armor, diamond
  sword, obsidian, ender pearls and potions. Invisibility plus jump and
  speed potions is the classic late game bed break.
- Bed defense is layers. Wool, hardened clay, blast-proof glass, end
  stone, wood and obsidian each have a counter tool: shears, pickaxe tiers
  and axe tiers. TNT and fireballs break soft layers, glass and obsidian
  are blast proof.
- Death is expensive. Respawn takes 5 seconds while the bed lives, you
  lose resources and consumables, tools downgrade one tier, armor and
  shears are permanent. Final kill means the bed is gone.
- The scoreboard drives pacing: generator upgrades, bed destruction,
  sudden death dragons, game end, plus a team list with bed status.
  Kill feed and BED DESTRUCTION messages tell the story of the match.

Gaps found in our game before the pass: no diamonds at all, emeralds could
not be spent, one tiny shop, no team upgrades, no way to break placed
blocks, beds could be hit through any defense, 3 second respawn, no timed
events, bots all bridged to the middle and never defended.

Implemented in the Hypixel pass, see README News. Honest limits: event
timers compressed to 2.5 minute steps, upgrades and potion effects are
local per player in multiplayer, bots do not run their own economy yet,
and the dragon is a simple circling fireball hunter, not a full mob.

Sources:
- https://hypixel.minecraft.wiki/w/Bed_Wars
- https://hypixel.net/threads/the-complete-guide-to-winning-bed-wars-gameplay-strategy-quests-achievements-and-more.1220728/
- https://hypixel.net/threads/in-depth-bedwars-guide-for-beginners.3658536/
- https://hypixel.net/threads/bedwars-guide-to-everything-in-game-solo-or-doubles.1328717/
- https://videodb.org/the-luckiest-tnt-jump-hypixel-bedwars/q_SREgW_824
- https://videodb.org/a-very-risky-play-hypixel-bedwars/RfnE6QIpyl0
- https://videodb.org/the-ender-pearl-that-saved-my-game-hypixel-bedwars/17UKE4FiI6g
