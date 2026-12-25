// Oguri Live2D-style layered mascot (own hand-drawn-by-code asset, no AI graphics).
(function(){
 var lines=['Oguri ready. Build, rush, win.','Bed first, glory second.','Snack break after the final kill.','Run like the wind.'];
 var wrap=document.createElement('div'); wrap.id='oguriMascot';
 wrap.innerHTML='<div id="oguriBubble">Oguri ready.</div><img src="assets/oguri.png" alt="Oguri mascot"><button aria-label="Hide Oguri">x</button>';
 var st=document.createElement('style'); st.textContent='#oguriMascot{position:fixed;left:8px;bottom:8px;z-index:9;width:92px;pointer-events:auto;text-align:center;font-family:system-ui}#oguriMascot img{width:92px;filter:drop-shadow(0 6px 8px #0006);animation:oguriBob 2.6s ease-in-out infinite;cursor:pointer}#oguriBubble{background:#fffdf5;border:2px solid #222;border-radius:12px;padding:5px 7px;font-size:11px;font-weight:800;color:#222;box-shadow:0 3px 0 #222}#oguriMascot button{position:absolute;right:-4px;top:22px;width:22px;height:22px;border-radius:50%;border:2px solid #222;background:#ff9ecb;font-weight:900;cursor:pointer}@keyframes oguriBob{0%,100%{transform:translateY(0) rotate(-1deg)}50%{transform:translateY(-7px) rotate(1deg)}}@media(pointer:coarse){#oguriMascot{width:52px;left:6px;bottom:auto;top:228px}#oguriMascot img{width:52px}#oguriBubble{display:none}}@media(pointer:coarse) and (orientation:landscape){#oguriMascot{top:150px;width:44px}#oguriMascot img{width:44px}}';
 document.head.appendChild(st); document.body.appendChild(wrap);
 var i=0; wrap.querySelector('img').addEventListener('click',function(){i=(i+1)%lines.length;wrap.querySelector('#oguriBubble').textContent=lines[i];if(window.kawaiiSfx)window.kawaiiSfx('sparkle')});
 wrap.querySelector('button').addEventListener('click',function(){wrap.remove()});
})();
