'use strict';
// A slim transport that takes over once the player has scrolled out of view, so playback,
// marking and "back to where I was" stay reachable while reviewing further down the page.
(()=>{
  const bar=$('mini-player'), player=document.querySelector('#listening .deck');
  $('mini-total').textContent=stamp(duration);
  $('mini-title').textContent=MATERIAL.title;
  $('mini-play').onclick=()=>$('play').click();
  $('mini-mark').onclick=()=>$('mark').click();
  $('mini-resume').onclick=()=>$('resume').click();
  // Where the system draws the player itself (a glass bar over the page), it is told what to show.
  const native=window.webkit?.messageHandlers?.player;
  let told='';
  function tell(){
    if(!native)return;
    const state={shown:!bar.hidden,playing:!audio.paused||!!clipLoop,clock:$('mini-clock').textContent,total:$('mini-total').textContent,title:MATERIAL.title,resume:!$('mini-resume').hidden};
    const text=JSON.stringify(state);
    if(text!==told){told=text;native.postMessage(state);}
  }
  function refresh(){
    $('mini-clock').textContent=stamp(audio.readyState?audio.currentTime:resumeAt);
    const label=audio.paused&&!clipLoop?'▶':'Ⅱ';if($('mini-play').textContent!==label)$('mini-play').textContent=label;  // see app.js paint (2.61)
    $('mini-resume').hidden=$('resume').hidden;
    tell();
  }
  // 'looping' is the page's own event: a stretch started or stopped repeating, which counts as playing through the breath between passes.
  for(const event of ['timeupdate','play','pause','seeked','loadedmetadata','looping'])audio.addEventListener(event,refresh);
  new MutationObserver(refresh).observe($('resume'),{attributes:true,attributeFilter:['hidden']});
  const place=()=>{
    const gone=!$('listening').hidden && player.getBoundingClientRect().bottom<52;  // the bar is 46px tall: take over as soon as it would cover the controls
    if(bar.hidden===gone){bar.hidden=!gone;if(gone){refresh();enter(bar.firstElementChild,10,320);}}
    tell();
  };
  window.addEventListener('scroll',place,{passive:true});
  window.addEventListener('resize',place);
  new MutationObserver(place).observe($('listening'),{attributes:true,attributeFilter:['hidden']});
  place();
})();
