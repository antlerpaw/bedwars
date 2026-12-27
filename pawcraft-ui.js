// PawCraft UI helpers: hotbar and full inventory with crafting.
// Hand coded DOM, gray bevel style from pawcraft.css (or injected fallback).
// iconFor(id, stack) returns text/emoji or an HTML string starting with <.
// nameFor(id, stack) returns a display name for the tooltip.

import {
  HOTBAR_START, HOTBAR_SIZE, MAIN_START, MAIN_SIZE, ARMOR_START, ARMOR_SIZE,
  OFFHAND_SLOT, clickSlot, shiftClick, gatherStack, addItem, selectSlot,
  cycleHotbar, matchRecipe, makeStack, fillRecipeGrid, availableRecipeSets,
  takeCraftOutput, moveStackToGrid, dragDistribute, swapSlots, swapWithOffhand, recipeLayout,
  equipmentSlotFor,
} from './pawcraft.js';

const FALLBACK_CSS = `
.pc-hotbar{display:flex;gap:0;padding:2px;background:#0008;border:2px solid #1a1a1a;width:max-content;user-select:none}
.pc-slot{position:relative;width:44px;height:44px;background:#8b8b8b;border:2px solid;border-color:#373737 #fff #fff #373737;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:600 20px system-ui,sans-serif;color:#222;cursor:pointer}
.pc-slot.pc-selected{outline:3px solid #fff;outline-offset:-1px;z-index:1}
.pc-slot .pc-count{position:absolute;right:2px;bottom:0;font:700 14px system-ui,sans-serif;color:#fff;text-shadow:2px 2px 0 #3f3f3f;pointer-events:none}
.pc-slot .pc-icon{pointer-events:none;line-height:1}
.pc-pixicon{width:34px;height:34px;image-rendering:pixelated;image-rendering:crisp-edges;pointer-events:none;vertical-align:middle}
.pc-slot .pc-label{position:absolute;left:2px;top:0;font:600 9px system-ui,sans-serif;color:#444;pointer-events:none;text-transform:uppercase}
.pc-overlay{position:fixed;inset:0;background:#000a;display:none;align-items:center;justify-content:center;z-index:50}
.pc-overlay.pc-open{display:flex}
.pc-panel{background:#c6c6c6;border:3px solid;border-color:#fff #555 #555 #fff;padding:10px;color:#222;font:14px system-ui,sans-serif;box-shadow:0 8px 32px #000a;max-width:96vw;user-select:none}
.pc-panel h3{margin:0 0 8px;font-size:15px}
.pc-row{display:flex;gap:0;margin:0}
.pc-cols{display:flex;gap:10px;align-items:flex-start}
.pc-preview{width:84px;height:168px;background:#222;border:2px solid;border-color:#373737 #fff #fff #373737;display:flex;align-items:center;justify-content:center;font-size:56px;overflow:hidden}
.pc-book{display:none;gap:0;flex-wrap:wrap;max-width:210px;margin-top:6px}
.pc-book.pc-open{display:flex}
.pc-book button{width:42px;height:42px;background:#8b8b8b;border:2px solid;border-color:#373737 #fff #fff #373737;cursor:pointer;font-size:20px;padding:0}
.pc-book button.pc-cant{background:#a55;opacity:.75}
.pc-ghost{opacity:.35;filter:grayscale(.6)}
.pc-bookbtn{background:#4c8a3f;color:#fff;border:2px solid;border-color:#cfcfcf #2b2b2b #2b2b2b #cfcfcf;cursor:pointer;font-size:18px;width:42px;height:42px}
.pc-craft{display:flex;align-items:center;gap:10px}
.pc-arrow{font-size:22px;font-weight:700}
.pc-cursor{position:fixed;width:44px;height:44px;pointer-events:none;z-index:99;display:none;align-items:center;justify-content:center;font:600 20px system-ui,sans-serif}
.pc-cursor .pc-count{position:absolute;right:2px;bottom:0;font:700 14px system-ui,sans-serif;color:#fff;text-shadow:2px 2px 0 #3f3f3f}
.pc-portrait{position:fixed;inset:0;background:#111;color:#fff;display:none;align-items:center;justify-content:center;text-align:center;z-index:200;font:600 20px system-ui,sans-serif;padding:24px}
.pc-portrait.pc-open{display:flex}
@media (max-width:640px){.pc-slot{width:36px;height:36px;font-size:17px}}`;

let cssInjected = false;
export function injectPawCraftCSS() {
  if (typeof document === 'undefined' || cssInjected) return;
  cssInjected = true;
  const style = document.createElement('style');
  style.textContent = FALLBACK_CSS;
  document.head.appendChild(style);
}


