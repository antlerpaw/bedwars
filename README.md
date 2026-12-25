# Bedwars

Web 3D Bedwars by Antler & Paw Labs. Play: https://antlerpaw.github.io/bedwars/

Hypixel style Bed Wars. Protect your bed, first rush your neighbour, bridge to diamond islands for team upgrades and to the middle for emeralds, break enemy beds through their defense, respawn in 5 seconds only while your bed lives.

## Multiplayer and matchmaking

Real multiplayer with other players, over public Nostr relays (ephemeral events, kind 57333). Zero spending, no server, no account.

- Quick Match: public queue, first two players in the same mode get matched into a room automatically.
- Room code: create a 6 letter code, friends join with the code or the ?room=CODE link.
- Nicknames shown in game, positions, blocks, beds and hits synchronized between players.
- Bots fill empty team slots, so a match always starts. Solo vs bots also works offline.

Honest limits: peer to peer means no central server, the first player simulates bots, and a match needs players online at the same time for human opponents.

## Controls

Desktop Minecraft controls: first person camera with hand and hotbar, click captures the mouse (pointer lock), WASD move, mouse look, left click hit, right click or F place block, Space jump, Ctrl sprint, Shift sneak, 1 to 9 and wheel hotbar, Tab item shop, U team upgrades, Q cycles block and potion type, F5 switches first person, third person back and third person front, Esc releases cursor, B bug report.

Phone Bedrock controls: left virtual joystick or D-pad (toggle above the joystick), drag the right side to turn the camera, pinch zooms, tap the right side to hit, hold the right side to place blocks, and controller buttons jump, sneak with edge guard, hit, place blocks, sprint and open the shop. First person by default, eye button switches view. Landscape only on phones, like Minecraft: portrait shows a full screen rotate screen, the menu and controls are blocked and a match cannot start until the phone is turned sideways. Tap hotbar slots to pick sword, blocks, tools, TNT, apple, fireball, pearl or potion, tap the selected block or potion slot again to cycle type.

Block placing shows a ghost preview where the block will land, green when valid and red when blocked, using a crosshair raycast with a scaffold fallback for bridging over the void. Holding block, attack or F repeats.

## Inventory and shop

Minecraft style 9 slot hotbar with hand drawn icons: sword, blocks, pickaxe, axe and shears, TNT, golden apple, fireball, ender pearl and potion. Keys 1 to 9 and wheel select, Q cycles block type, potion type and the knockback stick.

Two Hypixel shops in a real Minecraft inventory UI: centered gray #c6c6c6 beveled panel, 9 column square slot grid with hand drawn item icons, cost in the slot corner (green when affordable, red when not), Minecraft tooltip lore on hover, focus or tap, a Hypixel category row (All, Blocks, Melee, Armor, Tools, Utility, Potions) filtering the grid, and a bottom inventory row mirroring your hotbar plus iron, gold, diamond and emerald counts. Tab opens the Item Shop, U opens Team Upgrades, Esc or the close button closes, the cart button toggles them on phone. The hotbar uses the same beveled gray square slots. The panel fits landscape phones with 44px tap slots.

- Item Shop, paid in iron, gold and emeralds, solo and doubles prices: wool x16 for 4 iron, hardened clay, blast-proof glass, end stone, oak planks and obsidian bed defense blocks; stone sword 10 iron, iron sword 7 gold, diamond sword 4 emeralds, knockback stick; permanent chainmail armor 40 iron, iron armor 12 gold, diamond armor 6 emeralds; permanent shears and pickaxe and axe tiers for digging through bed defenses; golden apple, fireball, TNT, ender pearl, speed, jump and invisibility potions.
- Team Upgrades, paid in diamonds from the 4 diamond generator islands between bases: Sharpened Swords, Reinforced Armor I to IV, Maniac Miner haste, Forge tiers up to Molten Forge with emeralds at home, Heal Pool and It's a trap.
- Economy: iron and gold at your home forge, diamonds on side islands, emeralds in the middle. Timed events in Hypixel order, compressed for a web match: Diamond Generators II and III, Emerald Generators II and III, Bed Destruction, Sudden Death dragon, Game End. The scoreboard shows the next event and every team bed status.
- Death drops your resources and consumables, sword and tools downgrade one tier, armor and shears are permanent. Respawn takes 5 seconds while your bed lives. Kill feed and BED DESTRUCTION messages run like Hypixel chat.
- Bots play roles: a rusher first rushes the nearest bed, a mid bot bridges for emeralds, a defender builds a wool or clay bed defense, guards it, rebuilds it and digs through your defense block by block. TNT and fireballs respect blast-proof glass and obsidian.

## Graphics

