'use strict';
// The daily study log and the progress band on the home page: what was heard, marked, practised
// and spoken on each day. A day follows the machine's local time zone.
(()=>{
  const ZONE=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC', KEY='studio:days';
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit'});
  const dayOf=date=>{const p={};for(const x of parts.formatToParts(date))p[x.type]=x.value;return p.year+'-'+p.month+'-'+p.day;};
  const shift=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
  const store=window.webkit?.messageHandlers?.practice;
  let days={};
  try{days=(store?window.savedDays:JSON.parse(localStorage.getItem(KEY)))?.days||{};}catch{}
  delete window.savedDays;

  let dirty=false;
  function add(field,amount){
    if(!(amount>0))return;
    const day=days[dayOf(new Date())]??={};
    day[field]=Math.round(((day[field]||0)+amount)*10)/10;dirty=true;
  }
  // The log is saved the way a material's practice is, under its own name.
  function flush(){
    if(!dirty)return;
    dirty=false;
    try{if(store)store.postMessage({lesson:KEY,days});else localStorage.setItem(KEY,JSON.stringify({days}));}catch{}
  }
  setInterval(flush,15000);
  addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});

  // Listening counts only while the material is really playing: clock time for the minutes, and the
  // words whose start the playhead passed. A replay counts again, since it was listened to again.
  const media=document.getElementById('audio'), starts=(window.LESSON_WORDS||[]).map(w=>w[0]);
  const begun=t=>{let lo=0,hi=starts.length;while(lo<hi){const mid=(lo+hi)>>1;if(starts[mid]<=t)lo=mid+1;else hi=mid;}return lo;};
  let at=null,tick=0;
  media?.addEventListener('timeupdate',()=>{
    if(media.paused||media.seeking){at=null;return;}
    const now=media.currentTime,clock=performance.now();
    if(at!==null&&now>at&&now-at<2){add('listen',Math.min(2,(clock-tick)/1000));add('words',begun(now)-begun(at));}
    at=now;tick=clock;
  });
  for(const name of ['pause','ended','seeking','emptied'])media?.addEventListener(name,()=>{at=null;if(name!=='seeking')flush();});

  // Effective study time, the one measure every module shares. A second counts when the material is
  // playing, when something is being recorded or played in the speaking module, or when a study
  // page is in front and was touched within the last minute. The home page and the two shelves do
  // not count, and neither does a page left alone.
  const GRACE=60000, NAMES={listening:'精听',extensive:'泛听',speaking:'口语'};
  let touched=0, beat=performance.now();
  for(const type of ['pointerdown','pointermove','keydown','wheel','input'])addEventListener(type,()=>{touched=performance.now();},{capture:true,passive:true});
  setInterval(()=>{
    const now=performance.now(), passed=(now-beat)/1000;
    beat=now;
    const page=[...document.querySelectorAll('main')].find(m=>!m.hidden)?.id||'';
    let module='';
    if(media&&!media.paused&&!media.ended)module='listening';
    else if(window.speakingActive?.())module='speaking';
    else if(window.extensiveActive?.())module='extensive';
    else if(!document.hidden&&touched&&now-touched<GRACE&&page!=='home'&&!page.endsWith('-shelf'))module=page;
    // A timer held back in the background still gets a few seconds, never a long gap.
    if(module){const credit=Math.min(passed,5);add('active',credit);add('active:'+module,credit);}
  },1000);

  // Recordings carry their own dates, so speaking is read from them; a day's figures never go down
  // when an old recording is deleted.
  async function readSpoken(){
    const bridge=window.webkit?.messageHandlers?.spoken;
    if(!bridge)return false;
    let takes;
    try{takes=await bridge.postMessage({op:'list'})||[];}catch{return false;}
    const sums={};
    for(const t of takes){
      if(t.state==='interrupted'||!t.date)continue;
      const s=sums[dayOf(new Date(t.date*1000))]??={takes:0,speak:0};
      s.takes++;s.speak+=Number(t.duration)||0;
    }
    let changed=false;
    for(const [day,s] of Object.entries(sums)){
      const d=days[day]??={}, speak=Math.round(s.speak*10)/10;
      if((d.takes||0)<s.takes){d.takes=s.takes;changed=true;}
      if((d.speak||0)<speak){d.speak=speak;changed=true;}
    }
    if(changed){dirty=true;flush();}
    return changed;
  }

  const studied=d=>!!d&&((d.active||0)>=60||(d.listen||0)>=60||d.takes>0||d.drills>0||d.marks>0);
  // Days from before effective time was logged only have the playing and recording time.
  const seconds=d=>Math.max(d?.active||0,(d?.listen||0)+(d?.speak||0));
  const length=s=>s>0&&s<60?[Math.round(s),'秒']:[Math.round(s/60),'分钟'];
  const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  function tile(label,value,unit,note){
    const box=make('div',undefined,'days-tile'), figure=make('strong',value.toLocaleString('en-US'));
    figure.append(make('span',unit));
    box.append(make('span',label,'days-label'),figure,make('small',note||''));
    return box;
  }
  const dateOf=day=>{const [y,m,n]=day.split('-').map(Number);return m+'月'+n+'日 周'+'日一二三四五六'[new Date(Date.UTC(y,m-1,n)).getUTCDay()];};
  function describe(day,d,today){
    const date=dateOf(day), said=[];
    if(seconds(d)>=1)said.push('学习 '+length(seconds(d)).join(' '));
    if(d?.words)said.push('听过 '+d.words.toLocaleString('en-US')+' 词');
    if(d?.marks)said.push('标记 '+d.marks+' 处');
    if(d?.drills)said.push('听写 '+d.drills+' 处');
    if(d?.takes)said.push('开口 '+d.takes+' 次');
    return (day===today?'今天 ':'')+date+' · '+(said.join(' · ')||'没有学习记录');
  }
  function draw(){
    const el=id=>document.getElementById(id), band=el('home-days');
    if(!band)return;
    const today=dayOf(new Date()), d=days[today]||{};
    let streak=0;
    for(let day=studied(d)?today:shift(today,-1);studied(days[day]);day=shift(day,-1))streak++;
    const total=Object.values(days).filter(studied).length;
    const [spent,spentUnit]=length(seconds(d));
    const split=Object.keys(d).filter(k=>k.startsWith('active:')&&d[k]>=30).map(k=>(NAMES[k.slice(7)]||k.slice(7))+' '+Math.round(d[k]/60)).join(' · ');
    // Two figures carry the day; the rest is one quiet line that only names what happened.
    el('days-date').textContent=dateOf(today)+(total?' · 累计学习 '+total+' 天':'');
    el('days-today').replaceChildren(
      tile('连续学习',streak,'天',studied(d)?'今天学过了':streak?'今天还没学':'从今天开始'),
      tile('今天学习',spent,spentUnit,split?split+' 分钟':''));
    const done=[];
    if(d.words)done.push('听过 '+d.words.toLocaleString('en-US')+' 词');
    if(d.marks)done.push('新标记 '+d.marks+' 处');
    if(d.drills)done.push('听写 '+d.drills+' 处'+(d.asked?'，听对 '+Math.round(100*(d.right||0)/d.asked)+'%':''));
    if(d.takes)done.push('开口 '+d.takes+' 次');
    el('days-detail').textContent=done.join(' · ');el('days-detail').hidden=!done.length;
    // The willow carries a leaf for every day studied, oldest first; today's is the last one.
    const grown=Object.keys(days).filter(day=>studied(days[day])).sort(), count=grown.length;
    const caption=el('days-caption');
    let hint;
    if(studied(d)){
      const grade=gradeOf(d), more=Math.ceil((STEPS[grade]-seconds(d))/60);
      hint=grade<4?'今天是一片'+LEAVES[grade]+'，再学 '+more+' 分钟长成'+LEAVES[grade+1]:'今天是一片金叶';
    }else hint=count?'今天还没有叶子':'学过的每一天长一片叶子';
    const twig=Math.floor(count/7)+1, left=7*twig-count;
    const next=count>=tree.total?'柳树已经长成':count<5?'再学 '+(5-count)+' 天，叶子连成第一条柳枝':count===49?'再学 1 天，开始长树干':'再学 '+left+' 天，长满第 '+twig+' 条柳枝';
    const rest=next;
    el('days-leaf').textContent=hint;
    caption.textContent=rest;
    let seen=NaN;
    try{seen=Number(localStorage.getItem('studio:tree-seen')??NaN);}catch{}
    tree.show(grown.map(day=>gradeOf(days[day])),{from:Number.isFinite(seen)?seen:0,today:studied(d),onHover:i=>{
      const shown=grown.slice(-tree.total), day=shown[i];
      caption.textContent=i===null||!day?rest:describe(day,days[day],today)+' · '+LEAVES[gradeOf(days[day])];
    }});
    try{localStorage.setItem('studio:tree-seen',String(Math.min(count,tree.total)));}catch{}
    el('days-replay').hidden=count<2;
    el('days-tree').setAttribute('aria-label','柳树：累计学习 '+count+' 天，一天一片叶子。'+rest);
  }
  // A day's leaf is graded by its effective study time: under 15 minutes small, to 40 plain, to 75
  // large, beyond that gold. The helper's own first figures, to be reset from real days later.
  const STEPS=[0,900,2400,4500,Infinity], LEAVES=['','小叶','叶','大叶','金叶'];
  const gradeOf=d=>{const s=seconds(d);return s>=STEPS[3]?4:s>=STEPS[2]?3:s>=STEPS[1]?2:1;};
  const tree=window.willowTree(document.getElementById('days-tree'));
  document.getElementById('days-replay').onclick=()=>tree.replay();
  function render(){
    draw();
    readSpoken().then(changed=>{if(changed)draw();});
  }
  window.studyLog={add,flush,render};
})();