// ------------------------------------------------------------------ icons
// Hand drawn pixel item icons for tools, armor and food, shared by every
// derived game through this vendored file. Own 16x16 sprite maps drawn
// pixel by pixel below: Minecraft-like chunky shapes with a dark outline,
// zero copied Minecraft assets, zero AI graphics, no emoji item art.
// Games call itemIconHTML(id, stack) for slots, or drawItemIcon(ctx, id)
// to paint the same sprite on a canvas (for example a dropped item).
// Unknown ids return '' / false so a game keeps its own block icons.
const ICON_MAPS = {
  sword: [
    '.............###',
    '............#LL#',
    '...........#LMm#',
    '..........#LMm#.',
    '.........#LMm#..',
    '........#LMm#...',
    '.......#LMm#....',
    '......#LMm#.....',
    '.....#LMm#......',
    '....#LMm#.......',
    '...##Mm##.......',
    '..#GGGGGG#......',
    '.#wW##GG#.......',
    '#wW#............',
    '#ww#............',
    '.##.............',
  ],
  pickaxe: [
    '..####....####..',
    '.#LLMM####MMmm#.',
    '#LMm#..#PP#..#m#',
    '#Mm#....##....#m',
    '.#m#...#WW#...#.',
    '..##..#WW#...##.',
    '.....#WW#.......',
    '....#WW#........',
    '...#WW#.........',
    '..#WW#..........',
    '.#WW#...........',
    '#WW#............',
    '#ww#............',
    '.##.............',
    '................',
    '................',
  ],
  axe: [
    '......#######...',
    '.....#LLMMMMmm#.',
    '....#LMMMMMMMmm#',
    '....#MMMMMMMMmm#',
    '.....#MMMMMMmm#.',
    '......##MMmmm#..',
    '.....#WW####....',
    '....#WW#........',
    '...#WW#.........',
    '..#WW#..........',
    '.#WW#...........',
    '#WW#............',
    '#ww#............',
    '.##.............',
    '................',
    '................',
  ],
  shovel: [
    '..........#####.',
    '.........#LLMMm#',
    '........#LMMMMmm',
    '........#MMMMmm#',
    '........#MMMMm#.',
    '.........#MMm#..',
    '........#WW##...',
    '.......#WW#.....',
    '......#WW#......',
    '.....#WW#.......',
    '....#WW#........',
    '...#WW#.........',
    '..#WW#..........',
    '.#WW#...........',
    '#ww#............',
    '.##.............',
  ],
  hoe: [
    '....##########..',
    '...#LLMMMMMMmm#.',
    '...#Mm######mm#.',
    '...##......##...',
    '..#WW#..........',
    '.#WW#...........',
    '#WW#............',
    '#WW#............',
    '.#WW#...........',
    '..#WW#..........',
    '...#WW#.........',
    '....#WW#........',
    '.....#WW#.......',
    '......#ww#......',
    '.......##.......',
    '................',
  ],
  bow: [
    '....####........',
    '..##WWWW#....#..',
    '.#WW#........#..',
    '#WW#.........#..',
    '#W#..........#..',
    '#W#..........#..',
    '#W#..######.#...',
    '#W#.#MMMMMM#....',
    '#W#..######.#...',
    '#W#..........#..',
    '#W#..........#..',
    '#WW#.........#..',
    '.#WW#........#..',
    '..##WWWW#....#..',
    '....####........',
    '................',
  ],
  arrow: [
    '.............###',
    '............#MM#',
    '...........#MM#.',
    '..........#MM#..',
    '.........#WW#...',
    '........#WW#....',
    '.......#WW#.....',
    '......#WW#......',
    '.....#WW#.......',
    '....#WW#........',
    '...#WW#.........',
    '..#WW#..........',
    '.#FF#...........',
    '#FFFF#..........',
    '#FF#............',
    '.##.............',
  ],
  shield: [
    '...##########...',
    '..#WWWWWWWWWW#..',
    '..#WwwMMMMwwW#..',
    '..#WwMMMMMMwW#..',
    '..#WwMMLLMMwW#..',
    '..#WwMLLLLMwW#..',
    '..#WwMLPPLMwW#..',
    '..#WwMLPPLMwW#..',
    '..#WwMMLLMMwW#..',
    '..#WwMMMMMMwW#..',
    '...#WwMMMMwW#...',
    '...#WwwMMwwW#...',
    '....#WWWWWW#....',
    '.....#WWWW#.....',
    '......####......',
    '................',
  ],
  shears: [
    '..##........##..',
    '.#LL#......#LL#.',
    '.#LMm#....#LMm#.',
    '..#LMm#..#LMm#..',
    '...#LMm##LMm#...',
    '....#LMmmLMm#...',
    '.....#LMMm#.....',
    '......####......',
    '.....#R##R#.....',
    '....#R#..#R#....',
    '...#R#....#R#...',
    '...#R#....#R#...',
    '....#R#..#R#....',
    '.....#RR##RR#...',
    '......##..##....',
    '................',
  ],
  fishing_rod: [
    '.............###',
    '............#WW#',
    '...........#WW#.',
    '..........#WW#..',
    '.........#WW#.#.',
    '........#WW#..#.',
    '.......#WW#...#.',
    '......#WW#....#.',
    '.....#WW#.....#.',
    '....#WW#......#.',
    '...#WW#.......#.',
    '..#WW#........#.',
    '.#ww#.......#M#.',
    '#ww#........#M#.',
    '.##..........##.',
    '................',
  ],
  flint_and_steel: [
    '....#####.......',
    '...#LLMMm#......',
    '..#LMMMMmm#.....',
    '..#MMMMmm#......',
    '...#MMmm#.......',
    '....####..###...',
    '.........#GGG#..',
    '........#Gggg#..',
    '.......#Gg#.....',
    '......#Gg#......',
    '.....#Gg#.......',
    '....#Gg#........',
    '...#Gg#.........',
    '..#Ggg#.........',
    '...####.........',
    '................',
  ],
  stick: [
    '.............##.',
    '............#WW#',
    '...........#WW#.',
    '..........#WW#..',
    '.........#WW#...',
    '........#WW#....',
    '.......#WW#.....',
    '......#WW#......',
    '.....#WW#.......',
    '....#WW#........',
    '...#WW#.........',
    '..#WW#..........',
    '.#ww#...........',
    '#ww#............',
    '.##.............',
    '................',
  ],
  helmet: [
    '................',
    '.....######.....',
    '...##LLMMMM##...',
    '..#LLMMMMMMMMm#.',
    '..#LMMMMMMMMmm#.',
    '..#MMMMMMMMMmm#.',
    '..#MMMMMMMMMmm#.',
    '..#Mm######mm#..',
    '..#Mm#.....#mm#.',
    '..#Mm#.....#mm#.',
    '...##.......##..',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  chestplate: [
    '................',
    '..###........###',
    '.#LLM#..##..#Mm#',
    '#LLMM#####MMmm#.',
    '#LMMMMMMMMMMMmm#',
    '.#MMMMMMMMMMmm#.',
    '.#MMMMPPPPMMmm#.',
    '.#MMMMPPPPMMmm#.',
    '.#MMMMMMMMMMmm#.',
    '.#MMmMMMMMMmmm#.',
    '.#MMmMMMMMMmmm#.',
    '..#MMMMMMMMmm#..',
    '..############..',
    '................',
    '................',
    '................',
  ],
  leggings: [
    '................',
    '...##########...',
    '..#LLMMMMMMMMm#.',
    '..#LMMMMMMMMmm#.',
    '..#MMMMMMMMMmm#.',
    '..#MMMM##MMMmm#.',
    '..#MMM#..#Mmm#..',
    '..#MMM#..#Mmm#..',
    '..#MMM#..#Mmm#..',
    '..#MMM#..#Mmm#..',
    '..#MmM#..#Mmm#..',
    '..#MmM#..#Mmm#..',
    '..#MMM#..#Mmm#..',
    '..#mmm#..#mmm#..',
    '..#####..#####..',
    '................',
  ],
  boots: [
    '................',
    '................',
    '...#####..#####.',
    '..#LLMM#..#MMmm#',
    '..#LMMM#..#Mmmm#',
    '..#MMMM#..#Mmmm#',
    '..#MMMM#..#Mmmm#',
    '..#MMMM#..#Mmmm#',
    '..#MMMM#..#Mmmm#',
    '..#MMMM#..#Mmmm#',
    '.##MMMM#..#Mmmm#',
    '##MMMMM#..#MMMM#',
    '#MMMMMM#..#MMMM#',
    '#mmmmmm#..#mmmm#',
    '########..######',
    '................',
  ],
  bread: [
    '................',
    '................',
    '....########....',
    '..##AAAAAAAA##..',
    '.#AAAAAAAAAAAAa#',
    '#AAbbAAAAbbAAAa#',
    '#AbbbAAbbbAAAaa#',
    '#AAAAAAAAAAAAaa#',
    '#AAAAAAAAAAAaaa#',
    '.#AAAAAAAAAaaa#.',
    '..#aaaaaaaaaa#..',
    '...##########...',
    '................',
    '................',
    '................',
    '................',
  ],
  apple: [
    '.......##.......',
    '......#WW#..##..',
    '......#WW#.##BB#',
    '.....#WW#.#BBB#.',
    '....#####.###...',
    '..##AAAAA##.....',
    '.#AAAAAAAAAa#...',
    '#AAbbAAAAAAAa#..',
    '#AbbbAAAAAAaa#..',
    '#AAbbAAAAAAaa#..',
    '#AAAAAAAAAAaa#..',
    '.#AAAAAAAAaa#...',
    '.#AAAAAAAAaa#...',
    '..#AAAAAAAaa#...',
    '...##aaaaa##....',
    '.....#####......',
  ],
  carrot: [
    '..........##.##.',
    '.........##B##B#',
    '........#BBB##..',
    '.......#BB#.....',
    '......#####.....',
    '.....#AAAAa#....',
    '....#AAAAaa#....',
    '...#AAbbAaa#....',
    '..#AAAAaa#......',
    '.#AAbbAa#.......',
    '#AAAAaa#........',
    '#AAAaa#.........',
    '.#Aaa#..........',
    '.#aa#...........',
    '..##............',
    '................',
  ],
  potato: [
    '................',
    '................',
    '.....######.....',
    '...##AAAAAA##...',
    '..#AAAAAAAAAAa#.',
    '.#AAbbAAAAbbAa#.',
    '#AAAAAAAAAAAAaa#',
    '#AbbAAAAbbAAAaa#',
    '#AAAAAAAAAAAAaa#',
    '.#AAAAAAAAAAaa#.',
    '..#AAAAAAAAaa#..',
    '...##aaaaaa##...',
    '.....######.....',
    '................',
    '................',
    '................',
  ],
  beetroot: [
    '.......##.##....',
    '......##B##B#...',
    '.....#BBB##B#...',
    '......#BB#......',
    '....########....',
    '..##AAAAAAAA##..',
    '.#AAAAAAAAAAAAa#',
    '#AAbbAAAAAAAaa#.',
    '#AbbbAAAAAAaa#..',
    '#AAAAAAAAAAaa#..',
    '.#AAAAAAAAaa#...',
    '..#AAAAAAaa#....',
    '...#AAAAaa#.....',
    '....#AAAa#......',
    '.....#Aa#.......',
    '......##........',
  ],
  melon_slice: [
    '................',
    '..##..........##',
    '.#BB#........#B#',
    '#BBBB#......#BB#',
    '#BAAAA#....#AAB#',
    '#BAAAAAA##AAAAb#',
    '#BAAAAAAAAAAAab#',
    '.#BAAAAbbAAAab#.',
    '.#BAAAAAAAAab#..',
    '..#BAAAAAAab#...',
    '..#BAAAAAab#....',
    '...#BAAAab#.....',
    '....#BAab#......',
    '.....#Bab#......',
    '......#B#.......',
    '.......#........',
  ],
  sweet_berries: [
    '.......##.......',
    '......#BB#......',
    '.....#BBBB#.....',
    '..##.#BBBB#.##..',
    '.#BB##.##.##BB#.',
    '#BBBB#....#BBB#.',
    '#BbbB#....#Bbb#.',
    '.#BB#..##..#B#..',
    '..##..#AA#..##..',
    '.....#AAAA#.....',
    '....#AAbbAA#....',
    '....#AbbbAa#....',
    '....#AAAAaa#....',
    '.....#AAaa#.....',
    '......####......',
    '................',
  ],
  cookie: [
    '................',
    '.....######.....',
    '...##AAAAAA##...',
    '..#AAAAAAAAAAa#.',
    '.#AAbbAAAAbbAa#.',
    '#AAAAAAAAAAAAaa#',
    '#AAAbbAAAbbAAaa#',
    '#AAAAAAAAAAAAaa#',
    '#AAbbAAAAbbAAAa#',
    '.#AAAAAAAAAAaa#.',
    '..#AAbbAAAAaa#..',
    '...##aaaaaa##...',
    '.....######.....',
    '................',
    '................',
    '................',
  ],
  cake: [
    '................',
    '......##........',
    '.....#AA#.......',
    '....#AAAA#......',
    '...##########...',
    '..#BBBBBBBBBB#..',
    '..#BbbBBBBBBb#..',
    '..############..',
    '..#AAAAAAAAAA#..',
    '..#AAbbAAbbAA#..',
    '..#AAAAAAAAAA#..',
    '..############..',
    '..#CCCCCCCCCC#..',
    '..#CccCCCCccC#..',
    '..############..',
    '................',
  ],
  pumpkin_pie: [
    '................',
    '................',
    '...##########...',
    '..#AAAAAAAAAA#..',
    '.#AAAAAAAAAAAA#.',
    '#AAbbAAAAAAbbA#.',
    '#AAAAAAAAAAAAa#.',
    '.#AAAAAAAAAAa#..',
    '..#AAAAAAAAa#...',
    '...#AAAAAAa#....',
    '....#AAAAa#.....',
    '.....#AAa#......',
    '......#Aa#......',
    '.......##.......',
    '................',
    '................',
  ],
  stew: [
    '.......#..#.....',
    '......#....#....',
    '.......#..#.....',
    '....##########..',
    '..##AAAAAAAAAA##',
    '.#AAAAAAAAAAAAa#',
    '#AAbbAAAAbbAAAa#',
    '.#AAAAAAAAAAAa#.',
    '..############..',
    '...#BBBBBBBB#...',
    '..#BBBBBBBBBB#..',
    '..#BBbBBBBbBB#..',
    '...#BBBBBBBB#...',
    '....#BBBBBB#....',
    '.....######.....',
    '................',
  ],
  dried_kelp: [
    '......####......',
    '.....#AAAA#.....',
    '....#AAAAaa#....',
    '....#AAbbAa#....',
    '...#AAAAaa#.....',
    '...#AAAAa#......',
    '....#AAaa#......',
    '....#AAa#.......',
    '...#AAaa#.......',
    '...#AAa#........',
    '....#Aa#........',
    '....#aa#........',
    '.....##.........',
    '................',
    '................',
    '................',
  ],
  honey_bottle: [
    '......####......',
    '.....#CCCC#.....',
    '.....#CCCC#.....',
    '......####......',
    '.....#BBBB#.....',
    '....#BBBBBB#....',
    '...#BAAAAAAB#...',
    '...#AAAAAAAa#...',
    '...#AAbbAAAa#...',
    '...#AAAAAAaa#...',
    '...#AAAAAAaa#...',
    '...#AAAAAAaa#...',
    '....#AAAAaa#....',
    '.....######.....',
    '................',
    '................',
  ],
  meat: [
    '................',
    '....########....',
    '..##AAAAAAAA##..',
    '.#AAAAAAAAAAAAa#',
    '#AAbbbbbbbbAAAa#',
    '#AbbbbbbbbbbbAa#',
    '#AbbbBBBBbbbAaa#',
    '#AbbBBBBBBbbAaa#',
    '#AbbbBBBBbbbAaa#',
    '#AAbbbbbbbbAAAa#',
    '.#AAAAAAAAAAaa#.',
    '..#AAAAAAAAaa#..',
    '...##aaaaaa##...',
    '.....######.....',
    '................',
    '................',
  ],
  chicken: [
    '....########....',
    '..##AAAAAAAA##..',
    '.#AAAAAAAAAAAAa#',
    '#AAbbAAAAAAAaa#.',
    '#AbbbAAAAAAaa#..',
    '#AAbbAAAAAaa#...',
    '.#AAAAAAAAaa#...',
    '..#AAAAAAAa#....',
    '...#AAAAAa#.....',
    '....#AAAA#......',
    '.....#BB#.......',
    '....#BBBB#......',
    '...#BB##BB#.....',
    '...#B#..#B#.....',
    '....##..##......',
    '................',
  ],
  fish: [
    '................',
    '................',
    '.......#####....',
    '.....##AAAAA##..',
    '...##AAAAAAAAa#.',
    '.##AAAbbAAAAaa#.',
    '#BBBBAAAAAAAaa#.',
    '#BBBBAAA#AAAaa#.',
    '#BBBBAAAAAAAaa#.',
    '.##AAAAAAAAaa#..',
    '...##AAAAAAa#...',
    '.....##AAAa#....',
    '.......#####....',
    '................',
    '................',
    '................',
  ],
  egg: [
    '................',
    '......####......',
    '.....#AAAA#.....',
    '....#AAAAAA#....',
    '....#AAbbAa#....',
    '...#AbbbAAAa#...',
    '...#AAAAAAAa#...',
    '...#AAAAAAaa#...',
    '...#AAAAAAaa#...',
    '....#AAAAaa#....',
    '....#AAAAaa#....',
    '.....#AAaa#.....',
    '......####......',
    '................',
    '................',
    '................',
  ],
};
// Material palettes: [light, main, dark]. Own colors, not sampled assets.
const ICON_MATERIALS = {
  wooden: ['#e3c07f', '#b08d4f', '#8a6b3a'], wood: ['#e3c07f', '#b08d4f', '#8a6b3a'],
  stone: ['#c9c9c9', '#8f8f8f', '#5f5f5f'], iron: ['#ffffff', '#d9dee6', '#8b95a5'],
  golden: ['#fff3a0', '#ffd83d', '#c79a00'], gold: ['#fff3a0', '#ffd83d', '#c79a00'],
  diamond: ['#c8fff6', '#5ff2e0', '#1d9e8f'], netherite: ['#8a7a72', '#554843', '#332a27'],
  leather: ['#d99a5b', '#a8642f', '#71401c'], chainmail: ['#e6edf5', '#9fb2c8', '#5b6b82'],
  leaf: ['#9be15d', '#58c93f', '#2f7a26'], paw: ['#fff3a0', '#ffd93b', '#d9a441'],
};
// Food palettes: A main, a dark, b highlight or filling, B accent, C extra.
const ICON_FOOD = {
  bread: ['#e8b45a', '#b57a2e', '#f7dc9a'], apple: ['#e63946', '#a41623', '#ffb3c8', '#2a9d3f'],
  golden_apple: ['#ffd83d', '#c79a00', '#fff3a0', '#2a9d3f'],
  carrot: ['#fb8500', '#c75b00', '#ffd166', '#2a9d3f'],
  golden_carrot: ['#ffd83d', '#c79a00', '#fff3a0', '#2a9d3f'],
  potato: ['#d9b878', '#a88447', '#8a6b3a'], baked_potato: ['#c98f4e', '#8a5a2b', '#f2d492'],
  beetroot: ['#c21847', '#7f0f30', '#ff8fab', '#2a9d3f'],
  melon_slice: ['#ff5d73', '#d63a4e', '#3a2b2b', '#2a9d3f'],
  glistering_melon_slice: ['#ffd83d', '#c79a00', '#fff3a0', '#2a9d3f'],
  sweet_berries: ['#e63946', '#a41623', '#ffb3c8', '#2a9d3f'],
  cookie: ['#d9a441', '#a8742a', '#5f3d22'], cake: ['#f7dc9a', '#d9a441', '#e63946', '#fff8ea', '#8a5a2b'],
  pumpkin_pie: ['#fb8500', '#c75b00', '#ffd166'], dried_kelp: ['#3f9e4d', '#22632e', '#9be15d'],
  honey_bottle: ['#ffb703', '#d98a00', '#ffe08a', '#cfe8ff', '#8a5a2b'],
  mushroom_stew: ['#c98f6a', '#8a5a3a', '#e8c39a', '#b08968'],
  rabbit_stew: ['#d97b4f', '#9e4f2a', '#f2c49b', '#b08968'],
  beetroot_soup: ['#c21847', '#7f0f30', '#ff8fab', '#b08968'],
  cooked_beef: ['#8a4b2a', '#5f2f18', '#c98f6a', '#e8c39a'], beef: ['#c0394b', '#8a2432', '#ffb3c8', '#f7dc9a'],
  cooked_porkchop: ['#b56545', '#7a3f28', '#e0a184', '#f7dc9a'], porkchop: ['#f2a0a8', '#c96a74', '#ffd6da', '#f7dc9a'],
  cooked_mutton: ['#8a4b2a', '#5f2f18', '#c98f6a', '#e8c39a'], mutton: ['#c0394b', '#8a2432', '#ffb3c8', '#f7dc9a'],
  cooked_rabbit: ['#b56545', '#7a3f28', '#e0a184', '#f7dc9a'], rabbit: ['#f2a0a8', '#c96a74', '#ffd6da', '#f7dc9a'],
  cooked_chicken: ['#c97b3f', '#8a4f22', '#f2c49b', '#f2ead8'], chicken: ['#f2c9b8', '#d69a7f', '#fff0e6', '#f2ead8'],
  cooked_cod: ['#d9b878', '#a88447', '#f7dc9a', '#8a6b3a'], cod: ['#c9a86a', '#8a6b3a', '#e8d9b0', '#5f4527'],
  cooked_salmon: ['#e07a4f', '#b0502a', '#ffb08a', '#8a3f22'], salmon: ['#f28a6a', '#c95f3f', '#ffc4a8', '#8a3f22'],
  rotten_flesh: ['#7a9e3f', '#4f6b26', '#b5d97a', '#e8c39a'],
  egg: ['#fff8ea', '#d9c9a8', '#ffffff'],
};
const ICON_ALIASES = {
  pick: 'pickaxe', kb: 'stick', heal: 'golden_apple', armor: 'chestplate',
  cap: 'helmet', helm: 'helmet', wrap: 'chestplate', plates: 'chestplate',
  greaves: 'leggings', mushroom_stew: 'stew', rabbit_stew: 'stew', beetroot_soup: 'stew',
  cooked_beef: 'meat', beef: 'meat', cooked_porkchop: 'meat', porkchop: 'meat',
  cooked_mutton: 'meat', mutton: 'meat', cooked_rabbit: 'meat', rabbit: 'meat',
  rotten_flesh: 'meat', cooked_chicken: 'chicken', cooked_cod: 'fish', cod: 'fish',
  cooked_salmon: 'fish', salmon: 'fish', baked_potato: 'potato',
  golden_apple: 'apple', golden_carrot: 'carrot', glistering_melon_slice: 'melon_slice',
};
// Resolve an item id (plus optional stack tier) to a sprite + palette.
// Tier follows the Bedwars shop: sword/pick/axe tier 1-4 is wood, stone,
// iron, diamond; armor tier 0-3 is leather, chainmail, iron, diamond.
export function itemIconPixels(id, stack) {
  const raw = String(id || '').toLowerCase();
  if (!raw) return null;
  const tier = stack && typeof stack === 'object' ? stack.tier : stack;
  let shape = ICON_ALIASES[raw] || raw;
  let material = null;
  const parts = raw.split('_');
  const last = parts[parts.length - 1];
  if (['sword', 'pickaxe', 'axe', 'shovel', 'hoe', 'helmet', 'chestplate', 'leggings', 'boots'].includes(last)) {
    shape = last;
    material = parts.slice(0, -1).join('_') || null;
  } else if (/(cap|helm)$/.test(raw)) { shape = 'helmet'; material = parts[0]; }
  else if (/(wrap|plates)$/.test(raw)) { shape = 'chestplate'; material = parts[0]; }
  else if (/greaves$/.test(raw)) { shape = 'leggings'; material = parts[0]; }
  if (raw === 'armor' && Number.isFinite(tier))
    material = ['leather', 'chainmail', 'iron', 'diamond'][Math.min(3, Math.max(0, tier))];
  if (['sword', 'pick', 'axe'].includes(raw) && Number.isFinite(tier))
    material = ['wooden', 'stone', 'iron', 'diamond'][Math.min(3, Math.max(0, tier - 1))];
  shape = ICON_ALIASES[shape] || shape;
  if (!ICON_MAPS[shape]) return null;
  const food = ICON_FOOD[raw] || ICON_FOOD[ICON_ALIASES[raw]];
  const mat = ICON_MATERIALS[material] || ICON_MATERIALS.iron;
  const palette = {
    '#': '#241a12', L: mat[0], M: mat[1], m: mat[2],
    W: '#a8742a', w: '#6b4f2e', G: '#ffd83d', g: '#8f8f8f',
    P: material === 'paw' || shape === 'shield' || shape === 'chestplate' ? '#ff8fb3' : mat[2], R: '#e63946', F: '#f2ead8',
    A: food ? food[0] : mat[1], a: food ? food[1] : mat[2],
    b: food ? food[2] : mat[0], B: food && food[3] ? food[3] : '#2a9d3f',
    C: food && food[4] ? food[4] : '#8a5a2b', c: food && food[4] ? food[4] : '#5f3d22',
  };
  return { shape, material: material || (food ? 'food' : 'iron'), rows: ICON_MAPS[shape], palette };
}
export function hasItemIcon(id, stack) { return !!itemIconPixels(id, stack); }
// Paint the sprite on a 2d context at the given square size. Returns
// false for unknown ids so callers can fall back to their own art.
export function drawItemIcon(g, id, size = 16, stack) {
  const icon = itemIconPixels(id, stack);
  if (!icon || !g) return false;
  const u = size / 16;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const ch = icon.rows[y][x];
    if (ch === '.' || ch === ' ') continue;
    g.fillStyle = icon.palette[ch] || '#f0f';
    g.fillRect(Math.floor(x * u), Math.floor(y * u), Math.ceil(u), Math.ceil(u));
  }
  return true;
}
const itemIconCache = new Map();
// HTML <img> for a slot, cached per id+tier. '' for unknown ids.
export function itemIconHTML(id, stack, opts = {}) {
  if (typeof document === 'undefined' || !hasItemIcon(id, stack)) return '';
  const tier = stack && typeof stack === 'object' ? stack.tier : stack;
  const key = String(id).toLowerCase() + ':' + (tier ?? '');
  if (!itemIconCache.has(key)) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 16;
    drawItemIcon(cv.getContext('2d'), id, 16, stack);
    itemIconCache.set(key, cv.toDataURL());
  }
  const name = String(opts.name || id).replace(/[<>&"]/g, '');
  const cls = String(opts.className || 'pc-pixicon').replace(/[<>&"]/g, '');
  return `<img class="${cls}" src="${itemIconCache.get(key)}" alt="${name}" draggable="false">`;
}

function fillSlot(el, stack, iconFor, nameFor) {
  el.innerHTML = '';
  el.title = stack ? (nameFor ? nameFor(stack.id, stack) : stack.id) : '';
  if (!stack) return;
  const icon = document.createElement('span');
  icon.className = 'pc-icon';
  const raw = iconFor ? iconFor(stack.id, stack) : stack.id.slice(0, 2);
  if (typeof raw === 'string' && raw.trimStart().startsWith('<')) icon.innerHTML = raw;
  else icon.textContent = raw ?? '';
  el.appendChild(icon);
  if (stack.count > 1) {
    const count = document.createElement('span');
    count.className = 'pc-count';
    count.textContent = stack.count;
    el.appendChild(count);
  }
}

// 9 slot hotbar. Keys 1-9 and mouse wheel select, click selects.
// Returns { el, update, destroy }.
export function createHotbarUI({ inventory, iconFor, nameFor, onSelect, keyboard = true } = {}) {
  injectPawCraftCSS();
  const el = document.createElement('div');
  el.className = 'pc-hotbar';
  const cells = [];
  for (let i = 0; i < HOTBAR_SIZE; i++) {
    const cell = document.createElement('div');
    cell.className = 'pc-slot';
    cell.addEventListener('click', () => {
      selectSlot(inventory, i);
      update();
      if (onSelect) onSelect(i);
    });
    el.appendChild(cell);
    cells.push(cell);
  }
  function update() {
    cells.forEach((cell, i) => {
      fillSlot(cell, inventory.slots[HOTBAR_START + i], iconFor, nameFor);
      cell.classList.toggle('pc-selected', inventory.selected === i);
    });
  }
  const onKey = (e) => {
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= 9) {
      selectSlot(inventory, n - 1);
      update();
      if (onSelect) onSelect(n - 1);
    }
  };
  const onWheel = (e) => {
    cycleHotbar(inventory, e.deltaY);
    update();
    if (onSelect) onSelect(inventory.selected);
  };
  if (keyboard && typeof window !== 'undefined') {
    window.addEventListener('keydown', onKey);
    window.addEventListener('wheel', onWheel, { passive: true });
  }
  update();
  return {
    el,
    update,
    destroy() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('wheel', onWheel);
      }
      el.remove();
    },
  };
}

