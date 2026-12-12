# Content packs

The engines never hard-code material. Everything you practise lives in a **content pack**: a folder of small JavaScript data files that the app loads at start-up. Add a folder, list its id in the matching `index.js`, rebuild, and it appears in the app.

| Pack type | Folder | Catalogue | Required files |
| --- | --- | --- | --- |
| Intensive listening | `library/<id>/` | `library/index.js` | `material.js`, `words.js`, `lexicon.js`, media file |
| Extensive listening | `extensive/<id>/` | `extensive/index.js` | `material.js`, `words.js` (both generated), `media.mp4` |
| Speaking scenario | `scenarios/<id>/` | `scenarios/index.js` | `scenario.js`, `questions.js`, `directory.js`, `guides.js` |

Ids are lowercase words joined by hyphens. **Never change an id, and never insert, delete or reorder words, once a pack is in use**: saved marks and recordings point at ids and word indices.

Only use audio and video you have the right to use for personal study. Media files are ignored by git.

The app needs at least one intensive-listening material and one speaking scenario to start. The repository ships sample packs of every type: two NASA podcast episodes in `library/`, two short NASA videos in `extensive/` and three original scenarios in `scenarios/`. Their media files are fetched by `tools/fetch_media.sh`; sources and terms are in [CONTENT-LICENSES.md](../CONTENT-LICENSES.md).

---

## Intensive listening: `library/<id>/`

### `material.js`

```js
'use strict';
LISTENING_LIBRARY.register({
  id:'repo-market-basics',            // same as the folder name
  title:'How the repo market works',  // original title
  show:'Some Podcast',                // programme or channel (optional)
  speaker:'Host name',                // speaker or guest (optional)
  kind:'播客',                         // label shown to the learner
  media:'media.mp3',
  mediaType:'audio',                  // 'audio' or 'video'
  cover:'cover.jpg',                  // optional, square, up to 600 x 600
  duration:2712.4,                    // seconds, measured from the media file
  added:'2026-12-10',
  transcript:'Automatic transcript',  // how words.js was made, stated honestly
  links:[['Episode page','https://example.com']],          // optional
  chapters:[
    // [group, start s, end s, title, what to listen for]
    ['建议先听',312,640,'How a repo is put together','Listen for who lends cash, who gives collateral, and what happens the next day.']
  ],
  glossary:[
    // [lower-case fragment found in the transcript, note shown inside marked passages]
    ['collateral','collateral: assets pledged against a loan']
  ]
});
```

### `words.js`

```js
window.LESSON_WORDS = [[0.52,0.71,"So"],[0.71,0.98,"today"], … ];
```

One entry per word, `[start, end, text]` in seconds, in time order. Keep the original capitalisation and punctuation attached to the word (`"math."`): sentence boundaries come from `.`, `!` and `?`.

Any speech-to-text service with word-level timestamps works. Check that times never go backwards and that the last word ends before `duration`.

If an official transcript exists, you can list the runs that match it as `window.LESSON_REFERENCE_RUNS = [[firstIndex,lastIndex], …];` in the same file.

### `lexicon.js`

```js
'use strict';
// [title, wordings as they occur in the transcript (| separated, longest first), note]
const listeningPatterns = [
  ['come up with','come up with something|come up with','To think of an idea or plan.']
];
const listeningTerms = [
  ['collateral','collateral','Assets pledged against a loan.']
];
// Corrections to the automatic transcript, keyed by word index
const episodeReading = {};
```

All three constants must be declared; use empty ones if you have nothing yet. Patterns and terms become vocabulary cards when they occur near a passage the learner marked, so each wording must really occur in `words.js`. Notes are written for the ear: how the words run together, which one is weak, what it is easily confused with.

---

## Extensive listening: `extensive/<id>/`

Extensive packs are generated, not hand-written:

1. Compress the video to H.264 + AAC (720p is plenty) as `extensive/<id>/media.mp4`.
2. Transcribe its audio with word timestamps and speaker labels (the script reads an AssemblyAI-style JSON: `words[]` with `start`, `end` in ms, `text`, `speaker`).
3. Write a `meta.json` with the pack's facts (`id`, `title`, `media`, `mediaType`, `cover`, `duration`, …) and, after a first pass, its `sections`: `[first segment, section name, what to listen for]`.
4. Run

   ```bash
   python3 -I tools/segment_extensive.py transcript.json meta.json extensive/<id> dump.txt
   ```

   It writes `words.js` and `material.js`: sentences (split at a clause when longer than 13 seconds) and segments of 30 to 60 seconds that always end at a sentence. `dump.txt` holds the text of every segment for writing the sections.
5. Optional fixes go into `meta.json` and are applied before cutting, without adding or removing words: `relabel` (`[[first word, last word, speaker], …]`) and `respell` (`[[as heard, correct spelling], …]`).

The output depends only on the inputs, so re-running after editing `meta.json` keeps every sentence and segment where it was.

---

## Speaking scenario: `scenarios/<id>/`

### `scenario.js`

```js
'use strict';
SPEAKING_SCENARIOS.register({
  id:'weekly-sync',
  title:'周会汇报',
  kind:'工作沟通',
  role:'Weekly team sync',
  summary:'Report progress, explain blockers and ask for support.',
  railTitle:'题目',
  topics:12,                        // must equal the number of questions
  added:'2026-12-10',
  coach:{                           // context for the on-device rewrite and follow-up model
    setting:'a weekly team meeting',
    interviewer:'You are the manager in a weekly team meeting. Ask about progress, blockers and next steps.'
  }
});
```

### `questions.js`

```js
'use strict';
const speakingSources = { notes:['Meeting notes','https://example.com'] };
const speakingTopics = [
  {id:'progress', name:'汇报本周进度', term:'progress', source:['notes'],
   main:'What did you get done this week?',
   note:'Result first, then what you did. Put the number in the first sentence.'}
];
const alternateQuestions = { progress:'Can you give us a quick update on where things stand?' };
```

### `directory.js`

```js
'use strict';
const speakingSections = [ ['进度与结果',['progress']] ];
const speakingAliases = { progress:'weekly update | status update | 本周进度 汇报' };
```

Every question must appear in exactly one section and have an alias line, or the page will not start.

### `guides.js`

```js
'use strict';
// Each answer is three to five beats: [English recall cue, annotated spoken line, short outline]
const answerGuides = {
  "progress":[
    ["Result first","This week I *finished* the report. / It covers all three teams. ↘","Say what is done."],
    ["One number","We found *twelve* issues, / and nine are already fixed. ↘","Give one number."],
    ["Next","Next week I'll close the remaining three. ↘","Say the next step."]
  ]
};
```

| Mark | Meaning |
| --- | --- |
| `*word*` | stressed |
| `/` | short pause |
| `↗` `↘` | rising / falling pitch |
| `[your detail]` | a personal detail to fill in |
| `read{ɹɛd}` | pronunciation of a heteronym when it is not the common reading (see the table in `speaking/ui.js`) |

The three items map to the hint levels: *keywords* shows the cue, *script* shows the line and outline, *points* shows the outline only, and *question only* hides them all. A whole answer should take 45 to 90 seconds at normal speed.

Optional extras for interview-style scenarios: `persona.js` (`speakingPersona`, `speakingMoves`) and `threads.js` (`speakingThreads`, connected follow-up conversations), listed in `extras` in `scenario.js`.
