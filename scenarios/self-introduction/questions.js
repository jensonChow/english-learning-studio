'use strict';
const speakingSources = {
  sample:['示例场景','']
};
const speakingTopics = [
  {id:'intro',
   name:'介绍一下自己',
   term:'background',
   source:['sample'],
   main:'So, tell me a bit about yourself.',
   note:'先说现在做什么，再说一段相关的经历，最后说为什么来这里。三句话以内说完主线。'},
  {id:'current-project',
   name:'最近在做的一件事',
   term:'project',
   source:['sample'],
   main:'What are you working on these days?',
   note:'讲一件具体的事：要解决什么问题、你做了哪一步、现在到哪了。'},
  {id:'outside-work',
   name:'工作之外',
   term:'weekend',
   source:['sample'],
   main:'What do you like to do outside work?',
   note:'说一件你真的在做的事，再补一个小细节，让对方能接着问。'}
];
const alternateQuestions = {
  intro:'Could you introduce yourself?',
  'current-project':'What keeps you busy at the moment?',
  'outside-work':'How do you usually spend your weekends?'
};