// Full inventory overlay: armor, offhand, crafting grid (2x2 or 3x3),
// main 27, hotbar 9, cursor stack, shift click, right click, double click
// gather. E toggles, Esc closes. Clicking outside the panel while holding
// a stack calls onDrop(stack). Returns { el, open, close, toggle, update,
// isOpen, setCraftSize, destroy, get cursor() }.
export function createInventoryUI({
  inventory, iconFor, nameFor, craftSize = 2, recipes = [],
  onChange, onDrop, defs, keyboard = true, armorSlotFor, preview = '🧍',
} = {}) {
  injectPawCraftCSS();
  let size = craftSize === 3 ? 3 : 2;
  let grid = new Array(9).fill(null);
  let cursor = null;
  let openState = false;
  let bookOpen = false;
  let ghost = null;
  let hover = null;
  let drag = null;

  const overlay = document.createElement('div');
  overlay.className = 'pc-overlay';
  const panel = document.createElement('div');
  panel.className = 'pc-panel';
  overlay.appendChild(panel);
  const cursorEl = document.createElement('div');
  cursorEl.className = 'pc-cursor';
  document.body.appendChild(cursorEl);

  const changed = () => { update(); if (onChange) onChange(); };

  function slotEl(getStack, onClick, label, ref) {
    const cell = document.createElement('div');
    cell.className = 'pc-slot';
    cell.addEventListener('contextmenu', (e) => e.preventDefault());
    cell.addEventListener('mouseenter', () => {
      hover = ref || null;
      if (drag && ref && !drag.refs.some((r) => r.key === ref.key)) drag.refs.push(ref);
    });
    cell.addEventListener('mousedown', (e) => {
      e.preventDefault();
      hover = ref || null;
      // Holding a stack: press starts a drag, release decides click vs
      // distribute (left divides equally, right places one per slot).
      if (cursor && ref && !e.shiftKey) {
        drag = { button: e.button, refs: [ref], onClick, event: e };
        return;
      }
      ghost = null;
      onClick(e);
    });
    cell.addEventListener('dblclick', (e) => e.preventDefault());
    cell._getStack = getStack;
    cell._label = label;
    cell._ref = ref;
    return cell;
  }
  addEventListener('mouseup', () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    ghost = null;
    if (d.refs.length > 1 && cursor) {
      cursor = dragDistribute(cursor, d.refs, d.button, defs);
      changed();
    } else {
      d.onClick(d.event);
    }
  });

  const invCells = new Map();
  function inventoryCell(index, label) {
    const cell = slotEl(() => inventory.slots[index], (e) => {
      const stack = inventory.slots[index];
      if (e.shiftKey && stack && index < ARMOR_START &&
          equipmentSlotFor(stack.id, armorSlotFor) >= 0) {
        // Armor and shield equip on shift click, swapping with the
        // piece already worn or held. Core suffix rules apply, a game
        // armorSlotFor mapper can add extra ids.
        shiftClick(inventory, index, defs, armorSlotFor);
      } else if (e.shiftKey && size === 3 && index < ARMOR_START) {
        moveStackToGrid(inventory, index, grid, defs);
      } else if (e.shiftKey) shiftClick(inventory, index, defs, armorSlotFor);
      else if (e.detail === 2) cursor = gatherStack(inventory, index, cursor, defs);
      else cursor = clickSlot(inventory, index, e.button, cursor, defs, armorSlotFor);
      changed();
    }, label, { slots: inventory.slots, index, key: 'inv:' + index,
      canAccept: (stack) => !(index >= ARMOR_START && index < OFFHAND_SLOT &&
        equipmentSlotFor(stack.id, armorSlotFor) !== index) });
    invCells.set(index, cell);
    return cell;
  }

  let craftCells = [];
  let resultCell = null;

  function build() {
    panel.innerHTML = '';
    invCells.clear();
    if (size === 3) {
      const title = document.createElement('h3');
      title.textContent = 'Crafting';
      panel.appendChild(title);
    }

    const cols = document.createElement('div');
    cols.className = 'pc-cols';

    if (size === 2) {
      // Survival inventory: armor column, player preview, offhand under
      // the preview, then the 2x2 crafting grid. No armor on a table.
      const armorCol = document.createElement('div');
      const armorLabels = ['🪖', '👕', '👖', '🥾'];
      for (let i = 0; i < ARMOR_SIZE; i++) {
        const row = document.createElement('div');
        row.className = 'pc-row';
        row.appendChild(inventoryCell(ARMOR_START + i, armorLabels[i]));
        armorCol.appendChild(row);
      }
      cols.appendChild(armorCol);
      const previewCol = document.createElement('div');
      const previewEl = document.createElement('div');
      previewEl.className = 'pc-preview';
      if (typeof preview === 'string' && preview.trimStart().startsWith('<'))
        previewEl.innerHTML = preview;
      else previewEl.textContent = preview;
      previewCol.appendChild(previewEl);
      const offRow = document.createElement('div');
      offRow.className = 'pc-row';
      offRow.appendChild(inventoryCell(OFFHAND_SLOT, '🛡️'));
      previewCol.appendChild(offRow);
      cols.appendChild(previewCol);
    }

    const craftCol = document.createElement('div');
    const craft = document.createElement('div');
    craft.className = 'pc-craft';
    const gridEl = document.createElement('div');
    craftCells = [];
    for (let y = 0; y < size; y++) {
      const row = document.createElement('div');
      row.className = 'pc-row';
      for (let x = 0; x < size; x++) {
        const gi = y * size + x;
        const cell = slotEl(() => grid[gi], (e) => {
          if (e.shiftKey) {
            const s = grid[gi];
            if (s) {
              const left = addItem(inventory, s.id, s.count, { defs, tier: s.tier });
              grid[gi] = left > 0 ? makeStack(s.id, left, s.tier) : null;
            }
          } else {
            const fake = { slots: grid };
            cursor = clickSlot(fake, gi, e.button, cursor, defs);
          }
          changed();
        }, null, { slots: grid, index: gi, key: 'craft:' + gi });
        cell._craftIndex = gi;
        craftCells.push(cell);
        row.appendChild(cell);
      }
      gridEl.appendChild(row);
    }
    const bookBtn = document.createElement('button');
    bookBtn.className = 'pc-bookbtn';
    bookBtn.textContent = '📗';
    bookBtn.title = 'Recipe book';
    bookBtn.addEventListener('click', () => { bookOpen = !bookOpen; build(); });
    const craftLabel = document.createElement('div');
    craftLabel.textContent = 'Crafting';
    craftLabel.style.cssText = 'font-weight:700;margin-bottom:2px';
    craftCol.appendChild(craftLabel);
    craft.appendChild(bookBtn);
    craft.appendChild(gridEl);
    const arrow = document.createElement('div');
    arrow.className = 'pc-arrow';
    arrow.textContent = '➡';
    craft.appendChild(arrow);
    resultCell = slotEl(() => resultStack(), (e) => {
      const r = takeCraftOutput(inventory, grid, size, recipes,
        { shift: e.shiftKey, cursor, defs });
      cursor = r.cursor;
      changed();
    });
    craft.appendChild(resultCell);
    craftCol.appendChild(craft);
    if (bookOpen) {
      const book = document.createElement('div');
      book.className = 'pc-book pc-open';
      const search = document.createElement('input');
      search.placeholder = 'Search...';
      search.style.cssText = 'width:100%;margin-bottom:4px';
      search.addEventListener('input', () => {
        const q = search.value.toLowerCase();
        book.querySelectorAll('button').forEach((b) => {
          b.style.display = b.title.toLowerCase().includes(q) ? '' : 'none';
        });
      });
      book.appendChild(search);
      for (const recipe of recipes) {
        if (!recipeLayout(recipe, size)) continue; // 3x3 recipes need a table
        const out = recipe.output ?? recipe.result;
        const outId = typeof out === 'string' ? out : out.id;
        const b = document.createElement('button');
        const raw = iconFor ? iconFor(outId, { id: outId, count: 1 }) : outId;
        if (typeof raw === 'string' && raw.trimStart().startsWith('<')) b.innerHTML = raw;
        else b.textContent = raw;
        const sets = availableRecipeSets(inventory, recipe);
        if (!sets) b.className = 'pc-cant';
        b.title = (nameFor ? nameFor(outId) : outId) +
          (sets ? '' : ' (missing materials)');
        b.addEventListener('click', (e) => {
          const r = fillRecipeGrid(inventory, grid, size, recipe,
            { all: e.shiftKey, defs });
          ghost = r.filled ? null : r.layout;
          changed();
        });
        book.appendChild(b);
      }
      craftCol.appendChild(book);
    }
    cols.appendChild(craftCol);
    panel.appendChild(cols);
    const invLabel = document.createElement('div');
    invLabel.textContent = 'Inventory';
    invLabel.style.cssText = 'font-weight:700;margin:8px 0 2px';
    panel.appendChild(invLabel);

    for (let y = 0; y < 3; y++) {
      const row = document.createElement('div');
      row.className = 'pc-row';
      for (let x = 0; x < 9; x++) row.appendChild(inventoryCell(MAIN_START + y * 9 + x));
      panel.appendChild(row);
    }
    const hotRow = document.createElement('div');
    hotRow.style.marginTop = '8px';
    hotRow.className = 'pc-row';
    for (let x = 0; x < HOTBAR_SIZE; x++) hotRow.appendChild(inventoryCell(HOTBAR_START + x));
    panel.appendChild(hotRow);
    update();
  }

  function resultStack() {
    const match = matchRecipe(grid, size, recipes);
    if (!match) return null;
    const out = match.output ?? match.result;
    if (!out) return null;
    return typeof out === 'string' ? { id: out, count: 1 } : { id: out.id, count: out.count ?? 1 };
  }

  function paint(cell) {
    if (!cell) return;
    fillSlot(cell, cell._getStack(), iconFor, nameFor);
    if (!cell._getStack() && ghost && cell._craftIndex !== undefined &&
        ghost[cell._craftIndex]) {
      const icon = document.createElement('span');
      icon.className = 'pc-icon pc-ghost';
      const raw = iconFor ? iconFor(ghost[cell._craftIndex],
        { id: ghost[cell._craftIndex], count: 1 }) : ghost[cell._craftIndex];
      if (typeof raw === 'string' && raw.trimStart().startsWith('<')) icon.innerHTML = raw;
      else icon.textContent = raw ?? '';
      cell.appendChild(icon);
    }
    if (cell._label && !cell._getStack()) {
      const label = document.createElement('span');
      label.className = 'pc-label';
      label.textContent = cell._label;
      cell.appendChild(label);
    }
  }

  function update() {
    for (const cell of invCells.values()) paint(cell);
    craftCells.forEach(paint);
    paint(resultCell);
    if (cursor) {
      cursorEl.style.display = 'flex';
      fillSlot(cursorEl, cursor, iconFor, nameFor);
    } else {
      cursorEl.style.display = 'none';
      cursorEl.innerHTML = '';
    }
  }

  const onMove = (e) => {
    cursorEl.style.left = `${e.clientX - 22}px`;
    cursorEl.style.top = `${e.clientY - 22}px`;
  };
  overlay.addEventListener('mousedown', (e) => {
    if (e.target === overlay && cursor) {
      if (onDrop) onDrop(cursor);
      cursor = null;
      changed();
    }
  });
  const onKey = (e) => {
    if (e.code === 'KeyE') toggle();
    else if (e.code === 'Escape' && openState) close();
    else if (!openState || !hover) return;
    else if (/^Digit[1-9]$/.test(e.code) && hover.slots === inventory.slots) {
      const target = Number(e.code.slice(5)) - 1;
      const a = inventory.slots[hover.index], b = inventory.slots[target];
      const okArmor = (stack, idx) => !stack || idx < ARMOR_START ||
        idx >= OFFHAND_SLOT ||
        equipmentSlotFor(stack.id, armorSlotFor) === idx;
      if (okArmor(a, target) && okArmor(b, hover.index)) {
        swapSlots(inventory, hover.index, target);
        changed();
      }
    } else if (e.code === 'KeyF' && hover.slots === inventory.slots) {
      const a = inventory.slots[hover.index];
      const b = inventory.slots[OFFHAND_SLOT];
      if (!(hover.index >= ARMOR_START && hover.index < OFFHAND_SLOT && b &&
            equipmentSlotFor(b.id, armorSlotFor) !== hover.index)) {
        swapWithOffhand(inventory, hover.index);
        changed();
      }
    } else if (e.code === 'KeyQ') {
      const stack = hover.slots[hover.index];
      if (stack) {
        const n = e.ctrlKey || e.metaKey ? stack.count : 1;
        if (onDrop) onDrop(makeStack(stack.id, n, stack.tier));
        stack.count -= n;
        if (stack.count <= 0) hover.slots[hover.index] = null;
        changed();
      }
    }
  };

  function open() {
    openState = true;
    overlay.classList.add('pc-open');
    update();
  }
  function close() {
    // Return crafting grid contents to the inventory, drop overflow.
    for (let i = 0; i < grid.length; i++) {
      const s = grid[i];
      if (s) {
        const left = addItem(inventory, s.id, s.count, { defs, tier: s.tier });
        if (left > 0 && onDrop) onDrop(makeStack(s.id, left, s.tier));
        grid[i] = null;
      }
    }
    if (cursor) {
      const left = addItem(inventory, cursor.id, cursor.count, { defs, tier: cursor.tier });
      if (left > 0 && onDrop) onDrop(makeStack(cursor.id, left, cursor.tier));
      cursor = null;
    }
    openState = false;
    overlay.classList.remove('pc-open');
    changed();
  }
  function toggle() {
    if (openState) close();
    else open();
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('mousemove', onMove);
    if (keyboard) window.addEventListener('keydown', onKey);
  }
  build();

  return {
    el: overlay,
    open,
    close,
    toggle,
    update,
    isOpen: () => openState,
    get cursor() { return cursor; },
    setCraftSize(next) {
      const wanted = next === 3 ? 3 : 2;
      if (wanted !== size) {
        close();
        size = wanted;
        grid = new Array(9).fill(null);
        build();
      }
    },
    destroy() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('keydown', onKey);
      }
      overlay.remove();
      cursorEl.remove();
    },
  };
}

