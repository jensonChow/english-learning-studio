'use strict';
// Each answer is a few beats: [English recall cue, annotated spoken line, Chinese outline].
// In the spoken line, *...* marks emphasis, / a brief pause, ↗ ↘ an optional pitch movement, [..] a personal detail to fill in.
const answerGuides = {
  "why-role":[
    ["The pull","What *drew* me to this role / is [one specific part of the job]. ↘","先说吸引你的一件具体的事。"],
    ["My link","In my last position, / I spent most of my time on [a related task], / and I found I really *enjoy* it. ↘","接一段相关的经历。"],
    ["What I'd do","So here, / I'd like to *build* on that / and help the team [one goal]. ↘","说你想在这里做成什么。"],
    ["Close","That's why this one stood *out* to me. ↘","一句话收住。"]
  ],
  "strength":[
    ["Name it","I'd say my biggest strength / is that I'm *reliable* with details. ↘","只说一个优点。"],
    ["Example","For example, / at [your last team] / I was the person who checked [what you checked] / before it went *out*. ↘","马上给一个例子。"],
    ["Result","Over [six months], / we cut the number of errors / by about [a number]. ↘","例子里要有结果。"],
    ["Link","I think that would be *useful* here, / especially for [part of this job]. ↘","连回这份工作。"]
  ],
  "improve":[
    ["Name it","One thing I'm working on / is speaking up *earlier* in meetings. ↘","说一件真实的事。"],
    ["Why","I used to wait / until I was completely *sure*, / and sometimes the moment had passed. ↘","一句话说原来的习惯。"],
    ["What I do now","Now, / I write down one point before each meeting / and make sure I *raise* it. ↘","重点讲现在怎么做。"],
    ["Change","It's getting *easier*, / and my manager has noticed the difference. ↘","说已经看到的变化。"]
  ],
  "disagreement":[
    ["Situation","Sure. / On [a project], / a colleague and I disagreed / about [the decision]. ↘","先交代是哪件事。"],
    ["Their view","She wanted to [their option], / and I thought we should [your option] *first*. ↘","各自的看法，不评价人。"],
    ["What I did","So I suggested / we *test* both ideas on a small scale / and look at the numbers together. ↘","你做了什么。"],
    ["Result","In the end, / we went with [the outcome], / and we still work *well* together. ↘","结果，以及关系没有受影响。"]
  ],
  "mistake":[
    ["The mistake","Early in [a project], / I sent out a report / with the *wrong* figures in one table. ↘","失误一句话带过。"],
    ["Fix","I noticed it the same afternoon, / told my manager *right* away, / and sent a corrected version. ↘","怎么补救。"],
    ["Lesson","What I learned / is to *always* get a second pair of eyes / on anything that goes outside the team. ↘","学到了什么。"],
    ["Now","Since then, / that check has been part of my routine. ↘","之后固定下来的做法。"]
  ],
  "your-questions":[
    ["Question one","Yes, I do. / What would *success* look like / in the first three months? ↗","先问头几个月。"],
    ["Respond","That's helpful, / thank you. ↘","对方答完，接一句回应。"],
    ["Question two","And how is the team *organized* / day to day? ↗","再问团队。"],
    ["Close","Great. / That gives me a much *clearer* picture. ↘","收尾。"]
  ]
};
