'use strict';
// Each answer is a few beats: [English recall cue, annotated spoken line, Chinese outline].
// In the spoken line, *...* marks emphasis, / a brief pause, ↗ ↘ an optional pitch movement, [..] a personal detail to fill in.
const answerGuides = {
  "intro":[
    ["Now","Sure. / Right now I *work* as [your role] / at [your team or company]. ↘","先说现在做什么。"],
    ["Before","Before that, / I spent [two years] *doing* [one related thing]. ↘","再说一段相关的经历。"],
    ["Why here","What brought me here / is that I *like* [what this place does]. ↘","最后说为什么在这里。"]
  ],
  "current-project":[
    ["The problem","These days / I'm working on [a project]. / The *problem* is [one sentence]. ↘","先说要解决什么问题。"],
    ["My part","My part is [what you do]. / Last week I *finished* [one concrete step]. ↘","说你做的那一步，给一个具体进展。"],
    ["Next","Next, / I want to [the next step]. ↗","说下一步，语调可以轻扬，留给对方接话。"]
  ],
  "outside-work":[
    ["One thing","Outside work, / I *really* enjoy [an activity]. ↘","说一件你真的在做的事。"],
    ["A detail","Last weekend, / I [a small specific detail]. ↘","补一个小细节。"],
    ["Ask back","What about *you*? ↗","把问题抛回去。"]
  ]
};