// ------------------------------------------------------------ HUD 0.5.0
// Minecraft style HUD, own hand drawn pixel shapes, no copied assets.
// Hearts left, hunger drumsticks right, armor above hearts, breath
// bubbles above hunger, green XP bar with level number, crosshair.
import { levelFromXp } from './pawcraft.js';
const HUD_CSS = `
.pc-hud{width:396px;max-width:96vw;font-family:ui-monospace,monospace;image-rendering:pixelated;user-select:none}
.pc-hud-row{display:flex;justify-content:space-between;align-items:flex-end;height:20px}
.pc-icons{display:flex;gap:0}
.pc-icons svg{width:19px;height:19px;display:block}
.pc-xpwrap{position:relative;height:10px;margin-top:2px}
.pc-xpbar{height:7px;background:#222;border:1px solid #000;box-sizing:border-box}
.pc-xpfill{height:100%;background:repeating-linear-gradient(90deg,#7ee83a 0 8px,#5fc92a 8px 16px)}
.pc-xplevel{position:absolute;left:50%;top:-11px;transform:translateX(-50%);color:#7ee83a;font-weight:700;font-size:15px;text-shadow:2px 2px 0 #234d0d}
.pc-frost{display:flex;align-items:center;gap:2px;color:#bfeaff;font-size:12px;text-shadow:1px 1px 0 #123}
.pc-frost svg{width:15px;height:15px}
.pc-frostbar{flex:1;height:6px;background:#123;border:1px solid #000}
.pc-frostfill{height:100%;background:repeating-linear-gradient(90deg,#bfeaff 0 8px,#7fd4ff 8px 16px)}
.pc-crosshair{position:relative;width:22px;height:22px;mix-blend-mode:difference}
.pc-crosshair:before,.pc-crosshair:after{content:"";position:absolute;background:#fff}
.pc-crosshair:before{left:10px;top:0;width:2px;height:22px}
.pc-crosshair:after{top:10px;left:0;height:2px;width:22px}`;
let hudCss = false;
function snowSvg() { // own hand drawn pixel snowflake, Deep Freeze HUD
  return `<svg viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true"><path d="M4 0h1v9H4zM0 4h9v1H0zM1 1h1v1H1zM7 1h1v1H7zM1 7h1v1H1zM7 7h1v1H7zM2 2h1v1H2zM6 2h1v1H6zM2 6h1v1H2zM6 6h1v1H6z" fill="#bfeaff"/></svg>`;
}
function heartSvg(fill, frozen = false) { // fill 0, 0.5 or 1
  const red = frozen ? '#7fd4ff' : '#e02020', dark = frozen ? '#123a4d' : '#3a0d0d';
  const left = fill > 0 ? red : dark, right = fill >= 1 ? red : dark;
  return `<svg viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true"><path d="M1 1h3v1h1V1h3v3H7v1H6v1H5v1H4V6H3V5H2V4H1z" fill="${dark}"/><path d="M1 1h3v6H3V6H2V5H1z" fill="${left}"/><path d="M5 1h3v4H7v1H6v1H5z" fill="${right}"/><rect x="2" y="2" width="1" height="1" fill="#ffb3b3"/></svg>`;
}
function drumSvg(fill) {
  const meat = '#b45a2d', dark = '#3a2415', bone = '#e8e0cc';
  const main = fill > 0 ? meat : dark, tip = fill >= 1 ? meat : dark;
  return `<svg viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true"><path d="M5 1h3v3H7v1H6v1H4V5H3V3h1V2h1z" fill="${main}"/><path d="M7 1h1v3H7z" fill="${tip}"/><path d="M3 5h1v1H3zM2 6h2v1H2zM1 7h2v1H1z" fill="${fill > 0 ? bone : dark}"/><rect x="6" y="2" width="1" height="1" fill="#e89a5a"/></svg>`;
}
function armorSvg(fill) {
  const steel = '#c8ccd2', dark = '#2c2f33';
  return `<svg viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true"><path d="M2 1h5v2h1v4H6V5H3v2H1V3h1z" fill="${fill > 0 ? steel : dark}"/><path d="M5 1h2v6H5z" fill="${fill >= 1 ? steel : dark}"/><rect x="3" y="2" width="1" height="3" fill="#fff"/></svg>`;
}
function bubbleSvg() {
  return `<svg viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true"><circle cx="4.5" cy="4.5" r="3.5" fill="#9fd8ff" stroke="#2a6aa8"/><rect x="3" y="3" width="1" height="1" fill="#fff"/></svg>`;
}
export function createCrosshairUI() {
  injectPawCraftCSS();
  if (!hudCss && typeof document !== 'undefined') { hudCss = true;
    const st = document.createElement('style'); st.textContent = HUD_CSS; document.head.appendChild(st); }
  const el = document.createElement('div'); el.className = 'pc-crosshair'; return { el };
}
export function createHudUI({ stats, armorPoints = 0 } = {}) {
  injectPawCraftCSS();
  if (!hudCss && typeof document !== 'undefined') { hudCss = true;
    const st = document.createElement('style'); st.textContent = HUD_CSS; document.head.appendChild(st); }
  const el = document.createElement('div'); el.className = 'pc-hud';
  function icons(value, max, fn, extra) {
    let html = '';
    for (let i = 0; i < max / 2; i++) html += fn(Math.max(0, Math.min(1, value / 2 - i)), extra);
    return html;
  }
  function update(nextStats, nextArmor) {
    const s = nextStats || stats, armor = nextArmor ?? armorPoints;
    const xp = levelFromXp(s.xp || 0);
    const bubbles = s.breathTicks != null && s.breathTicks < 300
      ? Math.ceil(s.breathTicks / 30) : 0;
    const freezeProgress = Math.max(0, Math.min(1, (s.freezeTicks || 0) / 140));
    const frozen = freezeProgress > 0 || !!s.effects?.freezing;
    const flakes = frozen ? Math.max(1, Math.ceil(freezeProgress * 10)) : 0;
    el.innerHTML =
      (frozen ? `<div class="pc-frost" title="Freezing">${snowSvg().repeat(flakes)}` +
        `<div class="pc-frostbar"><div class="pc-frostfill" style="width:${Math.round(freezeProgress * 100)}%"></div></div>` +
        `<span>Freezing${freezeProgress >= 1 ? ' - taking frost damage' : ''}</span></div>` : '') +
      `<div class="pc-hud-row"><div class="pc-icons">${armor ? icons(armor, 20, armorSvg) : ''}</div>` +
      `<div class="pc-icons">${bubbles ? bubbleSvg().repeat(bubbles) : ''}</div></div>` +
      `<div class="pc-hud-row"><div class="pc-icons" title="Health">${icons(s.health, 20, heartSvg, frozen && freezeProgress >= 1)}</div>` +
      `<div class="pc-icons" title="Hunger">${icons(s.hunger, 20, drumSvg)}</div></div>` +
      `<div class="pc-xpwrap"><div class="pc-xplevel">${xp.level || ''}</div>` +
      `<div class="pc-xpbar"><div class="pc-xpfill" style="width:${Math.round(xp.progress * 100)}%"></div></div></div>`;
  }
  update();
  return { el, update };
}

