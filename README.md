<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.png">
  <img alt="English Learning Studio: learn English by ear and by voice, on the podcasts and videos you choose." src="docs/assets/banner-light.png">
</picture>

<p align="center">
  <img alt="macOS 12+" src="https://img.shields.io/badge/macOS-12%2B-2b1d14?style=flat-square&logo=apple&logoColor=white">
  <img alt="Offline first" src="https://img.shields.io/badge/offline%20first-whisper.cpp%20·%20llama.cpp-b07a55?style=flat-square">
  <img alt="Native shell" src="https://img.shields.io/badge/shell-AppKit%20%2B%20WebKit-6b5546?style=flat-square">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-c8955f?style=flat-square">
</p>

<p align="center">
  <a href="#why-it-exists">Why</a> ·
  <a href="#three-ways-to-practise">Practice</a> ·
  <a href="#how-it-teaches">How it teaches</a> ·
  <a href="#highlights">Highlights</a> ·
  <a href="#under-the-hood">Under the hood</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#中文简介">中文</a>
</p>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/home-dark.png">
  <img alt="Home: daily progress, a willow that grows one leaf per study day, and the material and scenario to continue" src="docs/assets/home-light.png">
</picture>

<p align="center"><sub>The home page. Every study day adds a leaf to the willow; a leaf's shade follows how much you practised that day.</sub></p>

## Why it exists

Most listening apps hand you a transcript and a word list. You nod along, and the same fast speech slips past you again next week. Real progress comes from a narrower loop: **find the exact words you failed to catch, see why, and hear them again until they land.** Speaking works the same way: you improve what you can hear back and measure.

English Learning Studio is built around that loop. You bring the material, a podcast, an interview, a lecture or a TV scene; the app turns it into practice, keeps an exact record of what you missed, and builds your notes from your own mistakes. The interface is in Simplified Chinese, for Mandarin speakers learning English.

## Three ways to practise

| | What you do | What the app does for you |
| :-- | :-- | :-- |
| **Intensive listening**<br><sub>精听</sub> | Listen to a long recording and tap <kbd>Space</kbd> the moment you lose the thread. | Turns every mark into a dictation drill on a word-level timeline, compares what you typed with what was said, and works out where you got stuck. |
| **Extensive listening**<br><sub>泛听</sub> | Work through a video in 30 to 60 second segments: listen blind, read, listen blind again. | Cuts the video at sentence ends, tracks every sentence, and explains only the lines and words you flagged. |
| **Speaking**<br><sub>口语</sub> | Answer realistic questions from a scenario, with as much or as little help as you want. | Transcribes you on-device, scores pronunciation sound by sound, and asks a follow-up about what you actually said. |

<table>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/assets/review-dark.png">
        <img alt="Dictation review: the sentence marked word by word against what was typed, with the reason each word was missed" src="docs/assets/review-light.png">
      </picture>
      <p align="center"><b>Dictation review</b><br><sub>Green was heard, red was heard as something else, and the app names the cause: a long word, a weak small word, a near-sound.</sub></p>
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/assets/speaking-dark.png">
        <img alt="Speaking practice: a question with an annotated spoken script, stress and pause marks, and hint levels" src="docs/assets/speaking-light.png">
      </picture>
      <p align="center"><b>Speaking practice</b><br><sub>A model answer written for the ear, with stress, pauses and pitch marked, and four levels of help you can fade.</sub></p>
    </td>
  </tr>
</table>

<p align="center"><sub>Screenshots use a short demo talk written for this page, so no third-party material appears.</sub></p>

## How it teaches

### Notice the gap, then close it

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#fbefe4','primaryTextColor':'#3a2a1f','primaryBorderColor':'#c48a5c','lineColor':'#b4835e','edgeLabelBackground':'#fffaf5','fontSize':'14px'}}}%%
flowchart LR
    A[Listen to real speech] -->|Space when lost| B[Mark: exact word positions]
    B --> C[Blind replay]
    C --> D[Type what you heard]
    D --> E[Compare word by word]
    E --> F[Cause of the miss]
    F --> G[Notes built from your misses]
    G -.->|review| C
