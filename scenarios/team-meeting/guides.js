'use strict';
// Each answer is a few beats: [English recall cue, annotated spoken line, Chinese outline].
// In the spoken line, *...* marks emphasis, / a brief pause, ↗ ↘ an optional pitch movement, [..] a personal detail to fill in.
const answerGuides = {
  "update":[
    ["Result first","Sure. / This week I *finished* [the main task]. ↘","先说结果。"],
    ["One number","It covers [all three teams], / and we found [a number] issues. ↘","给一个数字。"],
    ["Status","[Nine] of them are already *fixed*. / The rest are in review. ↘","说现在到哪了。"],
    ["Next","Next week, / I'll close the remaining ones / and share the final version by *Thursday*. ↘","说下一步，带上时间。"]
  ],
  "delay":[
    ["Own it","You're right, / it's *late*, / and that's on me. ↘","先承认。"],
    ["Reason","The data from [another team] / came in two days later than we *planned*. ↘","一句话说原因。"],
    ["New date","I now have everything I need, / and I'll send it by *Wednesday* noon. ↘","给新的时间。"],
    ["Prevent","Next time, / I'll flag it / as soon as I see a risk. ↘","说以后怎么避免。"]
  ],
  "disagree":[
    ["Agree on the goal","I see why we want to move *fast* on this. ↘","先肯定目标。"],
    ["Concern","My concern is / that we haven't *tested* it / with real users yet. ↘","说一个具体的担心。"],
    ["Risk","If something breaks, / it will be hard to fix / after the launch. ↘","说后果。"],
    ["Alternative","Could we run a small pilot *first*, / and launch a week later? ↗","给替代方案，用问句。"]
  ],
  "ask-help":[
    ["The need","Yes, / one thing. / I need *help* with [a task]. ↘","直接说需要什么。"],
    ["Who and when","Could [a colleague] spend an hour with me / before *Friday*? ↗","要谁、什么时候之前。"],
    ["Why","That would unblock the [next step], / and keep us on *schedule*. ↘","说这能解决什么。"]
  ],
  "clarify":[
    ["Restate","Just to make sure I *understand*, / you need the analysis for [the topic]. ↘","用自己的话复述。"],
    ["Scope","Should it cover *all* regions, / or just [one region]? ↗","问清范围。"],
    ["Deadline","And when you say as soon as possible, / is end of day *tomorrow* OK? ↗","把模糊的时间问成具体的。"],
    ["Confirm","Great. / I'll send you a draft by then. ↘","确认。"]
  ],
  "wrap-up":[
    ["Open","Sure. / Three things. ↘","先说有几件事。"],
    ["Item one","[Name one] will update the *numbers* / by Tuesday. ↘","一人一件事，带上时间。"],
    ["Item two","[Name two] will book the *pilot* / with the two test teams. ↘","第二件。"],
    ["Item three","And I'll send out the *notes* / right after this call. ↘","第三件。"],
    ["Check","Did I miss anything? ↗","问有没有遗漏。"]
  ]
};