// Villager design and trading screen. Own hand drawn pixel shapes:
// big nose, unibrow, robe by profession over biome robe, arms crossed,
// level badge stone/iron/gold/emerald/diamond, head shake and nod.
import { villagerDesign, villagerAvailableOffers, villagerOfferPrice,
  VILLAGER_LEVELS, VILLAGER_LEVEL_XP } from './pawcraft.js';
const BADGE_COLORS = { stone: '#8a8a8a', iron: '#e8e8e8', gold: '#ffd83d',
  emerald: '#2ecc71', diamond: '#5fe8e0' };
export function villagerSvg(v, size = 96) {
  const d = villagerDesign(v);
  const skin = d.zombie ? '#5a7a4a' : '#c8966a';
  const badge = d.badge ? `<rect x="26" y="44" width="8" height="8" fill="${BADGE_COLORS[d.badge]}" stroke="#222"/>` : '';
  const hat = d.hat === 'straw' ? '<rect x="14" y="6" width="32" height="5" fill="#e8c85a"/><rect x="19" y="1" width="22" height="6" fill="#e8c85a"/>'
    : d.hat === 'glasses' ? '<rect x="19" y="18" width="8" height="6" fill="none" stroke="#222" stroke-width="2"/><rect x="34" y="18" width="8" height="6" fill="none" stroke="#222" stroke-width="2"/>'
    : d.hat === 'hood' ? '<path d="M16 22V8h28v14h-6V13H22v9z" fill="#4a2e6b"/>' : '';
  return `<svg class="pc-villager" viewBox="0 0 60 84" width="${size}" height="${Math.round(size * 1.4)}" shape-rendering="crispEdges" role="img" aria-label="villager ${v.profession}">
  <rect x="18" y="8" width="24" height="26" fill="${skin}"/>
  <rect x="20" y="16" width="20" height="4" fill="#3a2a1a"/>
  <rect x="23" y="21" width="4" height="5" fill="#fff"/><rect x="34" y="21" width="4" height="5" fill="#fff"/>
  <rect x="24" y="22" width="3" height="4" fill="#2e7a3a"/><rect x="35" y="22" width="3" height="4" fill="#2e7a3a"/>
  <rect x="27" y="21" width="7" height="12" fill="${skin}" stroke="#a87a4e"/>
  ${hat}
  <rect x="14" y="34" width="32" height="34" fill="${d.biomeRobe}"/>
  <rect x="18" y="34" width="24" height="34" fill="${d.robe}"/>
  <rect x="14" y="42" width="32" height="7" fill="${skin}"/>
  <rect x="14" y="42" width="32" height="3" fill="#a87a4e"/>
  ${badge}
  <rect x="20" y="68" width="8" height="14" fill="#4a3a2a"/><rect x="32" y="68" width="8" height="14" fill="#4a3a2a"/>
  </svg>`;
}
const TRADE_CSS = `
.pc-trade{display:flex;gap:12px;align-items:flex-start}
.pc-trade-list{display:flex;flex-direction:column;gap:4px;max-height:52vh;overflow:auto}
.pc-trade-row{display:flex;align-items:center;gap:8px;background:#8b8b8b;border:2px solid;border-color:#373737 #fff #fff #373737;padding:4px 8px;cursor:pointer;font:600 14px system-ui,sans-serif;color:#222;min-height:48px;text-align:left}
.pc-trade-row.pc-locked{opacity:.45;cursor:not-allowed}
.pc-trade-row .pc-arrow{font-size:18px}
.pc-villager{image-rendering:pixelated}
.pc-villager.pc-shake{animation:pc-shake .4s}
.pc-villager.pc-nod{animation:pc-nod .4s}
@keyframes pc-shake{25%{transform:translateX(-3px)}75%{transform:translateX(3px)}}
@keyframes pc-nod{50%{transform:translateY(3px)}}
.pc-xpbar-v{height:7px;background:#222;border:1px solid #000;width:180px}
.pc-xpfill-v{height:100%;background:#7ee83a}`;
let tradeCss = false;
export function createTradingUI({ villager, iconFor = (id) => id, nameFor = (id) => id,
  onTrade, playerId = 'player', heroLevel = 0 } = {}) {
  injectPawCraftCSS();
  if (!tradeCss && typeof document !== 'undefined') {
    tradeCss = true;
    const st = document.createElement('style'); st.textContent = TRADE_CSS;
    document.head.appendChild(st);
  }
  const el = document.createElement('div'); el.className = 'pc-panel pc-trade-panel';
  function update() {
    const v = villager;
    const levelName = VILLAGER_LEVELS[v.level - 1] || 'novice';
    const nextXp = VILLAGER_LEVEL_XP[v.level] || VILLAGER_LEVEL_XP[4];
    const prevXp = VILLAGER_LEVEL_XP[v.level - 1] || 0;
    const progress = v.level >= 5 ? 100 :
      Math.round((v.xp - prevXp) / Math.max(1, nextXp - prevXp) * 100);
    const offers = villagerAvailableOffers(v);
    const rows = offers.map((o) => {
      const idx = v.offers.indexOf(o);
      const locked = o.uses >= o.maxUses;
      const price = villagerOfferPrice(v, o, { playerId, heroLevel });
      const left = o.buy ? `${iconFor(o.buy)} x${o.buyCount}` : `${iconFor('emerald')} x${price}`;
      return `<button class="pc-trade-row${locked ? ' pc-locked' : ''}" data-idx="${idx}" ${locked ? 'disabled' : ''}>
        <span>${left}</span><span class="pc-arrow">-&gt;</span>
        <span>${iconFor(o.give)} x${o.giveCount || 1} ${nameFor(o.give)}</span>
        <span>${o.uses}/${o.maxUses}</span></button>`;
    }).join('');
    el.innerHTML = `<div class="pc-trade"><div>${villagerSvg(v, 120)}
      <div><strong>${v.name || v.profession}</strong> - ${levelName}</div>
      <div class="pc-xpbar-v"><div class="pc-xpfill-v" style="width:${progress}%"></div></div>
      </div><div class="pc-trade-list">${rows || '<p>No trades. Hmm.</p>'}</div></div>`;
    el.querySelectorAll('.pc-trade-row').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (onTrade) onTrade(Number(btn.dataset.idx));
        update();
      });
    });
  }
  update();
  return { el, update };
}
export function villagerHmmSound(kind = 'idle') {
  // Own synthesis, no samples. Browser only, silent elsewhere.
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    const ctx = villagerHmmSound.ctx || (villagerHmmSound.ctx = new Ctx());
    const base = { idle: 140, trade: 180, hurt: 220, deny: 110, celebrate: 200 }[kind] || 140;
    const osc = ctx.createOscillator(), gain = ctx.createGain(), filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth'; osc.frequency.value = base * (0.9 + Math.random() * 0.2);
    filter.type = 'lowpass'; filter.frequency.value = 600;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.25);
    return true;
  } catch { return false; }
}

