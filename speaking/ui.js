'use strict';
(() => {
  const el = id => document.getElementById(id);
  const bridge = window.webkit?.messageHandlers?.spoken;
  const request = (op, fields={}) => bridge.postMessage({op,...fields});
  const roundNames = ['主问题','追问一','追问二'];
  const storage = SCENARIO.stateKey;
  const mine = take => (take.scenario||(SCENARIO.legacy?SCENARIO.id:''))===SCENARIO.id;
  let state={};
  try { state=JSON.parse(localStorage.getItem(storage))||{}; } catch {}
  let topic=speakingTopics.find(t=>t.id===state.topic)||speakingTopics[0];
  let route=Array.isArray(state.route)?state.route.slice(0,2).filter(x=>x?.question && x?.parent):[];
  let round=[1,2].includes(state.round)?Math.min(state.round,route.length):0;
  const hintLabels={full:'完整要点',script:'口语稿',keywords:'关键词',points:'关键要点',none:'只看问题'};
  const hints=state.hints && typeof state.hints==='object' ? state.hints : {};
  const hintKey=()=>round ? topic.id+'/'+parent() : topic.id;
  const hintMode=()=>['keywords','points','none'].includes(hints[hintKey()]) ? hints[hintKey()] : 'script';
  let reviewData=null, archived=false;
  // A connected conversation walks through topics in the interviewer's order; a turn may carry its own wording.
  const threads=typeof speakingThreads==='object'?speakingThreads:[];
  const persona=typeof speakingPersona==='object'?speakingPersona:null;
  const moves=typeof speakingMoves==='object'?speakingMoves:{};
  let thread=threads.some(x=>x.id===state.thread?.id)?{id:state.thread.id,index:Number(state.thread.index)||0}:null;
  const threadData=()=>thread&&threads.find(x=>x.id===thread.id);
  const turn=()=>{const t=threadData()?.turns[thread.index];return t&&t.topic===topic.id?t:null;};
  if(thread&&!turn())thread=null;
  const prompt=()=>round?route[round-1].question:(turn()?.ask||topic.main);
  const parent=()=>round?route[round-1].parent:'';
  let takes=[], current=null, selected=null, url=null, timer=null, lastSecond=-1;
  let startTime=0, offset=0, counting=false, busy=false, readyAudio=false, playUntil=null, generation=0;
  const player=el('sp-player');
  const status=text=>{el('sp-msg').textContent=text;};
  const seconds=n=>stamp(Math.max(0,Number(n)||0));
  const btn=(text,fn,cls)=>{const b=node('button',text,cls);b.onclick=fn;return b;};
  function remember(){
    try{localStorage.setItem(storage,JSON.stringify({topic:topic.id,round,route,hints,thread}));}catch{}
  }
  function lock(value){
    busy=value;
    const blocked=value||!!current;
    for(const id of ['sp-topic','sp-search','sp-history','sp-analyze','sp-remove','tab-listen','tab-wide','tab-home','tab-speak','to-scenarios']){
      el(id).disabled=blocked;
    }
    for(const b of el('sp-hints').querySelectorAll('button'))b.disabled=blocked;
    el('sp-record').disabled=value||!bridge||archived||current?.mode==='word';
    el('sp-next').hidden=!selected||archived||round>=2;
    el('sp-next').disabled=blocked;
    for(const b of el('sp-rounds').children)b.disabled=blocked||Number(b.dataset.round)>round;
    for(const b of document.querySelectorAll('#topic-list button,#thread-list button,#sp-match-list button,#archive-list button,#sp-thread-pips button'))b.disabled=blocked;
    if(turn()){const last=threadData().turns.length-1;el('sp-thread-prev').disabled=blocked||thread.index===0;el('sp-thread-next').disabled=blocked||thread.index===last;}
  }
  async function guarded(fn) {
    if(busy)return;
    lock(true);
    try{await fn();}catch(err){status(err.message||String(err));}
    finally{lock(false);}
  }
  function showModule(name){
    if(current||busy)return;
    const arriving=el(name).hidden;
    for(const id of ['home','speaking','listening','extensive','speaking-shelf','listening-shelf','extensive-shelf'])el(id).hidden=id!==name;
    // The page fades in whole; it is not moved, because the floating player is fixed inside it.
    if(arriving)enter(el(name),0,260);
    el('tab-home').setAttribute('aria-pressed',String(name==='home'));
    el('tab-listen').setAttribute('aria-pressed',String(name.startsWith('listening')));
    el('tab-wide').setAttribute('aria-pressed',String(name.startsWith('extensive')));
    el('tab-speak').setAttribute('aria-pressed',String(name.startsWith('speaking')));
    // With no 泛听 material, window.extensive is only the page element (named access), so check for the methods.
    if(name!=='extensive')window.extensive?.pause?.();
    else window.extensive?.show?.();
    if(name.endsWith('-shelf'))window.renderShelf?.(name);
    if(name!=='listening'){audio.pause();window.speechSynthesis?.cancel();}
    setListeningMediaSession(name==='listening');
    if(name!=='speaking'){player.pause();window.speechSynthesis?.cancel();}
    if(name==='listening'&&!readyAudio){readyAudio=true;loadAudio();}
    if(name==='home'){
      const savedPosition=clamp(resumeAt,0,duration);
      el('home-topic').textContent=topic.name;
      el('home-prompt').textContent=prompt();
      el('home-speaking-info').textContent=roundNames[round]+' · '+speakingTopics.length+' 组题目';
      el('home-listening-info').textContent=(savedPosition?'上次听到 '+seconds(savedPosition):'尚未开始')+' / '+seconds(duration);
      el('home-progress').value=savedPosition;
      el('home-listen').textContent=savedPosition?'继续播放':'开始精听';
      const recent=el('home-marks');recent.replaceChildren();
      for(const m of recentPlaces(3)){
        const button=btn('',()=>{
          showModule('listening');resetList();openMark(m);
        },'recent-row');
        button.append(node('time',seconds(words[m.a][0])),blindListening?node('span','标记词已遮挡','preview'):practised(m)?placePreview(placeMarks(m),6):node('span','还没练'+(placeMarks(m).length>1?' · '+placeMarks(m).length+' 处标记':''),'preview unseen'),node('span',practised(m)?'复习 →':'去练 →','recent-action'));
        recent.append(button);
      }
      if(!marks.length)recent.append(node('p','精听时按空格，你标记的表达会出现在这里。','home-empty'));
      window.studyLog?.render();

    }
    if(name==='speaking'){showPrompt();guarded(()=>history(selected?.id||route[round]?.parent));}
    window.scrollTo(0,0);
  }
  el('tab-home').onclick=()=>showModule('home');
  el('tab-listen').onclick=()=>showModule('listening');
  el('tab-wide').onclick=()=>showModule('extensive');
  el('tab-speak').onclick=el('home-speak').onclick=()=>showModule('speaking');
  el('home-listen').onclick=()=>{
    showModule('listening');showStudyView('chapters');
    if(reviewEnd!==null){leaveReview();audio.currentTime=resumeAt;}
    if(audio.currentTime>=duration-.15){resumeAt=0;audio.currentTime=0;}
    startPlaying();
  };
  function openVocabulary(){
    showModule('listening');
    showStudyView('vocabulary');
    if(blindListening){el('blind-toggle').focus();return;}
    el('lexicon').scrollIntoView({block:'start'});
    el('lex-search').focus({preventScroll:true});
  }
  el('home-vocab').onclick=openVocabulary;
  function clearPlayer(){
    generation++;player.pause();playUntil=null;
    player.removeAttribute('src');player.load();
    if(url)URL.revokeObjectURL(url);url=null;
    drillAudio.pause();for(const clip of drillClips.values())URL.revokeObjectURL(clip);drillClips.clear();
  }
  function spokenLine(text){
    const line=node('p');line.lang='en';
    for(const token of text.split(/(\*[^*]+\*|\[[^\]]+\]|[↗↘/])/)){
      if(token.startsWith('*')){const strong=node('strong');strong.append(...withReadings(token.slice(1,-1)));line.append(strong);}
      else if(token.startsWith('['))line.append(node('em',token,'personal-detail'));
      else if(['↗','↘','/'].includes(token))line.append(node('span',token,'delivery-mark'));
      else line.append(...withReadings(token));
    }
    return line;
  }
  function followupBeats(question){
    if(/why|reason|led you/i.test(question))return [
      ['Reason','The main *reason* was [your reason]. / What mattered in that situation was [the detail that shaped your choice]. ↘','给出理由。'],
      ['Evidence','For example, / [one detail from the case]. / That’s why I chose *that approach*. ↘','拿一个细节作证。']
    ];
    if(/know|verif|result|confirm|outcome/i.test(question))return [
      ['Check','I checked [your source or comparison]. / The thing I was looking for was [your criterion]. ↘','说明怎么判断。'],
      ['Finding','What I could *confirm* was [what the evidence showed]. ↘','讲证据能说明什么。']
    ];
    return [
      ['Direct answer','In that case, / [answer the specific question in your own words]. ↘','先正面回答。'],
      ['One detail','To give you a concrete *example*, / [a detail from the experience you just mentioned]. ↘','补一个真实细节。']
    ];
  }
  function renderGuide(){
    const mode=hintMode();
    el('speaking').dataset.hint=mode;
    el('sp-guidance').hidden=el('sp-hints').hidden=archived;
    for(const button of el('sp-hints').querySelectorAll('button')){
      button.setAttribute('aria-pressed',String(button.dataset.hint===mode));
    }
    const list=el('sp-guide');
    list.replaceChildren();
    list.hidden=mode==='none';
    const scripted=mode==='script';
    const alternative=!round && !archived && alternateQuestions[topic.id];
    el('sp-alternate').hidden=!scripted || !alternative;
    // Several wordings of one question are written with " / " between them; each gets its own line.
    el('sp-alternate-text').replaceChildren(...(alternative||'').split(' / ').filter(Boolean).map(q=>node('span',q)));
    el('sp-notation').hidden=!scripted;
    el('sp-guide-title').textContent={script:round?'追问起句':'跟读口语稿',keywords:'英文关键词',points:'回答思路',none:'提示已收起'}[mode];
    if(archived || list.hidden)return;
    const beats=round ? followupBeats(prompt()) : answerGuides[topic.id];
    for(const [cue,english,chinese] of beats){
      const item=node('li');
      if(scripted){
        item.append(spokenLine(english),node('small',chinese));
      }else if(mode==='keywords'){
        item.lang='en';item.textContent=cue;
      }else{
        item.textContent=chinese;
      }
      list.append(item);
    }
  }
  for(const button of el('sp-hints').querySelectorAll('button')){
    button.onclick=()=>{
      if(current||busy||archived)return;
      hints[hintKey()]=button.dataset.hint;
      remember();renderGuide();
    };
  }
  // Which questions have been answered: 'recorded' once a take exists, 'reviewed' once one of its takes has been analysed.
  const practice=new Map(), stateWords={recorded:'录过音，还没复盘',reviewed:'复盘过'};
  function paintStatus(){
    practice.clear();
    for(const t of takes)if(t.mode==='answer'&&practice.get(t.topic)!=='reviewed')practice.set(t.topic,t.reviewed?'reviewed':'recorded');
    for(const b of el('topic-list').querySelectorAll('button')){
      const state=practice.get(b.dataset.topic)||'';
      b.dataset.state=state;b.title=stateWords[state]||'';
      b.setAttribute('aria-label',b.textContent+(state?'，'+stateWords[state]:''));
    }
    for(const b of el('thread-list').querySelectorAll('button[data-thread]')){
      const data=threads.find(x=>x.id===b.dataset.thread), done=data.turns.filter(x=>practice.has(x.topic)).length;
      b.dataset.state=!done?'':done<data.turns.length?'recorded':'reviewed';
      b.lastChild.textContent=data.kind+' · '+data.turns.length+' 问'+(done?' · 练过 '+done:'');
      b.title=data.summary+(done?'（练过 '+done+' / '+data.turns.length+' 问）':'');
    }
    renderThread();
  }
  function renderThread(){
    const t=turn(), box=el('sp-thread');
    box.hidden=!t||round>0;
    for(const b of el('thread-list').querySelectorAll('button[data-thread]'))b.setAttribute('aria-current',String(!!t&&b.dataset.thread===thread.id));
    // The open conversation unfolds in the rail, one row per turn, and the row for this turn follows along.
    for(const list of el('thread-list').querySelectorAll('.thread-turns')){
      const open=!!t&&list.dataset.turns===thread.id;
      list.hidden=!open;list.replaceChildren();
      if(!open)continue;
      const data=threadData();
      list.append(...data.turns.map((x,i)=>{
        const row=btn('',()=>openThread(data,i));
        row.append(node('i',String(i+1)),node('span',speakingTopics.find(q=>q.id===x.topic)?.name||x.topic));
        row.dataset.state=practice.get(x.topic)||'';row.title=stateWords[row.dataset.state]||'';
        if(i===thread.index)row.setAttribute('aria-current','true');
        row.disabled=busy||!!current;
        return row;
      }));
      const now=list.querySelector('[aria-current]'), rail=document.querySelector('.topic-rail');
      if(now&&rail.scrollHeight>rail.clientHeight){
        const r=now.getBoundingClientRect(), frame=rail.getBoundingClientRect();
        if(r.top<frame.top+48)rail.scrollTop-=frame.top+48-r.top;
        else if(r.bottom>frame.bottom-24)rail.scrollTop+=r.bottom-frame.bottom+24;
      }
    }
    if(box.hidden)return;
    const data=threadData(), last=data.turns.length-1, notes=el('sp-thread-notes');
    el('sp-thread-place').textContent='连贯对话 · '+data.name+' · 第 '+(thread.index+1)+' / '+data.turns.length+' 问';
    el('sp-thread-prev').disabled=thread.index===0;el('sp-thread-next').disabled=thread.index===last;
    // One dot per turn: where this turn sits, and which turns already have an answer.
    el('sp-thread-pips').replaceChildren(...data.turns.map((x,i)=>{
      const pip=btn('',()=>openThread(data,i),'pip');
      pip.dataset.state=practice.get(x.topic)||'';
      if(i===thread.index)pip.setAttribute('aria-current','true');
      pip.title='第 '+(i+1)+' 问 · '+(speakingTopics.find(q=>q.id===x.topic)?.name||'')+(practice.has(x.topic)?' · '+stateWords[practice.get(x.topic)]:'');
      pip.setAttribute('aria-label',pip.title);pip.disabled=busy||!!current;
      return pip;
    }));
    notes.replaceChildren();
    const row=(label,...parts)=>{const dd=node('dd');dd.append(...parts);notes.append(node('dt',label),dd);};
    if(t.because)row('承接',t.because);
    const move=moves[t.doing];
    if(move)row('对方在做什么',node('strong',move.name),'　'+move.how);
    const trait=persona?.traits.find(x=>x.key===t.show);
    if(trait)row('这一答立住',node('strong',trait.name),'　'+trait.point);
  }
  async function openThread(data,index){
    if(busy||current)return;
    search.value='';updateMatches();
    thread={id:data.id,index};
    const t=speakingTopics.find(x=>x.id===data.turns[index].topic);
    // navigate() keeps follow-up rounds when the topic is unchanged; a new turn always starts from its main question.
    if(t===topic)route=[];
    await navigate(t,0);
    el('sp-question').focus({preventScroll:true});
    const top=el('sp-thread').getBoundingClientRect().top;
    if(top<60||top>window.innerHeight-160)el('sp-thread').scrollIntoView({block:'start'});
  }
  el('sp-thread-prev').onclick=()=>openThread(threadData(),thread.index-1);
  el('sp-thread-next').onclick=()=>openThread(threadData(),thread.index+1);
  // The answer desk shows one of two things in the same place: the prompt to practise from, or the review of the selected take.
  function setView(view){
    if(view==='review'&&!selected)view='practice';
    el('speaking').dataset.view=view;
    for(const b of el('sp-view').children){b.setAttribute('aria-pressed',String(b.dataset.view===view));if(b.dataset.view==='review')b.disabled=!selected;}
  }
  for(const b of el('sp-view').children)b.onclick=()=>{if(!current&&!busy)setView(b.dataset.view);};
  function showPrompt(){
    archived=false;setView('practice');
    renderGuide();renderThread();
    el('sp-question').textContent=prompt();
    el('sp-anchor').hidden=!round;
    el('sp-anchor').textContent=round?'上一遍回答 · '+seconds(route[round-1].start)+'　“'+route[round-1].quote+'”':'';
    for(const b of el('topic-list').querySelectorAll('button')){
      const active=b.dataset.topic===topic.id;
      b.setAttribute('aria-current',String(active));
    }
    // Inside a conversation the rail follows its turns; the topic groups below are left as they are.
    if(!turn())el('topic-list').querySelector('[aria-current="true"]').closest('details').open=true;
    el('sp-note').textContent=topic.note;
    el('sp-sources').replaceChildren();
    for(const key of topic.source){
      // A source without a link (a local file, a call) is listed by name only.
      const [label,href]=speakingSources[key];
      if(!href){el('sp-sources').append(node('span',label));continue;}
      const link=node('a',label+' ↗');
      link.href=href;link.target='_blank';link.rel='noreferrer';el('sp-sources').append(link);
    }
    el('sp-rounds').replaceChildren(...roundNames.map((name,i)=>{
      const b=btn(name,()=>navigate(topic,i));b.dataset.round=i;b.disabled=i>round;b.setAttribute('aria-pressed',String(i===round));return b;
    }));
    // The round switch only appears once this question has a follow-up to switch to.
    el('sp-rounds').hidden=!route.length;
    el('sp-next').textContent=round<2?'生成'+roundNames[round+1]+' →':'';
    el('sp-clock').textContent='00:00';status('');
  }
  async function navigate(t,r){
    if(current||busy)return;
    await guarded(async()=>{if(topic!==t)route=[];topic=t;round=r;el('sp-topic').value=t.id;remember();showPrompt();await history(route[r]?.parent);});
  }
  const search=el('sp-search');
  function updateMatches(){
    const searching=Boolean(search.value.trim());
    el('sp-matches').hidden=!searching;
    el('topic-list').hidden=searching;el('thread-list').hidden=searching||!threads.length;
    el('speaking').classList.toggle('searching',searching);
    const list=el('sp-match-list');list.replaceChildren();
    if(!searching)return;
    const matches=findSpeakingTopics(search.value);
    el('sp-match-count').textContent=matches.length ? matches.length+' 道相关题' : '没有找到，试试更短的词，如“周末”或“project”。';
    for(const t of matches){
      const row=btn('',()=>pickTopic(t));
      row.append(node('strong',t.name),node('small',t.main));row.lastChild.lang='en';
      list.append(row);
    }
  }
  async function pickTopic(t){
    if(busy||current)return;
    thread=null;
    search.value='';updateMatches();
    await navigate(t,0);
    el('sp-question').focus({preventScroll:true});
    const top=el('sp-question').getBoundingClientRect().top;
    if(top<60||top>window.innerHeight-80)el('sp-question').scrollIntoView({block:'start'});
  }
  search.oninput=updateMatches;
  function searchKeys(event){
    if(event.isComposing||event.keyCode===229)return;
    const buttons=[...el('sp-match-list').querySelectorAll('button')];
    const index=buttons.indexOf(document.activeElement);
    if(event.key==='Escape'){
      event.preventDefault();search.value='';updateMatches();search.focus();
    }else if(buttons.length && event.key==='Enter' && event.target===search){
      event.preventDefault();buttons[0].click();
    }else if(buttons.length && ['ArrowDown','ArrowUp'].includes(event.key)){
      event.preventDefault();
      if(event.key==='ArrowUp' && index<=0)search.focus();
      else buttons[Math.min(buttons.length-1,index+(event.key==='ArrowDown'?1:-1))].focus();
    }
  }
  search.onkeydown=searchKeys;el('sp-match-list').onkeydown=searchKeys;
  window.addEventListener('keydown',event=>{
    if(!el('speaking').hidden&&!current&&!busy&&(event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){
      event.preventDefault();search.focus();search.select();
    }
    // Esc puts away the explanation of a word in a review.
    if(event.key==='Escape'&&!event.defaultPrevented&&!el('speaking').hidden&&event.target!==search&&closeDetail?.())event.preventDefault();
  });
  for(const [groupName,ids] of speakingSections){
    const section=node('details');
    const heading=node('summary');
    heading.append(node('span',groupName),node('small',String(ids.length)));
    section.append(heading);el('topic-list').append(section);
    const group=document.createElement('optgroup');group.label=groupName;
    for(const id of ids){
      const t=speakingTopics.find(t=>t.id===id);
      group.append(new Option(t.name,id));
      const b=btn(t.name,()=>pickTopic(t));b.dataset.topic=id;section.append(b);
    }
    el('sp-topic').append(group);
  }
  el('sp-topic').value=topic.id;
  if(threads.length){
    const group=node('details'), heading=node('summary');
    group.open=true;
    heading.append(node('span','连贯对话'),node('small',String(threads.length)));
    group.append(heading);
    for(const data of threads){
      const b=btn('',()=>openThread(data,0));
      b.dataset.thread=data.id;b.title=data.summary;
      b.append(node('span',data.name),node('small',data.kind+' · '+data.turns.length+' 问'));
      const turns=node('div',undefined,'thread-turns');turns.dataset.turns=data.id;turns.hidden=true;
      group.append(b,turns);
    }
    el('thread-list').append(group);el('thread-list').hidden=false;
  }
  if(persona){
    el('sp-persona').hidden=false;
    el('sp-persona-line').textContent=persona.line;
    const body=el('sp-persona-body'), part=(title,...items)=>{const s=node('section');s.append(node('h3',title),...items);body.append(s);};
    const list=items=>{const ul=node('ul');for(const text of items)ul.append(node('li',text));return ul;};
    const traits=node('ul',undefined,'persona-traits');
    for(const t of persona.traits){const li=node('li');li.append(node('strong',t.name),node('span',t.en),node('p',t.point+' '+t.evidence));traits.append(li);}
    part('四项特质（一个回答立住其中一项）',traits);
    part('吸引你的，和不拿来当理由的',list(persona.draws));
    const avoid=node('p',undefined,'persona-avoid');
    avoid.append('自己不说这些词：',...persona.avoid.flatMap((w,i)=>[i?' ':'',node('span',w)]));avoid.lang='en';
    part('不能给人的印象',list(persona.never),avoid,node('p',persona.unasked));
    part('怎么答',list(persona.rules));
    part('已经对这家公司说过的话',list(persona.said));
  }
  el('sp-topic').onchange=e=>pickTopic(speakingTopics.find(t=>t.id===e.target.value));
  el('sp-next').onclick=()=>guarded(async()=>{
    if(!selected||archived||round>=2)return;
    if(!reviewData){
      status('正在本机听写这一遍，随后生成追问…');
      while(counting)await new Promise(resolve=>setTimeout(resolve,80));
      describeReview(await request('review',reviewRequest()));
    }
    status('正在根据这遍回答生成追问…');
    const next=await request('followup',{id:selected.id,question:prompt()});
    if(route[round]?.parent!==next.parent)route=route.slice(0,round);
    route[round]=next;round++;remember();showPrompt();await history(route[round]?.parent);
    el('sp-question').scrollIntoView({block:'center'});
  });
  function playRange(start,end){
    playUntil=end;player.currentTime=Math.max(0,start);player.play().catch(()=>status('请在播放器中点播放。'));
  }
  player.ontimeupdate=()=>{if(playUntil!==null && player.currentTime>=playUntil){player.pause();playUntil=null;}};
  player.onended=()=>{playUntil=null;};
  // ── Delivery review for a take that was read from the script ──
  const wordKey=w=>w.toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z0-9']+/g,'');
  // The script as plain words, each knowing whether a pause is marked after it ("/", a comma, or a sentence end).
  function scriptWords(topicId){
    const out=[];
    for(const [,line] of answerGuides[topicId]||[]){
      for(const part of line.split(/\s+/)){
        if(part==='/'){if(out.length)out[out.length-1].slash=true;continue;}
        const say=(part.match(/\{([^}]+)\}/)||[])[1]||'';
        const raw=part.replace(/\{[^}]*\}/g,'').replace(/[*↗↘]/g,''), key=wordKey(raw);
        if(key)out.push({raw,key,say,stop:/[.?!]["”’']?$/.test(raw),comma:/[,;:]$/.test(raw)});
      }
      if(out.length)out[out.length-1].stop=true;
    }
    return out;
  }
  // Longest common subsequence of two word lists; returns for each heard word the script index it matches, or -1.
  function alignWords(script,heard){
    const n=script.length,m=heard.length,table=Array.from({length:n+1},()=>new Uint16Array(m+1));
    for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)
      table[i][j]=script[i].key===heard[j].key?table[i+1][j+1]+1:Math.max(table[i+1][j],table[i][j+1]);
    const map=new Array(m).fill(-1);
    for(let i=0,j=0;i<n&&j<m;){
      if(script[i].key===heard[j].key){map[j]=i;i++;j++;}
      else if(table[i+1][j]>=table[i][j+1])i++;else j++;
    }
    return map;
  }
  function closeEnough(a,b){
    // Spelling variants of a name or a compound ("Mcdonalds", "A I") are not worth flagging.
    if(!a||!b)return false;
    const row=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){
      let last=row[0];row[0]=i;
      for(let j=1;j<=b.length;j++){const keep=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,last+(a[i-1]===b[j-1]?0:1));last=keep;}
    }
    return 1-row[b.length]/Math.max(a.length,b.length)>=.85;
  }
  // Whether this take was read from the script, and the plain script to send along for pronunciation assessment.
  const isScripted=take=>!!take&&take.mode==='answer'&&!take.round&&['script','full'].includes(take.hint);
  const reviewRequest=()=>({id:selected.id,script:isScripted(selected)?scriptWords(selected.topic).map(w=>w.raw).join(' '):''});
  const phoneSymbols={aa:'ɑ',ae:'æ',ah:'ʌ',ao:'ɔ',aw:'aʊ',ax:'ə',ay:'aɪ',eh:'ɛ',er:'ɝ',ey:'eɪ',ih:'ɪ',iy:'iː',ow:'oʊ',oy:'ɔɪ',uh:'ʊ',uw:'uː',
    ch:'tʃ',dh:'ð',jh:'dʒ',ng:'ŋ',sh:'ʃ',th:'θ',y:'j',zh:'ʒ',hh:'h',r:'ɹ',g:'ɡ'};
  const phone=p=>'/'+(phoneSymbols[p]||p)+'/';
  // Without a pronunciation result the written review still shows why the assessment did not run.
  const pronunciationNote=(review,box)=>{if(review.azureError)box.append(node('h3','发音'),node('p',review.azureError));};
  // Words that are said differently depending on what they mean in the sentence. The pronunciation service accepts any of the
  // readings and scores the one it heard, and the system voice says only one of them when it reads the word alone, so the
  // explanation of such a word names both and leaves the choice to the sentence. General dictionary facts, American English.
  const heteronyms={
    read:[['ɹiːd','原形、现在时','reed'],['ɹɛd','过去式、过去分词','red']],
    live:[['lɪv','动词：住、生活'],['laɪv','形容词：现场的、实时的']],
    lead:[['liːd','动词：带领；名词：领先','leed'],['lɛd','名词：铅','led']],
    close:[['kloʊz','动词：关、结束'],['kloʊs','形容词：近的']],
    use:[['juːz','动词'],['juːs','名词']],
    used:[['juːzd','用过'],['juːst','used to 里']],
    house:[['haʊs','名词'],['haʊz','动词']],
    excuse:[['ɪkˈskjuːz','动词'],['ɪkˈskjuːs','名词']],
    refuse:[['ɹɪˈfjuːz','动词：拒绝'],['ˈɹɛfjuːs','名词：垃圾']],
    wind:[['wɪnd','名词：风'],['waɪnd','动词：缠绕']],
    wound:[['wuːnd','伤口、使受伤'],['waʊnd','wind 的过去式']],
    tear:[['tɪɹ','名词：眼泪','teer'],['tɛɹ','动词：撕','tare']],
    minute:[['ˈmɪnɪt','名词：分钟'],['maɪˈnuːt','形容词：微小的']],
    record:[['ˈɹɛkɚd','名词'],['ɹɪˈkɔɹd','动词']],
    present:[['ˈpɹɛzənt','名词、形容词'],['pɹɪˈzɛnt','动词']],
    project:[['ˈpɹɑːdʒɛkt','名词'],['pɹəˈdʒɛkt','动词']],
    progress:[['ˈpɹɑːɡɹɛs','名词'],['pɹəˈɡɹɛs','动词']],
    object:[['ˈɑːbdʒɪkt','名词'],['əbˈdʒɛkt','动词']],
    subject:[['ˈsʌbdʒɪkt','名词'],['səbˈdʒɛkt','动词']],
    produce:[['pɹəˈduːs','动词'],['ˈpɹoʊduːs','名词：农产品']],
    conduct:[['kənˈdʌkt','动词'],['ˈkɑːndʌkt','名词']],
    conflict:[['ˈkɑːnflɪkt','名词'],['kənˈflɪkt','动词']],
    contract:[['ˈkɑːntɹækt','名词：合同'],['kənˈtɹækt','动词：收缩']],
    content:[['ˈkɑːntɛnt','名词：内容'],['kənˈtɛnt','形容词：满意的']],
    increase:[['ɪnˈkɹiːs','动词'],['ˈɪnkɹiːs','名词']],
    decrease:[['dɪˈkɹiːs','动词'],['ˈdiːkɹiːs','名词']],
    permit:[['pɚˈmɪt','动词'],['ˈpɝːmɪt','名词']],
    reject:[['ɹɪˈdʒɛkt','动词'],['ˈɹiːdʒɛkt','名词']],
    perfect:[['ˈpɝːfɪkt','形容词'],['pɚˈfɛkt','动词']],
    separate:[['ˈsɛpəɹeɪt','动词'],['ˈsɛpɹət','形容词']],
    estimate:[['ˈɛstɪmeɪt','动词'],['ˈɛstɪmət','名词']],
    graduate:[['ˈɡɹædʒueɪt','动词'],['ˈɡɹædʒuət','名词']],
    associate:[['əˈsoʊʃieɪt','动词'],['əˈsoʊʃiət','名词']],
    advocate:[['ˈædvəkeɪt','动词'],['ˈædvəkət','名词']],
    delegate:[['ˈdɛlɪɡeɪt','动词'],['ˈdɛlɪɡət','名词']],
    duplicate:[['ˈduːplɪkeɪt','动词'],['ˈduːplɪkət','名词、形容词']],
    alternate:[['ˈɔːltɚneɪt','动词'],['ˈɔːltɚnət','形容词']],
    coordinate:[['koʊˈɔɹdɪneɪt','动词'],['koʊˈɔɹdɪnət','名词']],
    moderate:[['ˈmɑːdəɹət','形容词'],['ˈmɑːdəɹeɪt','动词']],
    appropriate:[['əˈpɹoʊpɹiət','形容词'],['əˈpɹoʊpɹieɪt','动词']],
    approximate:[['əˈpɹɑːksɪmət','形容词'],['əˈpɹɑːksɪmeɪt','动词']]
  };
  // A script can say which reading a word takes in its sentence — read{ɹɛd} — for the cases where it is not the first one listed above.
  // The practice page shows it beside the word, the review holds a reading to it, and the reference voice uses it when it can.
  const plainIpa=x=>x.replace(/[ˈˌː]/g,'').replace(/ɝ/g,'ɚ');
  const readingOf=(key,say)=>heteronyms[key]?.find(v=>plainIpa(v[0])===plainIpa(say))||null;
  // Which of a word's listed readings a scored reading came out as, when it matches one exactly.
  const matchedReading=(key,sounds)=>{
    if(!heteronyms[key]||!sounds?.length)return null;
    const heard=plainIpa(sounds.map(x=>phoneSymbols[x[0]]||x[0]).join(''));
    return heteronyms[key].find(v=>plainIpa(v[0])===heard)||null;
  };
  const wrongReading=(key,say,sounds)=>{const got=say&&matchedReading(key,sounds);return got&&plainIpa(got[0])!==plainIpa(say)?got:null;};
  function withReadings(text){
    const out=[];
    for(const part of text.split(/([A-Za-z’']+\{[^}]+\})/)){
      const marked=part.match(/^([A-Za-z’']+)\{([^}]+)\}$/);
      if(!marked){if(part)out.push(part);continue;}
      const span=node('span',undefined,'reading'), use=readingOf(wordKey(marked[1]),marked[2])?.[1];
      span.append(marked[1],node('small','/'+marked[2]+'/'));
      span.title='这句里读 /'+marked[2]+'/'+(use?'（'+use+'）':'')+'。这个词按意思有不同读法。';
      out.push(span);
    }
    return out;
  }
  // Attempts at one word in one reading. Attempts recorded before readings were tracked carry none and count for the marked reading.
  const attemptsAt=(key,say)=>wordTakes.filter(t=>wordKey(t.term||'')===key&&(say?!t.prompt||t.prompt===say:!t.prompt));
  // ── Word drill: say one word again, have it scored, and keep every attempt so the good and the bad ones can be heard side by side. ──
  let wordTakes=[], drillTimer=null;
  const drillAudio=new Audio(), drillClips=new Map();
  const ipa=sounds=>{
    const line=node('span',undefined,'rv-ipa');line.append('/');
    // Each sound is marked by how far it fell short: under 50, under 65, under 80. Sounds at 80 or more are left plain.
    for(const [p,score] of sounds){
      const sound=node('span',phoneSymbols[p]||p);
      if(score!==null){if(score<50)sound.className='off';else if(score<65)sound.className='low';else if(score<80)sound.className='soft';sound.title=phone(p)+' '+Math.round(score)+' 分';}
      line.append(sound);
    }
    line.append('/');return line;
  };
  // The sounds of one reading that scored under 80, weakest first, each with its score and what it sounded like when the service says.
  const shortfalls=(sounds,phones)=>{
    const heard=[...(phones||[])];
    return (sounds||[]).map(([p,score])=>{
      const i=heard.findIndex(x=>x.p===p&&x.score===score), like=i>=0?heard.splice(i,1)[0].heard:'';
      return {p,score,like};
    }).filter(x=>x.score!==null&&x.score<80).sort((a,b)=>a.score-b.score)
      .map(x=>phone(x.p)+' '+Math.round(x.score)+(x.like?'，像 '+phone(x.like):''));
  };
  async function playAttempt(id){
    if(current||busy)return;
    player.pause();playUntil=null;window.speechSynthesis?.cancel();
    if(!drillClips.has(id)){
      const data=await request('open',{id});
      drillClips.set(id,URL.createObjectURL(new Blob([Uint8Array.from(atob(data.audio),c=>c.charCodeAt(0))],{type:'audio/wav'})));
    }
    drillAudio.src=drillClips.get(id);await drillAudio.play();
  }
  // Clicks answer at once. Starting shows the recording state before the microphone has opened; stopping puts the new
  // attempt in the list straight away and frees the button, while the score is fetched behind it and filled in when it arrives.
  let drillStopWanted=false, drillView=null, paintMastery=null, closeDetail=null;
  // A word counts as passed once nine attempts in a row scored 90 or more (after nine in a row, a tenth is unlikely to miss).
  // The streak shown is the run that ends at the newest attempt.
  const PASS_SCORE=90, PASS_RUN=9;
  // A take whose voice came in under this level (dB below full scale) was probably recorded far from the microphone.
  const QUIET=-36;
  function mastery(key,say=''){
    // Newest first. A reading that came out as the word's other pronunciation counts as a miss, whatever its score.
    const scores=attemptsAt(key,say).filter(t=>t.result).map(t=>wrongReading(key,say,t.result.sounds)?0:t.result.score);
    let streak=0;while(streak<scores.length&&scores[streak]>=PASS_SCORE)streak++;
    let run=0,best=0;for(const score of scores){run=score>=PASS_SCORE?run+1:0;best=Math.max(best,run);}
    return {passed:best>=PASS_RUN,streak:Math.min(streak,PASS_RUN),tried:scores.length};
  }
  async function drillStart(term,say,refresh){
    if(current||busy)return;
    drillStopWanted=false;
    await guarded(async()=>{
      player.pause();playUntil=null;drillAudio.pause();window.speechSynthesis?.cancel();
      // The first recording after an update can wait on the system's microphone prompt; say so instead of sitting silent.
      status('正在打开麦克风… 如果系统弹出麦克风提示，请点允许。');
      current=await request('start',{scenario:SCENARIO.id,topic:topic.id,round:0,mode:'word',term,prompt:say,parent:''});
      status('');
      // A recording that is forgotten ends by itself.
      drillTimer=setTimeout(()=>drillStop(refresh),8000);
    });
    refresh();
    // Stop was clicked while the microphone was still opening.
    if(drillStopWanted)drillStop(refresh);
  }
  async function drillStop(refresh){
    if(current?.mode!=='word'||busy)return;
    clearTimeout(drillTimer);
    let row=null;
    await guarded(async()=>{row=await request('stop',{id:current.id});current=null;row.pending=true;wordTakes.unshift(row);});
    refresh();
    if(!row)return;
    try{const scored=await request('review',{id:row.id});row.result=scored.word;row.note=scored.azureError||scored.notice||'';}
    catch(err){row.note=err.message||String(err);}
    row.pending=false;
    // Fill the score in only if this word's explanation is still the one on screen.
    if(drillView?.key===wordKey(row.term||''))drillView.refresh();
    paintMastery?.();
  }
  // An attempt that was left without a score (the app was closed while it was being scored, or the network failed) can be scored again.
  async function rescore(t){
    if(t.pending)return;
    t.pending=true;drillView?.refresh();
    try{const scored=await request('review',{id:t.id});t.result=scored.word;t.note=scored.azureError||scored.notice||'';}
    catch(err){t.note=err.message||String(err);}
    t.pending=false;drillView?.refresh();paintMastery?.();
  }
  // The panel under a word's explanation: the reference reading and a record button, then every attempt at this word, newest first,
  // with the reading from the answer itself at the bottom as the starting point.
  function drillPanel(w,original,refresh,listen){
    const term=w.w.replace(/[^A-Za-z' -]/g,''), key=wordKey(term), say=w.say||'', panel=node('div',undefined,'rv-drill');
    if(!key)return panel;
    drillView={key,say,refresh};
    const tries=attemptsAt(key,say), recording=current?.mode==='word';
    const rec=btn(recording?'停止':'再念一遍',()=>{
      // The button changes the moment it is pressed; the recorder catches up.
      if(current?.mode==='word'){rec.textContent='再念一遍';rec.classList.remove('running');drillStop(refresh);}
      else if(busy&&rec.classList.contains('running')){drillStopWanted=true;rec.textContent='再念一遍';rec.classList.remove('running');}
      else if(!busy&&!current){rec.textContent='停止';rec.classList.add('running');hint.textContent='只念 '+term+' 这一个词，念完点停止。';drillStart(term,say,refresh);}
    },'rv-rec'+(recording?' running':''));
    rec.disabled=!bridge||(!!current&&!recording);
    const head=node('div',undefined,'rv-drill-head');
    const state=mastery(key,say);
    const hint=node('span',recording?'只念 '+term+' 这一个词，念完点停止。'
      :state.passed?'已过关：连续 '+PASS_RUN+' 遍 '+PASS_SCORE+' 分以上。整段读的时候仍要留意这个词。'
      :(say?'这句里读 /'+say+'/。':'')+'连续 '+PASS_RUN+' 遍 '+PASS_SCORE+' 分以上算过关'+(state.tried?'，现在连续 '+state.streak+' 遍。':'。每一遍都会留下来，可以回听对比。'));
    // One dot for each reading the pass needs in a row.
    const run=node('span',undefined,'rv-run');run.setAttribute('aria-hidden','true');
    for(let i=0;i<PASS_RUN;i++){const dot=node('i');if(state.passed||i<state.streak)dot.className='on';run.append(dot);}
    // Listening to the reference and saying the word again alternate, so the two buttons sit side by side.
    if(listen)head.append(listen);
    head.append(rec,run,hint);
    panel.append(head);
    const list=node('ol',undefined,'rv-tries'), scoredTries=tries.filter(t=>t.result&&!wrongReading(key,say,t.result.sounds));
    const best=Math.max(-1,...scoredTries.map(t=>t.result.score));
    // Every row has the same seven cells, so scores, sounds and notes line up from one attempt to the next.
    const row=(label,score,sounds,play,note,tag,remove)=>{
      const li=node('li'), go=btn('▶',play,'rv-play');go.setAttribute('aria-label','播放'+label);
      const mark=node('strong',score==='…'?'…':score===null||score===undefined?'—':String(Math.round(score)));
      if(typeof score==='number')mark.className=score>=PASS_SCORE?'good':score>=60?'mid':'low';
      li.append(go,node('span',label,'rv-try-n'),mark,sounds?.length?ipa(sounds):node('span'),node('small',note||''),tag?(tag instanceof Node?tag:node('em',tag)):node('span'),remove||node('span'));
      list.append(li);return li;
    };
    tries.forEach((t,i)=>{
      const r=t.result, off=r?shortfalls(r.sounds,r.phones):[], other=r&&wrongReading(key,say,r.sounds);
      const del=btn('×',()=>guarded(async()=>{await request('remove',{id:t.id});wordTakes=wordTakes.filter(x=>x!==t);}).then(()=>{refresh();paintMastery?.();}),'rv-del');
      del.title='删除这一遍';del.setAttribute('aria-label','删除这一遍');del.disabled=!!t.pending;
      const li=row('第 '+(tries.length-i)+' 遍',t.pending?'…':r?.score,r?.sounds,()=>playAttempt(t.id).catch(()=>status('这一遍没能播放。')),
        other?'读成了另一种读法 /'+other[0]+'/（'+other[1]+'），这句里读 /'+say+'/':r?(typeof r.level==='number'&&r.level<QUIET?'录得偏轻，分数可能偏低 · ':'')+(off.length?off.join(' · '):r.score>=PASS_SCORE?'':'每个音都在 80 以上'):t.pending?'打分中…':(t.note||'这一遍没有分数。'),r?(!other&&r.score===best&&scoredTries.length>1?'最准':''):t.pending?'':btn('打分',()=>rescore(t),'rv-play'),del);
      if(other){li.children[2].className='low';li.classList.add('other');}
    });
    if(original)row('回答里',w.score,w.sounds,original,shortfalls(w.sounds,w.phones).join(' · ')||'整段回答里读的那一次');
    panel.append(list);
    return panel;
  }
  // ── The review as one piece: scores on top, then the take itself with every word marked where it was said,
  //    and separate pages for the points to practise and (for unscripted takes) the wording. ──
  let reviewPage='text';
  function renderAssessment(review,box){
    const result=review.azure, scripted=isScripted(selected), sc=result.scores;
    const words=result.parts.flatMap(p=>p.words);
    const script=scripted?scriptWords(selected.topic):[];
    const map=script.length?alignWords(script,words.map(w=>({key:wordKey(w.w)}))):[];
    // The reading the script marks for a word, carried onto the word as it was heard.
    words.forEach((w,k)=>{w.say=k<map.length&&map[k]>=0?script[map[k]].say:'';});
    const names=new Set();
    if(script.length){
      const seen={};
      script.forEach((w,i)=>{const e=seen[w.key]||(seen[w.key]={all:0,cap:0});e.all++;
        if(/[A-Z]/.test(w.raw.slice(1))||(/^[A-Z]/.test(w.raw)&&i>0&&!script[i-1].stop))e.cap++;else if(i===0||script[i-1].stop)e.all--;});
      for(const [k,e] of Object.entries(seen))if(e.cap&&e.cap>=e.all&&k!=='i'&&!k.startsWith("i'"))names.add(k);
    }
    const weak=w=>w.phones.filter(x=>x.score<50);
    const level=w=>names.has(wordKey(w.w))?'name':w.error==='Omission'?'omitted':w.error==='Insertion'?(w.edge?'':'extra')
      :w.error==='Mispronunciation'||(w.score!==null&&w.score<60)?'bad':weak(w).length||(w.score!==null&&w.score<75)?'weak':'';
    // How serious a flagged word is, 1 (mild) to 4 (worst), from its score; a misreading is never milder than 3.
    const severity=w=>{
      const kind=level(w);if(kind!=='bad'&&kind!=='weak')return 0;
      const score=w.score??100, step=score<50?4:score<65?3:score<80?2:1;
      return w.error==='Mispronunciation'?Math.max(3,step):step;
    };
    // Words to repaint when a drill attempt changes whether a word has been passed.
    const painted=[];
    const dress=(element,w)=>{const sev=severity(w);if(sev){element.dataset.sev=sev;painted.push([element,wordKey(w.w),w.say||'']);}return element;};
    // Silences from the waveform, each attached to the word spoken just before it.
    const pauseAfter=new Map();
    for(const b of review.breaks||[]){
      let k=-1;for(let i=0;i<words.length;i++)if(words[i].error!=='Omission'&&words[i].start<b.start+.15)k=i;
      if(k>=0)pauseAfter.set(k,b);
    }
    let kept=0,skipped=0,stray=0;const marks=new Map();
    words.forEach((w,k)=>{
      const j=map[k],b=pauseAfter.get(k),m=j>=0?script[j]:null;
      if(m&&(m.slash||m.stop)){if(b)kept++;else if(m.stop&&map[k+1]===j+1){skipped++;marks.set(k,'skip');}}
      else if(b&&b.end-b.start>=.45&&!(m&&m.comma)){stray++;marks.set(k,'stray');}
    });
    const pairs={};
    for(const w of words)if(['bad','weak'].includes(level(w)))for(const x of weak(w))if(x.heard){
      const k=phone(x.p)+' 发成 '+phone(x.heard);(pairs[k]=pairs[k]||[]).push(w);}
    const habits=Object.entries(pairs).filter(e=>e[1].length>=2).sort((a,b)=>b[1].length-a[1].length);

    // Scores and the one-line reading of this take.
    const scores=node('div',undefined,'rv-scores');
    for(const [name,value] of [['发音',sc.accuracy],['流利',sc.fluency],['韵律',sc.prosody],...(scripted?[['完整',sc.completeness]]:[])]){
      const chip=node('div');chip.append(node('strong',String(value)),node('span',name));
      if(value<70)chip.className='low';scores.append(chip);
    }
    box.append(scores);
    const count=words.filter(w=>w.error!=='Omission').length;
    const facts=['约 '+Math.round(60*count/Math.max(1,review.duration))+' 词/分'];
    if(scripted)facts.push('该停的地方停了 '+kept+' 处'+(skipped?'，'+skipped+' 处句末该停没停':''));
    if(stray)facts.push(stray+' 处不该停的地方多停了');
    box.append(node('p',facts.join(' · '),'rv-facts'));
    const progress=node('p',undefined,'rv-facts rv-progress');box.append(progress);
    if(habits.length)box.append(node('p','最值得练：'+habits.slice(0,2).map(([k,list])=>k+'（'+list.length+' 次）').join('，'),'rv-lead'));

    // Pages.
    const rewrites=!scripted&&review.segments.some(s=>s.rewrite||s.english);
    const pages=[['text',scripted?'在稿子上看':'逐词看'],['focus','重点练'],...(rewrites?[['wording','措辞']]:[])];
    if(!pages.some(p=>p[0]===reviewPage))reviewPage='text';
    // The pages of a review are chosen in the same place as the hint level of a practice run.
    const tabs=el('sp-pages');tabs.replaceChildren();
    const panes={};
    for(const [id,label] of pages){
      const b=btn(label,()=>{reviewPage=id;for(const [k,el2] of Object.entries(panes))el2.hidden=k!==id;
        for(const t of tabs.children)t.setAttribute('aria-pressed',String(t.dataset.page===id));});
      b.dataset.page=id;b.setAttribute('aria-pressed',String(id===reviewPage));tabs.append(b);
      panes[id]=node('div',undefined,'rv-pane');panes[id].hidden=id!==reviewPage;
    }
    box.append(...Object.values(panes));

    // Page 1: the take itself. Colour says how a word went; marks between words say where the pauses fell.
    const detail=node('div',undefined,'rv-detail');
    // One layout for every explanation: a title line, then labelled rows (how it is said, which sounds were weak, practising it alone).
    // What the explanation is showing: a word, or the mark between two words. Picking the same one again puts it away.
    let openItem=null;
    const hintLine=()=>node('p','点任何一个词或词间的标记，听那一处，这里显示它的说明；再点一次收起。','rv-hint');
    const unmark=()=>{for(const x of text.querySelectorAll('[aria-current]'))x.removeAttribute('aria-current');};
    const close=()=>{
      if(!openItem||current||busy)return false;
      openItem=null;drillView=null;player.pause();playUntil=null;window.speechSynthesis?.cancel();
      detail.replaceChildren(hintLine());unmark();return true;
    };
    closeDetail=close;
    const closer=()=>{const b=btn('收起',close,'rv-close');b.title='收起说明（Esc，或再点一次这个词）';return b;};
    const spans=new Map();
    const pick=w=>{
      if(current||busy)return;
      if(openItem===w){close();return;}
      show(w);unmark();const span=spans.get(w);span?.setAttribute('aria-current','true');
      // The explanation opens above the text and pushes it down; keep the picked word on screen so it can be picked again to close.
      span?.scrollIntoView({block:'nearest'});
      playRange(Math.max(0,w.start-.45),w.end+.45);
    };
    const show=w=>{
      detail.replaceChildren();openItem=w;
      const kind=level(w), head=node('div',undefined,'rv-head'), rows=node('dl',undefined,'rv-rows');
      const verdict={bad:'读音不对',weak:'个别音偏弱',omitted:'漏读',extra:'多读了这个词',name:'专名，分数不作数'}[kind]||'读得清楚';
      head.append(node('strong',w.w),node('span',verdict+(w.score!==null&&kind!=='omitted'?' · 整词 '+Math.round(w.score)+' 分':'')));
      if(severity(w)&&mastery(wordKey(w.w),w.say||'').passed)head.append(node('em','已练过关','rv-pass'));
      // Clicking the word plays your own reading; this plays the same word in the system's American English voice to compare.
      let listen=null;
      if(window.speechSynthesis){
        listen=(btn('听标准读音',()=>{
          player.pause();playUntil=null;speechSynthesis.cancel();
          // For a word with a marked reading, a respelling makes the voice say that reading; without one it says the word as written.
          const respelt=w.say&&readingOf(wordKey(w.w),w.say)?.[2];
          const voice=new SpeechSynthesisUtterance(respelt||w.w.replace(/[^A-Za-z' -]/g,''));voice.lang='en-US';voice.rate=.85;speechSynthesis.speak(voice);
        },'rv-say'));
      }
      const line=(label,...content)=>{const dd=node('dd');dd.append(...content);rows.append(node('dt',label),dd);};
      // How the whole word is said, with the sounds that came out weak marked in place.
      if(w.sounds?.length&&kind!=='name')line('标准读法',ipa(kind==='extra'?w.sounds.map(x=>[x[0],null]):w.sounds));
      else if(kind==='bad'||kind==='weak')line('标准读法','这份复盘是旧版生成的，没有记下整个词的读音。点底部的「重新分析」就会显示。');
      const off=kind==='extra'||kind==='name'?[]:w.sounds?.length?shortfalls(w.sounds,w.phones)
        :weak(w).map(x=>phone(x.p)+' '+Math.round(x.score)+(x.heard?'，像 '+phone(x.heard):''));
      if(off.length)line('偏弱的音',off.join(' · ')+'　（80 分以下的音，分数从低到高）');
      const ways=heteronyms[wordKey(w.w)];
      if(ways){
        const here=w.say&&readingOf(wordKey(w.w),w.say), all=node('span',undefined,'rv-ways');
        for(const way of ways){const item=node('span');item.append(node('b','/'+way[0]+'/'),' '+way[1]);if(way===here){item.className='here';item.append(node('em','这句里读这个'));}all.append(item);}
        const got=wrongReading(wordKey(w.w),w.say,w.sounds);
        line('多音词',all,node('small',
          (got?'你在回答里读成了 /'+got[0]+'/（'+got[1]+'）。':'')
          +(here?'评测两种读法都接受，所以要自己认准这句里的读法。'+(here[2]?'「听标准读音」会按这句里的读法念。':'「听标准读音」单独念这个词，念出来的可能是另一种。')
            :'这个词按意思有不同读法，看它在句子里是哪个意思。评测两种都接受，按你读的那一种打分；「听标准读音」单独念这个词，只会念出其中一种。')));
      }
      if(w.flat)line('语调','这一带语调偏平。');
      if(kind!=='omitted')line('单独练',drillPanel(w,()=>{if(!current&&!busy)playRange(Math.max(0,w.start-.45),w.end+.45);},()=>show(w),listen));
      else if(listen)head.append(listen);
      head.append(closer());
      detail.append(head,rows);
    };
    // A mark between two words explains itself in the same place as a word does, and plays the stretch around it.
    const explain=(key,title,body,from,to)=>{
      if(current||busy)return;
      if(openItem===key){close();return;}
      const head=node('div',undefined,'rv-head');head.append(node('strong',title),closer());
      drillView=null;openItem=key;detail.replaceChildren(head,node('p',body));
      unmark();
      playRange(Math.max(0,from),to);
    };
    const text=node('p',undefined,'rv-text');text.lang='en';
    const shown=i=>(i<map.length&&map[i]>=0?script[map[i]].raw:words[i].w).replace(/[.,;:!?]+$/,'');
    words.forEach((w,k)=>{
      const kind=level(w), label=k<map.length&&map[k]>=0?script[map[k]].raw:w.w;
      const span=dress(node(w.error==='Omission'?'span':'button',label,'rv-w'+(kind?' '+kind:'')+(w.flat?' flat':'')),w);
      if(w.error!=='Omission'){spans.set(w,span);span.onclick=()=>pick(w);}
      text.append(span);
      const mark=marks.get(k);
      if(mark==='stray'){
        const b=pauseAfter.get(k),secs=(b.end-b.start).toFixed(1),after=words[k+1]&&shown(k+1);
        const m=btn('多停 '+secs+' 秒',()=>explain('stray'+k,'这里多停了 '+secs+' 秒','读完 '+shown(k)+' 之后停了 '+secs+' 秒'+(after?'，才接着读 '+after:'')+'。'
          +(scripted?'稿子在这里没有标停顿。':'这里不在句末，也不在逗号处。')+'回听这一处，分辨是在换气，还是卡在了下一个词。',b.start-1.5,b.end+1.5),'rv-pause');
        m.title='不该停的地方停了，点开看说明';text.append(m);
      }else if(mark==='skip'){
        const after=words[k+1];
        const m=btn('没停',()=>explain('skip'+k,'这里该停没停','读完 '+shown(k)+' 这一句，没有停就接了下一句'+(after?'（'+shown(k+1)+' …）':'')+'。稿子在句末标了停顿，停一下能让对方跟上。',w.start-1.2,(after?.end??w.end)+1.2),'rv-skip');
        m.title='句末该停没停，点开看说明';text.append(m);
      }
      text.append(' ');
    });
    detail.append(hintLine());
    const legend=node('div',undefined,'rv-legend');
    // Flagged words run from mild to serious by score; a word practised to the pass mark goes back to plain text and keeps an underline.
    const scale=node('span');
    for(const sev of [1,2,3,4]){const swatch=node('i',undefined,'rv-w');swatch.dataset.sev=sev;scale.append(swatch);}
    scale.append('有问题的词，分数越低颜色越深');legend.append(scale);
    const done=node('span'),sample=node('i','Ab','rv-w passed');done.append(sample,'练过关了，原来有问题');legend.append(done);
    for(const [cls,label] of [['omitted','漏读'],['flat','语调偏平'],['name','专名'],])
      {const item=node('span');item.append(node('i',undefined,'rv-w '+cls),label);legend.append(item);}
    const key=node('span');key.append(node('i','多停 0.9 秒','rv-pause'),scripted?'稿子没标停顿的地方停了':'句子中间停了');legend.append(key);
    if(scripted){const k2=node('span');k2.append(node('i','没停','rv-skip'),'句末该停没停');legend.append(k2);}
    legend.append(node('small','停得对的地方不做标记，标出来的都是值得回听的。'));
    // The explanation sits above both pages, so a word picked on either one opens in the same place.
    panes.text.append(text,legend);box.insertBefore(detail,panes.text);

    // Page 2: what to practise, grouped by the habit behind it.
    const focus=panes.focus, chip=w=>{const b=btn(w.w,()=>pick(w),'rv-chip '+level(w));b.title=seconds(w.start);return dress(b,w);};
    const group=(title,note,list)=>{const g=node('section',undefined,'rv-group');g.append(node('h3',title));if(note)g.append(node('p',note));
      const row=node('div',undefined,'rv-chips');row.append(...list);g.append(row);focus.append(g);};
    const grouped=new Set();
    for(const [k,list] of habits.slice(0,5)){list.forEach(w=>grouped.add(w));group(k,list.length+' 个词里出现。点词回听。',[...new Set(list)].map(chip));}
    const rest=words.filter(w=>['bad','weak','extra'].includes(level(w))&&!grouped.has(w));
    if(rest.length)group('其他需要留意的词','',rest.slice(0,30).map(chip));
    const missing=words.filter(w=>level(w)==='omitted');
    if(missing.length)group('漏读','',missing.map(w=>node('span',w.w,'rv-chip omitted')));
    if(!habits.length&&!rest.length&&!missing.length)focus.append(node('p','没有标出需要留意的词。'));
    // Intonation and pauses: one row per place, with the sentence itself, so what was said can be read without playing it.
    const prosody=node('section',undefined,'rv-group');prosody.append(node('h3','语调与停顿'));
    const rowP=node('dl',undefined,'rv-lines'), low=[...result.parts].sort((a,b)=>a.scores.prosody-b.scores.prosody)[0];
    const raw=k=>k<map.length&&map[k]>=0?script[map[k]].raw:words[k].w;
    // A sentence ends at its full stop in the script; a take spoken without one ends where the transcript's sentence does.
    const partOf=w=>review.segments.findIndex(g=>(w.start+w.end)/2<=g.end+.05);
    const closes=k=>/[.!?]["')\]]*$/.test(raw(k))||(!scripted&&k+1<words.length&&partOf(words[k])!==partOf(words[k+1]));
    const sentence=(i,j)=>{let a=i,b=j;
      while(a>0&&i-a<14&&!closes(a-1))a--;
      while(b<words.length-1&&b-j<14&&!closes(b))b++;
      return [a,b];};
    // What the row shows is what its button plays.
    const passage=(label,a,b,marked,pauses)=>{
      const said=words.slice(a,b+1).filter(w=>w.error!=='Omission'); if(!said.length)return;
      const dd=node('dd'), line=node('span',undefined,'rv-quote');line.lang='en';
      if(a>0&&!closes(a-1))line.append('… ');
      for(let k=a;k<=b;k++){
        const w=words[k], word=node('span',raw(k),w.error==='Omission'?'rv-w omitted':marked(k)?'rv-w flat':'');
        line.append(word);
        if(pauses(k)&&marks.get(k)==='stray'){const p=pauseAfter.get(k);line.append(node('i','多停 '+(p.end-p.start).toFixed(1)+' 秒','rv-pause'));}
        line.append(' ');
      }
      if(b<words.length-1&&!closes(b))line.append('…');
      const from=Math.max(0,said[0].start-.3), to=said[said.length-1].end+.3;
      const play=btn(seconds(said[0].start),()=>playRange(from,to),'jump');play.title='回听这一段';
      dd.append(play,line);rowP.append(node('dt',label),dd);
    };
    if(result.parts.length>1){
      const a=words.indexOf(low.words[0]), b=words.indexOf(low.words[low.words.length-1]);
      if(a>=0&&b>=a)passage('韵律最低的一段 · '+Math.round(low.scores.prosody)+' 分',a,b,k=>words[k].flat,()=>true);
    }
    let run=[];
    words.forEach((w,k)=>{
      if(w.flat)run.push(k);
      if(!w.flat||k===words.length-1){
        if(run.length>=4){const r=run,[a,b]=sentence(r[0],r[r.length-1]);passage('语调偏平',a,b,k2=>k2>=r[0]&&k2<=r[r.length-1]&&words[k2].flat,()=>false);}
        run=[];
      }
    });
    // Pauses that fall in the same sentence share a row.
    const halts=[];
    for(const [k,mark] of [...marks].sort((x,y)=>x[0]-y[0]))if(mark==='stray'){
      const [a,b]=sentence(k,k), last=halts[halts.length-1];
      if(last&&a<=last.b){last.b=Math.max(last.b,b);last.at.push(k);}else halts.push({a,b,at:[k]});
    }
    for(const h of halts){
      const p=pauseAfter.get(h.at[0]);
      passage(h.at.length>1?'多停 '+h.at.length+' 处':'多停 '+(p.end-p.start).toFixed(1)+' 秒',h.a,h.b,()=>false,k=>h.at.includes(k));
    }
    if(!rowP.children.length)rowP.append(node('span','没有需要留意的地方。'));
    prosody.append(rowP);focus.append(prosody);
    if(names.size)focus.append(node('small','人名、地名和产品名的分数不作数，引擎不知道它们的读法。'));

    // Page 3: wording, only for takes spoken without the script.
    if(rewrites)for(const s2 of review.segments){
      const div=node('div',undefined,'utterance');div.append(btn(seconds(s2.start),()=>playRange(s2.start,s2.end+.08)),node('span',s2.text));
      if(s2.english)div.append(node('p','英文试说　'+s2.english,'suggestion'));
      if(s2.rewrite)div.append(node('p','精简试说　'+s2.rewrite,'suggestion'));
      panes.wording.append(div);
    }
    paintMastery=()=>{
      const id=x=>x[1]+'|'+x[2], keys=new Set(painted.map(id)), passed=new Set(painted.filter(x=>mastery(x[1],x[2]).passed).map(id));
      for(const x of painted)x[0].classList.toggle('passed',passed.has(id(x)));
      progress.textContent=keys.size?'标出读音问题的词 '+keys.size+' 个'+(passed.size?'，其中 '+passed.size+' 个已练过关':'')+'。单独练到连续 '+PASS_RUN+' 遍 '+PASS_SCORE+' 分以上算过关。':'';
      progress.hidden=!keys.size;
    };
    paintMastery();
    box.append(node('small','发音和韵律由 Azure 语音服务从录音本身评分，录音会上传到微软。它不判断某一句该升还是该降，也不评价语气。'));
  }
  function describeDelivery(review,box){
    const script=scriptWords(selected.topic);
    const heard=(review.tokens||[]).map(t=>({...t,key:wordKey(t.w)})).filter(t=>t.key);
    if(!script.length||!heard.length){
      box.append(node('p','这遍是照稿读的。点底部的「重新分析」，可以看到停顿和与稿子的对照。'));return;
    }
    const map=alignWords(script,heard), wpm=Math.round(60*heard.length/Math.max(1,review.duration));
    box.append(node('h3','这遍照稿读，只看读得怎么样'),
      node('p','稿子 '+script.length+' 词，听写到 '+heard.length+' 词 · '+seconds(review.duration)+' · 约 '+wpm+' 词/分'));
    // Pauses: each silence belongs to the heard word just before it.
    const breakAfter=new Map();
    for(const b of review.breaks||[]){
      let k=-1;for(let i=0;i<heard.length;i++)if(heard[i].start<b.start+.15)k=i;
      if(k>=0)breakAfter.set(k,b);
    }
    const marked=script.filter(w=>w.slash||w.stop).length;
    const around=(k,span)=>heard.slice(Math.max(0,k-span+1),k+1).map(t=>t.w).join(' ')+'  ▸  '+heard.slice(k+1,k+1+span).map(t=>t.w).join(' ');
    let kept=0;const missed=[],unmarked=[];
    for(let k=0;k<heard.length-1;k++){
      const j=map[k],b=breakAfter.get(k);
      if(j<0){if(b&&b.end-b.start>=.45)unmarked.push([k,b]);continue;}
      const w=script[j];
      if(w.slash||w.stop){if(b)kept++;else if(map[k+1]===j+1)missed.push([k,w.stop]);}
      else if(b&&!w.comma&&b.end-b.start>=.45)unmarked.push([k,b]);
    }
    box.append(node('h3','停顿'));
    box.append(node('p','稿子标了 '+marked+' 处停顿（/ 和句末）。听到你停了 '+kept+' 处'+(missed.length?'，有 '+missed.length+' 处连着读了过去。':'。')));
    for(const [k] of missed.filter(x=>x[1]).slice(0,4))
      box.append(btn(seconds(heard[k].start)+' · 句末没停　'+around(k,3),()=>playRange(Math.max(0,heard[k].start-1.2),heard[k+1].end+1.2),'jump'));
    if(unmarked.length){
      box.append(node('p','另有 '+unmarked.length+' 处停在稿子没标的地方。听听是在换气，还是卡在了下一个词。'));
      for(const [k,b] of unmarked.sort((x,y)=>(y[1].end-y[1].start)-(x[1].end-x[1].start)).slice(0,5))
        box.append(btn(seconds(b.start)+' · '+(b.end-b.start).toFixed(1)+' 秒　'+around(k,3),()=>playRange(Math.max(0,b.start-1.5),b.end+1.5),'jump'));
    }
    // Wording that the recognizer heard differently from the script.
    const gaps=[];
    for(let k=0,lastScript=-1,from=0;k<=heard.length;k++){
      const j=k<heard.length?map[k]:script.length;
      if(j<0)continue;
      const wanted=script.slice(lastScript+1,j),got=heard.slice(from,k);
      if((wanted.length||got.length)&&!closeEnough(wanted.map(w=>w.key).join(''),got.map(t=>t.key).join('')))
        gaps.push({wanted,got,first:lastScript+1,last:j-1,at:got[0]?.start??heard[Math.max(0,from-1)]?.end??0,until:got[got.length-1]?.end??heard[Math.min(heard.length-1,k)]?.start??0});
      lastScript=j;from=k+1;
    }
    // A skipped phrase can come out as two pieces around one small word that happened to match; show it as one.
    for(let i=gaps.length-1;i>0;i--){
      const a=gaps[i-1],b=gaps[i];
      if(!a.got.length&&!b.got.length&&a.wanted.length&&b.wanted.length&&b.first-a.last<=2){
        a.wanted=script.slice(a.first,b.last+1);a.last=b.last;gaps.splice(i,1);
      }
    }
    box.append(node('h3','和稿子对不上的地方'));
    if(!gaps.length)box.append(node('p','听写和稿子逐词一致。'));
    for(const g of gaps.slice(0,12)){
      const div=node('div',undefined,'utterance');
      div.append(btn(seconds(g.at),()=>playRange(Math.max(0,g.at-1),Math.max(g.until,g.at)+1)),
        node('span',g.wanted.length?'稿子　'+g.wanted.map(w=>w.raw).join(' '):'稿子里没有'),
        node('p',g.got.length?'听到　'+g.got.map(t=>t.w).join(' '):'没有听到这几个词','suggestion'));
      box.append(div);
    }
    if(gaps.length)box.append(node('small','这里列的是听写和稿子不同的词：可能读错、漏读或读得不清楚，也可能只是听写出错（人名、缩写尤其常见）。点时间回听判断。'));
    pronunciationNote(review,box);
    const full=node('details');full.append(node('summary','听写全文'),node('p',review.segments.map(s=>s.text).join(' ')));
    full.lastChild.lang='en';box.append(full);
  }
  function describeReview(review){
    reviewData=review;const box=el('sp-report');box.replaceChildren();el('sp-pages').replaceChildren();drillView=null;paintMastery=null;closeDetail=null;
    const scripted=isScripted(selected);
    // One analysis is enough: the same recording gives the same result. Once a take has one, the button steps back and says so.
    const again=el('sp-analyze');again.textContent=review?'重新分析':'分析';again.classList.toggle('again',!!review);
    again.title=review?'这一遍已经分析过。同一段录音再分析，结果不会变；只有复盘是旧版生成、缺内容时才需要重新分析。':'分析这一遍的发音、停顿和节奏';
    if(!review){box.append(node('p',scripted?'这遍是照稿读的。点底部的「分析」，看发音、停顿和节奏。':'点底部的「分析」，看发音、节奏和措辞。'));return;}
    if(review.notice)box.append(node('p',review.notice));
    if(review.azure){renderAssessment(review,box);return;}
    if(scripted){describeDelivery(review,box);return;}
    const wpm=Math.round(60*review.words/Math.max(1,review.duration));
    box.append(node('h3','这次的节奏'),node('p',review.words+' 个英文词 · '+seconds(review.duration)+(review.mixed?(review.words?' · 识别到中文和英文':' · 识别到中文'):(review.words?' · 英文 · 约 '+wpm+' 词/分':''))));
    const gaps=review.pauses||[];
    if(gaps.length){
      box.append(node('p','回答中有 '+gaps.length+' 处超过 0.8 秒的低音量间隔。听听它是有意分句，还是在找词。'));
      for(const g of [...gaps].sort((a,b)=>(b.end-b.start)-(a.end-a.start)).slice(0,3)){
        box.append(btn(seconds(g.start)+' · '+(g.end-g.start).toFixed(1)+' 秒',()=>playRange(Math.max(0,g.start-1.5),g.end+1.5),'jump'));
      }
    }else box.append(node('p','没有检测到超过 0.8 秒的句中低音量间隔。'));
    if(review.fillers)box.append(node('small','转写中出现 '+review.fillers+' 次 um / uh 等填充音。'));
    pronunciationNote(review,box);
    if(review.segments.length)box.append(node('h3','对照原声重讲'));
    for(const s of review.segments){
      const div=node('div',undefined,'utterance');div.append(btn(seconds(s.start),()=>playRange(s.start,s.end+.08)),node('span',s.text));
      if(s.english)div.append(node('p','英文试说　'+s.english,'suggestion'));
      if(s.rewrite)div.append(node('p','精简试说　'+s.rewrite,'suggestion'));
      if(s.example)div.append(node('small','相关业务表达　'+s.example));
      box.append(div);
    }
    if(review.segments.length)box.append(node('small','自动听写可能漏掉切换语言或重复的词。点击时间可核对原声；试说时保留你自己的事实。'));
  }
  async function openTake(row){
    clearPlayer();reviewData=null;selected=row||null;el('sp-result').hidden=!row;el('sp-empty').hidden=!!row;
    // With nothing recorded there is nothing to review, so the practice / review switch stays out of the way.
    el('sp-view').hidden=!row;
    el('sp-record').textContent=row?'再讲一遍':'开始录音';
    el('sp-review-text').hidden=!row;
    if(!row)return;
    const ticket=generation;
    const data=await request('open',{id:row.id});
    if(ticket!==generation)return;
    const bytes=Uint8Array.from(atob(data.audio),c=>c.charCodeAt(0));
    url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));player.src=url;
    describeReview(data.review);
    setView(el('speaking').dataset.view==='review'&&data.review?'review':'practice');
  }
  async function history(preferred){
    const all=bridge?(await request('list')).filter(mine):[];
    // Single-word takes belong to the word drill; they are kept apart from the answers.
    takes=all.filter(t=>t.mode!=='word');wordTakes=all.filter(t=>t.mode==='word');
    paintStatus();
    const local=takes.filter(t=>t.topic===topic.id);
    const rows=local.filter(t=>t.round===round && (t.parent||'')===parent());
    const other=local.filter(t=>t.round>0 && !rows.includes(t));
    el('sp-archive').hidden=!other.length;
    el('archive-list').replaceChildren(...other.map(t=>{
      const date=new Date(t.date*1000).toLocaleString('zh-CN');
      const title=t.prompt||topic.legacyPrompts?.[t.round-1]||roundNames[t.round];
      return btn(date+' · '+(t.parent?'':'旧版预设 · ')+title,()=>guarded(async()=>{
        await openTake(t);archived=true;renderGuide();setView('review');
        el('sp-question').textContent=title;el('sp-anchor').hidden=false;
        el('sp-anchor').textContent='历史录音 · '+roundNames[t.round]+'。点击题库中的题目返回练习。';
        el('sp-history').hidden=true;status('正在回听历史录音。');
      }));
    }));
    const select=el('sp-history');select.replaceChildren();select.hidden=!rows.length;
    for(const [i,t] of rows.entries()){
      const label=hintLabels[t.hint]||'回答';
      const date=new Date(t.date*1000).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
      select.add(new Option('第 '+(rows.length-i)+' 遍 · '+label+' · '+date+(t.state==='interrupted'?' · 中途结束':''),t.id));
    }
    const row=rows.find(t=>t.id===preferred)||rows[0];
    if(row)select.value=row.id;
    await openTake(row);
  }
  el('sp-history').onchange=e=>guarded(()=>openTake(takes.find(t=>t.id===e.target.value)));
  async function interim(){
    if(counting||!current)return;
    const take=current;counting=true;
    try{
      const v=await request('live',{id:take.id,offset});
      if(current!==take)return;
      if(v.ended){await end();return;}
      offset+=v.processed;
    }catch{ /* The final analysis uses the complete, finalized recording. */ }
    finally{counting=false;}
  }
  function tick(){
    const elapsed=(performance.now()-startTime)/1000, sec=Math.floor(elapsed);
    el('sp-clock').textContent=seconds(elapsed);
    if(sec!==lastSecond && elapsed-offset>=10){lastSecond=sec;interim();}
  }
  async function begin(mode){
    if(!bridge){status('请打开 Mac App 使用麦克风。');return;}
    player.pause();playUntil=null;window.speechSynthesis?.cancel();
    status('正在打开麦克风… 如果系统弹出麦克风提示，请点允许。');
    current=await request('start',{scenario:SCENARIO.id,setting:SCENARIO.coach?.setting||'',interviewer:SCENARIO.coach?.interviewer||'',topic:topic.id,round,mode,hint:hintMode(),prompt:prompt(),parent:parent(),term:topic.term});
    setView('practice');
    startTime=performance.now();offset=0;lastSecond=-1;
    el('sp-record').textContent='结束并保存';el('sp-record').classList.add('running');
    status('');tick();timer=setInterval(tick,200);
  }
  async function end(){
    if(!current)return;
    const row=await request('stop',{id:current.id});current=null;clearInterval(timer);
    el('sp-record').textContent='再讲一遍';el('sp-record').classList.remove('running');
    await history(row.id);status('这一遍已保存。');
  }
  el('sp-record').onclick=()=>guarded(()=>current?end():begin('answer'));
  el('sp-analyze').onclick=()=>guarded(async()=>{
    if(!selected)return;status('正在分析这一遍…');
    while(counting)await new Promise(resolve=>setTimeout(resolve,80));
    const v=await request('review',reviewRequest());describeReview(v);setView('review');
    selected.reviewed=true;paintStatus();
    status('');
    el('sp-view').scrollIntoView({block:'start'});
  });
  el('sp-remove').onclick=()=>guarded(async()=>{
    if(!selected || !confirm('删除这一遍录音和分析？'))return;
    await request('remove',{id:selected.id});showPrompt();await history();status('已删除这一遍。');
  });
  window.addEventListener('pagehide',()=>{clearInterval(timer);clearPlayer();});
  // For the day's log: whether something is being said or played in the speaking module right now.
  window.speakingActive=()=>!!current||!player.paused||!drillAudio.paused||!!window.speechSynthesis?.speaking;
  window.showModule=showModule;
  showPrompt();lock(false);showModule('home');
  if(!bridge)status('麦克风录音与本地分析请在 Mac App 中使用。');
})();
