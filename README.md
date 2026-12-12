<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.png">
  <img alt="英语学习工作台 English Learning Studio：用你自己选的播客和视频，练听力，也练口语。" src="docs/assets/banner-light.png">
</picture>

<p align="center">
  <img alt="macOS 12+" src="https://img.shields.io/badge/macOS-12%2B-2b1d14?style=flat-square&logo=apple&logoColor=white">
  <img alt="离线优先" src="https://img.shields.io/badge/离线优先-whisper.cpp%20·%20llama.cpp-b07a55?style=flat-square">
  <img alt="原生外壳" src="https://img.shields.io/badge/原生外壳-AppKit%20%2B%20WebKit-6b5546?style=flat-square">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-c8955f?style=flat-square">
</p>

<p align="center">
  <a href="#为什么做它">为什么做它</a> ·
  <a href="#三种练法">三种练法</a> ·
  <a href="#怎么教">怎么教</a> ·
  <a href="#亮点">亮点</a> ·
  <a href="#技术实现">技术实现</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#作者的话">作者的话</a> ·
  <a href="#english"><b>English</b></a>
</p>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/home-dark.png">
  <img alt="首页：每日进度、每学一天长一片叶子的柳枝，以及接着练的素材和场景" src="docs/assets/home-light.png">
</picture>

<p align="center"><sub>首页。每学一天，柳枝上就多长一片叶子；叶子的深浅取决于当天练了多少。</sub></p>

## 为什么做它

大多数听力App给你一份原文和一张生词表。你边听边点头，下周同样快的语速照样从耳边溜走。真正有用的是一个更窄的循环：<b>找出你恰好没听出来的那几个词，弄清为什么没听出来，再反复听到听清为止。</b>口语也一样：能回放、能量化的，才能改进。

英语学习工作台就围绕这个循环来设计。素材由你自己选：一档播客、一场访谈、一节讲座或一段剧集；App把它变成练习，精确记录你漏掉了什么，再从你自己的错误里整理笔记。界面是简体中文，面向以普通话为母语的英语学习者。

## 三种练法

| | 你做什么 | App帮你做什么 |
| :-- | :-- | :-- |
| <b>精&#8288;听</b> | 听一段长录音，一跟不上就按<kbd>空格</kbd>。 | 把每个标记变成按词定位的听写练习，逐词对照你打的和原文，并找出卡住的原因。 |
| <b>泛&#8288;听</b> | 把视频分成30–60秒的小段：先盲听，再看文本，再盲听。 | 在句末切段，跟踪每一句，只讲解你标记的句子和词。 |
| <b>口&#8288;语</b> | 按场景回答真实的问题，提示要多要少由你决定。 | 在本机转写你的回答，逐个音素给发音打分，再根据你实际说的内容追问。 |

<table>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/assets/review-dark.png">
        <img alt="听写复盘：原句与你打的内容逐词对照，并标出每个词没听出来的原因" src="docs/assets/review-light.png">
      </picture>
      <p align="center"><b>听写复盘</b><br><sub>绿色是听出来了，红色是听成了别的；App会说明原因：长词、弱读的小词、近音。</sub></p>
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/assets/speaking-dark.png">
        <img alt="口语练习：问题、带标注的口语稿、重音与停顿标记，以及提示层级" src="docs/assets/speaking-light.png">
      </picture>
      <p align="center"><b>口语练习</b><br><sub>为“说”而写的参考答案，标好重音、停顿和语调，提示分四级，可以逐步撤掉。</sub></p>
    </td>
  </tr>
</table>

<p align="center"><sub>截图使用专为本页编写的一段演示文本，不含任何第三方素材。</sub></p>

## 怎么教

### 先发现差距，再补上差距

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#fbefe4','primaryTextColor':'#3a2a1f','primaryBorderColor':'#c48a5c','lineColor':'#b98a66','edgeLabelBackground':'#fffaf5','clusterBkg':'#fffaf5','clusterBorder':'#e2c9b4','fontSize':'15px'},'flowchart':{'nodeSpacing':28,'rankSpacing':42,'padding':14}}}%%
flowchart LR
    A(["听真实语料"]) -->|跟不上<br>按空格| B("标记<br>精确到词")
    B --> C("盲听回放<br>打出听到的")
    C --> D("逐词对照<br>找出原因")
    D --> E("从漏听处<br>整理笔记")
    E -.->|复习| C
    classDef goal fill:#c8955f,stroke:#a8743f,color:#fffaf5;
    class E goal;
