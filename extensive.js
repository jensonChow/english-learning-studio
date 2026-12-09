'use strict';
// 泛听 (2.54): a long video cut into short segments, one at a time, in order. A segment is heard blind,
// with no text: Space marks the sentence that was lost, and several presses inside one sentence are
// still that sentence. A pass with marks leads to the text, with the marked sentences picked out and
// every sentence playable on its own, then to another blind pass, round and round until a blind pass
// goes by without a press (a segment may take many passes, and every one is kept).
(()=>{
  const M=window.EXTENSIVE, W=window.EXTENSIVE_WORDS||[];
  const page=document.getElementById('extensive');
  if(!M||!W.length||!page)return;
  const el=id=>document.getElementById(id);
  const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const clock=s=>{s=Math.max(0,Math.floor(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
  // Text that changes while playing is written only when it differs (2.61). paint() runs every frame,
  // and WebKit drops a click whose text node was replaced between press and release: the pause
  // button, rewritten 60 times a second, missed most clicks in the app (it worked in Chrome).
  const setText=(n,text)=>{if(n&&n.textContent!==text)n.textContent=text;};
  const video=el('wide-video'), base='extensive/'+M.id+'/';
  const units=M.units, segs=M.segments;
  const people=M.people||{}, speakerRuns=M.speakers||[[0,'']];
  const speakerOf=i=>{let who='';for(const [at,s] of speakerRuns){if(at>i)break;who=s;}return who;};
  const unitStart=u=>W[units[u][0]][0], unitEnd=u=>W[units[u][1]][1];
  const unitText=u=>W.slice(units[u][0],units[u][1]+1).map(w=>w[2]).join(' ');
  // A segment plays from a breath before its first word to a breath after its last, never into the next.
  const segFrom=k=>{const u=segs[k][0], a=units[u][0];return Math.max(a?W[a-1][1]:0,W[a][0]-.25);};
  const segTo=k=>{const u=segs[k][1], b=units[u][1];return Math.min(b+1<W.length?W[b+1][0]:M.duration,W[b][1]+.3);};
  const unitFrom=u=>{const a=units[u][0];return Math.max(a?W[a-1][1]:0,W[a][0]-.2);};
  const unitTo=u=>{const b=units[u][1];return Math.min(b+1<W.length?W[b+1][0]:M.duration,W[b][1]+.25);};
  const unitsOf=k=>{const out=[];for(let u=segs[k][0];u<=segs[k][1];u++)out.push(u);return out;};
  const sectionOf=k=>{let found=M.sections?.[0];for(const s of M.sections||[]){if(s[0]>k)break;found=s;}return found;};

  // Saved practice, per material, in the same store as the listening materials.
  const store=window.webkit?.messageHandlers?.practice, key=M.storeKey;
  let saved={};
  try{saved=(store?window.savedExtensive:JSON.parse(localStorage.getItem(key)))||{};}catch{}
  delete window.savedExtensive;
  const records=saved.segs&&typeof saved.segs==='object'?saved.segs:{};
  // A segment's record (2.62). passes: the sentences marked in each blind pass, in order; while step is
  // 'blind' the last one is the pass under way, and heard says it has played to its end. step: 'blind',
  // 'review' (the text) or 'done' (a blind pass went by without a press). clean: the very first pass had
  // no press. rounds: times the segment was finished. Records from before 2.62 had two fixed passes,
  // first and second, with the steps first / review / second / done, and are read into this shape.
  for(const k of Object.keys(records)){
    const r=records[k];
    if(!r||typeof r!=='object'){delete records[k];continue;}
    if(Array.isArray(r.passes))continue;
    const first=Array.isArray(r.first)?r.first:[], second=Array.isArray(r.second)?r.second:[];
    const out={step:'blind',passes:[first]};
    if(r.step==='first'&&r.heard)out.heard=true;
    if(r.step==='review')out.step='review';
    if(r.step==='second')out.passes.push(second);
    if(r.step==='done'){
      if(r.clean){out.passes=[[]];out.clean=true;out.step='done';}
      else{out.passes.push(second);if(second.length)out.heard=true;else out.step='done';}  // two passes still leaving marks go back to the text
    }
    for(const f of ['rounds','at'])if(r[f])out[f]=r[f];
    records[k]=out;
  }
  let current=Number.isInteger(saved.current)&&saved.current>=0&&saved.current<segs.length?saved.current:0;
  let rate=[.85,1,1.15].includes(saved.rate)?saved.rate:1;
  const record=k=>records[k]??={step:'blind',passes:[[]]};
  const stepOf=k=>records[k]?.step||'blind';
  const marksOf=r=>r.passes[r.passes.length-1];  // the pass under way, or the one just heard
  const oneGo=r=>!!r?.clean&&r.passes.length===1;  // understood on the very first pass, and not practised again
  const started=k=>{const r=records[k];return !!r&&(r.step!=='blind'||!!r.heard||r.passes.length>1||r.passes[0].length>0);};
  // Help with the text (2.56): what each sentence says and the words in it that may be new, written by
  // the coach (OpenAI, or Claude without an OpenAI key) once per segment when its text is first shown and kept with the practice, by segment and
  // sentence number (both fixed once a material is published). gloss[k][u] = {m: meaning, w: [[words, meaning]]}.
  const glosses=saved.gloss&&typeof saved.gloss==='object'?saved.gloss:{};
  let saveTimer=0;
  function save(){
    clearTimeout(saveTimer);
    const data={lesson:key,current,rate,segs:records,gloss:glosses};
    try{if(store)store.postMessage(data);else localStorage.setItem(key,JSON.stringify(data));}catch{}
  }
  const saveSoon=()=>{clearTimeout(saveTimer);saveTimer=setTimeout(save,800);};
  addEventListener('pagehide',save);

  // Playback: a whole segment or one sentence, stopped exactly at its end by a frame loop.
  let playing=null, frame=0;
  function play(from,to,kind){
    playing={from,to,kind};
    video.playbackRate=rate;
    if(Math.abs(video.currentTime-from)>.05)video.currentTime=from;
    video.play().catch(()=>{});
    watch();
  }
  function watch(){
    cancelAnimationFrame(frame);
    const loop=()=>{
      if(!playing||video.paused){paint();return;}
      if(video.currentTime>=playing.to-.02){
        const done=playing;video.pause();playing=null;finished(done);paint();return;
      }
      paint();frame=requestAnimationFrame(loop);
    };
    frame=requestAnimationFrame(loop);
  }
  const blind=()=>stepOf(current)==='blind';
  function toggle(){
    if(!video.paused){video.pause();return;}
    const from=segFrom(current), to=segTo(current), t=video.currentTime;
    // Paused part-way through: carry on to the end of what was playing. Otherwise the segment from its start.
    if(playing&&t<playing.to-.05&&t>=playing.from-.05){video.play().catch(()=>{});watch();return;}
    play(t>from+.3&&t<to-.3?t:from,to,'segment');
  }
  function seek(delta){
    const from=segFrom(current), to=segTo(current);
    const t=Math.min(to-.1,Math.max(from,video.currentTime+delta));
    video.currentTime=t;
    if(!playing||playing.kind!=='segment')playing={from,to,kind:'segment'};
    paint();
  }
  // The end of a blind pass leaves a result on the segment (2.57). A pass played through without a press
  // finishes it; on the segment's very first pass that is "understood in one go", and only then (2.62:
  // after a re-practice it used to count as a first pass again). A pass with presses stays open for
  // another listen or the text, and its count joins the row: 3 → 3 → 0.
  function finished(done){
    if(done.kind!=='segment')return;
    const r=record(current);
    if(r.step!=='blind')return;
    if(marksOf(r).length)r.heard=true;
    else{
      r.step='done';delete r.heard;
      if(r.passes.length===1)r.clean=true;
      r.rounds=(r.rounds||0)+1;r.at=Date.now();
    }
    save();render(true);renderList();
  }

  // A press marks the sentence the ring is on, the one playing at that moment (2.59: no reaction time
  // in 泛听, unlike 精听, because the ring shows which sentence a press will mark).
  function unitAt(t){
    const list=unitsOf(current);let found=list[0];
    for(const u of list){if(unitStart(u)<=t)found=u;else break;}
    return found;
  }
  function mark(){
    const r=record(current);
    if(r.step!=='blind')return;
    const marks=marksOf(r);
    if(video.paused&&video.currentTime<=segFrom(current)+.3&&!r.heard&&!marks.length){toggle();return;}
    const u=unitAt(video.currentTime);
    if(!marks.includes(u)){marks.push(u);marks.sort((a,b)=>a-b);}
    saveSoon();paint();
    const pip=el('wide-pips')?.children[u-segs[current][0]];
    if(pip)pip.animate([{transform:'scale(1.6)'},{transform:'none'}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'});
  }

  // The list of segments, grouped under their sections. A row shows the segment's result once it has
  // one: how many sentences each blind pass left, 3 → 3 → 0 (2.62), green once a pass left none, the
  // marked colour while some are still not understood; before any pass is over, the step it is at.
  function rowState(k){
    const r=records[k];
    if(!r||!started(k))return ['',''];
    const done=r.step==='done';
    if(done&&oneGo(r))return ['一遍听懂','clean'];
    const over=(r.step==='blind'&&!r.heard?r.passes.slice(0,-1):r.passes).map(p=>p.length);
    if(!over.some(Boolean))return done?[r.clean?'一遍听懂':'听懂了','clean']:[r.step==='review'?'看文本':'盲听','going'];
    if(over.length===1)return [over[0]+' 句没懂','left'];
    return [(over.length>5?'… ':'')+over.slice(-5).join(' → '),over[over.length-1]?'left':'clean'];  // the last five passes fit the row
  }
  function renderList(){
    const list=el('wide-list'), keep=list.scrollTop;
    const out=[];
    for(let k=0;k<segs.length;k++){
      const sec=(M.sections||[]).find(s=>s[0]===k);
      if(sec)out.push(make('h3',sec[1],'wide-sec'));
      const b=make('button',undefined,'wide-row');
      b.type='button';b.dataset.seg=k;
      if(k===current)b.setAttribute('aria-current','true');
      const [text,cls]=rowState(k);
      b.append(make('span',String(k+1),'wide-n'),make('time',clock(segFrom(k))),make('span',Math.round(segTo(k)-segFrom(k))+' 秒','wide-len'),make('span',text,'wide-st'+(cls?' '+cls:'')));
      b.onclick=()=>open(k,false);
      out.push(b);
    }
    list.replaceChildren(...out);
    list.scrollTop=keep;
    const done=segs.filter((_,k)=>records[k]?.step==='done'||records[k]?.rounds).length;
    const clean=segs.filter((_,k)=>records[k]?.clean).length;
    el('wide-progress').textContent='完成 '+done+' / '+segs.length+' 段'+(clean?' · 一遍听懂 '+clean+' 段':'');
  }
  function showRow(){
    const row=el('wide-list').querySelector('.wide-row[aria-current]'), list=el('wide-list');
    if(!row)return;
    const top=row.offsetTop-list.offsetTop, h=row.offsetHeight;
    if(top<list.scrollTop+24)list.scrollTop=Math.max(0,top-48);
    else if(top+h>list.scrollTop+list.clientHeight-24)list.scrollTop=top+h-list.clientHeight+48;
  }

  function open(k,start){
    if(k<0||k>=segs.length)return;
    if(k!==current){video.pause();playing=null;}
    current=k;
    const from=segFrom(k);
    if(video.readyState)video.currentTime=from;
    saveSoon();renderList();showRow();render(true);
    if(start)play(from,segTo(k),'segment');
  }

  // The flow for the open segment: which blind pass it is on, and what this step shows (2.62: as many
  // passes as it takes, blind and text in turn, instead of three fixed steps).
  function render(arrive){
    const k=current, r=records[k]||{step:'blind',passes:[[]]}, step=r.step, flow=el('wide-flow');
    const sec=sectionOf(k), list=unitsOf(k), n=r.passes.length, marks=marksOf(r);
    const head=make('div',undefined,'wide-flow-head');
    const title=make('h2','第 '+(k+1)+' 段'+(sec?' · '+sec[1]:''));
    const steps=make('ol',undefined,'wide-steps');
    const pass=make('li','第 '+n+' 遍盲听'), text=make('li','看文本');
    if(step==='blind')pass.setAttribute('aria-current','step');
    if(step==='review'){pass.className='past';text.setAttribute('aria-current','step');}
    if(step==='done'){pass.className='past';if(n>1)text.className='past';}  // understood in one go: the text was never needed
    steps.append(pass,text);
    head.append(title,steps);
    const parts=[head];
    if(sec&&sec[2])parts.push(make('p',sec[2],'wide-guide'));
    // To the text from a blind pass: a pass with marks, or a first pass, is kept as it stands; a later
    // pass left before any press is dropped, so it does not count as a pass that understood everything.
    const toText=()=>{video.pause();const x=record(k);if(x.passes.length>1&&!marksOf(x).length)x.passes.pop();x.step='review';delete x.heard;save();render(true);renderList();};
    const again=()=>{const x=record(k);x.passes.push([]);x.step='blind';delete x.heard;save();render(true);renderList();play(segFrom(k),segTo(k),'segment');};

    if(step==='blind'){
      const before=n>1?r.passes[n-2].length:-1;
      if(r.heard&&marks.length)parts.push(make('p','这一遍有 '+marks.length+' 句没听懂'+(before>=0?'（上一遍 '+before+' 句）':'')+'。看文本对一下，再盲听一遍。','wide-result'));
      else parts.push(make('p',n===1?'不看文字听这一段。哪一句没听懂，就在那一句里按空格；一句里按几次都只算这一句。一下都没按，这一段就算一遍听懂。':'第 '+n+' 遍，再不看文字听一遍。还有哪句没听懂，照样按空格；一下都没按，这一段就算听懂了。','wide-note'));
      const pips=make('div',undefined,'wide-pips');pips.id='wide-pips';
      for(const u of list)pips.append(make('i'));
      const line=make('p',undefined,'wide-count');line.id='wide-count';
      parts.push(make('div',undefined,'wide-pipline'));
      parts.at(-1).append(pips,line);
      const row=make('div',undefined,'wide-actions');
      if(r.heard){
        row.append(button('看文本复盘 →',toText,'wide-go'),button('从头再听一遍',()=>play(segFrom(k),segTo(k),'segment')));
      }else{
        row.append(button(video.paused||!playing?'播放这一段':'暂停',toggle,'wide-go wide-toggle'));
        if(n>1)row.append(button('回到文本',toText));
        else if(marks.length||video.currentTime>segFrom(k)+1)row.append(button('跳到看文本',toText));
      }
      parts.push(row);
    }

    if(step==='review'){
      const now=new Set(marks), cleared=r.passes.slice(0,-1).flat().some(u=>!now.has(u));
      parts.push(make('p',(marks.length?'这一遍有 '+marks.length+' 句没听懂，标了底色，下面写着它的意思。':'这一遍没有标记，对照文字确认一下。')+(cleared?'之前没听懂、这一遍听懂了的是绿色。':'')+'点任何一句单独听。','wide-note'));
      const state=glossState(k);if(state)parts.push(state);
      parts.push(transcript(k,r,'review'));
      const row=make('div',undefined,'wide-actions');
      row.append(button('再盲听一遍 →',again,'wide-go'),button('看着文字整段听',()=>play(segFrom(k),segTo(k),'segment')));
      parts.push(row);
    }

    if(step==='done'){
      const counts=r.passes.map(p=>p.length), left=marks.length;
      const sum=oneGo(r)?'一下都没按，这一段一遍听懂了。':counts.some(Boolean)?'盲听了 '+n+' 遍，每遍没听懂的句数 '+counts.join(' → ')+'，最后一遍都听懂了。':'这一遍一下都没按，这一段听懂了。';
      parts.push(make('p',sum,'wide-result'+(left?'':' clean')));
      // The dots stay as the last pass left them: green for every sentence understood in the end.
      const pips=make('div',undefined,'wide-pips');
      for(const u of list)pips.append(make('i',undefined,marks.includes(u)?'on':'ok'));
      const line=make('div',undefined,'wide-pipline');
      line.append(pips,make('p',left?list.length+' 句里还有 '+left+' 句没听懂':list.length+' 句都听懂了','wide-count'));
      parts.push(line);
      const state=oneGo(r)?null:glossState(k);if(state)parts.push(state);
      parts.push(transcript(k,r,'done'));
      const row=make('div',undefined,'wide-actions');
      if(k+1<segs.length)row.append(button('下一段 →',()=>open(k+1,true),'wide-go'));
      row.append(button('这一段再练一遍',again));  // a new pass after the ones kept, not a fresh start (2.62)
      parts.push(row);
    }
    flow.replaceChildren(...parts);
    page.dataset.step=step;  // the text steps give the video less height (style.css)
    if(arrive){flow.scrollTop=0;window.enter?.(flow,6,240);}
    paint();
    wantGloss();
  }
  function button(text,fn,cls){const b=make('button',text,cls);b.type='button';b.onclick=fn;return b;}

  // Asking the coach for a segment's gloss: one request at a time, through the same coach as 精听, which
  // runs one job at a time and turns a second away ({busy}); a busy coach is waited out and a lost
  // connection tried again after a growing pause. Only a key or account problem waits for "再试一次".
  const coach=window.webkit?.messageHandlers?.spoken;
  const glossIssue={};
  let glossing=-1, glossTimer=0, glossFails=0;
  const textStep=k=>['review','done'].includes(stepOf(k));
  function wantGloss(){if(textStep(current)&&!oneGo(records[current]))askGloss(current);}  // understood in one go: nothing to explain
  async function askGloss(k){
    if(!coach||glosses[k]||glossing>=0||glossTimer||['key','account','format'].includes(glossIssue[k]))return;
    glossing=k;
    const list=unitsOf(k), before=[];
    for(let u=Math.max(0,list[0]-3);u<list[0];u++)before.push(unitText(u));
    const sentences=list.map((u,i)=>({n:i+1,speaker:people[speakerOf(units[u][0])]||'',text:unitText(u)}));
    let reply;
    try{reply=await coach.postMessage({op:'listenBatch',batch:{gloss:{title:M.title,before,sentences}}})||{issue:'network'};}
    catch{reply={busy:true};}
    glossing=-1;
    const later=ms=>{glossTimer=setTimeout(()=>{glossTimer=0;wantGloss();},ms);};
    if(Array.isArray(reply.gloss)){
      const out={};
      for(const s of reply.gloss){
        const u=list[s.n-1];
        if(u===undefined)continue;
        out[u]={m:String(s.meaning||''),w:(s.words||[]).map(w=>[String(w.text||''),String(w.meaning||'')]).filter(w=>w[0]&&w[1])};
      }
      glosses[k]=out;glossFails=0;delete glossIssue[k];save();
    }else if(reply.busy)later(2000);
    else{
      glossIssue[k]=reply.issue||'network';
      if(glossIssue[k]==='network')later(Math.min(120000,5000*2**glossFails++));
    }
    if(k===current&&textStep(k)){const flow=el('wide-flow'), keep=flow.scrollTop;render(false);flow.scrollTop=keep;}
  }
  // The line above the text while a gloss is missing: being written, cannot be written, or not here at all.
  function glossState(k){
    if(glosses[k])return null;
    if(!coach)return make('p','句子的意思和生词只在 App 里有。','wide-gloss-state');
    const issue=glossIssue[k];
    const p=make('p',{key:'钥匙串里的密钥不可用，这一段的意思和生词没写出来。',account:'API 账户或额度有问题，这一段的意思和生词没写出来。',format:'这一段的意思和生词这次没写成。',network:'暂时连不上，过一会儿自动再试。'}[issue]||'正在写这一段的意思和生词…','wide-gloss-state');
    if(issue&&issue!=='network')p.append(' ',button('再试一次',()=>{delete glossIssue[k];render(false);},'text-action'));
    return p;
  }

  // The segment's sentences as text: who is speaking where it changes, the marks of each pass, and
  // every sentence a button that plays it alone.
  function transcript(k,r,mode){
    const box=make('div',undefined,'wide-text');box.id='wide-text';box.lang='en';
    let who=null;
    const kinds=new Set();
    for(const u of unitsOf(k)){
      const s=people[speakerOf(units[u][0])]||'';  // two speaker letters given the same name read as one turn
      if(s!==who&&Object.keys(people).length>1){box.append(make('span',s,'wide-who'));who=s;}
      const line=make('button',undefined,'wide-line');line.type='button';line.dataset.unit=u;
      const text=make('span',unitText(u));
      // Marked in the last pass, or only in passes before it (2.62: any number of passes).
      const last=marksOf(r).includes(u), before=!last&&r.passes.slice(0,-1).some(p=>p.includes(u));
      const cls=last?(mode==='review'?'pressed':'still'):before?'cleared':'';
      if(cls){text.className=cls;kinds.add(cls);}
      line.append(text);
      line.onclick=()=>play(unitFrom(u),unitTo(u),'unit');
      box.append(line);
      // Under the sentence: its meaning if it was marked, then any words in it that may be new.
      const g=glosses[k]?.[u], lost=mode==='review'?last:last||before;
      if(g&&((lost&&g.m)||g.w.length)){
        const help=make('div',undefined,'wide-gloss');help.lang='zh-Hans';
        if(lost&&g.m)help.append(make('p',g.m,'gloss-mean'));
        for(const [words,meaning] of g.w){const p=make('p',undefined,'gloss-word'),w=make('span',words);w.lang='en';p.append(w,meaning);help.append(p);}
        box.append(help);
      }
    }
    const wrap=make('div');wrap.append(box);
    if(kinds.size){
      const key=make('p',undefined,'wide-key');
      if(kinds.has('pressed'))key.append(legend('pressed','底色','这一遍没听懂'));
      if(kinds.has('cleared'))key.append(legend('cleared','绿色',mode==='review'?'之前没听懂，这一遍听懂了':'之前没听懂，后来听懂了'));
      if(kinds.has('still'))key.append(legend('still','红色带线','最后一遍仍没听懂'));
      wrap.append(key);
    }
    return wrap;
  }
  function legend(cls,word,meaning){const s=make('span');s.append(make('span',word,cls),' '+meaning);return s;}

  // What changes while playing: the clock, the play button, which sentence is under way, the marks.
  function paint(){
    const k=current, from=segFrom(k), to=segTo(k), t=Math.min(to,Math.max(from,video.currentTime||from));
    setText(el('wide-clock'),clock(t-from)+' / '+clock(to-from));
    el('wide-bar').style.width=(100*(t-from)/Math.max(1,to-from)).toFixed(2)+'%';
    const on=!video.paused;
    setText(el('wide-play'),on?'Ⅱ':'▶');
    if(el('wide-play').getAttribute('aria-label')!==(on?'暂停':'播放'))el('wide-play').setAttribute('aria-label',on?'暂停':'播放');
    setText(document.querySelector('#wide-flow .wide-toggle'),on?'暂停':'播放这一段');
    const r=records[k], step=r?.step||'blind';
    el('wide-mark').hidden=!blind();
    const now=on||t>from+.05?unitAt(t):-1;
    const pips=el('wide-pips');
    if(pips){
      const marked=r?marksOf(r):[];
      // A sentence that was not pressed turns green the moment playing moves on to the next one, and
      // the last one when the pass has played through; it all follows the playing position, so going
      // back five seconds turns the sentences after it back as well (2.59). A first pass already heard
      // and resting at either end shows its result: every sentence not pressed is green.
      const over=step==='blind'&&!!r?.heard&&!(t>from+.05&&t<to-.05);
      [...pips.children].forEach((pip,i)=>{
        const u=segs[k][0]+i, hit=marked.includes(u);
        pip.className=(hit?'on':over||(now>=0&&u<now)?'ok':'')+(u===now?' now':'');
      });
      const n=unitsOf(k).length, place=now>=0?'第 '+(now-segs[k][0]+1)+' / '+n+' 句':'共 '+n+' 句';
      setText(el('wide-count'),place+(marked.length?' · 已标 '+marked.length+' 句':''));
    }
    const text=el('wide-text');
    if(text)for(const line of text.querySelectorAll('.wide-line')){
      const here=on&&Number(line.dataset.unit)===now;
      if(here&&!line.hasAttribute('aria-current'))line.scrollIntoView({block:'nearest'});  // keep the sentence being played in view
      line.toggleAttribute('aria-current',here);
    }
  }
  for(const name of ['play','pause','seeked','loadedmetadata','ratechange'])video.addEventListener(name,paint);
  video.addEventListener('loadedmetadata',()=>{if(!playing)video.currentTime=segFrom(current);});
  video.addEventListener('click',toggle);

  el('wide-play').onclick=toggle;
  el('wide-back').onclick=()=>seek(-5);
  el('wide-mark').onclick=mark;
  const rateBox=el('wide-rate');
  rateBox.value=String(rate);
  rateBox.onchange=()=>{rate=Number(rateBox.value)||1;video.playbackRate=rate;saveSoon();};

  // Keys, only while this page is in front. Space marks in a blind pass; ⇧ Space plays or pauses;
  // ← → move five seconds inside the segment; ↑ ↓ go to the segment above or below; Return takes
  // the main step of the open pass.
  addEventListener('keydown',event=>{
    if(page.hidden||event.defaultPrevented||event.isComposing||event.metaKey||event.ctrlKey||event.altKey)return;
    const target=event.target, typing=target instanceof Element&&!!target.closest('input,select,textarea');
    if(event.code==='Space'){
      if(typing)return;
      event.preventDefault();
      if(event.repeat)return;
      if(event.shiftKey)toggle();else if(blind())mark();
      return;
    }
    if(typing||event.shiftKey)return;
    switch(event.code){
      case 'ArrowLeft':case 'ArrowRight':
        event.preventDefault();if(!event.repeat)seek(event.code==='ArrowLeft'?-5:5);break;
      case 'ArrowUp':case 'ArrowDown':
        event.preventDefault();open(current+(event.code==='ArrowDown'?1:-1),false);
        el('wide-list').querySelector('.wide-row[aria-current]')?.focus({preventScroll:true});break;
      case 'Enter':
        if(target instanceof Element&&target.closest('button')&&!target.closest('.wide-row'))return;
        {const go=el('wide-flow').querySelector('.wide-go');if(go){event.preventDefault();go.click();}}
        break;
    }
  });

  // The page's header and what the module switcher calls.
  el('wide-title').textContent=M.title;
  el('wide-byline').textContent=[M.show,M.speaker].filter(Boolean).join(' · ');
  let loaded=false;
  window.extensive={
    show(){
      if(!loaded){loaded=true;video.src=base+M.media;video.load();}
      renderList();render(false);requestAnimationFrame(showRow);
    },
    pause(){if(!video.paused)video.pause();save();},
    active:()=>!video.paused&&!video.ended,
    // For the shelf: segments finished, where it was left, whether any was begun.
    summary:()=>({done:segs.filter((_,k)=>records[k]?.step==='done'||records[k]?.rounds).length,current,touched:Object.keys(records).length>0})
  };
  window.extensiveActive=window.extensive.active;
})();
