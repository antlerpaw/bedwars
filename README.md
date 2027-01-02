# Bedwars

**English** · [Polski](README.pl.md)

Web 3D Bedwars by Antler & Paw Labs. Play: https://antlerpaw.github.io/bedwars/

Built on the [PawCraft framework](https://github.com/antlerpaw/pawcraft), the shared Minecraft clone core for Antler & Paw games. The vendored `pawcraft.js` in this repo is a byte-identical copy of the canonical PawCraft 0.73.0 core, synced with the framework tools, never forked per game.

Hypixel style Bed Wars. Protect your bed, first rush your neighbour, bridge to diamond islands for team upgrades and to the middle for emeralds, break enemy beds through their defense, respawn in 5 seconds while your bed lives, or once if it breaks while you are dead.

## Multiplayer and matchmaking

Real multiplayer with other players, over public Nostr relays (ephemeral events, kind 57333). Zero spending, no server, no account.

- Quick Match: public queue, first two players in the same mode get matched into a room automatically. The HUD shows wins, losses and the current win or loss streak from the last 10 locally saved Quick Matches. A draw ends the streak; clearing the history resets these stats.
- Room code: create a 6 letter code, friends join with the code or the ?room=CODE link.
- Nicknames shown in game, positions, blocks, beds and hits synchronized between players.
- Bots fill empty team slots, so a match always starts. Solo vs bots also works offline.

Honest limits: peer to peer means no central server, the first player simulates bots, and a match needs players online at the same time for human opponents.

## Controls

Desktop Minecraft controls: first person camera with hand and hotbar, click captures the mouse (pointer lock), WASD move, mouse look, left click hit, right click or F use or place the selected item, Space jump, Ctrl sprint, Shift sneak, 1 to 9 and wheel hotbar, E inventory, Tab item shop, U team upgrades, Q drops one selected item, Ctrl+Q drops the whole stack, F5 switches first person, third person back and third person front, Esc closes panels or releases cursor, B bug report.

Phone Bedrock controls: left virtual joystick or D-pad (toggle above the joystick), drag the right side to turn the camera, pinch zooms, tap the right side to hit, hold the right side to place blocks, and controller buttons jump, sneak with edge guard, hit, place blocks, sprint and open the shop. First person by default, eye button switches view. Landscape only on phones, like Minecraft: portrait shows a full screen rotate screen, the menu and controls are blocked and a match cannot start until the phone is turned sideways. Tap hotbar slots to select the actual item in that slot, the backpack button opens the real inventory, tap is left click, long press is right click and an RMB toggle makes taps right clicks.

Block placing shows a ghost preview where the block will land, green when valid and red when blocked, using a crosshair raycast with a scaffold fallback for bridging over the void. Holding block, attack or F repeats.

## Inventory, crafting and shop

Real Minecraft inventory mechanics, no preset equipment slots. You start Hypixel style with only a wooden sword as an actual item in hotbar slot 1 and leather armor worn in the chestplate armor slot. Every other slot is empty until you pick, buy or craft something into it. The hotbar renders the actual slots 0 to 8, empty slots stay empty, the count shows only above 1 and the selected item name shows above the hotbar. Any item can be moved to any slot, the selected item is whatever is in the selected slot and an empty selected slot is a fist.

E opens the inventory screen: 4 armor slots, offhand, 2x2 crafting grid with output, 27 storage slots and the 9 slot hotbar, in the gray Minecraft panel style. Left click picks up or places a whole stack, merges or swaps. Right click splits half (an odd stack leaves the smaller half in the slot) or places exactly one item. Shift click moves a stack between hotbar and storage, merging first. Double click gathers matching stacks onto the cursor. A number key swaps the hovered slot with that hotbar slot. Q drops the hovered item, Ctrl+Q the whole hovered stack. Clicking outside drops the held stack. The held stack follows the mouse. On touch, tap is left click, long press is right click and the RMB toggle makes taps right clicks. Landscape phones fit the panel with compact slots.

Stack limits follow Minecraft: most items stack to 64, ender pearls stack to 16, swords, tools, shears, the knockback stick, armor and potions do not stack. Resources are actual item stacks in slots, there are no resource counters. Generators spawn item entities in the world: iron and gold at your forge, diamonds on the side islands, emeralds in the middle and at an emerald forge. Item entities fall, bob and spin, merge with identical stacks within 0.75 block when the sum fits one stack, can be picked up after 0.5 seconds when dropped by the world and 2 seconds when thrown by a player, despawn after 5 minutes, and only the part that fits your inventory is picked up, the leftover stays in the world.

Crafting works like Minecraft even though Hypixel normally disables it, because Jan asked for real Minecraft mechanics here. The inventory has a 2x2 grid, a placed crafting table opens a 3x3 grid when you right click near it. Shaped recipes can slide anywhere in the grid and mirror horizontally. Two oak planks vertical make 4 sticks, four oak planks make a crafting table, and the table also crafts a wooden pickaxe, wooden sword and wooden axe. Taking the output consumes one item from every occupied grid slot, shift clicking the output crafts repeatedly into your inventory. Closing the screen returns grid items to your inventory, dropping any leftover.

Using items follows the selected slot: right click, F or the USE button places the selected block, lights selected TNT, eats a selected golden apple, throws a selected fireball or ender pearl and drinks a selected potion, consuming from that stack. The placement ghost is only valid when the selected item is a block. Left click and HIT always melee, with damage from the selected sword, knockback stick or fist. Breaking speed comes from the selected pickaxe, axe or shears, not from gear sitting elsewhere in the inventory. Broken blocks drop as item entities. Q drops one selected item as a thrown entity, Ctrl+Q the whole stack, and Hypixel permanent gear (sword, tools, shears, armor) cannot be dropped.

Two Hypixel shops in a real Minecraft inventory UI: centered gray #c6c6c6 beveled panel, 9 column square slot grid with hand drawn item icons, cost in the slot corner (green when affordable, red when not), Minecraft tooltip lore on hover, focus or tap, a Hypixel category row (All, Blocks, Melee, Armor, Tools, Utility, Potions) filtering the grid, and a bottom row showing your actual hotbar slots plus resource counts derived from your stacks. Tab opens the Item Shop, U opens Team Upgrades, Esc or the close button closes, the cart button toggles them on phone. Buying checks and consumes resource stacks from your slots. Blocks and consumables land as real stacks respecting stack limits, and if they do not fit you are not charged and get an inventory full message. Sword, tool and shears upgrades replace or add the actual item with its tier, armor upgrades go to the armor slot, and no slot position is ever forced. The panel fits landscape phones with 44px tap slots.

Mechanics sources, copied 1:1 from the Minecraft wiki: [Stack](https://minecraft.fandom.com/wiki/Stack) for inventory layout, stack limits and slot click rules, [Crafting Table](https://minecraft.fandom.com/wiki/Crafting_Table) for 2x2 and 3x3 shaped and shapeless crafting, and [Item (entity)](https://minecraft.fandom.com/wiki/Item_(entity)) for pickup delay, merging, despawn and the pickup box.

- Item Shop, paid in iron, gold and emeralds, solo and doubles prices: wool x16 for 4 iron, hardened clay, blast-proof glass, end stone, oak planks and obsidian bed defense blocks; stone sword 10 iron, iron sword 7 gold, diamond sword 4 emeralds, knockback stick; permanent chainmail armor 24 iron, iron armor 12 gold, diamond armor 6 emeralds; permanent shears and pickaxe and axe tiers for digging through bed defenses; golden apple, fireball, TNT, ender pearl, speed, jump and invisibility potions.
- Team Upgrades, paid in diamonds from the 4 diamond generator islands between bases: Sharpened Swords, Reinforced Armor I to IV, Maniac Miner haste, Forge tiers up to Molten Forge with emeralds at home, Heal Pool and It's a trap.
- Economy: iron and gold at your home forge, diamonds on side islands, emeralds in the middle, at Hypixel solo and doubles rates and pile caps: iron every 1 second cap 48, gold every 6 seconds cap 16, diamonds every 30, 23 and 12 seconds by generator tier cap 4, emeralds slower at 65, 50 and 35 seconds cap 2, and an Emerald Forge emerald every 60 seconds cap 3. Forge upgrades and handcrafted mode generator multipliers scale those base rates. Timed events in Hypixel order, compressed for a web match: Diamond Generators II and III, Emerald Generators II and III, Bed Destruction, Sudden Death dragon, Game End. The scoreboard shows the next event and every team bed status.
- Combat: swords hit for 5, 6, 7 and 8 by tier, Sharpened Swords adds Sharpness I for +1.25, and armor blocks a percentage, not a flat number. Leather, chain, iron and diamond sets are 7, 9, 11 and 13 armor points (leather helmet and chestplate plus upgraded leggings and boots), each point blocks 4 percent, and each Reinforced Armor level blocks another 16 percent of what gets through. Fall damage bypasses armor points, Protection still applies.
- Beds: one mining action breaks an exposed bed. TNT, fireballs and the dragon break defense blocks and hurt players, they never damage the bed directly, so the last step is always digging in and mining the bed.
- Death: a bought sword is lost and you respawn with a wooden sword, tier I pickaxe and axe are permanent, higher tool tiers drop one tier, armor and shears are permanent, your iron, gold, diamonds and emeralds go to your killer or vanish if nobody killed you, and blocks and consumables are lost. Nothing drops as an item entity on death, including crafting grid and cursor stacks. Respawn takes 5 seconds, with 1.5 seconds of invulnerability. If your bed breaks while you are dead you still respawn once, and the next death is final. Kill feed and BED DESTRUCTION messages run like Hypixel chat.
- Bots play roles: a rusher first rushes the nearest bed, a mid bot bridges for emeralds, a defender builds a wool or clay bed defense, guards it, rebuilds it and digs through your defense block by block. TNT and fireballs respect blast-proof glass and obsidian.

## Graphics

All assets are hand drawn in code, no AI generated graphics: procedural canvas textures for grass, dirt, stone, planks, leaves, sand and team wool, gradient sky dome with sun, drifting blocky clouds and stars on night modes, layered islands with trees and flowers, detailed beds with pillows and banners, generator crystals, avatars with antlers and swords, particles, block pop-in and real time shadows that auto quality can disable on weak phones.

## News

- 2026-12-28: PawCraft 0.73.0 vendored byte-identical
  (sha256 258bfd8c17be), core jump from the 0.22.0
  era through activator rail use. Tests pass with
  PAWCRAFT_VERSION 0.73.0. Honest gap: the new core
  helpers are not wired into the Bedwars map or UI
  yet, full 1:1 is not claimed.


- 2026-12-27: PawCraft 0.22.0 vendored byte-identical, splash
  and lingering areas in the core (splashPotionEffect,
  splashPotionTargets, createLingeringCloud, tickLingeringCloud,
  advanceLingeringCloud): splash radius 4 with linear falloff,
  direct hit full, 1 second floor; lingering cloud radius 3
  over 600 ticks, 1/4 duration, 0.5 radius per use. Helpers
  re-exported from logic.mjs and covered by tests. Honest gap:
  no thrown potions are wired into the Bedwars map or UI yet,
  full 1:1 is not claimed.

- 2026-12-27: PawCraft 0.21.0 vendored byte-identical, brewing
  stand timing and fuel in the core (createBrewingStand,
  tickBrewingStand, advanceBrewingStand): 400 ticks per brew,
  up to 3 bottles share 1 ingredient, 20 fuel charges per blaze
  powder spent only on brew start, idle burns nothing. Helpers
  re-exported from logic.mjs and covered by tests. Honest gap:
  no brewing stand is wired into the Bedwars map or UI yet, full
  1:1 is not claimed.

- 2026-12-27: PawCraft 0.17.0 vendored byte-identical, fluid
  neighbour updates in the core (notifyFluidNeighborUpdate,
  settled fluid schedules nothing). Bedwars maps have no
  fluid, so no fluid world runs in this loop yet, the helper
  is re-exported for when a map gets water or lava. Full 1:1
  is not claimed.

- 2026-12-27: PawCraft 0.16.0 vendored byte-identical, fluid
  game-loop wiring in the core (advanceFluidWorld, frame dt to
  20 TPS). Bedwars maps have no fluid, so no fluid world runs
  in this loop yet, the helpers are re-exported for when a map
  gets water or lava. Full 1:1 is not claimed.

- 2026-12-27: Phone landscape 740x360 HUD overlaps fixed: the center
  match message now sits between joystick and pad buttons instead of
  under SHOP, the resource bar shifts left so emerald clears USE, and
  the D-PAD toggle moves above the joystick instead of over hotbar
  slots 1-2. Screenshot proof at 740x360, tests green. Honest gap:
  hotbar slot 9 still sits under the SNEAK pad button.

- 2026-12-27: PawCraft 0.10.1 synced byte-identical (negative
  dt guard so a stale frame timestamp cannot teleport the
  player). Compact HUD now also applies to small landscape
  windows without a coarse pointer, so the scoreboard, message
  and feed no longer overlap the buttons at 740x360. Auto
  quality far plane is honoured again (potato really renders
  shorter), and the fps window starts at match start instead of
  page load. Honest gap: headless swiftshader still reports
  potato fps, real phone fps is not measured here.

- 2026-12-27: PawCraft 0.10.0 synced byte-identical (core, UI
  and CSS) and tickMovement wired into the local player loop:
  Ctrl sprint and Shift sneak at wiki speeds, sneak edge guard
  for bridging, lower sneak eye height, fall damage from the
  fall peak bypassing armor, step assist, knockback as external
  velocity, Speed and Jump potions and trap slowness as
  multipliers. Fluid contact rules (cobble, obsidian, stone)
  live in the shared core. Honest gaps: Bedwars maps have no
  water to swim in, bots keep their own steering, full 1:1
  Hypixel is not claimed.

- 2026-12-26: PawCraft 0.6.0 villager NPC slice, byte-identical vendor. ITEM SHOP (weaponsmith) and TEAM UPGRADES (cleric) NPCs now carry PawCraft villager professions, level badges, big nose, unibrow, robe and arms crossed design. Hypixel shop prices stay resource based, emerald trading is core opt-in. Tests green, see PawCraft checklist for honest gaps. Full 1:1 is not claimed yet.

- 2026-12-26: PawCraft 0.5.0 vendored byte-identical. Survival
  core: Java movement speeds, fall damage, durability, shield,
  hunger, saturation, exhaustion, XP bar curve, armor, effects,
  brewing, trading, day cycle, fluids, fire, TNT, and redstone
  engine with dust decay, repeaters, comparators, torches, pistons,
  observers and hoppers. HUD UI with hearts, drumsticks, armor,
  bubbles, XP bar and crosshair. Bedwars note: Hypixel matches do not drain hunger, so hungerEnabled stays off in match play; XP and redstone core are available for modes.

- 2026-12-26: PawCraft 0.3.0 sync (DAO #431). The vendored core now
  carries the common physics, voxel raycast, placement and mining
  helpers, byte identical with canonical PawCraft and Skyblock.
  Bedwars block breaking runs on the shared tickMining progress
  state, and the placement ghost refuses cells intersecting the
  shared 0.6x1.8 player AABB. Honest limits: movement speeds, sprint,
  sneak and the render raycast are still game local, full 1:1
  movement is not done yet.


- 2026-12-25: PawCraft 0.2.1 synced. Storage-only spending, tier-aware fit checks, shift-click armor equip with swap, armor slot validation in core, and shift-craft until ingredients or space run out, Java style.

- 2026-12-25: Hypixel 1:1 slice, death, bed, generators and combat.
  Death now follows Hypixel: a bought sword is lost back to wooden,
  tier I tools are permanent, higher tools drop one tier, armor and
  shears are permanent, resources go to the killer or vanish instead
  of dropping on the ground, and blocks and consumables are lost. If
  your bed breaks while you are dead you respawn once, with 1.5
  seconds of respawn invulnerability. An exposed bed breaks in one
  mining action and explosions never damage the bed directly, only
  its defense blocks. Chainmail armor costs 24 iron like solo and
  doubles. Generators use Hypixel rates and caps: iron 1s cap 48,
  gold 6s cap 16, diamond 30, 23 and 12s cap 4, emerald 65, 50 and
  35s cap 2. Swords hit for 5, 6, 7 and 8, Sharpness I adds 1.25,
  and armor plus Protection block a percentage of damage. Honest
  limits: bots still have no inventory or economy, so resources
  lost to a bot killer vanish and killing a bot pays no loot, event
  timers stay compressed, and handcrafted modes still scale
  generator rates and shop prices around the Hypixel base numbers.

- 2026-12-25: Minecraft Wiki crafting audit. The inventory now looks like
  Java: armor column, player preview, offhand under the preview, recipe
  book button with search, ghost pattern for missing materials, blank
  output slot and contiguous slots with no label wall. The crafting
  table is its own screen with no armor. Drag distribution, shift click
  into the grid, shift click equip, F swap hands, number and Q hover
  keys for every slot kind, purple tooltip and silent crafting like
  Minecraft. Armor slots only accept the chestplate, shift crafting
  caps at one output stack, E closes the table screen, tables open when
  you look at them, and a shield can be crafted (6 planks and an iron
  ingot) and blocks in the offhand. PawCraft 0.2.1 vendored.


- 2026-12-25: Mascot picker. Tap SKIN to choose an original chibi Live2D-style mascot (Oguri, Pai, Lumina, Tao, Raidenka, Gany, Amiya, Arona, Klee, or none), drawn in code with bobbing and blinking, no copied gacha models and no AI graphics. Choice is saved in your browser.

- 2026-12-25: Real Minecraft inventory on the PawCraft framework. Preset equipment slots are gone: wooden sword and leather armor are actual items, every other slot starts empty, E opens armor, offhand, 27 storage slots, hotbar and 2x2 crafting, with left and right click stack rules, shift click, double click gather, number key swap and click outside to drop. Resources are item stacks, generators drop item entities that merge, wait out pickup delay and despawn in 5 minutes, the shop pays from your slots, Q drops items, broken blocks drop items, death drops your loot where you died, and a crafted crafting table opens 3x3 crafting. The inventory, crafting and item entity core is the shared PawCraft 0.1.0 framework, vendored byte-identical from antlerpaw/pawcraft so Bedwars and Skyblock build on one Minecraft clone base.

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
| Glass Beds | [play](https://antlerpaw.github.io/bedwars/?mode=glass-beds) | Exposed beds break in one hit. Defend like your respawn depends on it, because it does. |
| Fortress | [play](https://antlerpaw.github.io/bedwars/?mode=fortress) | Clay bed defenses. Sieges through the layers, not snipes. |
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
| DAO Vote | [play](https://antlerpaw.github.io/bedwars/?mode=dao-vote) | Majority rules, respawn obeys. Exposed beds fall in one hit. |
| Final Stand | [play](https://antlerpaw.github.io/bedwars/?mode=final-stand) | No bed for you. One life, three bots, make it count. |
| Treasure Islands | [play](https://antlerpaw.github.io/bedwars/?mode=treasure-islands) | Rich middle, rich bots, poor excuses. |
| Bridge Wars | [play](https://antlerpaw.github.io/bedwars/?mode=bridge-wars) | Bots bridge early and often. Cut them off mid air. |
| GOTY Grind | [play](https://antlerpaw.github.io/bedwars/?mode=goty-grind) | The long road. Six bots, clay bed defenses, full shop. |

## Development

Static site, vendored three.js in vendor/, vendored nostr-tools in vendor/ (see vendor/nostr-tools-LICENSE.txt). Run tests with npm test. All graphics are code drawn primitives, no AI generated graphics.