```

- <b>只标你自己察觉到的地方。</b>一个标记就是“我在这里跟丢了”。App存的是词的序号，所以记录是精确的。
- <b>听写让差距变得具体。</b>把听到的打出来，模糊的“没听懂”就变成了逐词对照，诊断也来自这份对照，不需要你自己给错误分类。
- <b>笔记来自失误，而不是词表。</b>搭配、术语和语法点只从你真正听错的地方收集，并放回原句里讲解。
- <b>每个词都有反馈。</b>听对的词和听错的词一样会被标出，进步看得见，而不只是看到错误。

### 足够的输入，刚好在能力边缘

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#fbefe4','primaryTextColor':'#3a2a1f','primaryBorderColor':'#c48a5c','lineColor':'#b98a66','edgeLabelBackground':'#fffaf5','clusterBkg':'#fffaf5','clusterBorder':'#e2c9b4','fontSize':'15px'},'flowchart':{'nodeSpacing':28,'rankSpacing':42,'padding':14}}}%%
flowchart LR
    S(["45秒的小段"]) --> B1("盲听<br>标记跟丢的句子")
    B1 -->|有标记| R("看文本<br>意思和生词")
    R --> B2("再盲听")
    B2 -->|仍有标记| R
    B2 -->|一遍无标记| D("本段完成")
    classDef goal fill:#c8955f,stroke:#a8743f,color:#fffaf5;
    class D goal;
```

- <b>短到记得住，长到有分量。</b>每段30–60秒，总在句末结束；特别长的句子在从句处拆开。
- <b>先盲听，再看文本，再盲听。</b>看文本是为了下一遍听。只有一遍盲听下来一个标记都没有，这一段才算完成，不管要几轮。
- <b>逐句反馈。</b>每句话播完且没被标记，对应的小圆点就变绿。

### 先练、听回自己、再延伸

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#fbefe4','primaryTextColor':'#3a2a1f','primaryBorderColor':'#c48a5c','lineColor':'#b98a66','edgeLabelBackground':'#fffaf5','clusterBkg':'#fffaf5','clusterBorder':'#e2c9b4','fontSize':'15px'},'flowchart':{'nodeSpacing':28,'rankSpacing':42,'padding':14}}}%%
flowchart LR
    Q(["问题"]) --> H("选提示<br>口语稿到不用")
    H --> Rec("录音")
    Rec --> T("本机转写")
    Rec --> P("逐音素、逐词评分")
    T --> F("根据你说的内容追问")
    P --> W("单词专练")
    F -.->|再答| Rec
    classDef goal fill:#c8955f,stroke:#a8743f,color:#fffaf5;
    class F,W goal;
```

- <b>为“说”而写的参考答案，</b>按短节拍分行，标出重音（`*word*`）、停顿（`/`）和语调（`↗ ↘`）。
- <b>可以逐步撤掉的提示，</b>从完整的标注稿一直减到只看问题。
- <b>客观的反馈：</b>准确度、流利度、韵律和完整度，细到每个音素、每个词。点任意一个词，就能看音标、听发音、单独练它。
- <b>延伸，而不是背诵：</b>追问针对你刚才说的具体内容，让你练习脱稿往下说。

## 亮点

<table>
  <tr>
    <td width="33%" valign="top"><b>素材自己带</b><br><sub>内容包就是装着数据文件的普通文件夹：你喜欢的播客、一场发布会、你所在领域的访谈都行。</sub></td>
    <td width="33%" valign="top"><b>离线优先</b><br><sub>转写（whisper.cpp）和追问（在llama.cpp上运行的小型Qwen模型）都在你的Mac上完成，云端模型可选。</sub></td>
    <td width="33%" valign="top"><b>不绑定模型的讲解</b><br><sub>听写分析使用同一套JSON schema，可以接OpenAI Responses API，也可以接Anthropic Messages API。</sub></td>
  </tr>
  <tr>
    <td valign="top"><b>不被网络卡住</b><br><sub>请求在同一个后台队列里排队，屏幕上正在看的优先；断网后按逐渐拉长的间隔重试。</sub></td>
    <td valign="top"><b>数据只属于你</b><br><sub>练习记录和录音都留在你的Mac上；密钥存在钥匙串里，从不写进明文文件。</sub></td>
    <td valign="top"><b>真正的Mac App</b><br><sub>原生窗口和工具栏，键盘优先的操作（<kbd>⌘1</kbd>–<kbd>⌘4</kbd>），支持浅色和深色模式。</sub></td>
  </tr>
</table>

## 技术实现

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#fbefe4','primaryTextColor':'#3a2a1f','primaryBorderColor':'#c48a5c','lineColor':'#b98a66','edgeLabelBackground':'#fffaf5','clusterBkg':'#fffaf5','clusterBorder':'#e2c9b4','fontSize':'15px'},'flowchart':{'nodeSpacing':28,'rankSpacing':42,'padding':14}}}%%
flowchart LR
    subgraph Packs["内容包"]
        direction TB
        LP("library/") ~~~ EP("extensive/") ~~~ SP("scenarios/")
    end
    subgraph Engines["JavaScript引擎"]
        direction TB
        L("精听") ~~~ E("泛听") ~~~ S("口语")
    end
    subgraph Shell["macOS外壳"]
        direction TB
        W("WKWebView") ~~~ N("存储 · 录音<br>分析任务")
    end
    subgraph Analysis["分析脚本"]
        direction TB
        A1("analyze.py") ~~~ A2("listening_coach.py")
    end
    subgraph Models["模型"]
        direction TB
        M1("whisper.cpp<br>llama.cpp") ~~~ M2("Azure Speech") ~~~ M3("OpenAI或Anthropic")
    end
    Packs --> Engines --> Shell --> Analysis --> Models
```

