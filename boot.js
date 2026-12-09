'use strict';
// Start-up: read the two catalogues, open the material and scenario used last, then load the
// engines. Engines read one material and one scenario as globals, so switching reloads the page.
window.LISTENING_LIBRARY={ids:[],items:{},register(item){this.items[item.id]=item;}};
window.SPEAKING_SCENARIOS={ids:[],items:{},register(item){this.items[item.id]=item;}};
window.EXTENSIVE_LIBRARY={ids:[],items:{},register(item){this.items[item.id]=item;}};
(async()=>{
  const el=id=>document.getElementById(id);
  const load=src=>new Promise((done,fail)=>{
    const s=document.createElement('script');s.src=src;s.onload=done;
    s.onerror=()=>fail(new Error('无法加载 '+src));document.body.append(s);
  });
  const clock=n=>{n=Math.floor(n);return [Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':');};
  try{
    await load('library/index.js');await load('scenarios/index.js');await load('extensive/index.js');
    for(const id of EXTENSIVE_LIBRARY.ids)await load('extensive/'+id+'/material.js');
    for(const id of LISTENING_LIBRARY.ids)await load('library/'+id+'/material.js');
    for(const id of SPEAKING_SCENARIOS.ids)await load('scenarios/'+id+'/scenario.js');
    const materials=LISTENING_LIBRARY.ids.map(id=>LISTENING_LIBRARY.items[id]).filter(Boolean);
    const scenarios=SPEAKING_SCENARIOS.ids.map(id=>SPEAKING_SCENARIOS.items[id]).filter(Boolean);
    for(const m of materials)m.storeKey=m.storeKey||'listening:'+m.id;
    for(const s of scenarios)s.stateKey=s.stateKey||'speaking:'+s.id;
    let open={};
    try{open=JSON.parse(localStorage.getItem('studio:open'))||{};}catch{}
    const material=window.MATERIAL=materials.find(m=>m.id===open.material)||materials[0];
    const scenario=window.SCENARIO=scenarios.find(s=>s.id===open.scenario)||scenarios[0];
    if(!material||!scenario)throw new Error('还没有内容包：至少要有一份精听资料和一个口语场景，做法见 docs/content-packs.md。');
    // 泛听 opens the material used last, or the newest; it may have none yet.
    const wides=EXTENSIVE_LIBRARY.ids.map(id=>EXTENSIVE_LIBRARY.items[id]).filter(Boolean);
    for(const w of wides)w.storeKey=w.storeKey||'extensive:'+w.id;
    const wide=window.EXTENSIVE=wides.find(w=>w.id===open.extensive)||wides[0]||null;

    // Saved practice for every material: the open one feeds the player, the rest the shelf.
    const store=window.webkit?.messageHandlers?.store;
    let saved={};
    if(store)saved=await store.postMessage({op:'load',lessons:[...materials.map(m=>m.storeKey),...wides.map(w=>w.storeKey),'studio:days']})||{};
    else for(const m of [...materials,...wides]){try{saved[m.storeKey]=JSON.parse(localStorage.getItem(m.storeKey));}catch{}}
    window.savedPractice=saved[material.storeKey]||undefined;
    window.savedDays=saved['studio:days'];
    if(wide)window.savedExtensive=saved[wide.storeKey];
    // 泛听 progress of every material, for its shelf: segments finished, and where it was left.
    window.EXTENSIVE_SUMMARY={};
    for(const w of wides){
      const data=saved[w.storeKey], segs=data?.segs&&typeof data.segs==='object'?Object.values(data.segs):[];
      EXTENSIVE_SUMMARY[w.id]={done:segs.filter(r=>r?.step==='done'||r?.rounds).length,current:Number(data?.current)||0,touched:segs.length>0};
    }
    window.PRACTICE_SUMMARY={};
    for(const m of materials){
      const data=saved[m.storeKey];
      PRACTICE_SUMMARY[m.id]={position:Number(data?.position)||0,marks:Array.isArray(data?.marks)?data.marks.length:0};
    }

    // Static page text that depends on the open material and scenario.
    const base='library/'+material.id+'/', byline=[material.show,material.speaker].filter(Boolean);
    document.documentElement.dataset.media=material.mediaType||'audio';
    for(const id of ['home-cover','material-cover']){el(id).src=material.cover?base+material.cover:'';el(id).hidden=!material.cover;}
    el('home-byline').textContent=['精听',...byline].join(' · ');
    el('material-byline').replaceChildren(...byline.flatMap((t,i)=>i?[Object.assign(document.createElement('span'),{textContent:' / '}),t]:[t]));
    el('home-title').textContent=el('material-title').textContent=material.title;
    const minutes=Math.floor(material.duration/60), rest=Math.floor(material.duration%60);
    el('material-length').textContent=(material.kind||'资料')+' · '+(minutes?minutes+' 分':'')+(rest||!minutes?' '+rest+' 秒':'');
    el('material-total').textContent=clock(material.duration);
    el('home-progress').max=el('seek').max=String(material.duration);
    const links=el('material-links');
    links.prepend(Object.assign(document.createElement('span'),{textContent:material.transcript||'自动听写'}),
      ...(material.links||[]).map(([label,href])=>Object.assign(document.createElement('a'),{textContent:label+' ↗',href,target:'_blank',rel:'noreferrer'})));
    if(material.mediaType==='video'){
      const video=document.createElement('video');
      video.id='audio';video.preload='auto';video.playsInline=true;
      el('audio').remove();el('video-stage').append(video);el('video-stage').hidden=false;
    }
    el('scenario-name').textContent=scenario.title;
    el('rail-title').textContent=scenario.railTitle||'题库';
    el('home-scenario').textContent='口语 · '+scenario.title;

    for(const file of ['questions.js','directory.js','guides.js',...(scenario.extras||[])])await load('scenarios/'+scenario.id+'/'+file);
    await load('speaking/search.js');
    await load(base+'words.js');await load(base+'lexicon.js');
    if(wide)await load('extensive/'+wide.id+'/words.js');
    for(const file of ['willow.js','progress.js','listening-auto.js','listening-lexicon.js','app.js','listening-mini.js','extensive.js','speaking/ui.js','shelf.js'])await load(file);
  }catch(error){
    const note=document.createElement('p');
    note.className='boot-error';note.textContent='工作台没能启动：'+(error.message||error);
    document.body.prepend(note);
  }
})();