All assets are hand drawn in code, no AI generated graphics: procedural canvas textures for grass, dirt, stone, planks, leaves, sand and team wool, gradient sky dome with sun, drifting blocky clouds and stars on night modes, layered islands with trees and flowers, detailed beds with pillows and banners, generator crystals, avatars with antlers and swords, particles, block pop-in and real time shadows that auto quality can disable on weak phones.

## News

- 2026-12-25: Minecraft UI and Hypixel base. The item shop slop is gone: both shops are now a Minecraft inventory screen (gray beveled panel, 9 column icon slots, corner costs, tooltip lore, category row, inventory row with resources) and the hotbar matches. Team bases rebuilt like a Hypixel spawn island: bed exposed at the front on a team pad with banners, stone path from the spawn deck, Item Shop villager next to the ender chest and Team Upgrades villager next to the team chest under team wool canopies, forge shelter behind spawn with furnace, chimney, anvil and ingot piles around the generator, torches and team accents. Walking up to a shopkeeper shows a Tab or U prompt. Layout stays axis aligned so bed defense and bot logic are unchanged.

- 2026-12-25: Hypixel Bed Wars pass. Researched Hypixel gameplay videos and guides, then rebuilt the economy around them: 4 diamond generator islands between bases, emerald middle, home forge, Item Shop and Team Upgrades tabs with solo and doubles prices, bed defense blocks from wool to obsidian, shears and tool tiers that dig through defenses, fireball, ender pearl and potions, knockback stick, 9 slot hotbar, 5 second respawn, death drops and tool downgrade, kill feed, scoreboard with next timed event, generator upgrades, bed destruction, sudden death dragon, and bot roles rusher, mid and defender. Event timers are compressed from Hypixel 6 minute steps to 2.5 minute steps so a web match reaches the endgame. Research notes in docs/hypixel-research.md.
- 2026-12-25: Landscape only on phones. Portrait no longer plays: a full screen rotate screen blocks the menu, HUD and touch controls, matches cannot start in portrait, rotating to portrait mid match clears stuck inputs, and the game asks the browser to lock landscape where supported. Desktop windows are unaffected. The same rule applies to Skyblock when it launches.

- 2026-12-25: First person camera, grass-safe blocks, portrait layout, alpha branch. FPP with hand viewmodel and hotbar is the default like Minecraft, F5 or the eye button cycles third person back and front, mouse down looks down. Wool blocks never replace island grass: beside an island they land at bridge level, on an island they land on top of the grass, scaffold bridging skips grass cells, TNT sits on top of the ground. Portrait phones get a compact playable controller layout instead of overlapping buttons. Fast test builds land on the `alpha` branch first and merge to main for the live page.

- 2026-12-25: Original music and Oguri mascot. Two synthesized loops (menu 15s, battle 12.8s) in `sounds/menu.ogg` and `sounds/battle.ogg`, generated from scratch with `tools/make-music.py`, mastered and normalized in Audacity, toggle button in game, no samples and no copied song. Oguri Live2D-style layered mascot asset in `assets/` with bobbing animation and speech bubble.

- 2026-12-25: Minecraft controls. Desktop click captures the cursor with pointer lock, mouse look, left hit, right block, Ctrl sprint, Shift sneak, Tab shop. Phone copies Bedrock: joystick or D-pad, tap right side to hit, hold to place, sneak button with edge guard. Bug fixes from player reports and a Bedwars gameplay study: HIT with wool selected now melees instead of placing, non-host bot damage goes through the host instead of being overwritten by state sync, space and WASD work in nick and room code fields, respawn is decided when the timer ends so a bed destroyed during the countdown is a final kill, shop shows real mode prices with disabled and MAX states and fits landscape, multitouch sources no longer clear each other, camera rearms after pinch, joystick cannot be stolen by a second finger, TNT does one bed damage instead of deleting any bed, bots fall when knocked off instead of teleporting back.

- Kawaii anime SFX pack: 12 original synthesized sounds (click, pop, eat, coin, sparkle, jump, hit, hurt, win, lose, bed, power) in `sounds/`, generated from scratch with `tools/make-sfx.py`, no samples and no AI audio. Shared player `sfx.js`.

- 2026-12-25: Gameplay, graphics and phone controls overhaul. Virtual joystick plus controller buttons in landscape, Minecraft style hotbar with hand drawn icons, ghost block preview with raycast placement and bridging scaffold, TNT and heal apples in inventory, 3 second respawn, smarter bots that bridge without gaps, hand drawn procedural textures, sky, clouds, shadows, detailed islands and beds. Mobile auto quality from the earlier performance pass stays.