| 层 | 说明 |
| :-- | :-- |
| <b>原&#8288;生&#8288;外&#8288;壳</b> | `mac/Main.m`、`mac/Speaking.m`。由WKWebView承载各个引擎；页面通过message handler与原生层通信，负责存储、录音和分析任务。编译为通用二进制，ad-hoc签名，安装时原子替换整个bundle，构建失败也不会弄坏已安装的App。 |
| <b>引&#8288;擎</b> | 不依赖框架的原生JavaScript。一次只把一份素材和一个场景作为全局变量加载；切换时保存进度并重新加载，让每个引擎都保持简单。 |
| <b>词&#8288;级&#8288;时&#8288;间&#8288;轴</b> | 标记存的是词的序号。截取片段时在时间戳前后留出余量，因为时间戳往往开始偏晚、结束偏早。对齐你打的答案时先匹配完全相同的词，这样漏掉一个短词不会连累它前后的词。 |
| <b>口&#8288;语&#8288;分&#8288;析</b> | `speaking/analyze.py`把录音解码成16kHz PCM，检测语音段，在本机转写，再切成不超过26秒的片段做发音评估：照稿朗读在句末切、以原稿为参照，自由表达在停顿处切。一张带音标的多音词表确保*read*、<i>live</i>这类词按正确的读音打分。 |
| <b>听&#8288;力&#8288;分&#8288;析</b> | `speaking/listening_coach.py`用JSON schema发送听写结果和标记的句子；出错时会给出明确原因（缺少密钥、账户问题、格式问题）。 |
| <b>内&#8288;容&#8288;工&#8288;具</b> | `tools/segment_extensive.py`把词级转写稿生成泛听内容包，结果是确定性的：输入相同，切出的句子和段落就相同。 |

## 快速开始

### 直接安装

1. 到[Releases页面](../../releases/latest)下载最新的`English-Learning-Studio-x.y.z.zip`，解压后把App拖进“应用程序”文件夹。需要macOS 12或更高版本，Apple芯片和Intel都支持。
2. App没有经过Apple公证，第一次打开前在终端里运行一次：

   ```bash
   xattr -dr com.apple.quarantine "/Applications/English Learning Studio.app"
   ```

   也可以先双击一次，再到“系统设置 → 隐私与安全性”里点“仍要打开”。
3. 打开就能练。安装包自带两期NASA播客（精听）、两条NASA短片（泛听）和三个口语场景，本机转写模型也在里面。

下面三样按需补上，不装也能用：

| 想用的功能 | 需要什么 |
| :-- | :-- |
| <b>口&#8288;语&#8288;录&#8288;音&#8288;分&#8288;析</b> | Xcode命令行工具（`xcode-select --install`）。分析脚本用的是系统自带的Python，只用标准库。 |
| <b>本&#8288;机&#8288;追&#8288;问</b> | 追问模型约1.1 GB，没有放进安装包。用下面的命令下载到用户目录，App会自动找到它。 |
| <b>发&#8288;音&#8288;评&#8288;分&#8288;与&#8288;听&#8288;写&#8288;诊&#8288;断</b> | 自己的Azure Speech、OpenAI或Anthropic密钥，见下面“可选的云端密钥”。 |

