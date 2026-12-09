'use strict';
// Question search over the open scenario's topics, sections and aliases.
const normalizeSearch=s=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/[’']/g,'').replace(/[^a-z0-9\u3400-\u9fff]+/g,' ').trim();
const searchFiller=new Set('a an and are at be can could did do does for have how i in is it me of on tell that the this to was what when which with would you your'.split(' '));
const directoryIndex=speakingTopics.map(topic=>{
  const category=speakingSections.find(([,ids])=>ids.includes(topic.id))[0];
  const fields=[topic.name,topic.main,alternateQuestions[topic.id]||'',category,...speakingAliases[topic.id].split(/\s*\|\s*/)].map(normalizeSearch);
  return {topic,fields,english:new Set(fields.join(' ').split(' '))};
});
function findSpeakingTopics(input){
  const query=normalizeSearch(input);
  if(!query)return [];
  const english=(query.match(/[a-z0-9]+/g)||[]).filter(word=>!searchFiller.has(word));
  const han=query.match(/[\u3400-\u9fff]+/g)||[];
  const pairs=han.flatMap(run=>run.length===1?[run]:Array.from(run.slice(1),(_,i)=>run.slice(i,i+2)));
  return directoryIndex.map(({topic,fields,english:words})=>{
    const literal=fields.some(f=>f===query)?120:fields.some(f=>f.includes(query))?80:0;
    const meaningful=english.filter(w=>words.has(w)).length + pairs.filter(w=>fields.some(f=>f.includes(w))).length;
    const coverage=meaningful/Math.max(1,english.length+pairs.length);
    return {topic,score:literal+(coverage>=.30?coverage*40:0)};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).map(x=>x.topic);
}