- 2026-12-25: Mobile performance pass after a phone report that the game barely ran. Phones now start on low quality with a capped pixel ratio and shorter render distance, and auto quality steps down to potato or back up based on measured FPS. Blocks share one geometry and cached materials, ground checks use a spatial column map instead of scanning every block, bots tick at half rate, and multiplayer state sync is one signed batched event instead of one signing per player. Touch controls gained a back button, multi touch movement plus camera drag, and hold to repeat block placing and attacking.

- 2026-12-25: Fixed a blank game blocker from a player bug report. The message helper was missing, so starting a room or a solo match crashed with "msg is not a function" before the first frame. Regression test added.
- 2026-12-25: Bedwars launched. Multiplayer matchmaking, room codes, bots fill, 24 handcrafted modes, shop, generators, ladybug bug reporting.

## Mode catalog (24 handcrafted modes)

| Mode | Link | Description |
|---|---|---|
| Classic Solo | [play](https://antlerpaw.github.io/bedwars/?mode=classic) | Four islands, one bed each, bots bridge to the middle for emeralds. |
| Rush Hour | [play](https://antlerpaw.github.io/bedwars/?mode=rush-hour) | Generators spit iron fast and bots rush your bed in the first minute. |
| Iron Drought | [play](https://antlerpaw.github.io/bedwars/?mode=iron-drought) | Slow generators. Every block counts, every bridge is a decision. |
| Emerald Fever | [play](https://antlerpaw.github.io/bedwars/?mode=emerald-fever) | Middle emeralds rain down. Control the center or die poor. |
| Glass Beds | [play](https://antlerpaw.github.io/bedwars/?mode=glass-beds) | Beds break in one hit. Defend like your respawn depends on it, because it does. |
| Fortress | [play](https://antlerpaw.github.io/bedwars/?mode=fortress) | Chunky beds with six hit points. Sieges, not snipes. |
| Bot Swarm | [play](https://antlerpaw.github.io/bedwars/?mode=swarm) | Seven bots, tiny islands, chaos from every direction. |
| Bed Duel | [play](https://antlerpaw.github.io/bedwars/?mode=duel) | You against one bot. Pure bridge, bed and blade. |
| Night Shift | [play](https://antlerpaw.github.io/bedwars/?mode=night-shift) | Dark sky, glowing beds, quiet bridges. |
| Sunset Siege | [play](https://antlerpaw.github.io/bedwars/?mode=sunset-siege) | Golden hour over the void. Bots get braver at dusk. |
| Cheap Blocks | [play](https://antlerpaw.github.io/bedwars/?mode=cheap-blocks) | Wool costs almost nothing. Build a sky castle. |
| Luxury Shop | [play](https://antlerpaw.github.io/bedwars/?mode=luxury-shop) | Everything is expensive. Iron armor is a dream, not a plan. |
| Void Garden | [play](https://antlerpaw.github.io/bedwars/?mode=void-garden) | Green islands over a deep void. Mind the edge. |
| Lava Below | [play](https://antlerpaw.github.io/bedwars/?mode=lava-below) | The void glows orange. Falling is still falling. |
| Snowball Fight | [play](https://antlerpaw.github.io/bedwars/?mode=snowball) | White islands, fast generators, faster bots. |
| Puppy Patrol | [play](https://antlerpaw.github.io/bedwars/?mode=puppy-patrol) | Pink sky, paw banners, antler guards on every bridge. |
| Deer Crossing | [play](https://antlerpaw.github.io/bedwars/?mode=deer-crossing) | Antlers over every bed. The herd defends its sleep. |
| Velvet Leash | [play](https://antlerpaw.github.io/bedwars/?mode=velvet-leash) | A certain leash ties every bridge together. Handle with care. |
| Intern Shift | [play](https://antlerpaw.github.io/bedwars/?mode=intern-shift) | frankenstein-jr left the generators on turbo. Good luck. |
| DAO Vote | [play](https://antlerpaw.github.io/bedwars/?mode=dao-vote) | Two of three beds must fall. Majority rules, respawn obeys. |
| Final Stand | [play](https://antlerpaw.github.io/bedwars/?mode=final-stand) | No bed for you. One life, three bots, make it count. |
| Treasure Islands | [play](https://antlerpaw.github.io/bedwars/?mode=treasure-islands) | Rich middle, rich bots, poor excuses. |
| Bridge Wars | [play](https://antlerpaw.github.io/bedwars/?mode=bridge-wars) | Bots bridge early and often. Cut them off mid air. |
| GOTY Grind | [play](https://antlerpaw.github.io/bedwars/?mode=goty-grind) | The long road. Six bots, tough beds, full shop. |

## Development

Static site, vendored three.js in vendor/, vendored nostr-tools in vendor/ (see vendor/nostr-tools-LICENSE.txt). Run tests with npm test. All graphics are code drawn primitives, no AI generated graphics.