```

- **You only mark what you noticed.** A mark means "I lost it here". The app stores word indices, so the record is exact.
- **Dictation makes the gap concrete.** Typing what you heard turns a vague "I didn't get it" into a word-by-word comparison, and the diagnosis comes from that comparison. You are never asked to classify your own mistake.
- **Notes come from failures, not from lists.** Collocations, terms and grammar points are collected only from what you actually misheard, explained in the sentence they came from.
- **Every word gets feedback.** Correct words are marked as well as wrong ones, so progress is visible, not just errors.

### Enough input, at the edge of your ability

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#fbefe4','primaryTextColor':'#3a2a1f','primaryBorderColor':'#c48a5c','lineColor':'#b4835e','edgeLabelBackground':'#fffaf5','fontSize':'14px'}}}%%
flowchart LR
    S[A 45-second segment] --> B1[Blind listen,<br>flag lost sentences]
    B1 -->|flags| R[Read the text:<br>meaning and new words]
    R --> B2[Blind listen again]
    B2 -->|still flagged| R
    B2 -->|a clean pass| D[Segment done]
```

- **Short enough to hold, long enough to matter.** Segments run 30 to 60 seconds and always end at a sentence; very long sentences are split at a clause.
- **Blind first, text second, blind again.** Reading serves the next listen. A segment is finished only when one blind pass goes by with no flags, however many rounds that takes.
- **Feedback per sentence.** A dot turns green as each sentence plays through without a flag.

### Rehearse, hear yourself, extend

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#fbefe4','primaryTextColor':'#3a2a1f','primaryBorderColor':'#c48a5c','lineColor':'#b4835e','edgeLabelBackground':'#fffaf5','fontSize':'14px'}}}%%
flowchart LR
    Q[Question] --> H[Choose support:<br>script, outline, keywords or none]
    H --> Rec[Record]
    Rec --> T[On-device transcript]
    Rec --> P[Scores per phoneme and word]
    P --> W[Drill single words]
    T --> F[Follow-up about what you said]
    F --> Rec
```

- **Model answers written for the ear,** in short beats with stress (`*word*`), pauses (`/`) and pitch (`↗ ↘`) marked.
- **Support you can fade,** from the full annotated script down to the question alone.
- **Objective feedback:** accuracy, fluency, prosody and completeness, per phoneme and per word. Click any word to see its IPA, hear it, and drill it on its own.
- **Extension, not memorisation:** the follow-up asks about something specific you said, so you practise talking beyond the script.

## Highlights

<table>
  <tr>
    <td width="33%" valign="top"><b>Bring your own material</b><br><sub>Content packs are plain folders of data files: a podcast you love, a press conference, an interview in your field.</sub></td>
    <td width="33%" valign="top"><b>Offline first</b><br><sub>Transcription (whisper.cpp) and follow-up questions (a small Qwen model on llama.cpp) run on your Mac. Cloud models are optional.</sub></td>
    <td width="33%" valign="top"><b>Model-agnostic coaching</b><br><sub>Dictation analysis uses one JSON schema with either the OpenAI Responses API or the Anthropic Messages API.</sub></td>
  </tr>
  <tr>
    <td valign="top"><b>Never blocked by the network</b><br><sub>Requests wait in one background queue, the item on screen first; a lost connection is retried after a growing pause.</sub></td>
    <td valign="top"><b>Your data stays yours</b><br><sub>Practice and recordings stay on your Mac. Keys live in the Keychain, never in plain files.</sub></td>
    <td valign="top"><b>A real Mac app</b><br><sub>Native window and toolbar, keyboard-first controls (<kbd>⌘1</kbd>–<kbd>⌘4</kbd>), light and dark modes.</sub></td>
  </tr>
</table>

## Under the hood

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#fbefe4','primaryTextColor':'#3a2a1f','primaryBorderColor':'#c48a5c','lineColor':'#b4835e','clusterBkg':'#fffaf5','clusterBorder':'#e2c9b4','fontSize':'14px'}}}%%
flowchart LR
    subgraph Packs[Content packs]
        direction TB
        LP[library/] --- EP[extensive/] --- SP[scenarios/]
    end
    subgraph Engines[JavaScript engines]
        direction TB
        L[Intensive] --- E[Extensive] --- S[Speaking] --- P[Progress]
    end
    subgraph Shell[macOS shell · Objective-C]
        direction TB
        W[WKWebView] --- N[Store · Recorder · Jobs]
    end
    subgraph Analysis[Analysis scripts]
        direction TB
        A1[analyze.py] --- A2[listening_coach.py]
    end
    Packs --> Engines --> Shell --> Analysis
    A1 --> WC[whisper.cpp]
    A1 --> LC[llama.cpp · Qwen2.5-1.5B]
    A1 --> AZ[(Azure Speech)]
    A2 --> LLM[(OpenAI or Anthropic)]
```