// ------------------------------------------ container + furnace screens
// DAO #576 PawCraft 1.0 Stable step 2 (2026-12-26): shared chest and
// furnace screens so Bedwars and Skyblock stop hand-rolling their own.
// Mechanics come from pawcraft.js (createContainer / createFurnace /
// transferToContainer / transferToInventory / tickFurnace); this file
// only draws slots and routes clicks. Own hand coded DOM and CSS, no
// copied assets. Touch targets stay 44px (36px on narrow screens,
// matching the inventory), close button 48px, Esc closes, cursor stack
// returns to the inventory on close instead of vanishing.
import {
  transferToContainer, transferToInventory, smeltRecipeFor, fuelSeconds,
  SMELT_RECIPES, FUEL_SECONDS, maxStack,
} from './pawcraft.js';

const SCREEN_CSS = `
.pc-screen-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
.pc-screen-head h3{margin:0}
.pc-close{width:48px;height:48px;flex:0 0 auto;background:#8b8b8b;border:2px solid;border-color:#fff #555 #555 #fff;cursor:pointer;font:700 18px system-ui,sans-serif;color:#222}
.pc-furnace{display:flex;align-items:center;gap:12px;margin:6px 0 2px}
.pc-furnace-col{display:flex;flex-direction:column;gap:6px;align-items:center}
.pc-flame{width:26px;height:26px;position:relative;background:#555;border:2px solid #373737;box-sizing:border-box;overflow:hidden}
.pc-flame-fill{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(#ffd23f,#fb8500 60%,#d00000)}
.pc-cook{width:64px;height:16px;background:#555;border:2px solid #373737;box-sizing:border-box;overflow:hidden}
.pc-cook-fill{height:100%;background:repeating-linear-gradient(90deg,#e8e8e8 0 8px,#bdbdbd 8px 16px)}
.pc-screen-note{font-size:12px;color:#444;margin-top:6px}`;
let screenCss = false;
function injectScreenCSS() {
  injectPawCraftCSS();
  if (typeof document === 'undefined' || screenCss) return;
  screenCss = true;
  const style = document.createElement('style');
  style.textContent = SCREEN_CSS;
  document.head.appendChild(style);
}

