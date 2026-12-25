// Antler & Paw mascot picker. Original chibi drawings in code, Live2D-style
// layered SVG with bobbing and blinking. No copied game models, no AI graphics.
// Inspired by gacha archetypes Jan asked for: Genshin, Uma, Arknights, Blue Archive.
(function () {
  var CHARS = [
    { id:'oguri', name:'Oguri', tag:'Uma style', hair:'#c9ccd6', hair2:'#9aa0b4', eye:'#5b7fb8', outfit:'#3b4a7a', accent:'#d94f70', style:'long', acc:'horse', lines:['Oguri ready. Run, rush, win.','Snack break after the final kill.','Bed first, glory second.'] },
    { id:'pai', name:'Pai', tag:'Genshin style', hair:'#f4f6ff', hair2:'#c9d4f2', eye:'#3a4a8a', outfit:'#ffffff', accent:'#ff9ecb', style:'bob', acc:'halo', lines:['Emergency food? Never. Mascot only.','Pai believes in you.','Treasure is that way. Probably.'] },
    { id:'lumina', name:'Lumina', tag:'Genshin style', hair:'#f6d98a', hair2:'#e0b45e', eye:'#c98a2d', outfit:'#f7f3e8', accent:'#7ec8e3', style:'bob', acc:'flower', lines:['Traveler mode: on.','One more island, then home.','Wind, guide us.'] },
    { id:'tao', name:'Tao', tag:'Genshin style', hair:'#6b4632', hair2:'#4c2f20', eye:'#d94f4f', outfit:'#2e2a33', accent:'#c0392b', style:'twin', acc:'hat', lines:['Boo. Did I scare you?','Special offer, just for you.','Poetry and pranks.'] },
    { id:'raidenka', name:'Raidenka', tag:'Genshin style', hair:'#8a6fd6', hair2:'#6348b8', eye:'#7a4fd0', outfit:'#4a3a7a', accent:'#e3c8ff', style:'braid', acc:'flower', lines:['Eternity can wait. Rush now.','Lightning does not hesitate.','Dessert first. Orders are orders.'] },
    { id:'gany', name:'Gany', tag:'Genshin style', hair:'#a8c8ec', hair2:'#7aa4d6', eye:'#d66a9e', outfit:'#f2f6ff', accent:'#3a4a8a', style:'long', acc:'horns', lines:['Paperwork done. Nap earned.','Quiet steps, steady aim.','Please do not touch the horns.'] },
    { id:'amiya', name:'Amiya', tag:'Arknights style', hair:'#7a5a44', hair2:'#5a4030', eye:'#3a7ac8', outfit:'#2a6ab8', accent:'#ffffff', style:'long', acc:'bunny', lines:['Doctor, the squad is ready.','We protect everyone.','Rhodes Island, move out.'] },
    { id:'arona', name:'Arona', tag:'Blue Archive style', hair:'#8ec8f2', hair2:'#5ea4dc', eye:'#2a6ab8', outfit:'#ffffff', accent:'#3a8ad6', style:'bob', acc:'halo', lines:['Sensei, good luck today.','Arona is cheering. Loudly.','Snack budget approved.'] },
    { id:'klee', name:'Klee', tag:'Genshin style', hair:'#f2e3b8', hair2:'#e0c88a', eye:'#d94f4f', outfit:'#d94f4f', accent:'#ffffff', style:'twin', acc:'cap', lines:['Boom boom bakudan.','Fish blasting time.','Klee did nothing. Promise.'] },
    { id:'none', name:'None', tag:'hide mascot', hair:'#ccc', hair2:'#aaa', eye:'#333', outfit:'#888', accent:'#fff', style:'bob', acc:'none', lines:[] }
  ];

  function acc(c) {
    if (c.acc === 'horse') return '<path d="M62 52 L54 16 L84 38 Z" fill="' + c.hair + '" stroke="#333" stroke-width="3"/><path d="M138 52 L146 16 L116 38 Z" fill="' + c.hair + '" stroke="#333" stroke-width="3"/><path d="M66 44 L62 28 L76 38 Z" fill="#ffb8cc"/><path d="M134 44 L138 28 L124 38 Z" fill="#ffb8cc"/><circle cx="100" cy="34" r="9" fill="' + c.accent + '" stroke="#333" stroke-width="3"/>';
    if (c.acc === 'halo') return '<ellipse cx="100" cy="18" rx="34" ry="9" fill="none" stroke="#ffd94f" stroke-width="6"/>';
    if (c.acc === 'bunny') return '<ellipse cx="70" cy="22" rx="11" ry="30" fill="' + c.hair + '" stroke="#333" stroke-width="3" transform="rotate(-12 70 22)"/><ellipse cx="130" cy="22" rx="11" ry="30" fill="' + c.hair + '" stroke="#333" stroke-width="3" transform="rotate(12 130 22)"/><ellipse cx="70" cy="24" rx="5" ry="20" fill="#ffb8cc" transform="rotate(-12 70 24)"/><ellipse cx="130" cy="24" rx="5" ry="20" fill="#ffb8cc" transform="rotate(12 130 24)"/>';
    if (c.acc === 'horns') return '<path d="M58 48 Q38 30 44 8 Q64 22 68 42 Z" fill="#e84f6a" stroke="#333" stroke-width="3"/><path d="M142 48 Q162 30 156 8 Q136 22 132 42 Z" fill="#e84f6a" stroke="#333" stroke-width="3"/>';
    if (c.acc === 'hat') return '<path d="M52 44 Q100 8 148 44 L156 56 Q100 38 44 56 Z" fill="#2e2a33" stroke="#111" stroke-width="3"/><circle cx="100" cy="34" r="8" fill="' + c.accent + '"/>';
    if (c.acc === 'cap') return '<path d="M50 52 Q54 14 100 14 Q146 14 150 52 Q100 36 50 52 Z" fill="' + c.outfit + '" stroke="#333" stroke-width="3"/><circle cx="100" cy="16" r="8" fill="#fff" stroke="#333" stroke-width="2"/>';
    if (c.acc === 'flower') return '<g fill="#fff" stroke="#d98ab8" stroke-width="2"><circle cx="146" cy="46" r="8"/><circle cx="158" cy="56" r="8"/><circle cx="146" cy="66" r="8"/><circle cx="134" cy="56" r="8"/></g><circle cx="146" cy="56" r="6" fill="#ffd94f"/>';
    return '';
  }
  function hairBack(c) {
    if (c.style === 'twin') return '<path d="M44 70 Q22 130 34 188 Q52 196 58 150 L58 80 Z" fill="' + c.hair + '"/><path d="M156 70 Q178 130 166 188 Q148 196 142 150 L142 80 Z" fill="' + c.hair + '"/>';
    if (c.style === 'braid') return '<path d="M150 80 Q176 130 158 196 L138 188 Q148 130 140 84 Z" fill="' + c.hair + '"/><circle cx="152" cy="196" r="9" fill="' + c.hair2 + '"/>';
    if (c.style === 'long') return '<path d="M42 66 Q34 150 48 198 L152 198 Q166 150 158 66 Q100 30 42 66 Z" fill="' + c.hair + '"/>';
    return '<path d="M42 66 Q38 122 54 146 L146 146 Q162 122 158 66 Q100 30 42 66 Z" fill="' + c.hair + '"/>';
  }
  function svg(c) {
    return '<svg viewBox="0 0 200 240" role="img" aria-label="' + c.name + ' mascot">' +
      hairBack(c) +
      '<path d="M72 196 L64 226 L88 226 L94 202 Z" fill="#f6cfae"/><path d="M128 196 L136 226 L112 226 L106 202 Z" fill="#f6cfae"/>' +
      '<ellipse cx="74" cy="230" rx="16" ry="7" fill="#333"/><ellipse cx="126" cy="230" rx="16" ry="7" fill="#333"/>' +
      '<path d="M66 148 Q100 136 134 148 L146 202 Q100 216 54 202 Z" fill="' + c.outfit + '" stroke="#333" stroke-width="3"/>' +
      '<path d="M84 144 L100 164 L116 144 L108 138 L100 148 L92 138 Z" fill="' + c.accent + '"/>' +
      '<path d="M66 154 Q42 172 48 192 Q60 196 70 178 Z" fill="' + c.outfit + '" stroke="#333" stroke-width="3"/>' +
      '<path d="M134 154 Q158 172 152 192 Q140 196 130 178 Z" fill="' + c.outfit + '" stroke="#333" stroke-width="3"/>' +
      '<circle cx="100" cy="94" r="58" fill="#ffe3c8"/>' +
      '<path d="M42 92 Q40 36 100 34 Q160 36 158 92 Q146 58 124 66 Q132 50 118 44 Q104 62 88 48 Q70 64 62 50 Q48 66 42 92 Z" fill="' + c.hair + '"/>' +
      acc(c) +
      '<g class="mascotEyes"><ellipse cx="78" cy="102" rx="9" ry="13" fill="' + c.eye + '"/><ellipse cx="122" cy="102" rx="9" ry="13" fill="' + c.eye + '"/><circle cx="81" cy="97" r="3.5" fill="#fff"/><circle cx="125" cy="97" r="3.5" fill="#fff"/></g>' +
      '<ellipse cx="62" cy="120" rx="10" ry="6" fill="#ffb8cc" opacity=".85"/><ellipse cx="138" cy="120" rx="10" ry="6" fill="#ffb8cc" opacity=".85"/>' +
      '<path d="M92 122 Q100 130 108 122" fill="none" stroke="#b85a6a" stroke-width="3.5" stroke-linecap="round"/>' +
      '</svg>';
  }

  var saved = null;
  try { saved = localStorage.getItem('antlerpaw-mascot'); } catch (e) {}
  var cur = CHARS.filter(function (c) { return c.id === saved; })[0] || CHARS[1];
  var line = 0;

  var st = document.createElement('style');
  st.textContent =
    '#mascotWrap{position:fixed;left:8px;bottom:8px;z-index:60;width:92px;text-align:center;font-family:system-ui,sans-serif}' +
    '#mascotWrap svg{width:92px;height:auto;filter:drop-shadow(0 6px 8px #0006);animation:mascotBob 2.6s ease-in-out infinite;cursor:pointer}' +
    '#mascotBubble{background:#fffdf5;border:2px solid #222;border-radius:12px;padding:5px 7px;font-size:11px;font-weight:800;color:#222;box-shadow:0 3px 0 #222}' +
    '#mascotSkin{margin-top:2px;border:2px solid #222;border-radius:999px;background:#ff9ecb;color:#222;font-weight:900;font-size:11px;padding:3px 10px;cursor:pointer;box-shadow:0 2px 0 #222}' +
    '.mascotEyes{transform-box:fill-box;transform-origin:center;animation:mascotBlink 4.2s infinite}' +
    '@keyframes mascotBob{0%,100%{transform:translateY(0) rotate(-1deg)}50%{transform:translateY(-7px) rotate(1deg)}}' +
    '@keyframes mascotBlink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}' +
    '#mascotPicker{position:fixed;left:8px;bottom:8px;z-index:61;background:#fffdf5;border:3px solid #222;border-radius:16px;padding:10px;box-shadow:0 6px 0 #222;font-family:system-ui,sans-serif;color:#222;max-width:min(92vw,380px)}' +
    '#mascotPicker h3{margin:0 0 8px;font-size:14px}' +
    '#mascotGrid{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}' +
    '.mascotCell{border:2px solid #222;border-radius:12px;background:#fff;cursor:pointer;padding:4px 2px;font-weight:800;font-size:11px;color:#222}' +
    '.mascotCell svg{width:52px;height:auto;display:block;margin:0 auto}' +
    '.mascotCell small{display:block;font-weight:600;color:#666;font-size:9px}' +
    '.mascotCell.on{background:#ffe3f0;outline:3px solid #ff9ecb}' +
    '@media(pointer:coarse){#mascotWrap{width:56px;left:6px;bottom:auto;top:228px}#mascotWrap svg{width:56px}#mascotBubble{display:none}#mascotPicker{bottom:auto;top:8px}}' +
    '@media(pointer:coarse) and (orientation:landscape){#mascotWrap{top:150px;width:48px}#mascotWrap svg{width:48px}}';
  document.head.appendChild(st);

  var wrap = document.createElement('div'); wrap.id = 'mascotWrap';
  document.body.appendChild(wrap);

  function render() {
    if (cur.id === 'none') {
      wrap.innerHTML = '<button id="mascotSkin" aria-label="Choose mascot">SKIN</button>';
    } else {
      wrap.innerHTML = '<div id="mascotBubble">' + cur.lines[line % cur.lines.length] + '</div>' + svg(cur) +
        '<button id="mascotSkin" aria-label="Choose mascot">SKIN</button>';
      wrap.querySelector('svg').addEventListener('click', function () {
        line++; wrap.querySelector('#mascotBubble').textContent = cur.lines[line % cur.lines.length];
        if (window.kawaiiSfx) window.kawaiiSfx('sparkle');
      });
    }
    wrap.querySelector('#mascotSkin').addEventListener('click', picker);
  }
  function picker() {
    var old = document.getElementById('mascotPicker'); if (old) { old.remove(); return; }
    var p = document.createElement('div'); p.id = 'mascotPicker';
    p.innerHTML = '<h3>Choose mascot</h3><div id="mascotGrid">' + CHARS.map(function (c) {
      return '<button class="mascotCell' + (c.id === cur.id ? ' on' : '') + '" data-id="' + c.id + '">' +
        (c.id === 'none' ? '<div style="height:62px;font-size:28px;line-height:62px">x</div>' : svg(c)) +
        c.name + '<small>' + c.tag + '</small></button>';
    }).join('') + '</div>';
    document.body.appendChild(p);
    p.querySelectorAll('.mascotCell').forEach(function (b) {
      b.addEventListener('click', function () {
        cur = CHARS.filter(function (c) { return c.id === b.dataset.id; })[0]; line = 0;
        try { localStorage.setItem('antlerpaw-mascot', cur.id); } catch (e) {}
        p.remove(); render();
        if (window.kawaiiSfx) window.kawaiiSfx('sparkle');
      });
    });
  }
  render();
  window.antlerpawMascots = CHARS.map(function (c) { return c.id; });
})();
