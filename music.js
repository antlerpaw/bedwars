// Original Bedwars music loops, synthesized from scratch. Regenerate: python3 tools/make-music.py
(function(){
 var menu=new Audio('sounds/menu.ogg'), battle=new Audio('sounds/battle.ogg');
 menu.loop=battle.loop=true; menu.volume=.32; battle.volume=.26;
 var btn=document.createElement('button'); btn.id='musicToggle'; btn.title='Music on/off';
 btn.style.cssText='position:fixed;left:12px;top:176px;z-index:11;width:46px;height:46px;border-radius:50%;border:3px solid #222;background:#ffd166;font-size:20px;cursor:pointer;box-shadow:0 3px 0 #222';
 document.body.appendChild(btn);
 function enabled(){return localStorage.getItem('antlerpaw-music')!=='off'}
 function current(){var m=document.getElementById('menu');return (!m||m.style.display==='none'||m.offsetParent===null)?battle:menu}
 function paint(){btn.textContent=enabled()?'🎵':'🔇'}
 function play(){ if(!enabled())return; var c=current(),o=c===menu?battle:menu; o.pause(); var p=c.play(); if(p)p.catch(function(){}) }
 btn.addEventListener('click',function(e){e.stopPropagation();localStorage.setItem('antlerpaw-music',enabled()?'off':'on');paint();if(enabled())play();else{menu.pause();battle.pause()}});
 document.addEventListener('pointerdown',play);
 setInterval(function(){if(enabled()&&!menu.paused&&current()===battle)play();if(enabled()&&!battle.paused&&current()===menu)play()},1000);
 paint();
})();