// Rows of 9 for a container of the given size (chest 27 -> 3, double
// chest 54 -> 6). Pure, unit tested.
export function containerRows(size) {
  return Math.max(1, Math.ceil((Math.floor(size) || 0) / 9));
}

// Where a shift-clicked inventory stack goes in a furnace: smeltable
// stacks to input first, fuel to the fuel slot, anything else nowhere
// (null, the stack stays put). A slot only accepts an empty slot or
// the same id with room. Pure, unit tested.
export function furnaceShiftTarget(stack, furnace, recipes = SMELT_RECIPES,
  fuels = FUEL_SECONDS, defs) {
  if (!stack || !furnace) return null;
  const fits = (slot) => !slot ||
    (slot.id === stack.id && slot.count < maxStack(stack.id, defs));
  if (smeltRecipeFor(stack.id, recipes) && fits(furnace.input)) return 'input';
  if (fuelSeconds(stack.id, fuels) > 0 && fits(furnace.fuel)) return 'fuel';
  return null;
}

// Click one furnace slot with the cursor stack. Input and fuel behave
// like normal slots; output is take-only (placing or swapping into it
// is refused, taking whole or half and merging onto a held same stack
// works). Returns the new cursor stack. Pure, unit tested.
export function clickFurnaceSlot(furnace, key, button, cursor, defs) {
  if (key === 'output' && cursor && furnace.output &&
      cursor.id !== furnace.output.id) return cursor;
  if (key === 'output' && cursor && !furnace.output) return cursor;
  const fake = { slots: [furnace[key] || null] };
  const next = clickSlot(fake, 0, button, cursor, defs);
  furnace[key] = fake.slots[0];
  return next;
}

