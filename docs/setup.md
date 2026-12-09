# Setup

The repository holds source only. Two small native helpers and two model files stay out of git because of their size; this page explains what they are and where they go.

## Requirements

- macOS 12 or later (Apple silicon or Intel)
- Xcode command line tools (`xcode-select --install`)
- `/usr/bin/python3` (the analysis scripts use the standard library only)
- Node (optional: `mac/build.sh` uses it to syntax-check every script before packaging)

## Offline helpers: `speaking/bin/`

| File | What it is | How the app calls it |
| --- | --- | --- |
| `transcribe` | `whisper-cli` from [whisper.cpp](https://github.com/ggml-org/whisper.cpp) (built with v1.8.3), renamed | `transcribe -m speaking/models/base-q5.bin -f part.wav -l auto -t 4 -ng -oj -of result -bs 1 -bo 1`, plus `-ml 1 -sow` for word timing and `-tr` to translate Chinese speech |
| `coach` | A small [llama.cpp](https://github.com/ggml-org/llama.cpp) program (built from the `simple` example, b5124) | `coach -m speaking/models/coach.gguf -ngl 0 -n <tokens>`, with the prompt on standard input; it must print only the generated text |

Building `transcribe`:

```bash
git clone --branch v1.8.3 https://github.com/ggml-org/whisper.cpp
cd whisper.cpp
cmake -B build && cmake --build build -j --config Release
cp build/bin/whisper-cli /path/to/english-learning-studio/speaking/bin/transcribe
```

For `coach`, take llama.cpp's `examples/simple` and change two things: read the prompt from standard input when none is given on the command line, and do not echo the prompt before the completion. Any program with the same interface works.

## Models: `speaking/models/`

| File | Model | Notes |
| --- | --- | --- |
| `base-q5.bin` | OpenAI Whisper base, multilingual (MIT) | Download `ggml-base.bin` (whisper.cpp's `models/download-ggml-model.sh base`) and quantize it to Q5_1 with whisper.cpp's quantize tool: `quantize ggml-base.bin base-q5.bin q5_1` |
| `coach.gguf` | [Qwen2.5-1.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF), Q4_K_M (Apache-2.0) | About 1.1 GB. Used for spoken rewrites and follow-up questions, on the CPU |

## Optional cloud services

Keys are read from the macOS Keychain at the moment of use. Store them once:

```bash
security add-generic-password -s app.englishlearningstudio.openai -a OPENAI_API_KEY -w
security add-generic-password -s app.englishlearningstudio.anthropic -a ANTHROPIC_API_KEY -w
security add-generic-password -s app.englishlearningstudio.azure-speech -a AZURE_SPEECH_KEY -w
security add-generic-password -s app.englishlearningstudio.azure-speech -a AZURE_SPEECH_REGION -w
```

| Service | Used for | Without it |
| --- | --- | --- |
| OpenAI or Anthropic | Dictation diagnosis, vocabulary notes, sentence glosses in extensive listening. OpenAI is used when its key is present, otherwise Anthropic. | Dictation still works; the automatic diagnosis waits until a key is added. |
| Azure AI Speech | Pronunciation assessment: phoneme accuracy, fluency, prosody, completeness. The free tier (5 audio hours a month) is enough for daily practice. | Recordings are still transcribed and reviewed on-device; scores are skipped. |

To try a script in a terminal with your Anthropic key, `source mac/anthropic-env.sh` loads it into the current shell from the Keychain.

## Build and install

```bash
bash mac/build.sh            # installs "English Learning Studio.app" into /Applications
bash mac/build.sh --open     # and opens it
STUDIO_INSTALL_DIR=~/Applications bash mac/build.sh
```

The script compiles a universal binary, compiles the layered app icon, checks every script, copies the engines and content packs into the bundle, signs it ad hoc, and swaps it in atomically. If the app is running it is asked to quit first, so it can save, and reopened afterwards.

## Where your data lives

| Data | Location |
| --- | --- |
| Listening progress, marks, daily record | macOS user defaults of `app.englishlearningstudio` |
| Speaking recordings and reviews | `~/Library/Application Support/app.englishlearningstudio/Speaking/` |
| API keys | Keychain items listed above |
