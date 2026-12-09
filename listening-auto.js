'use strict';
const listeningCoach=(()=>{
  const bridge=window.webkit?.messageHandlers?.spoken;
  const families=new Set(['chunks','structure','words','quantities','asides','other']);
  const key=m=>m.a+'-'+m.b;
  const normalize=s=>s.toLowerCase().replace(/[‘’]/g,"'").replace(/[^a-z0-9']/g,' ').trim().replace(/\s+/g,' ');
  let enabled=false, cache={}, pending=new Map(), timer, running=false, issue='', failures=0, generation=0, revision=0;
  let single=new Set(),deferred={},before;
  const has=(obj,id)=>Object.prototype.hasOwnProperty.call(obj,id);
  // A note written before 2.51 says what to listen for but not what the words mean; it stays on
  // show until its replacement arrives, and counts as still to do.
  // So does one from 2.51 itself, whose focus was still named the old way (rev 2 names it by words and grammar).
  const stale=id=>!!cache[id]&&(!cache[id].meaning||cache[id].rev!==2);
  const waiting=id=>(!has(cache,id)||stale(id))&&!has(deferred,id);
  let renew=false;
  let threshold=10,active=new Set(),manual=false;
  function restore(state){
    // Version 1 summarised the marks as pressed. Version 2 summarises what dictation showed was missed,
    // so the old notes no longer apply; they are kept aside, not thrown away.
    if(state?.version===2){enabled=state.enabled===true;cache=state.cache||{};deferred=state.deferred||{};single=new Set(Array.isArray(state.single)?state.single:[]);before=state.before;}
    else if(state?.version===1){enabled=state.enabled===true;before=state.cache;state={...state,active:[],manual:false};}
    renew=Object.keys(cache).some(stale);
    if([10,20,30].includes(state?.threshold))threshold=state.threshold;
    manual=state?.manual===true;
    if((manual||enabled)&&Array.isArray(state?.active))active=new Set(state.active);
    if(!bridge)return;
    $('lex-auto-tools').hidden=$('lex-auto-settings').hidden=false;$('lex-auto').checked=enabled;$('lex-threshold').value=threshold;
    $('lex-auto').onchange=()=>{
      enabled=$('lex-auto').checked;
      if(!enabled&&!manual){generation++;active.clear();clearTimeout(timer);timer=null;}
      issue='';failures=0;update(dictationMisses());save();
    };
    $('lex-threshold').onchange=()=>{threshold=Number($('lex-threshold').value);update(dictationMisses());save();};
    $('lex-run').onclick=()=>{
      for(const id of Object.keys(deferred))single.add(id);
      deferred={};issue='';failures=0;clearTimeout(timer);timer=null;
      manual=true;active=new Set([...pending.keys()].filter(waiting));save();update(dictationMisses());
    };
  }
  function status(){
    if(!bridge)return;
    const n=[...pending.keys()].filter(waiting).length, skipped=Object.keys(deferred).length;
    const reasons={truncated:'回复被截断',format:'没有可读取的条目',missing:'回复未包含该位置',invalid:'条目字段未通过校验'};
    const types=[...new Set(Object.values(deferred))].map(kind=>reasons[kind]).filter(Boolean);
    const remaining=skipped?'；'+skipped+' 处待重试（'+types.join('、')+'）':'';
    const errors={key:'API 密钥不可用，请检查钥匙串或账户权限。',account:'API 请求被拒，请检查账户额度或模型权限。',network:'连接暂不可用，稍后自动重试。'};
    const done=Object.keys(cache).filter(id=>!stale(id)).length;
    $('lex-auto-state').textContent=issue?errors[issue]+remaining:
      (active.size?'本批剩余 '+active.size+' 处 · 已处理 '+done+' 处':
      n?'待整理 '+n+' 处'+(enabled?'，满 '+threshold+' 处自动开始':'，可手动开始'):'已处理 '+done+' 处')+remaining+'。';
    $('lex-run').disabled=running||(!n&&!skipped)||Boolean(active.size&&!issue);
    $('lex-run').textContent=issue||skipped&&!n?'重试待整理项':'立即整理';
  }
  function schedule(delay){
    if(!active.size||!bridge||running||timer||issue==='key'||issue==='account')return;
    timer=setTimeout(()=>{timer=null;work();},delay);
  }
  function update(data){
    pending=new Map(data.map(m=>[key(m),m]));
    for(const id of Object.keys(cache))if(!pending.has(id))delete cache[id];
    for(const id of single)if(!pending.has(id))single.delete(id);
    for(const id of Object.keys(deferred))if(!pending.has(id))delete deferred[id];
    for(const id of active)if(!pending.has(id)||!waiting(id))active.delete(id);
    if(!active.size){
      manual=false;
      const queued=[...pending.keys()].filter(waiting);
      // The older notes are rewritten once, without waiting to be asked.
      if(bridge&&queued.length&&(renew||enabled&&queued.length>=threshold)){active=new Set(queued);manual=renew;renew=false;save();}
    }
    status();schedule(2000);
  }
  function validate(row,m,left,right){
    if(typeof row.quote!=='string')return undefined;
    if(!row.quote.trim())return null;
    if(!families.has(row.family)||typeof row.note!=='string'||typeof row.focus!=='string'||typeof row.meaning!=='string'||
       !row.focus.trim()||!row.note.trim()||!row.meaning.trim()||row.note.length>350||row.focus.length>45||row.meaning.length>160)return undefined;
    // Sometimes the model paraphrases the example in the quote field but cites the
    // exact learning target in its note. Both candidates must pass the same check.
    const citations=[row.quote];
    for(const match of row.note.matchAll(/["“「]([A-Za-z][A-Za-z0-9 ’'.,-]{0,110})["”」]/g))citations.push(match[1]);
    for(const citation of citations){
      const phrase=normalize(citation);
      if(!phrase||phrase.split(' ').length>16)continue;
      let best=null,overlap=0;
      for(let a=Math.max(left,m.a-15);a<=Math.min(right,m.b);a++){
        let span='';
        for(let b=a;b<=Math.min(a+15,right);b++){
          span=normalize(span+' '+studyWord(b));
          if(span===phrase && b>=m.a){
            const size=Math.min(b,m.b)-Math.max(a,m.a)+1;
            if(size>overlap){overlap=size;best={a,b,family:row.family,meaning:row.meaning.trim(),focus:row.focus.trim(),note:row.note.trim(),rev:2};}
          }
          if(!phrase.startsWith(span))break;
        }
      }
      if(best)return best;
    }
    return null;
  }

  async function work(){
    if(!active.size||running)return;
    const candidates=[...active].map(id=>[id,pending.get(id)]);
    const fresh=candidates.filter(([id])=>!single.has(id));
    const batch=fresh.length?fresh.slice(-5):candidates.slice(-1);
    if(!batch.length)return;
    const at=generation;
    const rows=batch.map(([id,m])=>{
      const [a,b]=reviewContext(m);
      const left=Math.max(a,m.a-30),right=Math.min(b,Math.min(m.b,m.a+36)+30);
      const text=(x,y)=>words.slice(x,y+1).map((_,i)=>studyWord(x+i)).join(' ');
      return {id,left,right,marked:text(m.a,Math.min(m.b,right)),heard:m.as||'',sentence:text(left,right)};
    });
    // Only names already written the new way are offered for reuse.
    const focuses=[...new Set(Object.keys(cache).filter(id=>cache[id]&&!stale(id)).map(id=>cache[id].focus))].slice(-40);
    running=true;issue='';status();
    try{
      const reply=await bridge.postMessage({op:'listenBatch',batch:{examples:rows.map(({id,marked,heard,sentence})=>({id,marked,heard,sentence})),prior_focus:focuses}});
      if(at!==generation)return;
      if(['network','key','account'].includes(reply?.issue)){issue=reply.issue;return;}
      const entries=Array.isArray(reply?.rows)?reply.rows:[];
      const results=new Map(entries.filter(r=>r&&typeof r.id==='string').map(r=>[r.id,r]));
      let changed=false;
      for(const {id,left,right} of rows){
        if(!active.has(id)||!pending.has(id))continue;
        const row=results.get(id);
        const result=row?validate(row,pending.get(id),left,right):undefined;
        if(result!==undefined){
          cache[id]=result;single.delete(id);active.delete(id);
        }else if(single.has(id)){
          deferred[id]=row?'invalid':reply?.issue==='truncated'?'truncated':entries.length?'missing':'format';
          single.delete(id);active.delete(id);
        }else{
          single.add(id);
        }
        changed=true;
      }
      if(changed){revision++;save();refreshLexicon();}
    }catch{
      // The app runs one request at a time and turns a second one away; while a dictation is being
      // judged this batch simply waits its turn and asks again.
    }
    finally{
      running=false;
      failures=issue?failures+1:0;status();
      schedule(issue?Math.min(600000,30000*2**Math.min(failures-1,5)):2500);
    }
  }
  // One dictation attempt, judged word by word and explained. The app runs one coach request at a
  // time and refuses a second while the first is out; that refusal comes back as {busy:true}, and
  // the queue in app.js waits and asks again.
  async function analyse(attempt){
    if(!bridge)return {issue:'network'};
    try{return await bridge.postMessage({op:'listenBatch',batch:{dictation:attempt}})||{issue:'network'};}
    catch{return {busy:true};}
  }
  return {restore,update,key, get revision(){return revision;},note:m=>cache[key(m)],analyse,canAsk:!!bridge,
    snapshot:()=>({version:2,enabled,cache,threshold,manual,active:[...active],single:[...single],deferred,before})};
})();