| Layer | Details |
| :-- | :-- |
| **Native shell** | `mac/Main.m`, `mac/Speaking.m`. A WKWebView hosts the engines; the page talks to the native side through message handlers for storage, recording and analysis jobs. Built as a universal binary, ad-hoc signed, and installed with an atomic bundle swap so a failed build never breaks the installed app. |
| **Engines** | Framework-free JavaScript. One material and one scenario are loaded as globals; switching saves progress and reloads, which keeps every engine simple. |
| **Word timing** | Marks are word indices. Clips are padded around their timestamps, which tend to start late and end early. Typed answers are aligned with exact matches first, so one missed short word is not blamed on its neighbours. |
| **Speaking analysis** | `speaking/analyze.py` decodes to 16 kHz PCM, finds speech, transcribes on-device, and cuts takes into pieces of 26 seconds or less for pronunciation assessment: scripted reading at sentence ends with the script as reference, free speech at silences. A heteronym table with IPA keeps words like *read* and *live* scored against the right reading. |
| **Listening analysis** | `speaking/listening_coach.py` sends dictation attempts and flagged sentences with a JSON schema and reports a clear reason (missing key, account issue, format) when something fails. |
| **Content tools** | `tools/segment_extensive.py` turns a word-level transcript into an extensive-listening pack, deterministically: the same inputs always give the same sentences and segments. |

## Getting started

1. **Requirements:** macOS 12 or later and the Xcode command line tools.
2. **Offline helpers and models** go into `speaking/bin/` and `speaking/models/`. See [docs/setup.md](docs/setup.md).
3. **Content:** the repository ships one sample speaking scenario and no audio. Add a listening material you have the right to use, following [docs/content-packs.md](docs/content-packs.md).
4. **Build and install:**

   ```bash
   bash mac/build.sh --open
   ```

<details>
<summary><b>Optional cloud keys</b></summary>

<br>

Keys go into the Keychain, never into files. Without them the app still runs: on-device transcription and follow-ups keep working, and the cloud steps are skipped.

```bash
security add-generic-password -s app.englishlearningstudio.openai -a OPENAI_API_KEY -w
security add-generic-password -s app.englishlearningstudio.anthropic -a ANTHROPIC_API_KEY -w
security add-generic-password -s app.englishlearningstudio.azure-speech -a AZURE_SPEECH_KEY -w
security add-generic-password -s app.englishlearningstudio.azure-speech -a AZURE_SPEECH_REGION -w
```

</details>

<details>
<summary><b>Project layout</b></summary>

<br>

```text
index.html  style.css            page and styles
boot.js  shelf.js                start-up loader, library pages
app.js  listening-*.js           intensive listening
extensive.js                     extensive listening
speaking/ui.js  search.js        speaking
speaking/analyze.py              transcription, pronunciation assessment, follow-ups
speaking/listening_coach.py      dictation diagnosis and glosses
progress.js  willow.js           daily progress and the willow
mac/                             native shell, Info.plist, icon, build script
library/  extensive/  scenarios/ content packs, one folder each
tools/segment_extensive.py       builds extensive-listening packs
docs/                            setup, content-pack reference, images
```

</details>

<details>
<summary><b>Privacy</b></summary>

<br>

- Practice records, recordings and reviews stay on your Mac.
- Pronunciation assessment uploads the recorded audio to Microsoft Azure only when an Azure key is present.
- Dictation analysis and glosses send the relevant sentence text to OpenAI or Anthropic only when a key is present.
- Keys are read from the macOS Keychain at the moment of use and are never logged.

</details>

## Credits

Offline speech and language components: [whisper.cpp](https://github.com/ggml-org/whisper.cpp) (MIT), the OpenAI Whisper base model (MIT), [llama.cpp](https://github.com/ggml-org/llama.cpp) (MIT) and [Qwen2.5-1.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) (Apache-2.0). License texts are in `speaking/licenses/`.

Released under the [MIT License](LICENSE).

---

## 中文简介

一个原生 macOS 英语学习工作台，用你自己选的真实播客和视频练听力和口语：

- **精听**：听不懂就按空格；之后盲听、打字听写、逐词对照，由程序找出卡在哪里，词汇和语法只从你真正没听出来的地方整理。
- **泛听**：把视频按句切成 30–60 秒的小段，盲听、看文本、再盲听，直到有一遍盲听一下都不用按。
- **口语**：按场景练答题，提示可以从口语稿逐步减到只看问题；本机转写，逐个音素打分，再根据你刚说的内容生成追问。

本机模型负责转写和追问，云端模型可选；密钥只存在钥匙串里，练习记录只留在本机。