```bash
mkdir -p ~/Library/Application\ Support/app.englishlearningstudio/models && curl -L -o ~/Library/Application\ Support/app.englishlearningstudio/models/coach.gguf https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf
```

示例素材的来源和使用条款见[CONTENT-LICENSES.md](CONTENT-LICENSES.md)。想换成自己的播客或视频，按[docs/content-packs.md](docs/content-packs.md)（英文）做一个内容包，再从源码构建。

### 从源码构建

1. <b>环境要求：</b>macOS 12或更高版本，以及Xcode命令行工具。
2. <b>离线辅助程序和模型</b>放进`speaking/bin/`和`speaking/models/`，见[docs/setup.md](docs/setup.md)（英文）。
3. <b>示例素材的音视频</b>不在git里，运行`bash tools/fetch_media.sh`下载（约90 MB）。
4. <b>构建并安装：</b>

   ```bash
   bash mac/build.sh --open
   ```

<details>
<summary><b>可选的云端密钥</b></summary>

<br>

密钥只存进钥匙串，从不写进文件。没有密钥App照样能用：本机转写和追问继续工作，云端步骤会被跳过。

```bash
security add-generic-password -s app.englishlearningstudio.openai -a OPENAI_API_KEY -w
security add-generic-password -s app.englishlearningstudio.anthropic -a ANTHROPIC_API_KEY -w
security add-generic-password -s app.englishlearningstudio.azure-speech -a AZURE_SPEECH_KEY -w
security add-generic-password -s app.englishlearningstudio.azure-speech -a AZURE_SPEECH_REGION -w
```

</details>

<details>
<summary><b>目录结构</b></summary>

<br>

```text
index.html  style.css            页面与样式
boot.js  shelf.js                启动加载、素材库页面
app.js  listening-*.js           精听
extensive.js                     泛听
speaking/ui.js  search.js        口语
speaking/analyze.py              转写、发音评估、追问
speaking/listening_coach.py      听写诊断与释义
progress.js  willow.js           每日进度与柳枝
mac/                             原生外壳、Info.plist、图标、构建脚本
library/  extensive/  scenarios/ 内容包，每个一个文件夹
tools/segment_extensive.py       生成泛听内容包
tools/fetch_media.sh             下载示例素材的音视频
mac/package.sh                   打出发布用的安装包
docs/                            安装说明、内容包格式、图片
```

</details>

<details>
<summary><b>隐私</b></summary>

<br>

- 练习记录、录音和复盘都留在你的Mac上。
- 只有在配置了Azure密钥时，发音评估才会把录音上传到Microsoft Azure。
- 只有在配置了密钥时，听写分析和释义才会把相关句子的文本发送给OpenAI或Anthropic。
- 密钥在使用时才从macOS钥匙串读取，从不写入日志。

</details>

## 作者的话

这款工具最初只是做给自己用的，没想过公开。用了一段时间，我发现自己每天都想打开它练一会儿，于是觉得也许可以分享给有同样需要的朋友。

做它的起因，是我在英语上长期的一个困扰。我的英语基础不算差：高中英语一直在140分以上，大学四级590多分、六级550多分，2022年申请硕士时考了雅思7.0和GMAT 700。但这些分数反映的主要是书面能力。后来到伦敦交换，真正置身英语环境，我才发现听和说都很吃力。

很长一段时间我没有正视这个问题，甚至有些回避。直到最近几次需要用英语正式交流，我才意识到它绕不过去，开始回头审视这么多年的学习方式。

从小学起就在学英语，为什么学了这么多年还是说不流利？我的看法是，学校教的更多是应试导向的“知识型英语”：老师讲知识点，我们记知识点。可语言本质上是日常的东西，在英语环境里，它本该是耳濡目染、自然习得的。我们缺的正是这部分练习：主动听出语言实际的样子，并让自己适应它。

所以这款工具只做两件事：听和说。

<b>听。</b>先精确找到自己的听力盲区：是哪个搭配、哪个词、哪种连读让我没听懂。精听针对最小的语言单位，一个词一个词地对照；泛听以句子和小段为单位，让大脑习惯处理成段的信息。

