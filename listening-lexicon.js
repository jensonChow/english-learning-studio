'use strict';
// Episode content (listeningPatterns, listeningTerms, episodeReading) comes from the open material's lexicon.js.
function studyWord(i){return episodeReading[i]?.text??words[i][2];}
function transcriptNote(a,b){
  return Object.entries(episodeReading).filter(([i])=>Number(i)>=a && Number(i)<=b).map(([,v])=>v.note).join(' ');
}
const renderLearningItems = (() => {
  const phrase='搭配与句式', term='单词与术语', excerpt='原文片段';
  const definitions=[...listeningPatterns.map(d=>[...d,phrase]),...listeningTerms.map(d=>[...d,term])];
  const normal=s=>s.toLowerCase().replace(/[’‘]/g,"'").replace(/^[^a-z0-9]+|[^a-z0-9]+$/g,'');
  const families={
    chunks:['搭配与小词','先听动词或名词，再补出紧跟的小词。把整组连着复述，然后回听它在句子里接了什么。'],
    structure:['句子骨架','先抓表示可能、条件或动作的词。第二遍再补从句和修饰语，听清谁做了什么。'],
    words:['单词与术语','先听原读音，认出关键词，再回到整句说出它在这句话里指什么。'],
    quantities:['数量与时间','听一遍写下数量或时点，再听它前后的范围、单位和比较方向。'],
    asides:['插入语与重复','先跳过插话和重复，复述主句。再听一遍，找到说话者接回主句的位置。'],
    other:['原句待辨','这些地方还没有稳定的归类。先听高亮片段，再听整句，核对真正卡住的位置。']
  };
  const structures=new Set(['the things that went wrong','stop + 动词 -ing','the assumption that …','expect someone to do something','过去分词作后置修饰','that it occurred','will generally + 动词','might + 动词原形','there could be','can be + 过去分词','have to have','has been + 过去分词','drive someone to …','if … would …','would have to','be able to','at the price we agreed']);
  const quantities=new Set(['after 4:15','for + 一段时间','a certain amount','dozens of','piles and piles of','millions upon millions','more than one','a whole lot of']);
  const asides=new Set(['I guess','quote unquote','let’s say','among other things']);
  function family(item){
    if(quantities.has(item.name))return 'quantities';
    if(asides.has(item.name))return 'asides';
    if(structures.has(item.name))return 'structure';
    if(item.type===phrase)return 'chunks';
    if(item.type===term)return 'words';
    const tokens=item.name.split(/\s+/);
    if(tokens.some((w,i)=>i && w===tokens[i-1])||tokens.some(w=>['uh','um'].includes(w)))return 'asides';
    return 'other';
  }
  const fillers=new Set(['uh','um','er','erm','ah','eh','hm','hmm','mm','mhm','uh-huh']);
  const functionWords=new Set("a an the of to in at on it that and or as by is are was were be been he she i you we they this those for with from so uh um like".split(' '));
  let normalized, index, items=[], signature=null, group=null, selected='', marksData=[], waiting=0;

  function prepare(){
    normalized=words.map((w,i)=>normal(studyWord(i)));
    index=Array.from({length:words.length},()=>[]);
    const starts=new Map();
    for(const [name,variants,note,type] of definitions){
      for(const variant of variants.split('|')){
        const tokens=variant==='come up with something'?['come up with','something']:variant.split(' ');
        if(!starts.has(tokens[0]))starts.set(tokens[0],[]);
        starts.get(tokens[0]).push({name,note,type,tokens});
      }
    }
    const lastEnd=new Map();
    for(const [a,w] of normalized.entries()){
      const options=starts.get(w);
      if(!options)continue;
      for(const {name,note,type,tokens} of options){
        if((lastEnd.get(name)??-1)>=a)continue;
        if(!tokens.every((v,i)=>normalized[a+i]===v && (!i||!endsSentence(words[a+i-1][2]))))continue;
        const hit={a,b:a+tokens.length-1,name,note,type,fixed:true};
        for(let i=a;i<=hit.b;i++)index[i].push(hit);
        lastEnd.set(name,hit.b);
      }
    }
  }
  const surface=(a,b)=>words.slice(a,b+1).map((_,i)=>studyWord(a+i)).join(' ');
  const spoken=(a,b)=>surface(a,b).replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g,'');
  function collect(data){
    if(!index)prepare();
    const entries=new Map(), repeated=new Map(), unmatched=[];
    function add(hit,markIndex){
      const id=hit.type+'|'+hit.name.toLowerCase();
      if(!entries.has(id))entries.set(id,{...hit,locations:new Map(),marks:new Set()});
      const entry=entries.get(id);
      const key=hit.a+'-'+hit.b;
      const place=entry.locations.get(key)||{a:hit.a,b:hit.b,direct:false};
      const m=data[markIndex];
      // Where the entry overlaps the missed stretch, it keeps what was typed there.
      if(hit.a<=m.b && hit.b>=m.a){place.direct=true;if(m.as)(place.as??=new Set()).add(m.as);else place.blank=true;}
      entry.locations.set(key,place);entry.marks.add(markIndex);
    }
    data.forEach((m,id)=>{
      const hits=new Set();
      for(let i=m.a;i<=m.b;i++)for(const hit of index[i])hits.add(hit);
      // A marked construction may contain the first word of a second collocation.
      for(const hit of [...hits]){
        if(hit.type===phrase && hit.b>m.b)
          for(const nested of index[hit.b])if(nested.a===hit.b && nested.type===phrase)hits.add(nested);
      }
      // Keep the complementary collocation as context for this disputed passage.
      if(m.a<=3814 && m.b>=3813){
        for(const nearby of index[3816])if(nearby.name==='adjust for')hits.add(nearby);
      }
      const learned=listeningCoach.note(m);
      if(learned && learned.a>=0 && learned.b<words.length){
        const existing=[...hits].find(hit=>hit.a===learned.a&&hit.b===learned.b);
        const hit=existing||{a:learned.a,b:learned.b,name:spoken(learned.a,learned.b).toLowerCase(),
          type:learned.family==='words'?term:learned.family==='other'?excerpt:phrase,note:learned.note};
        add(hit,id);
        const entry=entries.get(hit.type+'|'+hit.name.toLowerCase());
        entry.locations.get(hit.a+'-'+hit.b).coach=learned;
        if(!existing)entry.learnedFamily=learned.family;
        hits.add(hit);
      }
      for(const hit of hits)add(hit,id);
      if(hits.size)return;
      unmatched.push([m,id]);
      // Find repeated, directly marked stretches at distinct audio locations.
      for(let a=m.a;a<=m.b;a++){
        for(let b=a+1;b<=Math.min(a+3,m.b);b++){
          if(endsSentence(words[b-1][2]) || !normalized[b])break;
          if(!normalized[a]||functionWords.has(normalized[b]))continue;
          const key=normalized.slice(a,b+1).join(' ');
          if(!repeated.has(key))repeated.set(key,new Set());
          repeated.get(key).add(a);
        }
      }
    });
    for(const [m,id] of unmatched){
      let best=null;
      for(let a=m.a;a<=m.b;a++){
        for(let b=a+1;b<=Math.min(a+3,m.b);b++){
          if(endsSentence(words[b-1][2]))break;
          const key=normalized.slice(a,b+1).join(' '), count=repeated.get(key)?.size||0;
          if(count>=2 && (!best||b-a>best.b-best.a||(b-a===best.b-best.a && count>best.count)))
            best={a,b,name:key,count};
        }
      }
      const start=m.from??m.a, hit=best||{a:start,b:m.b,name:spoken(start,m.b).toLowerCase()||surface(start,m.b)};
      if(hit.name)add({...hit,type:excerpt,note:best?'这组词在几处没听对的地方重复出现，可以对照几处原声。':'取自你听写时没听对的地方，可对照示范和原声再听。'},id);
    }
    // One point, one entry (2.50). The same words found under two types are one entry, and a filler
    // sound (uh, um, er…) is the same point wherever it turned up, so every place it was missed sits
    // under one entry; each place keeps its own stretch and its own note.
    const merged=new Map();
    for(const entry of entries.values()){
      const tokens=entry.name.split(/\s+/).map(normal).filter(Boolean);
      const some=tokens.some(t=>fillers.has(t));
      const filler=some&&(tokens.every(t=>fillers.has(t))||entry.learnedFamily==='asides');
      const id=filler?'filler':'name|'+entry.name.toLowerCase(), kept=merged.get(id);
      if(!kept){merged.set(id,entry);entry.filler=filler;continue;}
      // A named entry gives the merged one its name and note; an excerpt only adds its places.
      const [base,other]=!filler&&kept.type===excerpt&&entry.type!==excerpt?[entry,kept]:[kept,entry];
      for(const [key,place] of other.locations){
        const have=base.locations.get(key);
        if(!have){base.locations.set(key,place);continue;}
        have.direct||=place.direct;have.blank||=place.blank;have.coach??=place.coach;
        for(const text of place.as||[])(have.as??=new Set()).add(text);
      }
      for(const mark of other.marks)base.marks.add(mark);
      base.learnedFamily??=other.learnedFamily;base.filler=filler;
      merged.set(id,base);
    }
    const sounds=merged.get('filler');
    if(sounds){
      const places=[...sounds.locations.values()].sort((x,y)=>x.a-y.a), counts=new Map();
      for(const p of places)for(let i=p.a;i<=p.b;i++)if(fillers.has(normalized[i]))counts.set(normalized[i],(counts.get(normalized[i])||0)+1);
      Object.assign(sounds,{a:places[0].a,b:places[0].b,type:excerpt,learnedFamily:'asides',
        name:[...counts].sort((x,y)=>y[1]-x[1]).map(x=>x[0]).join(' / ')||sounds.name,
        note:'说话人边想边说时带出的填充音，本身没有意思。听的时候放过它，接着抓后面的主句。'});
    }
    return overlapping([...merged.values()]).sort((a,b)=>b.locations.size-a.locations.size ||
      b.marks.size-a.marks.size || Number(a.type===excerpt)-Number(b.type===excerpt) ||
      a.locations.values().next().value.a-b.locations.values().next().value.a);
  }
  // Entries whose places overlap are one point (2.53). Two stretches missed in one sentence get a note
  // each, and the two notes' words often overlap ("a 10 basis point" and "10 basis point", at the
  // same moment), so they become one entry, and the overlapping places one place that spans both and keeps
  // both notes and everything typed there. A phrase from the material's own list keeps its name; notes
  // alone are named after the words they cover. The filler entry is left as it is.
  function overlapping(list){
    const parent=list.map((_,i)=>i), root=i=>parent[i]===i?i:(parent[i]=root(parent[i]));
    const spans=list.map(e=>[...e.locations.values()]);
    for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
      if(list[i].filler||list[j].filler)continue;
      if(spans[i].some(p=>spans[j].some(q=>p.a<=q.b&&q.a<=p.b)))parent[root(j)]=root(i);
    }
    const groups=new Map();
    list.forEach((e,i)=>{const r=root(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(e);});
    const width=e=>Math.max(...[...e.locations.values()].map(p=>p.b-p.a));
    const out=[];
    for(const members of groups.values()){
      if(members.length===1){out.push(members[0]);continue;}
      members.sort((x,y)=>Number(!!y.fixed)-Number(!!x.fixed)||y.locations.size-x.locations.size||
        Number(y.type!==excerpt)-Number(x.type!==excerpt)||width(y)-width(x));
      const base=members[0], folded=[];
      for(const p of members.flatMap(e=>[...e.locations.values()]).sort((p,q)=>p.a-q.a||q.b-p.b)){
        const notes=p.coaches||(p.coach?[p.coach]:[]), last=folded[folded.length-1];
        if(last&&p.a<=last.b){
          last.b=Math.max(last.b,p.b);last.direct||=p.direct;last.blank||=p.blank;
          for(const text of p.as||[])(last.as??=new Set()).add(text);
          for(const note of notes)if(!last.coaches.includes(note))last.coaches.push(note);
        }else folded.push({...p,as:p.as&&new Set(p.as),coaches:[...notes]});
      }
      // The note that covers the most words leads: its meaning is the one shown for the place.
      for(const p of folded){p.coaches.sort((x,y)=>(y.b-y.a)-(x.b-x.a)||x.a-y.a);p.coach=p.coaches[0];}
      base.locations=new Map(folded.map(p=>[p.a+'-'+p.b,p]));
      for(const e of members.slice(1)){for(const mark of e.marks)base.marks.add(mark);base.learnedFamily??=e.learnedFamily;}
      if(!base.fixed&&folded.length===1)base.name=spoken(folded[0].a,folded[0].b).toLowerCase();
      base.a=folded[0].a;base.b=folded[0].b;
      out.push(base);
    }
    return out;
  }
  function playPronunciation({a,b}){
    let first=a,last=b;
    for(let step=0;step<3;step++){
      if(step===2 && words[last][1]-words[first][0]>=1.2)break;
      if(first>0 && words[first][0]-words[first-1][1]<=1.25)first--;
      if(last+1<words.length && words[last+1][0]-words[last][1]<=1.25)last++;
    }
    playExcerpt(first,last);
  }
  function card(item){
    const article=node('article',undefined,'lex-item'), places=[...item.locations.values()].sort((a,b)=>a.a-b.a);
    const meta=node('p',item.type+' · '+places.length+' 处原声 · 涉及 '+item.marks.size+' 处没听对','lex-meta');
    const heading=node('h3',item.name);heading.lang='en';
    const example=node('p',undefined,'lex-example');example.lang='en';
    const evidence=node('p',undefined,'lex-source'), meaning=node('p'), pace=node('p',undefined,'lex-source'), heard=node('p',undefined,'lex-heard');
    // What the words mean in this sentence comes first: without it the listening advice has nothing to hold on to.
    const gloss=node('p',undefined,'lex-gloss');

    const actions=node('div',undefined,'lex-actions'), picker=node('select');
    picker.setAttribute('aria-label',item.name+' 的原声位置');
    places.forEach((p,i)=>picker.add(new Option(stamp(words[p.a][0]),String(i))));
    function selection(){return places[Number(picker.value)];}
    function updateExample(){
      const {a,b,direct}=selection(),[left,right]=reviewContext({a,b});
      const segment=groups[groupAt[b]], rate=Math.round(groupRate(segment));
      pace.hidden=segment[1]-segment[0]<5||rate<=baseline*1.15;
      pace.textContent='这一小段约 '+rate+' 词/分，这份资料的典型语速约 '+Math.round(baseline)+' 词/分。可以用 0.85× 重听，再切回原速。';
      const checked=window.LESSON_REFERENCE_RUNS?.some(([lo,hi])=>lo<=a && b<=hi);
      const correction=transcriptNote(a,b);
      const contextNote=transcriptNote(left,right);
      const source=correction?'按原稿校正':checked?'词面已对照原稿':'自动听写 · 词面待核';
      // What was typed in its place goes right under the entry: it is the reason the entry is here.
      const {as,blank}=selection();
      heard.hidden=!direct;
      heard.replaceChildren(as?.size?'你听成了 ':blank?'这里你没打出来':'这里你没听对');
      if(as?.size)[...as].forEach((text,n)=>{const typed=node('b',text);typed.lang='en';heard.append(...(n?[' / ']:[]),typed);});
      evidence.textContent=(direct?'':'邻近表达 · ')+source+(contextNote?'。'+contextNote:'');
      const coach=selection().coach;
      // A place without a note of its own borrows the meaning from another place of the same entry.
      gloss.textContent=coach?.meaning||places.find(p=>p.coach?.meaning)?.coach.meaning||'';gloss.hidden=!gloss.textContent;
      // A place folded from two overlapping notes says both: each is about a different word missed there.
      const said=[];
      for(const note of selection().coaches||(coach?[coach]:[])){
        const last=said[said.length-1];
        if(last&&last.focus===note.focus)last.text+=' '+note.note;else said.push({focus:note.focus,text:note.focus+'。'+note.note});
      }
      meaning.replaceChildren(...(said.length?said.flatMap((s,i)=>i?[node('br'),s.text]:[s.text]):[item.note]));
      demo.hidden=!window.speechSynthesis||(!checked&&!correction);

      example.replaceChildren(surface(left,a-1)+(left<a?' ':''),
        node('mark',surface(a,b)),(b<right?' ':'')+surface(b+1,right));

    }
    const demo=node('button','听慢读'), clip=node('button','听原读音'), sentence=node('button','听整句');
    demo.title='系统英语语音，慢速朗读本处词句';demo.hidden=!window.speechSynthesis;
    demo.onclick=()=>{
      const {a,b}=selection();audio.pause();window.speechSynthesis.cancel();
      const utterance=new SpeechSynthesisUtterance(spoken(a,b));utterance.lang='en-US';utterance.rate=.8;
      utterance.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))report('系统示范音暂不可用，可点「听原读音」。');};
      window.speechSynthesis.speak(utterance);
    };
    clip.title='连同前后各约两个词一起回听';
    clip.onclick=()=>playPronunciation(selection());
    sentence.onclick=()=>playExcerpt(...reviewContext(selection()));
    picker.onchange=updateExample;updateExample();
    const description=node('div',undefined,'lex-description'), listening=node('div',undefined,'lex-listening');
    const position=places.length===1?node('span',picker.selectedOptions[0].text,'lex-position'):picker;
    clip.className='lex-play';
    // Straight to the dictation review of the marked place this example comes from.
    const drill=node('button','去练这一处','lex-drill');drill.title='到「标记与复习」里先听、打字、再对照';
    drill.onclick=()=>{
      const {a,b}=selection();let best=null,gap=Infinity;
      for(const id of item.marks){const m=marksData[id];if(!m)continue;const g=Math.max(0,m.a-b,a-m.b);if(g<gap){gap=g;best=m;}}
      if(best)openMark(best.lead);
    };
    actions.append(position,clip,sentence,demo,drill);
    description.append(heading,gloss,heard,meaning,meta);
    listening.append(example,actions,pace,evidence);
    article.append(description,listening);
    return article;
  }
  function listeningSummary(key,entries,visit){
    const focuses=new Map();
    for(const item of entries)for(const place of item.locations.values()){
      if(!place.coach)continue;
      const focus=place.coach.focus;
      if(!focuses.has(focus))focuses.set(focus,new Map());
      focuses.get(focus).set(place.a+'-'+place.b,item);
    }
    const top=[...focuses].sort((a,b)=>b[1].size-a[1].size)[0];
    if(top && top[1].size>=2){
      const summary=document.createDocumentFragment();
      summary.append(top[0]+'，涉及 '+top[1].size+' 处原声。对照听 ');
      [...new Set(top[1].values())].slice(0,3).forEach((item,i)=>{
        if(i)summary.append('、');
        const link=node('button',item.name,'lex-jump');link.onclick=()=>visit(item);summary.append(link);
      });
      return summary;
    }
    const signals=[
      ['chunks', /^(come up with|adjust for|live through|bring up|hit on|put up|find out|come in|come back|deal with|figure out|end up|chop up|zoom in on)$/, '动词后面接短词', '先遮住文字听一遍，只说出动词后面那个小词，再连着宾语听整句。'],
      ['structure', /^(might|will generally|there could be|would have to|have to have|has been|can be)/, '主动作前有助动词', '第一遍抓主要动作，第二遍补出前面的 might、will 或实际听到的助动词，比较句意。'],
      ['words', /^(security master|bilateral connection|wealth management|stock exchange|income products|retail trading account|smart routing|boundary conditions|prop trading|central exchange|sophisticated clients)$/, '几个词合起来指一个概念', '先听出末尾的核心名词，再回听前面哪个词限定了它。'],
      ['quantities', /^(piles and piles of|dozens of|a certain amount|a whole lot of|millions upon millions)$/, '数量词后面还接了对象', '听完整组，分别复述“多少”和“什么”。尤其留意 of 后面开始的名词。']
    ];
    for(const [groupKey,pattern,description,exercise] of signals){
      if(groupKey!==key)continue;
      const examples=entries.filter(item=>pattern.test(item.name));
      const positions=new Set();
      for(const item of examples)for(const p of item.locations.values())if(p.direct)positions.add(p.a+':'+p.b);
      if(positions.size>=2){
        const summary=document.createDocumentFragment();
        summary.append('你没听对的 '+positions.size+' 处原声里，'+description+'，如 ');
        examples.filter(item=>[...item.locations.values()].some(p=>p.direct)).slice(0,2).forEach((item,index)=>{
          if(index)summary.append('、');
          const link=node('button',spoken(item.a,item.b),'lex-jump');
          link.onclick=()=>visit(item);
          summary.append(link);
        });
        summary.append('。'+exercise);
        return summary;
      }
    }
    return families[key][1];
  }
  function display(){
    const type=$('lex-filter').value, query=normalQuery($('lex-search').value);
    const matching=items.filter(i=>(type==='全部'||type===i.type) && (!query||i.search.includes(query)));
    const groups=new Map();
    for(const item of matching){
      if(!groups.has(item.family))groups.set(item.family,{entries:[],marks:new Set(),ranges:new Set()});
      const bucket=groups.get(item.family);
      bucket.entries.push(item);
      for(const id of item.marks){
        bucket.marks.add(id);
        bucket.ranges.add(marksData[id].a+':'+marksData[id].b);
      }
    }
    const ordered=[...groups].sort(([a,x],[b,y])=>Number(a==='other')-Number(b==='other')||y.ranges.size-x.ranges.size);
    if(group!=='all'&&!groups.has(group))group=ordered[0]?.[0]||'all';
    const buttons=[];
    function groupButton(key,label){
      const button=node('button',label);
      button.setAttribute('aria-pressed',String(group===key));
      button.onclick=()=>{group=key;selected='';display();$('lex-groups').querySelector('[aria-pressed="true"]').focus({preventScroll:true});};
      buttons.push(button);
    }
    for(const [key,bucket] of ordered)groupButton(key,families[key][0]+' · '+bucket.entries.length);
    if(matching.length)groupButton('all','全部表达 · '+matching.length);
    $('lex-groups').replaceChildren(...buttons);
    $('lex-info').textContent=matching.length?(query||type!=='全部'?'找到 '+matching.length+' 个表达':'听写里没听对的 '+marksData.length+' 处，归入 '+groups.size+' 个听力主题'+(waiting?'；还有 '+waiting+' 处标记没练，练过才会进到这里':''))+'。':
      items.length?'没有匹配的表达。试试缩短搜索词，或把类型切回「全部」。':waiting?'这里只整理你在「标记与复习」里打字对照后没听对的地方。现在有 '+waiting+' 处标记还没练。':marks.length?'练过的地方词都听对了，这里暂时没有内容。':'播放时按空格标记，再到「标记与复习」里听写，这里会整理你没听对的表达。';
    $('lex-focus').hidden=$('lex-desk').hidden=!matching.length;
    const bucket=groups.get(group), visible=bucket?bucket.entries:matching;
    const list=$('lex-list'),detail=$('lex-detail');
    if(!visible.length){list.replaceChildren();detail.replaceChildren();return;}
    const ids=bucket?bucket.marks:new Set(visible.flatMap(item=>[...item.marks]));
    $('lex-group-name').textContent=bucket?families[group][0]+' · '+bucket.ranges.size+' 处没听对':'全部表达';

    function choose(item,button){
      selected=item.id;
      list.querySelector('[aria-current]')?.removeAttribute('aria-current');
      button.setAttribute('aria-current','true');
      detail.replaceChildren(card(item));
    }
    const target=visible.find(item=>item.id===selected)||visible[0];
    const rows=visible.map(item=>{
      const button=node('button',undefined,'lex-row');
      button.setAttribute('aria-controls','lex-detail');
      button.append(node('span',item.name),node('small',item.locations.size>1?item.locations.size+' 处':stamp(words[item.a][0])));
      button.onclick=()=>{choose(item,button);enter(detail.firstElementChild,6,260);};
      return button;
    });
    list.replaceChildren(...rows);choose(target,rows[visible.indexOf(target)]);
    list.scrollTop=rows[visible.indexOf(target)].offsetTop;
    $('lex-strategy').replaceChildren(bucket?listeningSummary(group,visible,item=>{
      const row=rows[visible.indexOf(item)];choose(item,row);list.scrollTop=row.offsetTop;
    }):'按原声位置数和没听对的次数排序，同一表达可切换位置对照听。');
  }
  function normalQuery(value){return value.trim().toLowerCase().replace(/[’‘]/g,"'");}
  // data: the stretches missed in dictation ({a,b,from,as,lead}); pending: places not practised yet.
  return (data,pending=0)=>{
    listeningCoach.update(data);
    const key=listeningCoach.revision+'|'+pending+'|'+JSON.stringify(data.map(m=>[m.a,m.b,m.as]));
    if(key===signature)return;
    waiting=pending;
    if(signature===null){
      const search=()=>{group='all';selected='';display();};
      $('lex-search').oninput=search;
      $('lex-filter').onchange=search;
    }
    signature=key;marksData=data;items=data.length?collect(data):[];
    for(const item of items){
      item.id=item.type+'|'+item.name;item.family=item.learnedFamily||family(item);
      item.search=normalQuery([item.name,item.note,...[...item.locations.values()].map(p=>[spoken(p.a,p.b),...(p.coaches||[p.coach]).map(c=>[c?.meaning,c?.focus,c?.note].join(' '))].join(' '))].join(' '));
    }
    display();
  };
})();
