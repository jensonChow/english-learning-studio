'use strict';
const speakingSources = {
  sample:['示例场景','']
};
const speakingTopics = [
  {id:'why-role',
   name:'为什么想做这份工作',
   term:'motivation',
   source:['sample'],
   main:'Why are you interested in this role?',
   note:'先说这份工作里吸引你的一件具体的事，再接一段你做过的相关经历，最后说你想在这里做成什么。不要只夸公司。'},
  {id:'strength',
   name:'你最大的优点',
   term:'strength',
   source:['sample'],
   main:'What would you say is your biggest strength?',
   note:'只说一个优点，马上给一个例子，例子里要有结果。说两个以上，对方一个也记不住。'},
  {id:'improve',
   name:'你在改进的地方',
   term:'improve',
   source:['sample'],
   main:'What is something you are working to improve?',
   note:'说一件真实的、和岗位核心要求不冲突的事，重点放在你现在怎么做，以及已经看到的变化。'},
  {id:'disagreement',
   name:'一次和同事的分歧',
   term:'disagreement',
   source:['sample'],
   main:'Tell me about a time you disagreed with a colleague.',
   note:'按“当时的情况、你做了什么、结果”来讲。不评价对方这个人，只讲你们在哪件事上看法不同。'},
  {id:'mistake',
   name:'一次失误和学到的事',
   term:'mistake',
   source:['sample'],
   main:'Tell me about a mistake you made and what you learned from it.',
   note:'失误一句话带过，多讲你怎么补救，以及之后固定下来的做法。'},
  {id:'your-questions',
   name:'你有什么想问的',
   term:'questions',
   source:['sample'],
   main:'Do you have any questions for us?',
   note:'准备两个问题：一个问这份工作的头几个月，一个问团队。问完记得接一句回应。'}
];
const alternateQuestions = {
  'why-role':'What made you apply for this position?',
  strength:'What are you best at?',
  improve:'What is an area you would like to develop?',
  disagreement:'Describe a situation where you and a teammate saw things differently.',
  mistake:'Can you tell me about something that did not go as planned?',
  'your-questions':'Is there anything you would like to ask me?'
};
