<div align="center">

# English Learning Studio

**A native macOS workbench for learning English by ear and by voice.**
Train on real podcasts and videos you choose, turn every word you missed into a lesson, and rehearse speaking with instant, per-sound feedback.

![macOS 12+](https://img.shields.io/badge/macOS-12%2B-000000?logo=apple&logoColor=white)
![Objective-C](https://img.shields.io/badge/shell-Objective--C%20%2B%20WebKit-1f6feb)
![JavaScript](https://img.shields.io/badge/engines-JavaScript-f7df1e?logo=javascript&logoColor=black)
![Python](https://img.shields.io/badge/analysis-Python-3776ab?logo=python&logoColor=white)
![Offline first](https://img.shields.io/badge/offline-whisper.cpp%20%2B%20llama.cpp-2ea44f)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)

</div>

---

## Why it exists

Most listening apps hand you a transcript and a vocabulary list. You nod along, and the same fast speech still slips past you next week. Real progress comes from a narrower loop: **find the exact sounds you failed to catch, understand why, and hear them again until they land.** Speaking works the same way: you only improve what you can hear back and measure.

English Learning Studio is built around that loop. You bring the material (a podcast, an interview, a lecture, a TV scene); the app cuts it into practice units, keeps a precise record of what you missed, and builds your notes from your own mistakes. The interface is in Simplified Chinese, written for Mandarin speakers learning English.

## Three ways to practise

| Module | What you do | What the app does for you |
| --- | --- | --- |
| **Intensive listening**<br>精听 | Listen to a long recording. Tap <kbd>Space</kbd> the moment you lose the thread. | Keeps word-level timestamps for every mark, turns marks into a dictation drill, compares what you typed with what was said, and works out where you got stuck. |
| **Extensive listening**<br>泛听 | Work through a video in 30 to 60 second segments: listen blind, read, listen blind again. | Cuts the video at sentence boundaries, tracks each sentence, explains only the sentences and words you flagged, and marks a segment done after a clean blind pass. |
| **Speaking**<br>口语 | Answer realistic questions from a scenario, with as much or as little help as you want. | Records and transcribes you on-device, scores pronunciation sound by sound, and asks a natural follow-up question based on what you actually said. |

A home screen ties the three together: effective practice time per module, a daily streak, and a willow tree that grows one leaf per study day, with the leaf's shade set by how much you did.

## How it follows the way listening and speaking are learned

### 1. Notice the gap, then close it (intensive listening)

```mermaid
flowchart LR
    A[Listen to real speech] -->|Space when lost| B[Mark: exact word positions]
    B --> C[Blind replay of the sentence]
    C --> D[Type what you heard]
    D --> E[Reveal and compare word by word]
    E --> F[Cause of the miss: unknown word,<br>linked or weak sounds, speed, mishearing]
    F --> G[Your own vocabulary and grammar notes]
    G -.->|review| C
```

- **You only mark what you noticed.** A mark means "I lost it here", nothing more. The app stores the word indices, so the record is exact.
- **Dictation makes the gap concrete.** Typing what you heard turns a vague "I didn't get it" into a word-by-word comparison. The diagnosis comes from that comparison; you are never asked to classify your own mistake.
- **Notes come from failures, not from lists.** Collocations, terms and grammar points are collected only from what you actually misheard, explained in the sentence they came from, and merged when several misses point to the same thing.
- **Every word gets feedback.** After the reveal, correct words are marked as well as wrong ones, so progress is visible, not just errors.

### 2. Enough input, at the edge of your ability (extensive listening)

```mermaid
flowchart LR
    S[45-second segment] --> B1[Blind listen<br>Space on lost sentences]
    B1 -->|sentences flagged| R[Read the text<br>meaning and new words for flagged lines only]
    R --> B2[Blind listen again]
    B2 -->|still flagged| R
    B2 -->|a pass with no flags| D[Segment done ✓]
```

- **Short enough to hold, long enough to matter.** Segments are 30 to 60 seconds (target 45), always cut at the end of a sentence; very long sentences are split at a clause.
- **Blind first, text second, blind again.** Reading is a tool for the next listen, not the goal. A segment is finished only when one blind pass goes by with no flags, however many rounds that takes.
- **Feedback at sentence level.** Each sentence shows a dot that turns green as it plays through without a flag, so a segment never ends with "nothing to show".

### 3. Rehearse, hear yourself, extend (speaking)

```mermaid
flowchart LR
    Q[Question from a scenario] --> H[Choose support:<br>spoken script / outline / keywords / question only]
    H --> Rec[Record your answer]
    Rec --> T[On-device transcription]
    Rec --> P[Pronunciation and prosody scores<br>per phoneme, per word]
    T --> F[Follow-up question<br>about something you said]
    P --> W[Practise single words until they pass]
    F --> Rec
```

- **Model answers written for the ear.** Each answer is a few short beats with stress (`*word*`), pauses (`/`) and pitch movement (`↗ ↘`) marked, plus a Chinese outline.
- **Support you can fade.** Four hint levels, from the full annotated script down to the question alone, so the same question can be practised again with less help.
- **Objective feedback.** Accuracy, fluency, prosody and completeness, per phoneme and per word, with what each weak sound was heard as. Click any word to see its full IPA, hear it, and drill it on its own.
- **Extension, not memorisation.** After an answer, a follow-up asks about a specific thing you said, which trains you to keep talking beyond the prepared script.

## Highlights

- **Bring your own material.** Content packs are plain folders of JavaScript data files: a podcast you love, a press conference, an interview in your field. No content is locked in.
- **Offline first.** Transcription of your recordings (whisper.cpp) and follow-up questions (a small Qwen model on llama.cpp) run on your Mac. Cloud models are optional add-ons.
- **Model-agnostic coaching.** Dictation analysis and sentence glosses go through one structured-output interface that works with either the OpenAI Responses API or the Anthropic Messages API, selected by which key is present.
- **Requests that never block you.** Every typed attempt waits in one background queue for the coach, sent one at a time with the place on screen first. A busy model is waited out, a lost connection is retried after a growing pause, and the page stays usable while answers arrive.
- **Your data stays yours.** Practice records live in macOS user defaults, recordings in Application Support, API keys in the Keychain. Nothing is written into the repository.
- **A real Mac app.** Native window, toolbar tabs (<kbd>⌘1</kbd>–<kbd>⌘4</kbd>), keyboard-first controls, light and dark modes, and native controls on recent macOS.

## Under the hood

```mermaid
flowchart TB
    subgraph Shell["macOS shell · Objective-C (AppKit + WebKit + AVFoundation)"]
        W[WKWebView] <-->|message handlers| N[Store · Recorder · Job runner]
    end
    subgraph Engines["Engines · JavaScript (file:// , no framework)"]
        L[Intensive listening] --- E[Extensive listening] --- S[Speaking] --- P[Progress and willow]
    end
    subgraph Packs["Content packs · data files"]
        LP[library/&lt;id&gt;] --- EP[extensive/&lt;id&gt;] --- SP[scenarios/&lt;id&gt;]
    end
    subgraph Analysis["Analysis · Python (standard library only)"]
        A1[analyze.py<br>transcribe · segment · score · follow up]
        A2[listening_coach.py<br>dictation diagnosis · glosses]
    end
    Packs --> Engines
    Engines --> W
    N -->|spawn| A1 & A2
    A1 --> WC[whisper.cpp · Whisper base Q5_1]
    A1 --> LC[llama.cpp · Qwen2.5-1.5B Q4_K_M]
    A1 --> AZ[(Azure Speech<br>pronunciation assessment)]
    A2 --> LLM[(OpenAI or Anthropic<br>structured JSON output)]
```

| Layer | Details |
| --- | --- |
| Native shell | `mac/Main.m`, `mac/Speaking.m`. A WKWebView hosts the engines; JavaScript talks to the native side through message handlers for storage, recording, and spawning analysis jobs. Recording uses AVFoundation. Built as a universal binary (arm64 + x86_64), ad-hoc signed, and installed with an atomic bundle swap so a failed build never breaks the installed app. |
| Engines | `app.js` and `listening-*.js` (intensive), `extensive.js`, `speaking/ui.js`, `progress.js`, `willow.js`, `shelf.js`. One material and one scenario are loaded as globals; switching saves progress and reloads, which keeps every engine simple and stateless across packs. |
| Word timing | Marks are stored as word indices into the pack's word list; snippets are played with padding on both sides because word timestamps tend to start late and end early. When your typing is compared with the original, words that match exactly are paired first, so one missed short word is not blamed on its neighbours. |
| Speaking analysis | `speaking/analyze.py` decodes the recording to 16 kHz PCM, finds speech regions, transcribes on-device, then splits the take into pieces of 26 seconds or less for pronunciation assessment (scripted reading is cut at sentence ends and uses the script as reference; free speech is cut at silences). A heteronym table with IPA keeps words like *read*, *live* and *present* scored against the right pronunciation. |
| Listening analysis | `speaking/listening_coach.py` sends dictation attempts and flagged sentences with a JSON schema, parses the structured answer, and reports a clear reason (missing key, account issue, format) when something fails. |
| Content tools | `tools/segment_extensive.py` turns a word-level transcript into an extensive-listening pack. It is deterministic: the same inputs always give the same sentences and segments, so hand-written notes stay attached. |

## Getting started

1. **Requirements:** macOS 12 or later, Xcode command line tools, Node (optional, for script checks), Python 3.
2. **Offline helpers and models.** Build `transcribe` (whisper.cpp) and `coach` (llama.cpp) into `speaking/bin/`, and put the Whisper and Qwen model files into `speaking/models/`. See [docs/setup.md](docs/setup.md).
3. **Optional cloud keys** go into the Keychain, never into files:

   ```bash
   security add-generic-password -s app.englishlearningstudio.openai -a OPENAI_API_KEY -w
   security add-generic-password -s app.englishlearningstudio.anthropic -a ANTHROPIC_API_KEY -w
   security add-generic-password -s app.englishlearningstudio.azure-speech -a AZURE_SPEECH_KEY -w
   security add-generic-password -s app.englishlearningstudio.azure-speech -a AZURE_SPEECH_REGION -w
   ```

   Without them, the app still runs: on-device transcription and follow-ups keep working, and the cloud steps are skipped.
4. **Add content.** The repository ships one sample speaking scenario and no audio. Add at least one listening material you have the right to use; see [docs/content-packs.md](docs/content-packs.md).
5. **Build and install:**

   ```bash
   bash mac/build.sh --open
   ```

## Project layout

```text
index.html  style.css           page and styles
boot.js  shelf.js               start-up loader, library pages
app.js  listening-*.js          intensive listening
extensive.js                    extensive listening
speaking/ui.js  search.js       speaking
speaking/analyze.py             on-device transcription, pronunciation assessment, follow-ups
speaking/listening_coach.py     dictation diagnosis and glosses (OpenAI or Anthropic)
progress.js  willow.js          daily progress and the willow
mac/                            native shell, Info.plist, icon, build script
library/  extensive/  scenarios/   content packs (one folder each)
tools/segment_extensive.py      builds extensive-listening packs from a transcript
docs/                           setup and content-pack reference
```

## Privacy

- Practice records, recordings and reviews stay on your Mac.
- Pronunciation assessment uploads the recorded audio to Microsoft Azure only when an Azure key is present.
- Dictation analysis and glosses send the relevant sentence text to OpenAI or Anthropic only when a key is present.
- Keys are read from the macOS Keychain at the moment of use and are never logged.

## Credits

Offline speech and language components: [whisper.cpp](https://github.com/ggml-org/whisper.cpp) (MIT), the OpenAI Whisper base model (MIT), [llama.cpp](https://github.com/ggml-org/llama.cpp) (MIT) and [Qwen2.5-1.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) (Apache-2.0). License texts are in `speaking/licenses/`.

## License

[MIT](LICENSE)

---

### 中文简介

一个原生 macOS 英语学习工作台，用你自己选的真实播客和视频练听力和口语：

- **精听**：听不懂就按空格；之后盲听、打字听写、逐词对照，由程序找出卡在哪里，词汇和语法只从你真正没听出来的地方整理。
- **泛听**：把视频按句切成 30–60 秒的小段，盲听、看文本、再盲听，直到有一遍盲听一下都不用按。
- **口语**：按场景练答题，提示可以从口语稿逐步减到只看问题；本机转写，逐个音素打分，再根据你刚说的内容生成追问。

本机模型负责转写和追问，云端模型可选；密钥只存在钥匙串里，练习记录只留在本机。