<b>说。</b>接入了Microsoft Azure的发音评测，细到每一个音素。起步时可以围绕面试这类话题照着稿子读，系统指出发音、流利度、语调和停顿上的问题；熟练之后撤掉提示即兴表达，再通过转写和追问发现表达本身的问题。可以把它们理解成“精说”和“泛说”。

读和写不是这款工具的重点。阅读是学校教育的强项，大家的基础普遍不错；写作在今天有AI可以高效辅助。所以我把精力都放在听说上：真正听懂别人，也能流利地说出来。

项目已经开源，下载安装包就能用；配置自己的模型和API密钥后，发音评分和听写诊断也能用上。后续我会持续更新，跟上新的技术能力，方向不变：帮助提高听说。希望它能切实帮到有类似困惑的朋友。

## 致谢

离线语音与语言组件：[whisper.cpp](https://github.com/ggml-org/whisper.cpp)（MIT）、OpenAI Whisper base模型（MIT）、[llama.cpp](https://github.com/ggml-org/llama.cpp)（MIT）和[Qwen2.5-1.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF)（Apache-2.0）。许可证全文见`speaking/licenses/`。

本项目以[MIT许可证](LICENSE)发布。

<br>

---

<a id="english"></a>

## English

**English Learning Studio** is a native macOS app for learning English by ear and by voice, on the podcasts and videos you choose. The interface is in Simplified Chinese, for Mandarin speakers learning English. The screenshots and diagrams above apply to this section too.

### Why it exists

Most listening apps hand you a transcript and a word list. You nod along, and the same fast speech slips past you again next week. Real progress comes from a narrower loop: **find the exact words you failed to catch, see why, and hear them again until they land.** Speaking works the same way: you improve what you can hear back and measure.

The app is built around that loop. You bring the material, a podcast, an interview, a lecture or a TV scene; the app turns it into practice, keeps an exact record of what you missed, and builds your notes from your own mistakes.

### Three ways to practise

| | What you do | What the app does for you |
| :-- | :-- | :-- |
| **Intensive listening** | Listen to a long recording and tap <kbd>Space</kbd> the moment you lose the thread. | Turns every mark into a dictation drill on a word-level timeline, compares what you typed with what was said, and works out where you got stuck. |
| **Extensive listening** | Work through a video in 30 to 60 second segments: listen blind, read, listen blind again. | Cuts the video at sentence ends, tracks every sentence, and explains only the lines and words you flagged. |
| **Speaking** | Answer realistic questions from a scenario, with as much or as little help as you want. | Transcribes you on-device, scores pronunciation sound by sound, and asks a follow-up about what you actually said. |

### How it teaches

**Notice the gap, then close it.**

- **You only mark what you noticed.** A mark means "I lost it here". The app stores word indices, so the record is exact.
- **Dictation makes the gap concrete.** Typing what you heard turns a vague "I didn't get it" into a word-by-word comparison, and the diagnosis comes from that comparison. You are never asked to classify your own mistake.
- **Notes come from failures, not from lists.** Collocations, terms and grammar points are collected only from what you actually misheard, explained in the sentence they came from.
- **Every word gets feedback.** Correct words are marked as well as wrong ones, so progress is visible, not just errors.

**Enough input, at the edge of your ability.**

- **Short enough to hold, long enough to matter.** Segments run 30 to 60 seconds and always end at a sentence; very long sentences are split at a clause.
- **Blind first, text second, blind again.** Reading serves the next listen. A segment is finished only when one blind pass goes by with no flags, however many rounds that takes.
- **Feedback per sentence.** A dot turns green as each sentence plays through without a flag.

**Rehearse, hear yourself, extend.**

- **Model answers written for the ear,** in short beats with stress (`*word*`), pauses (`/`) and pitch (`↗ ↘`) marked.
- **Support you can fade,** from the full annotated script down to the question alone.
- **Objective feedback:** accuracy, fluency, prosody and completeness, per phoneme and per word. Click any word to see its IPA, hear it, and drill it on its own.
- **Extension, not memorisation:** the follow-up asks about something specific you said, so you practise talking beyond the script.

### Highlights

- **Bring your own material.** Content packs are plain folders of data files: a podcast you love, a press conference, an interview in your field.
- **Offline first.** Transcription (whisper.cpp) and follow-up questions (a small Qwen model on llama.cpp) run on your Mac. Cloud models are optional.
- **Model-agnostic coaching.** Dictation analysis uses one JSON schema with either the OpenAI Responses API or the Anthropic Messages API.
- **Never blocked by the network.** Requests wait in one background queue, the item on screen first; a lost connection is retried after a growing pause.
- **Your data stays yours.** Practice and recordings stay on your Mac. Keys live in the Keychain, never in plain files.
- **A real Mac app.** Native window and toolbar, keyboard-first controls (<kbd>⌘1</kbd>–<kbd>⌘4</kbd>), light and dark modes.

### Under the hood

| Layer | Details |
| :-- | :-- |
| **Native shell** | `mac/Main.m`, `mac/Speaking.m`. A WKWebView hosts the engines; the page talks to the native side through message handlers for storage, recording and analysis jobs. Built as a universal binary, ad-hoc signed, and installed with an atomic bundle swap so a failed build never breaks the installed app. |
| **Engines** | Framework-free JavaScript. One material and one scenario are loaded as globals; switching saves progress and reloads, which keeps every engine simple. |
| **Word timing** | Marks are word indices. Clips are padded around their timestamps, which tend to start late and end early. Typed answers are aligned with exact matches first, so one missed short word is not blamed on its neighbours. |
| **Speaking analysis** | `speaking/analyze.py` decodes to 16 kHz PCM, finds speech, transcribes on-device, and cuts takes into pieces of 26 seconds or less for pronunciation assessment: scripted reading at sentence ends with the script as reference, free speech at silences. A heteronym table with IPA keeps words like *read* and *live* scored against the right reading. |
| **Listening analysis** | `speaking/listening_coach.py` sends dictation attempts and flagged sentences with a JSON schema and reports a clear reason (missing key, account issue, format) when something fails. |
| **Content tools** | `tools/segment_extensive.py` turns a word-level transcript into an extensive-listening pack, deterministically: the same inputs always give the same sentences and segments. |

### Getting started

**Install the app.** Download the latest `English-Learning-Studio-x.y.z.zip` from the [Releases page](../../releases/latest), unzip it and drag the app into Applications (macOS 12 or later, Apple silicon or Intel). The app is not notarized, so before the first launch run `xattr -dr com.apple.quarantine "/Applications/English Learning Studio.app"` once, or double-click it and then choose *Open Anyway* in System Settings → Privacy & Security. It opens ready to use, with two NASA podcast episodes for intensive listening, two short NASA videos for extensive listening, three speaking scenarios and the on-device transcription model.

Optional extras: speaking analysis needs the Xcode command line tools (`xcode-select --install`), because the analysis scripts run on the system Python; on-device follow-up questions need the 1.1 GB model, which the `curl` command above downloads into your user folder; scores and diagnosis need your own cloud keys. Sources and terms of the sample material are in [CONTENT-LICENSES.md](CONTENT-LICENSES.md).

**Build from source.**

1. **Requirements:** macOS 12 or later and the Xcode command line tools.
2. **Offline helpers and models** go into `speaking/bin/` and `speaking/models/`. See [docs/setup.md](docs/setup.md).
3. **Sample media** is not in git: `bash tools/fetch_media.sh` downloads it (about 90 MB). To practise with your own material, follow [docs/content-packs.md](docs/content-packs.md).
4. **Build and install:** `bash mac/build.sh --open`

Optional cloud keys (OpenAI, Anthropic, Azure Speech) go into the Keychain with the `security` commands shown above; without them the app still runs, and the cloud steps are skipped. Practice records, recordings and reviews stay on your Mac; audio goes to Azure, and sentence text to OpenAI or Anthropic, only when the matching key is present.

### A note from the author

I built this for myself and did not plan to publish it. My test scores were always fine (IELTS 7.0, GMAT 700), but they measure written English; on exchange in London I found that listening and speaking were hard work. School teaches English as knowledge to memorise, while a language is picked up by hearing it and using it every day, and that practice is what I was missing. So the app does two things only: it finds the exact words and linked sounds I fail to catch, and it lets me hear and measure my own speaking, first from a script and then without one. Reading and writing are left out on purpose. I use it every day, I will keep updating it, and I hope it helps people with the same problem.

### Credits

Offline speech and language components: [whisper.cpp](https://github.com/ggml-org/whisper.cpp) (MIT), the OpenAI Whisper base model (MIT), [llama.cpp](https://github.com/ggml-org/llama.cpp) (MIT) and [Qwen2.5-1.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) (Apache-2.0). License texts are in `speaking/licenses/`.

Released under the [MIT License](LICENSE).
