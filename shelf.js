'use strict';
// The catalogue pages: every listening material, every 泛听 video and every speaking scenario, as cards.
(()=>{
  const el=id=>document.getElementById(id);
  const materials=LISTENING_LIBRARY.ids.map(id=>LISTENING_LIBRARY.items[id]).filter(Boolean);
  const scenarios=SPEAKING_SCENARIOS.ids.map(id=>SPEAKING_SCENARIOS.items[id]).filter(Boolean);
  const wides=EXTENSIVE_LIBRARY.ids.map(id=>EXTENSIVE_LIBRARY.items[id]).filter(Boolean);
  const length=seconds=>{const m=Math.floor(seconds/60);return m>=60?Math.floor(m/60)+' 小时 '+(m%60)+' 分':m+' 分钟';};
  // Opening another item saves the current session, remembers the choice and reloads into it.
  function switchTo(kind,id,view){
    if(typeof save==='function')save();
    window.studyLog?.flush();
    let open={};
    try{open=JSON.parse(localStorage.getItem('studio:open'))||{};}catch{}
    open[kind]=id;open.material=open.material||MATERIAL.id;open.scenario=open.scenario||SCENARIO.id;
    localStorage.setItem('studio:open',JSON.stringify(open));
    sessionStorage.setItem('studio:view',view);
    location.reload();
  }
  function card(current,onOpen){
    const b=node('button',undefined,'shelf-card');
    b.type='button';b.onclick=onOpen;
    if(current)b.setAttribute('aria-current','true');
    return b;
  }
  function renderMaterials(){
    el('material-count').textContent=materials.length+' 份资料';
    el('material-grid').replaceChildren(...materials.map(m=>{
      const current=m.id===MATERIAL.id;
      const b=card(current,()=>current?showModule('listening'):switchTo('material',m.id,'listening'));
      const art=node('span',undefined,'shelf-art');
      if(m.cover){const img=node('img');img.src='library/'+m.id+'/'+m.cover;img.alt='';art.append(img);}
      else art.append(node('span',m.mediaType==='video'?'▶':'♪'));
      const text=node('span',undefined,'shelf-text');
      const tags=node('span',undefined,'shelf-tags');
      tags.append(node('span',m.kind||(m.mediaType==='video'?'视频':'音频')),node('span',length(m.duration)));
      if(current)tags.append(node('span','正在听','shelf-current'));
      const title=node('strong',m.title);title.lang='en';
      const by=node('span',[m.show,m.speaker].filter(Boolean).join(' · '),'shelf-by');by.lang='en';
      const saved=current?{position:resumeAt,marks:marks.length}:PRACTICE_SUMMARY[m.id];
      const bar=node('progress');bar.max=m.duration;bar.value=Math.min(m.duration,saved.position);
      const state=node('small',saved.position?'听到 '+stamp(saved.position)+(saved.marks?' · '+saved.marks+' 条标记':''):'尚未开始');
      text.append(tags,title,by,bar,state);
      b.append(art,text);
      return b;
    }));
  }
  // 泛听: a still from the video, the length and number of segments, and how many segments are done.
  function renderWides(){
    el('extensive-count').textContent=wides.length+' 份素材';
    el('extensive-grid').replaceChildren(...wides.map(w=>{
      const current=w.id===window.EXTENSIVE?.id;
      const b=card(current,()=>current?showModule('extensive'):switchTo('extensive',w.id,'extensive'));
      const art=node('span',undefined,'shelf-art');
      if(w.cover){const img=node('img');img.src='extensive/'+w.id+'/'+w.cover;img.alt='';art.append(img);}
      else art.append(node('span','▶'));
      const text=node('span',undefined,'shelf-text');
      const tags=node('span',undefined,'shelf-tags'), n=w.segments.length;
      tags.append(node('span',w.kind||'视频'),node('span',length(w.duration)),node('span',n+' 段'));
      if(current)tags.append(node('span','正在练','shelf-current'));
      const title=node('strong',w.title);title.lang='en';
      const by=node('span',[w.show,w.speaker].filter(Boolean).join(' · '),'shelf-by');
      const sum=(current?window.extensive?.summary?.():null)||EXTENSIVE_SUMMARY[w.id]||{done:0,current:0,touched:false};
      const bar=node('progress');bar.max=n;bar.value=sum.done;
      const state=node('small',sum.done?'完成 '+sum.done+' / '+n+' 段':sum.touched?'练到第 '+(sum.current+1)+' 段':'尚未开始');
      text.append(tags,title,by,bar,state);
      b.append(art,text);
      return b;
    }));
  }
  async function renderScenarios(){
    el('scenario-count').textContent=scenarios.length+' 个场景';
    let takes=[];
    try{takes=await window.webkit?.messageHandlers?.spoken?.postMessage({op:'list'})||[];}catch{}
    el('scenario-grid').replaceChildren(...scenarios.map(s=>{
      const current=s.id===SCENARIO.id;
      const b=card(current,()=>current?showModule('speaking'):switchTo('scenario',s.id,'speaking'));
      const text=node('span',undefined,'shelf-text');
      const tags=node('span',undefined,'shelf-tags');
      tags.append(node('span',s.kind||'场景'));
      if(current)tags.append(node('span','正在练','shelf-current'));
      const recorded=takes.filter(t=>(t.scenario||(s.legacy?s.id:''))===s.id && t.mode==='answer').length;
      text.append(tags,node('strong',s.title),node('span',s.summary||'','shelf-by'),
        node('small',[s.topics?s.topics+' 组题目':'',recorded?'已录 '+recorded+' 遍':'尚未录音'].filter(Boolean).join(' · ')));
      b.append(text);
      return b;
    }));
  }
  window.renderShelf=name=>{if(name==='listening-shelf')renderMaterials();else if(name==='extensive-shelf')renderWides();else renderScenarios();};
  el('to-materials').onclick=el('home-materials').onclick=()=>showModule('listening-shelf');
  el('to-scenarios').onclick=el('home-scenarios').onclick=()=>showModule('speaking-shelf');
  el('to-wides').onclick=()=>showModule('extensive-shelf');
  const view=sessionStorage.getItem('studio:view');
  sessionStorage.removeItem('studio:view');
  if(view)showModule(view);
})();
