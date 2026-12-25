// Handcrafted Bedwars modes. Every mode is named and tuned by hand.
// bots: enemy bot count, gen: generator speed, shop: price multiplier,
// bedHp: 0 means no bed, 5 or more means a clay defender defense.
// An exposed bed always breaks in one mining action, like Hypixel.
export const MODES = [
 {id:'classic',name:'Classic Solo',desc:'Four islands, one bed each, bots bridge to the middle for emeralds.',bots:3,gen:1,shop:1,bedHp:3,sky:0x87ceeb},
 {id:'rush-hour',name:'Rush Hour',desc:'Generators spit iron fast and bots rush your bed in the first minute.',bots:3,gen:2.2,shop:0.8,bedHp:3,sky:0xffb36b},
 {id:'iron-drought',name:'Iron Drought',desc:'Slow generators. Every block counts, every bridge is a decision.',bots:3,gen:0.5,shop:1.2,bedHp:3,sky:0xd9c9a3},
 {id:'emerald-fever',name:'Emerald Fever',desc:'Middle emeralds rain down. Control the center or die poor.',bots:3,gen:1,shop:0.7,bedHp:3,sky:0x7be0a3},
 {id:'glass-beds',name:'Glass Beds',desc:'Exposed beds break in one hit. Defend like your respawn depends on it, because it does.',bots:3,gen:1,shop:1,bedHp:1,sky:0xbfe8ff},
 {id:'fortress',name:'Fortress',desc:'Clay bed defenses. Sieges through the layers, not snipes.',bots:3,gen:1.2,shop:1,bedHp:6,sky:0x9aa7c7},
 {id:'swarm',name:'Bot Swarm',desc:'Seven bots, tiny islands, chaos from every direction.',bots:7,gen:1.4,shop:0.9,bedHp:3,sky:0xff8fa3},
 {id:'duel',name:'Bed Duel',desc:'You against one bot. Pure bridge, bed and blade.',bots:1,gen:1,shop:1,bedHp:3,sky:0xa3d8ff},
 {id:'night-shift',name:'Night Shift',desc:'Dark sky, glowing beds, quiet bridges.',bots:3,gen:1,shop:1,bedHp:3,sky:0x1b2340},
 {id:'sunset-siege',name:'Sunset Siege',desc:'Golden hour over the void. Bots get braver at dusk.',bots:4,gen:1.1,shop:1,bedHp:4,sky:0xff9e64},
 {id:'cheap-blocks',name:'Cheap Blocks',desc:'Wool costs almost nothing. Build a sky castle.',bots:3,gen:1,shop:0.4,bedHp:3,sky:0xc7f0ff},
 {id:'luxury-shop',name:'Luxury Shop',desc:'Everything is expensive. Iron armor is a dream, not a plan.',bots:3,gen:0.9,shop:2,bedHp:3,sky:0xf6d365},
 {id:'void-garden',name:'Void Garden',desc:'Green islands over a deep void. Mind the edge.',bots:3,gen:1,shop:1,bedHp:3,sky:0x8fd694},
 {id:'lava-below',name:'Lava Below',desc:'The void glows orange. Falling is still falling.',bots:3,gen:1.1,shop:1,bedHp:3,sky:0x5a2a2a},
 {id:'snowball',name:'Snowball Fight',desc:'White islands, fast generators, faster bots.',bots:4,gen:1.6,shop:0.9,bedHp:3,sky:0xe8f4ff},
 {id:'puppy-patrol',name:'Puppy Patrol',desc:'Pink sky, paw banners, antler guards on every bridge.',bots:3,gen:1.2,shop:0.9,bedHp:4,sky:0xffc7e3},
 {id:'deer-crossing',name:'Deer Crossing',desc:'Antlers over every bed. The herd defends its sleep.',bots:4,gen:1,shop:1,bedHp:4,sky:0xb7e4c7},
 {id:'velvet-leash',name:'Velvet Leash',desc:'A certain leash ties every bridge together. Handle with care.',bots:3,gen:1,shop:0.85,bedHp:3,sky:0x8e4585},
 {id:'intern-shift',name:'Intern Shift',desc:'frankenstein-jr left the generators on turbo. Good luck.',bots:5,gen:2.5,shop:0.8,bedHp:3,sky:0xffe29a},
 {id:'dao-vote',name:'DAO Vote',desc:'Majority rules, respawn obeys. Exposed beds fall in one hit.',bots:3,gen:1,shop:1,bedHp:2,sky:0xcdb4ff},
 {id:'final-stand',name:'Final Stand',desc:'No bed for you. One life, three bots, make it count.',bots:3,gen:1.3,shop:0.8,bedHp:0,sky:0x3a3a5a},
 {id:'treasure-islands',name:'Treasure Islands',desc:'Rich middle, rich bots, poor excuses.',bots:3,gen:1.5,shop:0.75,bedHp:3,sky:0xffe8a3},
 {id:'bridge-wars',name:'Bridge Wars',desc:'Bots bridge early and often. Cut them off mid air.',bots:4,gen:1.2,shop:0.9,bedHp:3,sky:0xa8dadc},
 {id:'goty-grind',name:'GOTY Grind',desc:'The long road. Six bots, clay bed defenses, full shop.',bots:6,gen:1.3,shop:1,bedHp:5,sky:0xffd166},
];
export const modeById = id => MODES.find(m => m.id === id) || MODES[0];
