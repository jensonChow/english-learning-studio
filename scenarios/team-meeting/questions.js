'use strict';
const speakingSources = {
  sample:['示例场景','']
};
const speakingTopics = [
  {id:'update',
   name:'汇报本周进度',
   term:'update',
   source:['sample'],
   main:'Can you give us a quick update on where things stand?',
   note:'先说结果，再说你做了什么，数字放在第一句。最后说下一步。'},
  {id:'delay',
   name:'解释为什么延误',
   term:'delay',
   source:['sample'],
   main:'This was due last Friday. What happened?',
   note:'先承认晚了，再用一句话说原因，然后给新的时间和你正在做的事。不要长篇解释。'},
  {id:'disagree',
   name:'礼貌地提出不同意见',
   term:'disagree',
   source:['sample'],
   main:'We are planning to launch next week. Any concerns?',
   note:'先肯定对方的目标，再说你担心的一个具体问题，最后给一个替代方案。'},
  {id:'ask-help',
   name:'请人帮忙',
   term:'help',
   source:['sample'],
   main:'Is there anything you need from the team?',
   note:'说清楚要谁、做什么、什么时候之前，以及这能解决什么问题。'},
  {id:'clarify',
   name:'确认对方的要求',
   term:'clarify',
   source:['sample'],
   main:'I need the analysis as soon as possible. Is that clear?',
   note:'用自己的话复述一遍要求，再问清楚范围和截止时间。'},
  {id:'wrap-up',
   name:'总结和下一步',
   term:'next steps',
   source:['sample'],
   main:'Before we finish, can you sum up the next steps?',
   note:'一人一件事，每件事带上时间。最后问一句有没有遗漏。'}
];
const alternateQuestions = {
  update:'What did you get done this week?',
  delay:'Why is this running behind schedule?',
  disagree:'Does everyone agree with this plan?',
  'ask-help':'What is blocking you at the moment?',
  clarify:'Can you take care of this for me?',
  'wrap-up':'So who is doing what after this meeting?'
};
