'use strict';
const $ = id => document.getElementById(id);
const audio = $('audio');
const MATERIAL = window.MATERIAL;
const mediaBase = 'library/'+MATERIAL.id+'/';
const duration = MATERIAL.duration;
const storeKey = MATERIAL.storeKey;
const legacyKey = MATERIAL.legacy?.key;
const legacyStart = MATERIAL.legacy?.start||0;
const legacyWords = MATERIAL.legacy?.words||0;
const chapters = [...(MATERIAL.chapters||[]),['完整内容',0,duration,'从头播放','从头连续播放。'+(MATERIAL.fullNote||'')]];
let activeChapter=null, chosenChapter=chapters.length-1, mediaReady=false;

const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const stamp = seconds => {
  const n = Math.floor(seconds);
  return [Math.floor(n / 60), n % 60].map(x => String(x).padStart(2, '0')).join(':');
};
const node = (tag, value, cls) => {
  const el = document.createElement(tag);
  if (value !== undefined) el.textContent = value;
  if (cls) el.className = cls;
  return el;
};
const report = msg => { $('status').textContent = msg; };
// A view that takes over arrives with a short fade, and where it can a small rise. Only while the
// window is the one being used: WebKit holds an animation at its first frame in a window that is not
// being drawn (on another desktop, say, where the page still reports itself visible), and a view
// held at opacity 0 looks broken. Nothing is animated for people who ask for less motion.
function enter(node,rise=8,ms=300){
  if(!node||document.hidden||!document.hasFocus()||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  node.animate([{opacity:0,transform:rise?'translateY('+rise+'px)':'none'},{opacity:1,transform:'none'}],{duration:ms,easing:'cubic-bezier(.2,.8,.2,1)'});
}
let prefs = {};
const nativeStore = window.webkit?.messageHandlers?.practice;
function upgradeLegacy(data) {
  if(!data || data.lesson===storeKey) return data;
  const offset=window.LEGACY_WORD_OFFSET;
  const marks=(Array.isArray(data.marks)?data.marks:[]).filter(m=>m && Number.isInteger(m.a) && Number.isInteger(m.b) && m.a>=0 && m.b<legacyWords).map(m=>{
    const converted={...m,a:m.a+offset,b:m.b+offset};
    if(Number.isFinite(m.raw)) converted.raw=m.raw+legacyStart;
    return converted;
  });
  return {...data,lesson:storeKey,marks,position:legacyStart+clamp(Number(data.position)||0,0,1180)};
}
try {
  prefs=(nativeStore ? upgradeLegacy(window.savedPractice) : JSON.parse(localStorage.getItem(storeKey)) || (legacyKey && upgradeLegacy(JSON.parse(localStorage.getItem(legacyKey))))) || {};
} catch {}
const words = window.LESSON_WORDS;
if (!words?.length) {
  report('词级时间轴加载失败，请确认这份资料的 words.js 存在，再刷新。');
  throw new Error('Lesson timestamps unavailable');
}
// Each word contains its start, end and spoken text from the exact lesson audio.
const groups = [];
const groupAt = [];
let first = 0;
for (let i = 0; i < words.length; i++) {
  groupAt[i] = groups.length;
  const [start, end, word] = words[i];
  const next = words[i + 1];
  if (!next || /[.!?]["’”']?$/.test(word) || next[0] - end > 1.25 || i - first >= 45) {
    groups.push([first, i]);
    first = i + 1;
  }
}
// Caption groups can split a long sentence for readability. Replay follows transcript punctuation.
const endsSentence = word => /[.!?]["’”']?$/.test(word);
function reviewContext(m) {
  let first=m.a, last=m.b;
  while(first>0 && !endsSentence(words[first-1][2])) first--;
  while(last<words.length-1 && !endsSentence(words[last][2])) last++;
  // Brief replies such as “Why not?” need the preceding sentence to make sense.
  if(last-first+1<7) {
    if(first>0) {
      first--;
      while(first>0 && !endsSentence(words[first-1][2])) first--;
    } else if(last<words.length-1) {
      last++;
      while(last<words.length-1 && !endsSentence(words[last][2])) last++;
    }
  }
  return [first,last];
}
function nearest(t) {
  let lo = 0, hi = words.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (words[mid][1] < t) lo = mid + 1; else hi = mid;
  }
  if (lo && words[lo][0] - t > t - words[lo - 1][1]) return lo - 1;
  return lo;
}
// End a tap on the last word that has begun, even if the next word is closer.
function wordAtOrBefore(time) {
  const index = nearest(time);
  return words[index][0] <= time ? index : index - 1;
}
const phraseLength = 3;
const phraseStart = (end, length = phraseLength) => Math.max(0, end - length + 1);
const groupRate = ([a,b]) => 60 * (b-a+1) / Math.max(1,words[b][1]-words[a][0]);
const rates = groups.filter(([a,b]) => b-a >= 5).map(groupRate).sort((a,b)=>a-b);
const baseline = rates[Math.floor(rates.length / 2)] || 170;
// Why a place was missed, in the listener's own judgement after seeing the text.
const reasons = ['不认识这个词','认识但没听出来','听到了但没懂意思','数字 / 单位','其他'];
const earlierReasons = {'词汇 / 术语':reasons[0],'语速 / 连读':reasons[1],'句意 / 上下文':reasons[2]};
const knownReason = r => reasons.includes(r) ? r : earlierReasons[r] || '';
function validMark(m) {
  return m && ['point','phrase','range'].includes(m.kind) && Number.isInteger(m.a) && Number.isInteger(m.b)
    && m.a >= 0 && m.b >= m.a && m.b < words.length;
}
let marks = (Array.isArray(prefs.marks) ? prefs.marks : []).filter(validMark);
for(const m of marks)m.reason=knownReason(m.reason);
const jumpSeconds={backSeconds:10,forwardSeconds:10};
function setJumpSeconds(key,value){
  if(Number.isSafeInteger(value) && value>=1)jumpSeconds[key]=value;
  $(key).value=jumpSeconds[key];
  $('back').textContent='← 后退 '+jumpSeconds.backSeconds+' 秒';
  $('forward').textContent='快进 '+jumpSeconds.forwardSeconds+' 秒 →';
}
for(const key of Object.keys(jumpSeconds)){
  setJumpSeconds(key,prefs[key]);
  $(key).onchange=()=>{
    if(!$(key).validity.valid || !Number.isSafeInteger($(key).valueAsNumber)){
      report('请输入大于零的整数秒数。');
    }
    setJumpSeconds(key,$(key).valueAsNumber);
    save();
  };
  $(key).onkeydown=event=>{if(event.key==='Enter')$(key).blur();};
}
const shelfButtons=document.querySelectorAll('.shelf-toolbar button[aria-expanded]');
for(const trigger of shelfButtons){
  trigger.onclick=()=>{
    const open=trigger.getAttribute('aria-expanded')==='false';
    for(const button of shelfButtons){
      const selected=open && button===trigger;
      button.setAttribute('aria-expanded',String(selected));
      $(button.getAttribute('aria-controls')).setAttribute('aria-hidden',String(!selected));
    }
    document.querySelector('.shelf-panels').hidden=!open;
  };
}
const savedDelay = Number(prefs.delay);
$('delay').value = Number.isFinite(savedDelay) ? clamp(savedDelay,0,3) : 0.8;
if ([0.75,0.85,1,1.15,1.25].includes(Number(prefs.rate))) $('rate').value = String(prefs.rate);
audio.playbackRate = Number($('rate').value);
let resumeAt = Number.isFinite(prefs.position) ? clamp(prefs.position,0,duration) : 0;
if(Number.isInteger(prefs.chapter) && chapters[prefs.chapter]) chosenChapter=prefs.chapter;
const savedChapter=chapters[prefs.activeChapter];
if(Number.isInteger(prefs.activeChapter) && savedChapter && resumeAt>=savedChapter[1] && resumeAt<savedChapter[2]) activeChapter=savedChapter;
let blindListening=prefs.blindListening===true;
listeningCoach.restore(prefs.listeningCoach);
prefs = null;
delete window.savedPractice;
let reviewEnd = null;
// While a place is being typed, its stretch plays again and again with a breath between passes,
// until it is stopped: clipLoop is that place and its words, loopTimer the wait before the next pass.
let clipLoop=null, loopTimer=0;
const LOOP_GAP=1000;
let reviewTimer;
let lastSaved = -1;
function snapshot() {
  return {lesson:storeKey, marks, blindListening, listeningCoach:listeningCoach.snapshot(), ...jumpSeconds, chapter:chosenChapter, activeChapter:chapters.indexOf(activeChapter), delay:Number($('delay').value), rate:Number($('rate').value), position:resumeAt};
}
function save() {
  try {
    if (nativeStore) nativeStore.postMessage(snapshot());
    else localStorage.setItem(storeKey, JSON.stringify(snapshot()));
  } catch { report('无法保存进度，请先导出练习记录。'); }
}
$('transfer').onclick=()=>{
  if (nativeStore) { window.webkit.messageHandlers.importPractice.postMessage(null); return; }
  const file=new Blob([JSON.stringify({lesson:storeKey, ...snapshot()})],{type:'application/json'});
  const url=URL.createObjectURL(file), link=node('a');
  link.href=url;link.download='练习记录-'+MATERIAL.id+'-练习记录.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
};
// Importing was for moving marks out of the old web page; the app keeps its own store, so the entry stays out of sight there.
if (nativeStore) $('transfer').hidden=true;
function importPractice(data) {
  if(legacyKey && data?.lesson===legacyKey && Array.isArray(data.marks) && data.marks.every(m=>validMark(m)&&m.b<legacyWords)) data=upgradeLegacy(data);
  if (data?.lesson!==storeKey || !Array.isArray(data.marks) || !data.marks.every(validMark))
    throw new Error('请选择这份资料从网页版导出的记录。');
  const isFresh=!marks.length;
  const identity=m=>JSON.stringify([m.kind,m.raw ?? null,m.a,m.b]);
  const existing=new Map();
  for(const m of marks){const key=identity(m);existing.set(key,(existing.get(key)||0)+1);}
  let added=0;
  for(const m of data.marks){
    const key=identity(m), remaining=existing.get(key)||0;
    if(remaining){existing.set(key,remaining-1);continue;}
    marks.push({...m,reason:knownReason(m.reason)});added++;
  }
  if(isFresh){
    for(const key of Object.keys(jumpSeconds))setJumpSeconds(key,data[key]);
    if(Number.isFinite(data.delay)) $('delay').value=clamp(data.delay,0,3);
    if([0.75,0.85,1,1.15,1.25].includes(data.rate)){$('rate').value=data.rate;audio.playbackRate=data.rate;}
    if(Number.isFinite(data.position)){leaveReview();resumeAt=clamp(data.position,0,duration);audio.currentTime=resumeAt;}
  }
  resetList();render();save();report('已导入 '+added+' 条标记，共 '+marks.length+' 条。');
}
function changeDelay() {
  const n = $('delay').valueAsNumber;
  $('delay').value = Number.isFinite(n) ? clamp(n,0,3) : .8;
  save();
}
$('delay').addEventListener('change',changeDelay);
$('rate').addEventListener('change',()=>{audio.playbackRate=Number($('rate').value);save();});
// Every chosen segment is one row: what to listen for sits next to the button that plays it.
function playChapter(index){
  if(!mediaReady)return;
  leaveReview();
  chosenChapter=index;
  activeChapter=chapters[index][1]===0?null:chapters[index];
  resumeAt=chapters[index][1];audio.currentTime=resumeAt;
  save();startPlaying();
}
{
  const list=$('chapter-list');let groupName=null;
  for(const [index,[group,start,end,title,note]] of chapters.entries()){
    if(group!==groupName){groupName=group;list.append(node('h3',group));}
    const row=node('button',undefined,'chapter-row');row.type='button';row.dataset.chapter=index;
    const minutes=Math.max(1,Math.round((end-start)/60));
    row.append(node('time',stamp(start)),node('strong',title),node('span',minutes+' 分钟','chapter-length'),node('small',note));
    row.onclick=()=>playChapter(index);
    list.append(row);
  }
}
audio.addEventListener('loadedmetadata',()=>{
  mediaReady=true;
  $('seek').max=String(duration);
  audio.currentTime=resumeAt;
  audio.playbackRate=Number($('rate').value);
});
audio.addEventListener('error',()=>report('媒体文件无法读取，请确认 '+mediaBase+MATERIAL.media+' 存在。'));
async function startPlaying() {
  try { await audio.play(); } catch {report('播放未启动，请再点一次播放。');}
}
function leaveReview(){
  stopLoop();
  clearTimeout(reviewTimer);
  reviewEnd=null;
  $('resume').hidden=true;
}
$('resume').onclick=()=>{
  const target=resumeAt;
  leaveReview();
  audio.currentTime=target;
  startPlaying();
};
function toggle() {
  if(clipLoop){stopLoop();audio.pause();return;}
  if(reviewEnd!==null && audio.paused && audio.currentTime>=reviewEnd) {
    $('resume').click();
    return;
  }
  if (audio.paused) {
    if (audio.currentTime>=duration-.15) audio.currentTime=0;
    startPlaying();
  } else audio.pause();
}
$('play').onclick=toggle;
function skip(seconds){
  if(!audio.readyState)return;
  const from=audio.currentTime;
  if(reviewEnd!==null && activeChapter && (from<activeChapter[1] || from>=activeChapter[2])) activeChapter=null;
  leaveReview();
  const start=activeChapter?.[1]??0, end=activeChapter?.[2]??duration;
  resumeAt=clamp(from+seconds,start,end);
  audio.currentTime=resumeAt;
  paint();save();
}
// The system routes the keyboard's media row to the active Now Playing session.
const skipBack=()=>skip(-jumpSeconds.backSeconds);
const skipForward=()=>skip(jumpSeconds.forwardSeconds);
const mediaActions={
  previoustrack:skipBack, nexttrack:skipForward,
  seekbackward:skipBack, seekforward:skipForward,
  play:()=>{if(audio.paused)toggle();}, pause:()=>audio.pause()
};
function updateMediaPlayback(){
  if(navigator.mediaSession && !$('listening').hidden){
    navigator.mediaSession.playbackState=audio.paused?'paused':'playing';
  }
}
function setListeningMediaSession(active){
  const session=navigator.mediaSession;
  if(!session)return;
  for(const [action,handler] of Object.entries(mediaActions)){
    try{session.setActionHandler(action,active?handler:null);}
    catch(error){if(error.name!=='NotSupportedError')throw error;}
  }
  session.metadata=active?new MediaMetadata({
    title:document.querySelector('.episode h1').textContent,
    artist:[MATERIAL.show,MATERIAL.speaker].filter(Boolean).join(' · ')
  }):null;
  if(active)updateMediaPlayback();
  else session.playbackState='none';
}
audio.addEventListener('play',updateMediaPlayback);
audio.addEventListener('pause',updateMediaPlayback);
$('back').onclick=skipBack;
$('forward').onclick=skipForward;
$('seek').oninput=()=>{activeChapter=null;leaveReview();audio.currentTime=Number($('seek').value);paint();};
$('captions').onchange=()=>{lastLive='';paint();};
let lastLive='';
function applyBlindListening(){
  $('blind-toggle').setAttribute('aria-pressed',String(blindListening));
  // Blind listening hides the marked text and the vocabulary, not the list of segments to choose from.
  $('study-content').dataset.blind=String(blindListening);
  showStudyView(blindListening?'chapters':marks.length?'review':'chapters');
  $('blind-summary').hidden=!blindListening;
  $('captions').disabled=blindListening;
  lastLive='';
  paint();
}
$('blind-toggle').onclick=()=>{
  blindListening=!blindListening;
  applyBlindListening();
  save();
};
let paintedChapter;
function paint() {
  const t=audio.readyState?audio.currentTime:resumeAt;
  $('clock').textContent=stamp(t);
  $('origin').textContent=activeChapter?'选段至 '+stamp(activeChapter[2]):'完整播放';
  if(paintedChapter!==activeChapter){
    paintedChapter=activeChapter;
    for(const row of $('chapter-list').querySelectorAll('button'))row.setAttribute('aria-current',String(chapters[row.dataset.chapter]===activeChapter));
  }
  $('seek').value=String(t);
  {const label=audio.paused&&!clipLoop?'▶ 播放':'Ⅱ 暂停';if($('play').textContent!==label)$('play').textContent=label;}  // a replaced text node loses the click in WebKit (2.61)
  $('live').hidden=blindListening||!$('captions').checked;
  if (!$('live').hidden) {
    $('live').lang='en';
    const i=nearest(t);
    const key='word'+i;
    if(lastLive!==key){
      const [a,b]=groups[groupAt[i]], frag=document.createDocumentFragment();
      for(let j=a;j<=b;j++) frag.append(j===i?node('mark',words[j][2]):document.createTextNode(words[j][2]),' ');
      const note=transcriptNote(a,b);
      if(note)frag.append(node('small',' '+note));
      $('live').replaceChildren(frag);lastLive=key;
    }
  } else if(lastLive!=='off') {
    $('live').lang='zh-CN';
    $('live').textContent='盲听中，标记后可在复习区对照原句。';lastLive='off';
  }
}
function tick() {
  if(stopAtBoundary()){paint();return;}
  if(reviewEnd===null) resumeAt=audio.currentTime;
  const second=Math.floor(resumeAt);
  if(second!==lastSaved && second%5===0){lastSaved=second;save();}
  paint();
}
audio.addEventListener('timeupdate',tick);
// A pause that is not the breath between passes, or anything else starting to play during that
// breath, ends the repeating.
audio.addEventListener('play',()=>{if(clipLoop&&loopTimer)stopLoop();window.speechSynthesis?.cancel();paint();});
audio.addEventListener('pause',()=>{if(clipLoop&&!loopTimer)stopLoop();save();paint();});
audio.addEventListener('ended',()=>{
  if(clipLoop&&!loopTimer){loopTimer=setTimeout(repeatClip,LOOP_GAP);return;}
  report('本次播放结束，可在标记列表逐条回放。');paint();
});
let audioURL=null;
const audioRequest=new AbortController();
window.addEventListener('pagehide',event=>{
  save();
  if(event.persisted) return;
  audioRequest.abort();
  if(audioURL){
    URL.revokeObjectURL(audioURL);
    audioURL=null;
  }
});
function markPhrase(){
  if(audio.paused || audio.ended){report('先播放音频，再标记没听懂的地方。');return;}
  const raw=audio.currentTime;
  const end=wordAtOrBefore(Math.max(0,raw-Number($('delay').value)*audio.playbackRate));
  if(end<0){report('回拨位置还在第一个词之前，听到词组后再标记。');return;}
  const start=phraseStart(end);
  resetList();
  marks.push({kind:'phrase',a:start,b:end,raw,reason:'',width:phraseLength});
  window.studyLog?.add('marks',1);
  render();
  report('已记下 '+(end-start+1)+' 个词 · 原声 '+stamp(words[start][0]));
  save();
}
$('mark').onclick=markPhrase;
// Keys on the listening page. The arrows do what arrows do: up and down move through the list in
// front (the marked places, or the vocabulary entries), left and right move back and forward in
// the audio. Space marks; Shift+Space plays or pauses, and in a review it plays the place that is open.
function playKey(){
  const view=$('listening').dataset.view, st=view==='review'&&expanded?held(expanded):null;
  if(clipLoop){stopLoop();audio.pause();}
  else if(!audio.paused)audio.pause();
  else if(view==='review'&&expanded){
    if(redo===expanded||!practised(expanded))loopExcerpt(expanded,...placeSpan(expanded));
    else playExcerpt(...(st.span||placeSpan(expanded)));
  }
  else toggle();
}
function stepPlace(delta){
  const visible=leads.filter(m=>filter==='all'||m===expanded||practised(m)===(filter==='done')).reverse();
  const next=visible[visible.indexOf(expanded)+delta];
  if(!next)return;
  expanded=next;detailOpen=true;redo=null;render();
  // The row keeps the keyboard, so the arrow can be pressed again; Enter on it starts the typing.
  $('marks').querySelector('[aria-current="true"]')?.focus({preventScroll:true});
}
function stepEntry(delta){
  const rows=[...$('lex-list').querySelectorAll('.lex-row')], next=rows[rows.findIndex(r=>r.hasAttribute('aria-current'))+delta];
  if(!next)return;
  next.click();next.focus({preventScroll:true});next.scrollIntoView({block:'nearest'});
}
window.addEventListener('keydown',event=>{
  if($('listening').hidden || event.defaultPrevented || event.isComposing ||
     event.metaKey || event.ctrlKey || event.altKey)return;
  const target=event.target, typing=target instanceof Element && target!==$('seek') &&
     (target.isContentEditable || target.closest('input,select,textarea'));
  if(event.shiftKey){
    // Shift+Space works while typing too, so a place can be heard again without leaving the box.
    if(event.code==='Space'&&!(typing&&!target.closest('.heard-input'))){event.preventDefault();if(!event.repeat)playKey();}
    return;
  }
  if(typing)return;
  const view=$('listening').dataset.view;
  switch(event.code){
    case 'ArrowUp':
    case 'ArrowDown':
      if(view==='chapters')return;
      event.preventDefault();
      (view==='review'?stepPlace:stepEntry)(event.code==='ArrowDown'?1:-1);
      break;
    case 'Space':
      if(audio.paused && target instanceof Element && target.closest('.shelf-toolbar button'))return;
      event.preventDefault();
      if(!event.repeat)markPhrase();
      break;
    case 'ArrowLeft':
    case 'ArrowRight':
      event.preventDefault();
      if(!event.repeat){
        if(event.code==='ArrowLeft')skipBack();else skipForward();
      }
      break;
  }
});

const glossary=MATERIAL.glossary||[];
function analyze(m){
  const [sa,sb]=groups[groupAt[m.b]];
  const a=m.kind==='range'?m.a:sa,b=m.kind==='range'?m.b:sb;
  const rate=Math.round(groupRate([a,b]));
  const selected=words.slice(m.a,m.b+1).map(w=>w[2]).join(' ').toLowerCase();
  const terms=glossary.filter(([term])=>selected.includes(term)).map(g=>g[1]).slice(0,3);
  const numeric=/\d|\b(million|billion|thousand|hundred|percent|dollars|fifteen|fifty)\b/i.test(selected);
  const fast=b-a>=3 && rate>baseline*1.15;
  const hint=terms.length?terms.join('；'):numeric?'含数字或金额，可分开听数值和单位。':fast?'此处比本节的典型语速快，可用 0.85× 比较。':'先回放再对照文本：认识这些词却没听出，可留意连读；每个词都听清，再检查句意。';
  return {rate,hint,tag:terms.length?'含术语':numeric?'含数字':fast?'语速偏快':null};
}
function stopAtBoundary(){
  const boundary=reviewEnd ?? activeChapter?.[2];
  if(boundary==null || audio.currentTime<boundary) return false;
  if(reviewEnd===null){
    resumeAt=boundary;
    report('选段已听完 · '+activeChapter[3]);
    activeChapter=null;
  }
  audio.pause();
  if(clipLoop&&reviewEnd!==null&&!loopTimer)loopTimer=setTimeout(repeatClip,LOOP_GAP);
  return true;
}
const looping=()=>!$('listening').hidden&&$('listening').dataset.view==='review'&&expanded===clipLoop.m&&(redo===expanded||!practised(expanded));
function repeatClip(){
  loopTimer=0;
  if(!clipLoop)return;
  if(!looping()||!(audio.paused||audio.ended)){stopLoop();return;}
  playExcerpt(clipLoop.first,clipLoop.last,true);
}
function paintLoop(){
  const button=$('mark-detail').querySelector('.listen-clip');
  if(button){button.textContent=clipLoop?'■ 停止播放':'▶ 听这一段';button.setAttribute('aria-pressed',String(!!clipLoop));}
  paint();audio.dispatchEvent(new Event('looping'));
}
// Ending the repeating does not cut the pass being heard; whoever wants silence pauses as well.
function stopLoop(){
  if(!clipLoop&&!loopTimer)return;
  clipLoop=null;clearTimeout(loopTimer);loopTimer=0;paintLoop();
}
function loopExcerpt(m,first,last){
  playExcerpt(first,last);
  clipLoop={m,first,last};paintLoop();
}
function scheduleReviewStop() {
  clearTimeout(reviewTimer);
  const boundary=reviewEnd ?? activeChapter?.[2];
  if(boundary==null || audio.paused || audio.seeking || stopAtBoundary()) return;
  const remaining=boundary-audio.currentTime;
  reviewTimer=setTimeout(scheduleReviewStop,Math.max(12,remaining*1000/audio.playbackRate));
}
for(const event of ['playing','seeked','ratechange']) audio.addEventListener(event,scheduleReviewStop);
for(const event of ['pause','waiting','seeking','ended']) audio.addEventListener(event,()=>clearTimeout(reviewTimer));
function playExcerpt(first,last,again){
  if(!again)stopLoop();
  if(reviewEnd===null)resumeAt=audio.currentTime;
  const start=words[first][0], end=words[last][1];
  // A word's timestamp tends to sit a little after its first sound and before its last, and in quick
  // speech there is no gap to pad into, so a clip cut at the timestamps loses its first word (only the tail
  // of it is heard). The clip therefore starts a quarter of a second early,
  // though never before the last part of the word in front, and never less than 0.12 s early; the
  // end is treated the same way. A sliver of the neighbouring word is the price of hearing every word asked for.
  const before=first>0?words[first-1]:null, after=last+1<words.length?words[last+1]:null;
  const lead=Math.min(start-.12,Math.max(start-.25,before?before[0]+.6*(before[1]-before[0]):0));
  const tail=Math.max(end+.08,Math.min(end+.2,after?after[0]+.35*(after[1]-after[0]):duration));
  $('resume').hidden=false;
  window.speechSynthesis?.cancel();
  reviewEnd=Math.min(duration,tail);
  audio.currentTime=Math.max(0,lead);
  startPlaying();
}
// Dictation review. A marked place is first heard without its text and typed as heard; only then is the text shown, word by word against what was typed.
// Marks made within one sentence are reviewed as one place: the sentence is listed once and heard as one stretch.
const sentenceStart=i=>{while(i>0&&!endsSentence(words[i-1][2]))i--;return i;};
let placeOf=new Map(), leads=[];
function gatherPlaces(){
  const by=new Map();
  marks.forEach((m,order)=>{
    const key=m.kind==='range'?'range'+order:sentenceStart(m.b);
    if(!by.has(key))by.set(key,{list:[],recent:order});
    const place=by.get(key);place.list.push(m);place.recent=order;
  });
  placeOf=new Map();
  // A place stands in the list where its most recent mark would.
  leads=[...by.values()].sort((x,y)=>x.recent-y.recent).map(({list})=>{
    list.sort((x,y)=>x.a-y.a||x.b-y.b);
    for(const m of list)placeOf.set(m,list);
    return list[0];
  });
}
const placeMarks=m=>placeOf.get(m)||[m];
const leadOf=m=>placeMarks(m)[0];
// What was typed for a place is kept on every mark in it, so it survives a mark being moved or removed.
const held=m=>{const list=placeMarks(m);return list.find(x=>x.heard&&x.span)||list.find(x=>x.seen||x.reason)||list[0];};
const keep=(m,fields)=>{for(const x of placeMarks(m))Object.assign(x,fields);};
const practised=m=>placeMarks(m).some(x=>x.seen||x.reason);
function recentPlaces(n){gatherPlaces();return leads.slice(-n).reverse();}
const clauseEnd=word=>/[.,;:!?…—]["’”')]*$/.test(word);
// The stretch to listen to: the marked words with the clause around them, short enough to type.
function drillSpan(m){
  if(m.kind==='range')return [m.a,m.b];
  let a=m.a,b=m.b;
  while(a>0 && !endsSentence(words[a-1][2]) && m.a-a<6 && !(m.a-a>=3 && clauseEnd(words[a-1][2])))a--;
  while(b<words.length-1 && !endsSentence(words[b][2]) && b-m.b<3 && !(b-m.b>=1 && clauseEnd(words[b][2])))b++;
  return [a,b];
}
// Figures are compared as they are said, so "25" in the transcript matches a typed "twenty five".
const ones='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens='twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
function spoken(t){
  if(!/^\d{1,4}$/.test(t))return [t];
  const n=Number(t), under100=x=>x<20?[ones[x]]:[tens[Math.floor(x/10)-2],...(x%10?[ones[x%10]]:[])];
  if(n<100)return under100(n);
  if(n<1000)return [ones[Math.floor(n/100)],'hundred',...(n%100?under100(n%100):[])];
  if(n>=1100&&n<2100&&n%100&&Math.floor(n/100)!==20)return [...under100(Math.floor(n/100)),...(n%100<10?['oh',ones[n%100]]:under100(n%100))];
  if(n>=2010&&n<2100)return ['twenty',...under100(n%100)];
  return [t];
}
const heardTokens=text=>text.toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z0-9'?]+/g,' ').split(' ').map(t=>t.replace(/^'+|'+$/g,'')).filter(Boolean).flatMap(spoken);
const smallWords=new Set("a an the of to and or but for from at as in on by with that than then them they it its is are was were be been am do does did have has had can could would should will i you he she we us our your his her my me if so not no there here this these those which who what when where".split(' '));
// What kind of word was missed: small words go with weak forms and linking, long ones with vocabulary and word stress.
function wordKind(i){
  const t=heardTokens(words[i][2]).join(' ');
  if(/\d/.test(words[i][2])||/^(hundred|thousand|million|billion|percent)$/.test(t))return '数字';
  if(glossary.some(([term])=>t.includes(term)))return '术语';
  if(smallWords.has(t)||(t.includes("'")&&t.length<=7))return '小词';
  return ((t.replace(/e$/,'').match(/[aeiouy]+/g)||[]).length>=3)?'长词':'普通词';
}
// How many letters apart two spellings are.
const slips=(x,y)=>{const row=[...Array(y.length+1).keys()];for(let i=1;i<=x.length;i++){let diagonal=row[0];row[0]=i;for(let j=1;j<=y.length;j++){const up=row[j];row[j]=Math.min(up+1,row[j-1]+1,diagonal+(x[i-1]!==y[j-1]));diagonal=up;}}return row[y.length];};
const compared=new Map();
// The same comparison as judged by the coach (OpenAI, or Claude without an OpenAI key), which replaces the one worked out here once it arrives.
// It is kept on the mark (`ai`), so a place is only ever sent once for what was typed in it.
const judged=new Map(), unjudged=new Map();
function adopt(span,text,ai){
  const state=new Map(), local=compared.get(span.join('-')+'|'+text);
  for(let i=span[0];i<=span[1];i++)state.set(i,local?.state.get(i)||['miss','','']);
  for(const w of Array.isArray(ai.words)?ai.words:[]){
    const i=span[0]+w.n-1;
    if(!Number.isInteger(w.n)||i<span[0]||i>span[1])continue;
    state.set(i,w.status==='ok'?['ok','','']:w.status==='heard_as'&&w.typed?['wrong',w.typed,'']:['miss','','']);
  }
  // What was typed is coloured from the verdict: a typed word is right if it is one of the words judged right.
  const right=[],beyond=(Array.isArray(ai.outside)?ai.outside:[]).flatMap(t=>heardTokens(String(t)));
  for(const [i,st] of state)if(st[0]==='ok')right.push(...heardTokens(words[i][2].replace(/\?/g,'')));
  const take=(pool,t)=>{let at=pool.indexOf(t);if(at<0)at=pool.findIndex(x=>x[0]===t[0]&&Math.min(x.length,t.length)>=4&&slips(x,t)<=2);if(at<0)return false;pool.splice(at,1);return true;};
  const typed=heardTokens(text).map(t=>{const ok=take(right,t);return {t,ok,over:!ok&&take(beyond,t)};});
  const lines=(Array.isArray(ai.findings)?ai.findings:[]).filter(f=>f&&f.label&&f.note).map(f=>({label:f.label,items:f.words?[{en:f.words,as:f.typed||''}]:undefined,note:f.note}));
  const result={state,typed,right:[...state.values()].filter(st=>st[0]==='ok').length,total:state.size,lines,main:ai.main||lines[0]?.label||'词都听对了'};
  judged.set(span.join('-')+'|'+text,result);
  return result;
}
// Align what was typed with the transcript: each transcript word is heard right, heard as something else, or missed.
function compareHeard(span,text){
  const key=span.join('-')+'|'+text;
  if(judged.has(key))return judged.get(key);
  if(compared.has(key))return compared.get(key);
  const want=[],got=heardTokens(text);
  for(let i=span[0];i<=span[1];i++)for(const t of heardTokens(words[i][2].replace(/\?/g,'')))want.push([t,i]);
  const same=(x,y)=>x===y||x.replace(/'/g,'')===y.replace(/'/g,'');
  // A typed word that resembles the transcript word is paired with it, so the comparison shows what it was heard as.
  const near=(x,y)=>x[0]===y[0]&&Math.min(x.length,y.length)>=4&&slips(x,y)<=2;
  const alike=(x,y)=>x.split("'")[0]===y.split("'")[0]||(x.length>2&&y.length>2&&(x.slice(0,3)===y.slice(0,3)||x.slice(-3)===y.slice(-3)))||near(x,y);
  // A long word typed with a letter or two out of place was heard; it is a spelling slip, not a listening one.
  const spelt=(x,y)=>Math.min(x.length,y.length)>=6&&x[0]===y[0]&&x.at(-1)===y.at(-1)&&slips(x,y)<=(x.length>=10?2:1);
  // Pairing two words that have nothing in common costs more than a miss, so a word that was typed
  // exactly is matched to itself rather than pushed onto its neighbour ("can" for "you can" is a
  // missed "you" and a "can" heard right, not "you" heard as "can").
  const swap=(x,y)=>same(x,y)?0:y==='?'?.9:spelt(x,y)?.2:alike(x,y)?.5:1.25;
  const n=want.length,k=got.length,d=[];
  for(let i=0;i<=n;i++)d[i]=[i];
  for(let j=1;j<=k;j++)d[0][j]=j;
  for(let i=1;i<=n;i++)for(let j=1;j<=k;j++)
    d[i][j]=Math.min(d[i-1][j-1]+swap(want[i-1][0],got[j-1]),d[i-1][j]+1,d[i][j-1]+1);
  const parts=new Map(),typed=got.map(t=>({t,ok:false}));
  const note=(index,result,as,slip,loose)=>{const e=parts.get(index)||{ok:0,all:0,as:[],slip:''};e.all++;if(result==='ok')e.ok++;if(slip)e.slip=slip;else if(as&&as!=='?')e.as.unshift(as);if(loose)e.loose=true;parts.set(index,e);};
  let i=n,j=k;
  while(i>0||j>0){
    if(i>0&&j>0&&Math.abs(d[i][j]-d[i-1][j-1]-swap(want[i-1][0],got[j-1]))<1e-9){
      const exact=same(want[i-1][0],got[j-1]), hit=exact||spelt(want[i-1][0],got[j-1]);
      note(want[i-1][1],hit?'ok':'off',hit?'':got[j-1],hit&&!exact?got[j-1]:'',!hit&&got[j-1]!=='?'&&!alike(want[i-1][0],got[j-1]));typed[j-1].ok=hit;typed[j-1].paired=true;i--;j--;
    }else if(i>0&&Math.abs(d[i][j]-d[i-1][j]-1)<1e-9){note(want[i-1][1],'off');i--;}
    else j--;
  }
  // The clip runs a little past its ends, so words typed from just outside it were heard, not misheard.
  const outside=(from,step)=>{const out=[];for(let w=from;w>=0&&w<words.length&&out.length<6;w+=step){const t=heardTokens(words[w][2].replace(/\?/g,''));out.push(...(step>0?t:t.reverse()));}return out;};
  let edge=k;while(edge>0&&!typed[edge-1].paired)edge--;
  outside(span[1]+1,1).every((t,x)=>edge+x<k&&(same(t,got[edge+x])||near(t,got[edge+x]))&&(typed[edge+x].over=true));
  edge=0;while(edge<k&&!typed[edge].paired)edge++;
  outside(span[0]-1,-1).every((t,x)=>edge-1-x>=0&&(same(t,got[edge-1-x])||near(t,got[edge-1-x]))&&(typed[edge-1-x].over=true));
  const state=new Map();let right=0;
  for(const [index,e] of parts){const s=e.ok===e.all?'ok':e.as.length?'wrong':'miss';state.set(index,[s,e.as.join(' '),s==='ok'?e.slip:'']);if(s==='ok')right++;}
  // Words run together are often heard as one. Where a typed word was paired with a word it does
  // not resemble and the words next to that one were not typed at all, the typed word stands for
  // the whole stretch (up to three words): "and the" heard as "in", not "and" missed and "the" as "in".
  for(const [index,e] of parts){
    const here=state.get(index);
    if(!e.loose||here[0]!=='wrong'||here[3])continue;
    let a=index,b=index;
    const free=i=>i>=span[0]&&i<=span[1]&&state.get(i)?.[0]==='miss'&&!endsSentence(words[Math.min(i,index)][2]);
    while(b-a<2&&free(a-1))a--;
    while(b-a<2&&free(b+1))b++;
    if(a===b)continue;
    for(let i=a;i<=b;i++)state.set(i,['wrong',here[1],'',[a,b]]);
  }
  const result={state,typed,right,total:parts.size};
  compared.set(key,result);return result;
}
// Where a place was lost, read off the comparison rather than asked for: which kinds of word went wrong, whether they
// were heard as something else, and whether a run of words was dropped together.
const kindOrder=['数字','术语','长词','小词','普通词'];
function diagnose(span,result){
  if(result.lines)return {main:result.main,lines:result.lines};
  const off=[];
  for(let i=span[0];i<=span[1];i++){const s=result.state.get(i);if(s&&s[0]!=='ok')off.push(i);}
  const clean=i=>words[i][2].replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9%]+$/g,'');
  const slipped=[];
  for(let i=span[0];i<=span[1];i++)if(result.state.get(i)?.[2])slipped.push({en:clean(i),as:result.state.get(i)[2],verb:'你打的 '});
  const spelling=slipped.length?[{label:'拼写',items:slipped,note:'词听出来了，只是拼写有出入，算听对。'}]:[];
  const rate=groupRate(span), fast=span[1]-span[0]>=3&&rate>baseline*1.15;
  const speed=fast?{label:'语速',note:'这一段约 '+Math.round(rate)+' 词/分，比这份资料平常的 '+Math.round(baseline)+' 快。'}:null;
  if(!off.length)return {main:'词都听对了',lines:[{label:'词都听对了',note:'当时按下标记，多半是'+(fast?'语速':'语速或句意')+'没跟上，不是哪个词没听出来。'},...spelling,...(speed?[speed]:[])]};
  // Four or more words missed in a row is losing the thread, not four separate problems.
  const runs=[];
  for(const i of off){const last=runs[runs.length-1];if(last&&i===last[1]+1)last[1]=i;else runs.push([i,i]);}
  const dropped=runs.filter(([a,b])=>b-a>=3), inRun=i=>dropped.some(([a,b])=>i>=a&&i<=b);
  const lines=dropped.map(([a,b])=>({label:'连着没跟上',items:[{en:words.slice(a,b+1).map((_,k)=>clean(a+k)).join(' ')}],
    note:'从 '+clean(a)+' 开始连着 '+(b-a+1)+' 个词没打出来：前一个词没反应过来，后面就跟着掉了。'}));
  // The same sounds typed with the gaps in other places ("not a tall" for "not at all") is linking, whatever the words are.
  const letters=t=>t.toLowerCase().replace(/[^a-z0-9]/g,''), joined=new Set();
  for(const i of off){
    const group=result.state.get(i)[3];
    if(!group||group[0]!==i||inRun(i))continue;
    const at=[];for(let k=group[0];k<=group[1];k++){at.push(k);joined.add(k);}
    lines.push({label:'连读',items:[{en:at.map(clean).join(' '),as:result.state.get(i)[1]}],note:'这几个词连在一起读，你听成了一个词。回放时把它们当成一个整体来听。'});
  }
  for(const [a,b] of runs){
    if(b-a>=3)continue;
    const at=[];for(let i=a;i<=b;i++)at.push(i);
    if(at.some(i=>joined.has(i)))continue;
    const want=letters(at.map(clean).join('')), got=letters(at.map(i=>result.state.get(i)[0]==='wrong'?result.state.get(i)[1]:'').join(''));
    if(b>a&&want.length>=5&&slips(want,got)<=(want.length>=7?2:1)){
      for(const i of at)joined.add(i);
      lines.push({label:'连读',items:[{en:at.map(clean).join(' '),as:at.map(i=>result.state.get(i)[1]).filter(Boolean).join(' ')}],note:'音都听到了，只是词从别的位置切开了。把这几个词当成一个整体来听。'});
    }
  }
  const byKind=new Map();
  for(const i of off)if(!inRun(i)&&!joined.has(i)){const k=wordKind(i);byKind.set(k,[...(byKind.get(k)||[]),i]);}
  for(const k of kindOrder){
    const at=byKind.get(k);if(!at)continue;
    const as=i=>result.state.get(i)[0]==='wrong'?result.state.get(i)[1]:'';
    const anyAs=at.some(as);
    let items=at.map(i=>({en:clean(i),as:as(i)})), note;
    if(k==='小词'){
      // A small word is shown with the word before it, the way it is actually said.
      items=at.map(i=>({lead:i>span[0]&&!at.includes(i-1)?clean(i-1):'',en:clean(i),as:as(i),glue:at.includes(i+1)}));
      note='这类词读得轻，和前后的词连成一串，听不出单独的词。';
    }else if(k==='数字')note=anyAs?'数字听成了别的，回放时把数值和单位分开听。':'数字没抓到，回放时把数值和单位分开听。';
    else if(k==='术语'){
      const meaning=at.map(i=>glossary.find(([term])=>heardTokens(words[i][2]).join(' ').includes(term))?.[1]).filter(Boolean);
      note=[...new Set(meaning)].join('；')||'这是这份资料里的术语。';
    }else if(k==='长词')note=anyAs?'音听到了一部分，没对上词。':'整个词没抓到。';
    else note=anyAs?'听成了相近的音。':'没抓到，回放时留意它和前后的词是不是连在一起读的。';
    lines.push({label:k,items,note});
  }
  lines.push(...spelling);
  if(speed)lines.push(speed);
  const lost=dropped.reduce((n,[a,b])=>n+b-a+1,0);
  let main='整段没跟上';
  if(lost*2<off.length&&joined.size*2>=off.length-lost)main='连读';
  else if(lost*2<off.length)main=kindOrder.reduce((best,k)=>(byKind.get(k)?.length||0)>(byKind.get(best)?.length||0)?k:best,kindOrder.find(k=>byKind.has(k)));
  return {main,lines};
}
// The stretch for a place with several marks runs from the first mark's clause to the last one's.
// Every place that has been typed and has no verdict yet waits in one queue for the coach. They are
// sent one at a time, the place open on screen first and then the most recent, with no time limit:
// a busy coach is waited out, a lost connection is tried again after a growing pause, and only a
// missing key or an account problem stops the queue until "try again" is pressed.
const judgeKey=m=>{const st=held(m);return st.heard&&st.span?st.span.join('-')+'|'+st.heard:'';};
let judgingNow='', judgeStopped='', judgeFails=0, judgeTimer=null;
function judgeQueue(){
  if(!listeningCoach.canAsk)return [];
  const waiting=leads.filter(m=>{const key=judgeKey(m);return key&&!judged.has(key)&&!unjudged.has(key);}).reverse();
  const open=waiting.indexOf(expanded);
  if(open>0)waiting.unshift(...waiting.splice(open,1));
  return waiting;
}
async function runJudges(){
  if(judgingNow||judgeStopped||judgeTimer)return;
  const m=judgeQueue()[0];
  if(!m)return;
  const st=held(m), key=judgeKey(m);
  judgingNow=key;
  const [from]=reviewContext(placeMarks(m)[0]), [,to]=reviewContext(placeMarks(m).at(-1));
  const text=(a,b)=>words.slice(a,b+1).map((_,k)=>studyWord(a+k)).join(' ');
  const played=[];for(let i=st.span[0];i<=st.span[1];i++)played.push({n:i-st.span[0]+1,word:studyWord(i)});
  const reply=await listeningCoach.analyse({sentence:text(Math.min(from,st.span[0]),Math.max(to,st.span[1])),played,typed:st.heard});
  judgingNow='';
  const later=ms=>{judgeTimer=setTimeout(()=>{judgeTimer=null;runJudges();},ms);};
  if(reply.busy){later(2000);return;}
  if(reply.analysis){
    judgeFails=0;
    if(marks.includes(st)){
      compareHeard(st.span,st.heard);
      adopt(st.span,st.heard,reply.analysis);
      keep(m,{ai:{for:st.heard,span:st.span,...reply.analysis}});
      save();
    }
  }else if(reply.issue==='key'||reply.issue==='account')judgeStopped=reply.issue;
  else if(reply.issue==='format')unjudged.set(key,'format');
  else later(Math.min(120000,5000*2**judgeFails++));
  const focused=document.activeElement?.closest?.('#mark-detail');
  render();
  if(focused)$('mark-detail').querySelector('.next-mark:not(:disabled)')?.focus({preventScroll:true});
}
// What the vocabulary page is built from: the stretches that were typed in a dictation review and
// did not come out right, each with what was typed in its place. A place that has not been
// practised, or was only looked at, gives nothing.
function dictationMisses(){
  gatherPlaces();
  const out=[];
  for(const lead of leads){
    const st=held(lead);
    if(!st.heard||!st.span)continue;
    const result=compareHeard(st.span,st.heard), off=[];
    for(let i=st.span[0];i<=st.span[1];i++){const s=result.state.get(i);if(s&&s[0]!=='ok')off.push(i);}
    for(let k=0;k<off.length;){
      let end=k;
      while(end+1<off.length&&off[end+1]===off[end]+1)end++;
      const a=off[k], b=off[end], run=off.slice(k,end+1);
      // Small words on their own say little, so their entry is named with the word before them.
      const small=run.every(i=>wordKind(i)==='小词'), as=run.filter(i=>{const g=result.state.get(i)[3];return !g||g[0]===i;}).map(i=>result.state.get(i)[1]).filter(Boolean).join(' ');
      // One small word that was simply left out (an "and", an "uh", an "a") is not a vocabulary entry;
      // those are counted in the summary of the review page instead.
      if(!(small&&run.length===1&&!as))out.push({a,b,from:small&&a>0&&!endsSentence(words[a-1][2])?a-1:a,as,lead});
      k=end+1;
    }
  }
  return out;
}
const waitingPlaces=()=>leads.filter(m=>{const st=held(m);return !(st.heard&&st.span);}).length;
const refreshLexicon=()=>renderLearningItems(dictationMisses(),waitingPlaces());
function placeSpan(m){
  const list=placeMarks(m);
  return [drillSpan(list[0])[0],Math.max(...list.map(x=>drillSpan(x)[1]))];
}
for(const m of marks)if(m.ai&&m.heard&&m.span&&m.ai.for===m.heard)adopt(m.span,m.heard,m.ai);
let redo=null, playOnOpen=false;
const drafts=new WeakMap();
// The list of places is one scrolling column, so a "page" holds them all.
const pageSize=1e6;
let listPage=0, filter='all', expanded=null;
const kinds={point:'单词',phrase:'词组',range:'段落'};
let detailOpen=false;
function showStudyView(view){
  if(blindListening)view='chapters';
  const changed=$('listening').dataset.view!==view;
  for(const [name,panel,tab] of [['chapters','chapter-panel','listen-chapters'],['review','review-panel','listen-review'],['vocabulary','lexicon','listen-vocab']]){
    $(panel).hidden=name!==view;
    $(tab).setAttribute('aria-pressed',String(name===view));
    if(changed&&name===view)enter($(panel));
  }
  // Review and vocabulary are fixed workspaces with the slim player on top; the styles follow this.
  $('listening').dataset.view=view;
  if(view!=='chapters')scrollTo(0,0);
  dispatchEvent(new Event('resize'));
  window.chromeState?.();
}
$('listen-chapters').onclick=()=>showStudyView('chapters');
$('listen-review').onclick=()=>showStudyView('review');
$('listen-vocab').onclick=()=>showStudyView('vocabulary');
// The count beside the filter opens the summary of difficulties; a click anywhere else closes it.
// In a narrow window the summary sits below the whole list, so it is brought into view.
$('list-progress').onclick=()=>{
  const box=$('overview');
  if(box.hidden)return;
  box.open=!box.open;
  if(box.open)box.scrollIntoView({block:'nearest'});
};
document.addEventListener('click',event=>{
  if($('overview').open&&!event.target.closest('#overview,#list-progress'))$('overview').open=false;
});
function resetList(){ listPage=0;filter='all';expanded=null;detailOpen=false; }
function goToPage(page){ listPage=page;expanded=null;detailOpen=false;render(); }
$('prev').onclick=()=>goToPage(listPage-1);
$('next').onclick=()=>goToPage(listPage+1);
$('pages').onchange=e=>goToPage(Number(e.target.value));
for(const tab of document.querySelectorAll('[data-filter]')){
  tab.onclick=()=>{filter=tab.dataset.filter;goToPage(0);};
}
function markPreview(m,context=6){
    const preview=node('span',undefined,'preview');
    preview.lang='en';
    const text=(from,to)=>words.slice(from,to+1).map((_,i)=>studyWord(from+i)).join(' ');
    const previewStart=Math.max(0,m.a-context), previewEnd=Math.min(words.length-1,m.b+context);
    if(previewStart<m.a) preview.append((previewStart?'… ':'')+text(previewStart,m.a-1)+' ');
    const target=m.b-m.a<9 ? text(m.a,m.b) : text(m.a,m.a+3)+' … '+text(m.b-3,m.b);
    preview.append(node('mark',target));
    if(previewEnd>m.b) preview.append(' '+text(m.b+1,previewEnd)+(previewEnd<words.length-1?' …':''));
    return preview;
}
function placePreview(list,context=3){
    if(list.length===1)return markPreview(list[0],context);
    const preview=node('span',undefined,'preview');preview.lang='en';
    const from=Math.max(0,list[0].a-context), to=Math.min(words.length-1,list[list.length-1].b+context);
    const marked=i=>list.some(x=>i>=x.a&&i<=x.b);
    // A long stretch keeps its two ends, where the first and last marks are.
    const shown=i=>to-from<16||i-from<7||to-i<7;
    if(from)preview.append('… ');
    let run=null,cut=false;
    for(let i=from;i<=to;i++){
      if(!shown(i)){if(!cut)preview.append('… ');cut=true;run=null;continue;}
      if(marked(i)){
        if(!run){run=node('mark');preview.append(run);}else run.append(' ');
        run.append(studyWord(i));
      }else{run=null;preview.append(studyWord(i));}
      if(!(marked(i)&&i<to&&marked(i+1)&&shown(i+1)))preview.append(' ');
    }
    if(to<words.length-1)preview.append('…');
    return preview;
}
function markSummary(m,tag){
    const trigger=node(tag,undefined,'mark-row');
    const list=placeMarks(m), st=held(m);
    const time=node('time',stamp(words[list[0].a][0]),'row-time');
    if(practised(m))trigger.append(time,placePreview(list));
    else trigger.append(time,node('span','还没练'+(list.length>1?' · '+list.length+' 处标记':''),'preview unseen'));
    if(st.heard&&st.span){const c=compareHeard(st.span,st.heard);trigger.append(node('span',c.right+'/'+c.total,'confirmed'+(c.right===c.total?' full':'')));}
    return trigger;
}
function makeRow(m){
    const entry=node('article',undefined,'item');
    const trigger=markSummary(m,'button');
    if(expanded===m)trigger.setAttribute('aria-current','true');
    trigger.setAttribute('aria-controls','mark-detail');
    trigger.onclick=()=>openMark(m);
    entry.append(trigger);
    return entry;
}
function openMark(m){
  showStudyView('review');
  gatherPlaces();m=leadOf(m);
  if(redo!==m)redo=null;
  expanded=m;detailOpen=true;render();
  if(blindListening){$('blind-toggle').focus();return;}
  const detail=$('mark-detail'), box=detail.querySelector('.heard-input');
  if(box&&playOnOpen){const [a,b]=placeSpan(m);loopExcerpt(m,a,b);}
  playOnOpen=false;
  const top=detail.getBoundingClientRect().top;
  if(top<document.querySelector('header').offsetHeight || top+140>innerHeight)
    detail.scrollIntoView({block:'start'});
  (box||detail.querySelector('.replay-sentence'))?.focus({preventScroll:true});
}
function makeDetail(m,visible){
    const body=node('div',undefined,'item-body');
    const back=node('button','‹ 返回标记列表','back-to-marks');
    back.onclick=()=>{
      detailOpen=false;render();
      $('marks').querySelector('[aria-current="true"]')?.focus();
    };
    const position=visible.indexOf(m);
    const move=(step)=>{
      const index=position+step;
      listPage=Math.floor(index/pageSize);
      openMark(visible[index]);
    };
    const navigation=node('div',undefined,'review-stepper');
    const previous=node('button','‹'),next=node('button','›');
    previous.setAttribute('aria-label','上一条标记');next.setAttribute('aria-label','下一条标记');
    previous.disabled=position===0;next.disabled=position===visible.length-1;
    previous.onclick=()=>move(-1);next.onclick=()=>move(1);
    navigation.append(previous,node('span',(position+1)+' / '+visible.length),next);
    const heading=node('div',undefined,'entry-head');
    const list=placeMarks(m), st=held(m);
    const stood=st.heard&&st.span?compareHeard(st.span,st.heard):null;
    const when=node('span',stamp(words[list[0].a][0])+(list.length>1?' · 这一句里的 '+list.length+' 处标记':'')+(redo===m?' · 再练一遍':!practised(m)?' · 还没练':stood?' · 听对 '+stood.right+' / '+stood.total:' · 看过原文'),'entry-when');
    heading.append(node('h2','原句复习'),when,navigation);
    const neighbor=visible[position+1]||visible[position-1]||null;
    const remove=node('button',list.length>1?'移除这 '+list.length+' 处标记':'移除','remove');
    remove.onclick=()=>{
      expanded=neighbor;
      if(neighbor)listPage=Math.floor((position+1<visible.length?position:position-1)/pageSize);
      marks=marks.filter(x=>!list.includes(x));render();save();
    };
    const again=()=>$('mark-detail').querySelector('.heard-input,.replay-sentence')?.focus({preventScroll:true});

    // Before the text is shown: listen, type what was heard, then reveal.
    if(!practised(m)||redo===m){
      const span=placeSpan(m);
      // The stretch repeats until it is stopped: one pass is rarely enough to type it all.
      const listen=node('button',clipLoop?.m===m?'■ 停止播放':'▶ 听这一段','replay-sentence listen-clip');
      listen.setAttribute('aria-pressed',String(clipLoop?.m===m));
      listen.onclick=()=>{
        if(clipLoop?.m===m){stopLoop();audio.pause();}
        else loopExcerpt(m,span[0],span[1]);
        box.focus({preventScroll:true});
      };
      const playback=node('div',undefined,'sentence-playback');
      playback.append(listen,node('span','约 '+Math.max(1,Math.round(words[span[1]][1]-words[span[0]][0]))+' 秒 · '+(span[1]-span[0]+1)+' 个词','meta'));
      const box=node('textarea',undefined,'heard-input');
      box.rows=1;box.lang='en';box.placeholder='打出你听到的内容，听不出的词用 ? 代替';
      box.autocomplete='off';box.spellcheck=false;box.setAttribute('autocorrect','off');box.setAttribute('autocapitalize','off');
      box.setAttribute('aria-label','你听到的内容');
      box.value=drafts.get(m)||'';
      // The box grows with a long stretch instead of scrolling sideways.
      const fit=()=>{box.style.height='auto';box.style.height=box.scrollHeight+2+'px';};
      box.oninput=()=>{drafts.set(m,box.value);fit();};
      requestAnimationFrame(fit);
      const reveal=typed=>{
        const text=typed?box.value.trim():'';
        keep(m,{seen:true});
        if(text){
          keep(m,{heard:text,span});
          // The day's log counts this place and how much of it was heard right.
          const scored=compareHeard(span,text);
          window.studyLog?.add('drills',1);window.studyLog?.add('right',scored.right);window.studyLog?.add('asked',scored.total);window.studyLog?.flush();
        }
        redo=null;drafts.delete(m);render();save();
        const d=$('mark-detail');(text&&d.querySelector('.next-mark:not(:disabled)')||d.querySelector('.replay-sentence'))?.focus({preventScroll:true});
      };
      box.onkeydown=event=>{
        if(event.isComposing)return;
        if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();reveal(true);}
      };
      const show=node('button','揭开对照','primary-action reveal'), skip=node('button',redo===m?'不练了':'直接看原文','skip-reveal');
      show.onclick=()=>reveal(true);skip.onclick=()=>reveal(false);
      const row=node('div',undefined,'drill-actions');row.append(show,skip,remove);
      body.append(back,heading,playback,box,row,
        node('p','这一段会反复播放，按 ⇧ 空格停下或再放，按回车揭开。每个词都尽量打出来，猜错也有用。','drill-hint'));
      return body;
    }

    // After the reveal: the sentence, what was typed against it, and why this place was missed.
    const span=st.heard&&st.span?st.span:null, result=span&&compareHeard(span,st.heard);
    let left=reviewContext(list[0])[0], right=reviewContext(list[list.length-1])[1];
    const marked=i=>list.some(x=>i>=x.a&&i<=x.b), movable=list.length===1&&m.kind!=='range';
    if(span){left=Math.min(left,span[0]);right=Math.max(right,span[1]);}
    const playback=node('div',undefined,'sentence-playback');
    const replay=node('button','▶ 回放整句','replay-sentence');
    replay.onclick=()=>playExcerpt(left,right);
    const part=span||placeSpan(m);
    if(part[0]>left||part[1]<right){
      const clip=node('button','▶ 再听这一段','replay-sentence');clip.onclick=()=>playExcerpt(part[0],part[1]);
      playback.append(clip);
    }
    const analysis=analyze(m);
    playback.append(replay,node('span',stamp(words[left][0])+' – '+stamp(words[right][1])+' · 约 '+analysis.rate+' 词/分，这份资料通常 '+Math.round(baseline)+' 词/分','meta'));
    const excerpt=node('p',undefined,'excerpt');excerpt.lang='en';
    const seen=new Set();
    for(let i=left;i<=right;i++){
      const state=result?(i<span[0]||i>span[1]?['out']:result.state.get(i)||['ok']):null;
      // Every word in the part that was played says how it went: right, heard as something else, or not typed.
      const cls=!state?'':state[0]==='ok'?' heard':state[0]==='out'?' unplayed':' unheard '+state[0];
      if(state)seen.add(state[0]);if(marked(i))seen.add('pressed');
      const heardAs=!state?'':state[0]==='wrong'?(state[3]?'和旁边的词连在一起，你听成：':'你听成：')+state[1]:state[0]==='miss'?'没打出来':state[0]==='ok'?'听对了':'';
      if(!movable&&m.kind!=='range'){
        // Several marks share this sentence, so a word is not a handle for moving any one of them.
        const w=node('span',studyWord(i),'token fixed'+cls);
        w.setAttribute('aria-pressed',String(marked(i)));if(heardAs)w.title=heardAs;
        excerpt.append(w,' ');
      }else if(m.kind!=='range'){
        const w=node('button',studyWord(i),'token'+cls);
        w.setAttribute('aria-pressed',String(marked(i)));
        w.title=(heardAs?heardAs+' · ':'')+(m.kind==='phrase'?'点这个词，把标记的结尾移到这里':'点这个词，把标记移到这里');
        w.dataset.index=i;
        w.onclick=()=>{
          // Existing five-word markers keep their original calibration width.
          if(m.kind==='phrase' && !m.width) m.width=5;
          m.a=m.kind==='phrase'?phraseStart(i,m.width):i;m.b=i;
          render();save();
          $('mark-detail').querySelector('[data-index="'+i+'"]')?.focus({preventScroll:true});
        };
        excerpt.append(w,' ');
      } else excerpt.append(i>=m.a&&i<=m.b?node('mark',studyWord(i)):document.createTextNode(studyWord(i)),' ');
    }
    const rows=node('dl',undefined,'heard-rows');
    const line=(label,...content)=>{const dd=node('dd');dd.append(...content);rows.append(node('dt',label),dd);};
    if(result){
      const said=node('span',undefined,'heard-said');said.lang='en';
      for(const t of result.typed){said.append(node('span',t.t,t.ok?'heard':t.over?'unplayed':'unheard'),' ');if(t.over)seen.add('out');}
      line('你听到的',said);
      const score=node('span',undefined,'heard-score');score.append(node('strong',result.right+' / '+result.total),' 个词听对');
      // The key is written in the marks it explains, and lists only the ones this sentence uses.
      const key=node('span',undefined,'heard-key');
      for(const [state,cls,label] of [['ok','heard','听对'],['wrong','unheard wrong','听成了别的'],['miss','unheard miss','没打出来'],['pressed','pressed','听的时候按下的'],['out','unplayed','这次没听的部分']])
        if(seen.has(state))key.append(node('span',label,cls));
      line('对照',score,key);
      // Where it was lost comes from the coach; nothing is asked of the listener. Until the verdict is in,
      // the colours above are the comparison worked out here, and this row only says it is on its way.
      const found=node('div',undefined,'found'), aiKey=span.join('-')+'|'+st.heard;
      const waiting=listeningCoach.canAsk&&!judged.has(aiKey)&&!unjudged.has(aiKey)&&!judgeStopped;
      const note=(text,button)=>{const row=node('p',undefined,'found-wait');row.append(node('span',text,'found-note'),...(button?[button]:[]));found.append(row);};
      if(waiting){
        // The open place goes to the head of the queue, so at most the one already out is ahead of it.
        note(judgingNow===aiKey?'正在分析这一处…':judgingNow?'排队等分析，前面还有 1 处。':judgeFails?'暂时连不上，过一会儿自动再试。':'正在分析这一处…');
      }else if(listeningCoach.canAsk&&!judged.has(aiKey)){
        const why=judgeStopped==='key'?'钥匙串里的密钥不可用':judgeStopped==='account'?'API 账户或额度有问题':'分析的回复没读出来';
        const again=node('button','再试一次','text-action');
        again.onclick=()=>{judgeStopped='';unjudged.delete(aiKey);render();};
        note(why+'，下面是本机的粗略对照。',again);
      }
      for(const f of waiting?[]:diagnose(span,result).lines){
        const row=node('p');row.append(node('i',f.label));
        let en;
        if(f.items){
          en=node('span',undefined,'found-words');en.lang='en';
          f.items.forEach((item,n)=>{
            if(item.lead)en.append(node('span',item.lead,'lead'),' ');
            en.append(item.en);
            if(item.as){const as=node('em',item.verb||'听成 ');const typed=node('span',item.as);typed.lang='en';as.append(typed);en.append(' ',as);}
            if(n<f.items.length-1)en.append(item.glue?' ':', ');
          });
        }
        const say=node('span');say.append(...(f.items?[en]:[]),node('span',f.note,'found-note'));
        row.append(say);found.append(row);
      }
      line('卡在哪里',found);
    }else line('对照',node('small','这一处没有打字，直接看了原文。点「再练一遍」先听再打，才能看出卡在哪里。'));
    if(transcriptNote(left,right))line('线索',transcriptNote(left,right));
    const retry=node('button','再练一遍','retry'), onward=node('button','下一处 →','primary-action next-mark');
    retry.onclick=()=>{redo=m;render();again();};
    onward.disabled=position===visible.length-1;
    onward.onclick=()=>{playOnOpen=true;move(1);};
    const foot=node('div',undefined,'drill-actions drill-foot');foot.append(onward,retry,remove);
    body.append(back,heading,excerpt,playback,rows,foot);return body;
}
function render(){
  const container=$('marks'), ticks=$('ticks');
  gatherPlaces();
  if(expanded)expanded=marks.includes(expanded)?leadOf(expanded):null;
  if(redo&&!marks.includes(redo))redo=null;
  const scrolled=container.scrollTop;
  container.replaceChildren(); ticks.replaceChildren();
  $('count').textContent=leads.length+' 处';
  $('blind-count').textContent='已标记 '+marks.length+' 条';
  $('empty').hidden=!!marks.length;
  $('overview').hidden=$('library').hidden=!marks.length;
  const signals={},totals={};
  for(const m of marks){
    totals[kinds[m.kind]]=(totals[kinds[m.kind]]||0)+1;
    const {tag}=analyze(m);
    if(tag)signals[tag]=(signals[tag]||0)+1;
    const dot=node('i');dot.style.left=100*words[m.a][0]/duration+'%';
    dot.style.width=100*(words[m.b][1]-words[m.a][0])/duration+'%';ticks.append(dot);
  }
  const visible=leads.filter(m=>filter==='all'||m===expanded||practised(m)===(filter==='done')).reverse();
  if(expanded&&visible.includes(expanded))listPage=Math.floor(visible.indexOf(expanded)/pageSize);
  const pages=Math.max(1,Math.ceil(visible.length/pageSize));
  listPage=clamp(listPage,0,pages-1);
  const start=listPage*pageSize;
  const currentPage=visible.slice(start,start+pageSize);
  if(!currentPage.includes(expanded))expanded=currentPage[0]||null;
  if(!expanded)detailOpen=false;
  $('library').classList.toggle('reading-mark',detailOpen);
  for(const [index,m] of currentPage.entries()){
    const row=makeRow(m);
    row.firstChild.dataset.row=index;
    container.append(row);
  }
  $('no-matches').hidden=!!visible.length;
  for(const tab of document.querySelectorAll('[data-filter]')) tab.setAttribute('aria-pressed',String(tab.dataset.filter===filter));
  $('pagination').hidden=pages<=1;
  const detail=$('mark-detail');
  detail.hidden=!expanded;
  // The place open on the right scrolls on its own: it keeps its position while the same place is
  // redrawn (the verdict arriving, say) and starts from the top when another place is opened.
  const read=detail.shown===expanded?detail.scrollTop:0;
  detail.replaceChildren(...(detail.hidden?[]:[makeDetail(expanded,visible)]));
  detail.scrollTop=read;
  // Another place, or the same place turning from typing to its answer, comes in gently; a redraw does not.
  const stage=expanded?(detail.querySelector('.heard-rows')?'answer':'typing'):'';
  if(expanded&&(detail.shown!==expanded||detail.stage!==stage))enter(detail.firstElementChild,6,280);
  detail.shown=expanded;detail.stage=stage;
  // The list keeps its place when it is redrawn, and moves only as far as it must to show the open row.
  container.scrollTop=scrolled;
  const open=container.querySelector('[aria-current="true"]');
  if(open&&container.clientHeight){
    // The foot of the list lies under the floating player, so "in view" stops short of it.
    const top=open.offsetTop, bottom=top+open.offsetHeight, clear=container.clientHeight-(parseFloat(getComputedStyle(container).paddingBottom)||0);
    if(top<container.scrollTop)container.scrollTop=top;
    else if(bottom>container.scrollTop+clear)container.scrollTop=bottom-clear;
  }
  const done=leads.filter(practised).length;
  // The queue for the coach starts itself whenever there is something in it, and says how far it has got.
  const typed=leads.filter(m=>judgeKey(m)).length, left=judgeQueue().length;
  $('list-progress').textContent=!leads.length?'':left?'分析 '+(typed-left)+' / '+typed:'练过 '+done+' / '+leads.length;
  // Repeating belongs to the place being typed: revealing it or opening another place ends it.
  if(clipLoop&&!looping())stopLoop();
  runJudges();
  window.chromeState?.();
  $('prev').disabled=listPage===0;$('next').disabled=listPage===pages-1;
  $('pages').replaceChildren();
  for(let i=0;i<pages;i++) $('pages').add(new Option(String(i+1),String(i)));
  $('pages').value=String(listPage);$('page-total').textContent='/ '+pages+' 页';
  const counts=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' '+v+' 条').join('，');
  // Across every place typed so far: how much was heard right, and what kind of word the rest were.
  let typedPlaces=0,heardRight=0,heardTotal=0;const offKinds={},lostAt={};
  for(const m of leads.map(held))if(m.heard&&m.span){
    const c=compareHeard(m.span,m.heard);typedPlaces++;heardRight+=c.right;heardTotal+=c.total;
    for(const [i,st] of c.state)if(st[0]!=='ok'){const k=wordKind(i);offKinds[k]=(offKinds[k]||0)+1;}
    const main=diagnose(m.span,c).main;lostAt[main]=(lostAt[main]||0)+1;
  }
  const dictation=typedPlaces?'听写对照：练过 '+typedPlaces+' 处，'+heardTotal+' 个词里听对 '+heardRight+' 个（'+Math.round(100*heardRight/Math.max(1,heardTotal))+'%）。没听对的词：'
    +(Object.entries(offKinds).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' '+v+' 个').join('，')||'没有'):'听写对照：还没有练过。';
  $('summary').textContent=marks.length?
    counts(totals)+(leads.length<marks.length?'，同一句里的合在一起，共 '+leads.length+' 处':'')+
    '\n自动线索：'+(counts(signals)||'暂无明确线索')+'\n'+dictation+(typedPlaces?'\n卡在哪里：'+Object.entries(lostAt).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' '+v+' 处').join('，'):'')
    :'听完后，在这里逐条回放和确认难点。';
  const top=Object.entries(lostAt).sort((a,b)=>b[1]-a[1])[0]?.[0];
  const practice={
    '连读':'把听错边界的那几个词当成一个整体跟读几遍，再回到原句里听。',
    '小词':'用 0.85× 听没听对的那几个小词，再切回 1×，注意它们和前后的词连在一起时的读法。',
    '长词':'把没听对的长词单独听几遍，看拼写、跟读，认准重音，再闭眼重听它所在的句子。',
    '术语':'先看一眼术语的意思，再回放它所在的句子，把读音和意思对上。',
    '数字':'回放后写下数值、单位和方向，再对照原句。',
    '普通词':'回放没听对的词所在的那半句，留意它和前后的词连在一起的读法。',
    '整段没跟上':'找到最早掉队的那个词，从它前面两三个词开始用 0.85× 重听，再切回 1×。',
    '词都听对了':'这些地方词都听得出，再听时试着听完一句，先在心里说出大意。',
    '实词':'先看这个词在句子里的意思，再回放它所在的那半句，把读音和意思对上。',
    '拼写':'这些词听得出来，只是拼写不熟，对照原文把拼写过一遍就行。'
  };
  refreshLexicon();
  if(top&&practice[top]) $('summary').textContent+='\n针对性练习：'+practice[top];
}
async function loadAudio() {
  // A simple local web server may ignore byte-range requests. A local blob
  // gives the player a seekable copy, including for repeated excerpt playback.
  if (location.protocol === 'file:') {
    audio.src=mediaBase+MATERIAL.media;
    return;
  }
  try {
    const response=await fetch(mediaBase+MATERIAL.media,{signal:audioRequest.signal});
    if (!response.ok) throw new Error('audio download');
    const blob=await response.blob();
    if(audioRequest.signal.aborted) return;
    audioURL=URL.createObjectURL(blob);
    audio.src=audioURL;
  } catch {report('媒体文件加载失败，请刷新重试。');}
}
render();applyBlindListening();