// Shift-click one inventory stack into a furnace slot chosen by
// furnaceShiftTarget. Returns how many items moved. Pure, unit tested.
export function shiftClickToFurnace(inventory, index, furnace,
  recipes = SMELT_RECIPES, fuels = FUEL_SECONDS, defs) {
  const stack = inventory.slots[index];
  if (!stack || index >= ARMOR_START) return 0;
  const key = furnaceShiftTarget(stack, furnace, recipes, fuels, defs);
  if (!key) return 0;
  const cap = maxStack(stack.id, defs);
  const slot = furnace[key];
  const room = slot ? cap - slot.count : cap;
  const move = Math.min(room, stack.count);
  if (move <= 0) return 0;
  if (slot) slot.count += move;
  else furnace[key] = makeStack(stack.id, move, stack.tier);
  stack.count -= move;
  if (stack.count <= 0) inventory.slots[index] = null;
  return move;
}

// Shared overlay shell: title, close button, top section built by the
// caller, then the player main inventory and hotbar. The caller wires
// slot clicks through the helpers handed back.
function createScreenShell({ inventory, iconFor, nameFor, title, note,
  onChange, onDrop, defs }) {
  injectScreenCSS();
  let cursor = null;
  let openState = false;
  const overlay = document.createElement('div');
  overlay.className = 'pc-overlay';
  const panel = document.createElement('div');
  panel.className = 'pc-panel';
  overlay.appendChild(panel);
  const cursorEl = document.createElement('div');
  cursorEl.className = 'pc-cursor';
  document.body.appendChild(cursorEl);

  const head = document.createElement('div');
  head.className = 'pc-screen-head';
  const h = document.createElement('h3');
  h.textContent = title;
  const closeBtn = document.createElement('button');
  closeBtn.className = 'pc-close';
  closeBtn.textContent = '✕';
  closeBtn.setAttribute('aria-label', `Close ${title}`);
  closeBtn.addEventListener('click', () => close());
  head.append(h, closeBtn);
  panel.appendChild(head);
  const top = document.createElement('div');
  panel.appendChild(top);

  const cells = [];
  function slotCell(getStack, onClick, label) {
    const cell = document.createElement('div');
    cell.className = 'pc-slot';
    cell._getStack = getStack;
    cell._label = label || null;
    cell.addEventListener('contextmenu', (e) => e.preventDefault());
    cell.addEventListener('mousedown', (e) => {
      e.preventDefault();
      onClick(e);
      changed();
    });
    cells.push(cell);
    return cell;
  }
  // Player section: main 27 then hotbar 9, shift-click routed by caller.
  function buildPlayer(onShiftClick) {
    const label = document.createElement('div');
    label.textContent = 'Inventory';
    label.style.cssText = 'font-weight:700;margin:8px 0 2px';
    panel.appendChild(label);
    const invCell = (index) => slotCell(
      () => inventory.slots[index],
      (e) => {
        if (e.shiftKey) onShiftClick(index);
        else cursor = clickSlot(inventory, index, e.button, cursor, defs);
      });
    for (let y = 0; y < 3; y++) {
      const row = document.createElement('div');
      row.className = 'pc-row';
      for (let x = 0; x < 9; x++) row.appendChild(invCell(MAIN_START + y * 9 + x));
      panel.appendChild(row);
    }
    const hot = document.createElement('div');
    hot.className = 'pc-row';
    hot.style.marginTop = '8px';
    for (let x = 0; x < HOTBAR_SIZE; x++) hot.appendChild(invCell(HOTBAR_START + x));
    panel.appendChild(hot);
    if (note) {
      const n = document.createElement('div');
      n.className = 'pc-screen-note';
      n.textContent = note;
      panel.appendChild(n);
    }
  }
  function paint(cell) {
    fillSlot(cell, cell._getStack(), iconFor, nameFor);
    if (cell._label && !cell._getStack()) {
      const label = document.createElement('span');
      label.className = 'pc-label';
      label.textContent = cell._label;
      cell.appendChild(label);
    }
  }
  function update() {
    cells.forEach(paint);
    if (cursor) {
      cursorEl.style.display = 'flex';
      fillSlot(cursorEl, cursor, iconFor, nameFor);
    } else {
      cursorEl.style.display = 'none';
      cursorEl.innerHTML = '';
    }
  }
  function changed() { update(); if (onChange) onChange(); }
  const onMove = (e) => {
    cursorEl.style.left = `${e.clientX - 22}px`;
    cursorEl.style.top = `${e.clientY - 22}px`;
  };
  const onKey = (e) => { if (e.code === 'Escape' && openState) close(); };
  overlay.addEventListener('mousedown', (e) => {
    if (e.target === overlay && cursor) {
      if (onDrop) onDrop(cursor);
      cursor = null;
      changed();
    }
  });
  function open() {
    openState = true;
    overlay.classList.add('pc-open');
    update();
  }
  function close() {
    if (cursor) {
      const left = addItem(inventory, cursor.id, cursor.count,
        { defs, tier: cursor.tier });
      if (left > 0 && onDrop) onDrop(makeStack(cursor.id, left, cursor.tier));
      cursor = null;
    }
    openState = false;
    overlay.classList.remove('pc-open');
    changed();
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('mousemove', onMove);
    window.addEventListener('keydown', onKey);
  }
  return {
    el: overlay, top, slotCell, buildPlayer, update, changed, open, close,
    isOpen: () => openState,
    get cursor() { return cursor; },
    setCursor(next) { cursor = next; },
    destroy() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('keydown', onKey);
      }
      overlay.remove();
      cursorEl.remove();
    },
  };
}

// Chest screen: container grid (27 or 54) over the player inventory.
// Click moves stacks with the cursor, right click halves or places
// one, shift click transfers whole stacks either way through the
// engine transfer functions. Returns { el, open, close, update,
// isOpen, destroy, get cursor() }.
export function createContainerUI({ container, inventory, iconFor, nameFor,
  title = 'Chest', note, onChange, onDrop, defs } = {}) {
  const shell = createScreenShell({
    inventory, iconFor, nameFor, title, onChange, onDrop, defs,
    note: note || 'Shift-click moves a whole stack. Esc closes.',
  });
  const rows = containerRows(container.slots.length);
  for (let y = 0; y < rows; y++) {
    const row = document.createElement('div');
    row.className = 'pc-row';
    for (let x = 0; x < 9; x++) {
      const index = y * 9 + x;
      if (index >= container.slots.length) break;
      row.appendChild(shell.slotCell(
        () => container.slots[index],
        (e) => {
          if (e.shiftKey) transferToInventory(container, index, inventory, defs);
          else {
            const fake = { slots: container.slots };
            shell.setCursor(clickSlot(fake, index, e.button, shell.cursor, defs));
          }
        }));
    }
    shell.top.appendChild(row);
  }
  shell.buildPlayer((index) =>
    transferToContainer(inventory, index, container, defs));
  shell.update();
  return shell;
}

// Furnace screen: input over fuel with a flame meter, cook arrow,
// take-only output, player inventory below. The game ticks the furnace
// with tickFurnace and calls update() so flame and arrow move.
// Shift-click routes smeltables to input and fuel to fuel.
// Returns { el, open, close, update, isOpen, destroy, get cursor() }.
export function createFurnaceUI({ furnace, inventory, iconFor, nameFor,
  title = 'Furnace', recipes = SMELT_RECIPES, fuels = FUEL_SECONDS,
  onChange, onDrop, defs } = {}) {
  const shell = createScreenShell({
    inventory, iconFor, nameFor, title, onChange, onDrop, defs,
    note: 'Shift-click sends smeltables to input and fuel to fuel. Esc closes.',
  });
  const wrap = document.createElement('div');
  wrap.className = 'pc-furnace';
  const left = document.createElement('div');
  left.className = 'pc-furnace-col';
  const flame = document.createElement('div');
  flame.className = 'pc-flame';
  const flameFill = document.createElement('div');
  flameFill.className = 'pc-flame-fill';
  flame.appendChild(flameFill);
  const furnaceCell = (key, label) => shell.slotCell(
    () => furnace[key],
    (e) => {
      if (e.shiftKey) {
        // Shift-click a furnace slot sends it back to the inventory.
        const s = furnace[key];
        if (s) {
          const left2 = addItem(inventory, s.id, s.count, { defs, tier: s.tier });
          furnace[key] = left2 > 0 ? makeStack(s.id, left2, s.tier) : null;
        }
      } else {
        shell.setCursor(clickFurnaceSlot(furnace, key, e.button, shell.cursor, defs));
      }
    }, label);
  left.append(furnaceCell('input', 'Input'), flame, furnaceCell('fuel', 'Fuel'));
  const cook = document.createElement('div');
  cook.className = 'pc-cook';
  const cookFill = document.createElement('div');
  cookFill.className = 'pc-cook-fill';
  cook.appendChild(cookFill);
  wrap.append(left, cook, furnaceCell('output', 'Output'));
  shell.top.appendChild(wrap);
  shell.buildPlayer((index) =>
    shiftClickToFurnace(inventory, index, furnace, recipes, fuels, defs));
  const baseUpdate = shell.update;
  shell.update = () => {
    baseUpdate();
    const burn = furnace.burnTotal > 0
      ? Math.max(0, Math.min(1, furnace.burnLeft / furnace.burnTotal)) : 0;
    flameFill.style.height = `${Math.round(burn * 100)}%`;
    const cookPct = furnace.cookTotal > 0
      ? Math.max(0, Math.min(1, furnace.cookProgress / furnace.cookTotal)) : 0;
    cookFill.style.width = `${Math.round(cookPct * 100)}%`;
  };
  shell.update();
  return shell;
}
