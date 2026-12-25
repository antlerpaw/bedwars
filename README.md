# Bedwars

Web 3D Bedwars by Antler & Paw Labs. Play: https://antlerpaw.github.io/bedwars/

Protect your bed, bridge to other islands, break enemy beds, respawn only while your bed lives. Shop with iron, gold and emeralds from generators. Place wool blocks, fight with swords, blast beds with TNT.

## Multiplayer and matchmaking

Real multiplayer with other players, over public Nostr relays (ephemeral events, kind 57333). Zero spending, no server, no account.

- Quick Match: public queue, first two players in the same mode get matched into a room automatically.
- Room code: create a 6 letter code, friends join with the code or the ?room=CODE link.
- Nicknames shown in game, positions, blocks, beds and hits synchronized between players.
- Bots fill empty team slots, so a match always starts. Solo vs bots also works offline.

Honest limits: peer to peer means no central server, the first player simulates bots, and a match needs players online at the same time for human opponents.

## Controls

WASD move, Space jump, drag mouse camera, F place block, click or E attack and break beds, B bug report. Mobile touch buttons included.

## News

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
