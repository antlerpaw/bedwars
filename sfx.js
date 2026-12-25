// Kawaii anime SFX pack, synthesized from scratch (no samples, no AI).
// Regenerate with: python3 tools/make-sfx.py .
(function(){
  var names=['click','pop','eat','coin','sparkle','jump','hit','hurt','win','lose','bed','power'];
  var cache={},last={};
  function enabled(){return localStorage.getItem('antlerpaw-sound')!=='off'}
  window.kawaiiSfx=function(name){
    if(!enabled()||names.indexOf(name)<0)return false;
    var now=Date.now(); if(last[name]&&now-last[name]<60)return true; last[name]=now;
    try{
      var a=cache[name]||(cache[name]=new Audio('sounds/'+name+'.wav'));
      a.currentTime=0; a.volume=.8; var p=a.play(); if(p)p.catch(function(){});
      return true;
    }catch(e){return false}
  };
  window.kawaiiSoundToggle=function(){
    var on=!enabled(); localStorage.setItem('antlerpaw-sound',on?'on':'off');
    if(on)window.kawaiiSfx('sparkle'); return on;
  };
  document.addEventListener('click',function(e){
    if(e.target.closest&&e.target.closest('button'))window.kawaiiSfx('click');
  },true);
  document.addEventListener('keydown',function(e){
    if(e.code==='Space'&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName))window.kawaiiSfx('jump');
  });
})();
