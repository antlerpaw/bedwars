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

## Base layout and shop UI

What a Hypixel spawn island looks like, from gameplay footage and the
wiki: the bed sits exposed at the front of the island facing the fight,
players build the defense layers around it themselves. Behind the bed is
the spawn platform. Two shopkeeper NPC villagers stand in the base: the
Item Shop next to the ender chest, Team Upgrades next to the team chest.
The forge (iron and gold generator) sits behind spawn, usually inside a
small shelter or house structure at the back of the island, with chests,
team colored wool and clay accents, torches and a path from spawn to the
bed. The shop itself is a Minecraft inventory screen: gray panel, square
slots in a 9 wide grid, item icons, prices in the lore tooltip, category
icons across the top (quick buy, blocks, melee, armor, tools, utility,
potions), and your own inventory along the bottom.

Implemented: bed on a team pad at the front with banner poles, stone
path spawn to bed, both villager NPCs with floating labels under team
wool canopies, ender chest and team chest beside them, forge shelter
behind spawn with furnace, chimney, anvil and ingots around the
generator, torches, team corner tiles. Shop rebuilt as the Minecraft
inventory UI described above. Honest limits: the island stays axis
aligned instead of rotated toward map center, so bed defense rings and
bot logic keep working; NPCs are decorative prompts (Tab and U still
open the shops anywhere), and chests are visual, resources stay in your
inventory as before.

Sources:
- https://hypixel.minecraft.wiki/w/Bed_Wars
- https://hypixel.net/threads/the-complete-guide-to-winning-bed-wars-gameplay-strategy-quests-achievements-and-more.1220728/
- https://hypixel.net/threads/in-depth-bedwars-guide-for-beginners.3658536/
- https://hypixel.net/threads/bedwars-guide-to-everything-in-game-solo-or-doubles.1328717/
- https://videodb.org/the-luckiest-tnt-jump-hypixel-bedwars/q_SREgW_824
- https://videodb.org/a-very-risky-play-hypixel-bedwars/RfnE6QIpyl0
- https://videodb.org/the-ender-pearl-that-saved-my-game-hypixel-bedwars/17UKE4FiI6g
