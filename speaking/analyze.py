"""Local speech analysis. Audio and temporary model output stay on this Mac."""
import array
import difflib
import json
import math
import re
import signal
import struct
import subprocess
import sys
import tempfile
import uuid
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BIN = ROOT / "bin" if (ROOT / "bin").is_dir() else ROOT.parents[2] / "MacOS"
MODELS = ROOT / "models"
# The follow-up model is about 1.1 GB, so the packaged app ships without it and looks for a copy the user downloaded.
COACH_HOME = Path.home() / "Library/Application Support/app.englishlearningstudio/models"
RATE = 16000
FRAME = 320
CHINESE = re.compile(r"[\u3400-\u9fff]")
ENGLISH = re.compile(r"\b[A-Za-z]+(?:['’\-][A-Za-z]+)*\b")
child = None

def terminate(*_):
    if child and child.poll() is None:
        child.kill()
    raise SystemExit(1)

signal.signal(signal.SIGTERM, terminate)

def coach_model():
    for folder in (MODELS, COACH_HOME):
        if (folder / "coach.gguf").is_file():
            return str(folder / "coach.gguf")
    return None

def run(args, payload=None):
    global child
    child = subprocess.Popen(args, stdin=subprocess.PIPE if payload is not None else subprocess.DEVNULL,
                             stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    try:
        output, _ = child.communicate(payload, timeout=150)
        if child.returncode:
            raise ValueError("语音模型无法处理这段声音。录音仍可回听。")
        return output.decode("utf-8")
    finally:
        if child.poll() is None:
            child.kill()
            child.wait()
        child = None

def read_pcm(path, offset=0, limit=None):
    # Read even while AVAudioRecorder is writing the data chunk, before its size is finalized.
    with open(path, "rb") as stream:
        header = stream.read(12)
        if header[:4] != b"RIFF" or header[8:] != b"WAVE":
            raise ValueError("录音文件尚未就绪。")
        while True:
            chunk = stream.read(8)
            if len(chunk) != 8:
                raise ValueError("录音文件尚未写入声音。")
            name, size = struct.unpack("<4sI", chunk)
            if name == b"data":
                stream.seek(int(offset*RATE)*2, 1)
                available = max(0,size-int(offset*RATE)*2) if 0<size<0xfffffff0 else -1
                amount = min(available,int(limit*RATE)*2) if limit and available>=0 else int(limit*RATE)*2 if limit else available
                raw = stream.read(amount)
                samples = array.array("h")
                samples.frombytes(raw[:len(raw)//2*2])
                return samples
            stream.seek(size+(size%2), 1)

def regions(samples):
    # 20 ms RMS frames. Estimate the noise floor from the quiet tail of this particular take.
    energy = [math.sqrt(sum(v*v for v in samples[i:i+FRAME])/FRAME) for i in range(0,len(samples),FRAME)]
    if not energy:
        return [], []
    levels = sorted(energy)
    floor, loud = levels[len(levels)//10], levels[int(.90*(len(levels)-1))]
    threshold = max(65, min(max(2.8*floor, loud*.06),max(100,loud*.38)))
    spans = []
    for i,e in enumerate(energy):
        if e < threshold: continue
        start = i*.02
        if spans and start-spans[-1][1]<.26:
            spans[-1][1]=start+.02
        else:
            spans.append([start,start+.02])
    spans=[(a,min(len(samples)/RATE,b)) for a,b in spans if b-a>=.12]
    gaps=[(b,c) for (_,b),(c,_) in zip(spans,spans[1:]) if c-b>=.8]
    return spans,gaps

def blocks(spans):
    result=[]
    for start,end in spans:
        if result and start-result[-1][1]<.65 and end-result[-1][0]<=10:
            result[-1][1]=end
        else:
            result.append([start,end])
    return result

def write_wave(path,samples):
    with wave.open(str(path),"wb") as w:
        w.setparams((1,2,RATE,0,"NONE","not compressed"))
        w.writeframes(samples.tobytes())

def decode(directory, samples, language="auto", translate=False, word_times=False):
    path=directory/"part.wav"
    write_wave(path,samples)
    base=directory/"result"
    args=[str(BIN/"transcribe"),"-m",str(MODELS/"base-q5.bin"),"-f",str(path),
          "-l",language,"-t","4","-ng","-oj","-of",str(base),"-bs","1","-bo","1"]
    if word_times: args.extend(["-ml","1","-sow"])
    if translate: args.append("-tr")
    run(args)
    data=json.loads(base.with_suffix(".json").read_text())
    return [(s["offsets"]["from"]/1000,s["offsets"]["to"]/1000,s["text"].strip()) for s in data["transcription"] if s["text"].strip()]

# When a spoken answer slips into Chinese, a matching row offers one natural English way to say it.
# Extend this list with the phrases that come up in your own scenarios.
EXPRESSIONS = [
    (r"优先|優先","I'd start with whatever is most time-sensitive."),
    (r"确认|確認|核实|核實","Let me double-check that and get back to you."),
    (r"负责|負責","I was responsible for it from start to finish."),
    (r"跟进|跟進","I'll follow up and send you an update by the end of the day."),
    (r"总结|總結|总的来说|總的來說","To sum up, there are two main points."),
    (r"比如|例如|举例|舉例","For example, last month I had to deal with exactly that."),
    (r"升级|上报|上報|升級","I'd flag the issue to the owner and agree on the next step."),
]
def fluent(text):
    clean=re.sub(r"\b(?:um+|uh+|erm+)\b[, ]*", "", text,flags=re.I)
    for _ in range(3):
        clean=re.sub(r"\b([a-z]+(?:\s+[a-z]+){0,3})\b(?:[, ]+)\1\b",r"\1",clean,flags=re.I)
    for pattern,replacement in [(r"\bin order to\b","to"),(r"\bthe reason (?:is|was) because\b","the reason was that"),
                                (r"\bwhat I (?:want|wanted) to say is[, ]*",""),(r"\bat this point in time\b","now")]:
        clean=re.sub(pattern,replacement,clean,flags=re.I)
    clean=re.sub(r",\s*,",",",re.sub(r"\s+"," ",clean))
    return re.sub(r", (before|after|by|to)\b",r" \1",clean,flags=re.I).strip(" ,")

def spoken_version(text):
    # Isolate the model from the recording store. Only this string goes to its stdin.
    system=("You coach a bilingual speaker for "+SETTING+". Rewrite the next utterance "
            "as one natural, concise spoken English answer in the same person and tense. "
            "Preserve its meaning, facts, uncertainty, and numbers. Remove stutters. "
            "Do not answer the question or add any action, achievement or explanation. "
            "Output only the English wording, without labels.")
    clean=text.replace("<|","").replace("|>","")
    if CHINESE.search(clean):
        example="Translate into English: 我會先確認這件事由誰負責。"
        answer="I'd first confirm who's responsible for this."
        task="Translate this Chinese speech into English: "+clean
    else:
        example="Make this more natural: I think, I think the first thing for me would be to check the records."
        answer="I'd start by checking the records."
        task="Rewrite this in spoken English, keeping the meaning: "+clean
    prompt=(f"<|im_start|>system\n{system}<|im_end|>\n<|im_start|>user\n{example}<|im_end|>\n"
            f"<|im_start|>assistant\n{answer}<|im_end|>\n<|im_start|>user\n{task}<|im_end|>\n<|im_start|>assistant\n")
    model=coach_model()
    if not model:return ""
    version=run([str(BIN/"coach"),"-m",model,"-ngl","0","-n","110"],prompt.encode()).strip().strip('"')
    if not version or CHINESE.search(version) or len(version)>max(170,len(text)*5):return ""
    if set(re.findall(r"\d+(?:[.,]\d+)*",version))-set(re.findall(r"\d+(?:[.,]\d+)*",text)):
        return ""
    return version

def word_score(samples, term, summary):
    """One word (or a short phrase) said on its own, scored against that wording by the pronunciation service."""
    key, region = keychain("AZURE_SPEECH_KEY"), keychain("AZURE_SPEECH_REGION")
    if not key or not region:
        summary["azureError"] = "钥匙串里没有语音服务的密钥，这一遍没有打分。"
        return summary
    try:
        part = assess_piece(samples, 0, len(samples)/RATE, term, key, region)
    except Exception as exc:
        summary["azureError"] = "这一遍没有打出分：" + (str(exc)[:120] or type(exc).__name__)
        return summary
    said = [w for w in (part or {}).get("words", []) if w["error"] != "Insertion"]
    scored = [w["score"] for w in said if w["score"] is not None and w["error"] != "Omission"]
    if not scored:
        summary["azureError"] = "没有听清这个词，靠近话筒再念一遍。"
        return summary
    # How loud the voiced part came in, in dB below full scale. A reading taken far from the microphone scores lower
    # (by about ten points on some words), so the interface says so when a take is quiet.
    spans, _ = regions(samples)
    voiced = [v for a, b in spans for v in samples[int(a*RATE):int(b*RATE)]]
    level = round(20*math.log10(math.sqrt(sum(v*v for v in voiced)/len(voiced))/32768+1e-9), 1) if voiced else None
    summary["word"] = {"term": term, "level": level, "score": round(sum(scored)/len(scored)),
                       "error": next((w["error"] for w in said if w["error"] != "None"), "None"),
                       "sounds": [x for w in said for x in w["sounds"]], "phones": [x for w in said for x in w["phones"]],
                       "start": said[0]["start"], "end": said[-1]["end"]}
    return summary

def analyze(op,path,mode,term,offset):
    samples=read_pcm(path,offset if op=="live" else 0,12 if op=="live" else None)
    duration=len(samples)/RATE
    spans,gaps=regions(samples)
    if op=="live" and duration<1: return {"words":0,"processed":0}
    summary={"duration":duration,"pauses":[{"start":a,"end":b} for a,b in gaps],"segments":[],"words":0}
    if not spans:
        if op=="live": return {"words":0,"processed":duration}
        summary["notice"]="录音中的有效语音太少。请回听并检查输入音量。"
        return summary
    if mode=="word":
        return word_score(samples,term,summary)
    with tempfile.TemporaryDirectory(prefix="speaking-asr-") as tmp:
        directory=Path(tmp)
        if op=="live":
            text=" ".join(t for _,_,t in decode(directory,samples))
            return {"words":len(ENGLISH.findall(text)),"processed":duration}
        # A take read from the script is reviewed for delivery only; rewording it would be noise.
        scripted=TAKE.get("hint") in ("script","full") and not int(TAKE.get("round") or 0)
        summary["scripted"]=scripted
        summary["tokens"]=[]
        # Silences of 0.3 s or more, straight from the waveform. Word timings come from the recognizer and are coarser.
        summary["breaks"]=[{"start":b,"end":c} for (_,b),(c,_) in zip(spans,spans[1:]) if c-b>=.3]
        for a,b in blocks(spans):
            a=max(0,a-.12); b=min(duration,b+.12)
            clip=samples[int(a*RATE):int(b*RATE)]
            utterances=decode(directory,clip)
            en_text=" ".join(t for _,_,t in utterances)
            if not CHINESE.search(en_text) and len(ENGLISH.findall(en_text))>=2:
                for left,right,label in decode(directory,clip,"en",word_times=True):
                    if ENGLISH.search(label) or re.search(r"\d",label):
                        summary["tokens"].append({"w":label.strip(),"start":a+left,"end":min(b,a+right)})
            for left,right,text in utterances:
                start,end=max(a,a+left),min(b,a+right)
                if end<=start or re.fullmatch(r"\[.*?\]|\(.*?\)",text): continue
                row={"start":start,"end":end,"text":text}
                if CHINESE.search(text):
                    english=spoken_version(text)
                    if not english:
                        excerpt=samples[max(0,int(start*RATE)-800):min(len(samples),int(end*RATE)+800)]
                        english=" ".join(t for _,_,t in decode(directory,excerpt,"zh",True))
                    if english and not CHINESE.search(english):row["english"]=english
                    for pattern,suggestion in EXPRESSIONS:
                        if re.search(pattern,text): row["example"]=suggestion;break
                elif not scripted:
                    rewrite=fluent(text)
                    if rewrite and rewrite.lower()!=text.strip(" ,").lower():
                        row["rewrite"]=rewrite
                    elif len(ENGLISH.findall(text))>=5:
                        version=spoken_version(text)
                        if version and version.lower()!=text.lower():row["rewrite"]=version
                summary["segments"].append(row)
        text=" ".join(s["text"] for s in summary["segments"])
        summary["words"]=len(ENGLISH.findall(text))
        summary["fillers"]=len(re.findall(r"\b(?:um+|uh+|erm+)\b",text,re.I))
        summary["mixed"]=bool(CHINESE.search(text))
        if not text: summary["notice"]="未得到可靠转写，请先回听原声。"
        elif op=="review": pronunciation(samples, summary, SCRIPT)
        return summary

# ── Pronunciation assessment (Azure AI Speech). Runs only when a key is in the Keychain; the audio is uploaded to Microsoft. ──
AZURE_SERVICE = "app.englishlearningstudio.azure-speech"

def keychain(account):
    found = subprocess.run(["/usr/bin/security","find-generic-password","-s",AZURE_SERVICE,"-a",account,"-w"],
                           capture_output=True, text=True)
    return found.stdout.strip() if found.returncode == 0 else ""

def word_key(word):
    return re.sub(r"[^a-z0-9']", "", word.lower().replace("’", "'"))

def pieces(duration, tokens, breaks, script):
    """Cut the take into stretches of at most 26 s (one request handles about half a minute).
    A scripted take is cut after sentence ends that were heard, each stretch with its own slice of the script."""
    limit = 26
    if script:
        heard = [t for t in tokens if word_key(t["w"])]
        n, m = len(script), len(heard)
        table = [[0]*(m+1) for _ in range(n+1)]
        for i in range(n-1, -1, -1):
            for j in range(m-1, -1, -1):
                table[i][j] = table[i+1][j+1]+1 if word_key(script[i]) == word_key(heard[j]["w"]) else max(table[i+1][j], table[i][j+1])
        end_of = {}
        i = j = 0
        while i < n and j < m:
            if word_key(script[i]) == word_key(heard[j]["w"]): end_of[i] = heard[j]["end"]; i += 1; j += 1
            elif table[i+1][j] >= table[i][j+1]: i += 1
            else: j += 1
        if len(end_of) < n*.4:
            script = None        # too little of the script was heard to split it reliably
        else:
            cuts = [(i, end_of[i]) for i in range(n) if i in end_of and re.search(r"[.?!][\"”’']?$", script[i])]
            out, first, begin, last = [], 0, 0.0, None
            for i, t in cuts + [(n-1, duration)]:
                if t-begin > limit and last and last[0] >= first:
                    out.append((begin, last[1], " ".join(script[first:last[0]+1]))); first, begin = last[0]+1, last[1]
                last = (i, t)
            out.append((begin, duration, " ".join(script[first:])))
            if all(b-a <= 45 for a, b, _ in out): return out
    edges = [0.0] + [(b["start"]+b["end"])/2 for b in breaks] + [duration]
    out, begin, last = [], 0.0, 0.0
    for t in edges[1:]:
        if t-begin > limit and last > begin:
            out.append((begin, last, "")); begin = last
        last = t
    out.append((begin, duration, ""))
    return out

def assess_piece(samples, begin, end, reference, key, region):
    import base64, io, urllib.request
    a, b = max(0, begin-.15), end+.25
    data = io.BytesIO()
    with wave.open(data, "wb") as w:
        w.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        w.writeframes(samples[int(a*RATE):int(b*RATE)].tobytes())
    config = {"ReferenceText": reference, "GradingSystem": "HundredMark", "Granularity": "Phoneme", "Dimension": "Comprehensive",
              "EnableMiscue": "True" if reference else "False", "EnableProsodyAssessment": "True", "NBestPhonemeCount": 2}
    request = urllib.request.Request(
        f"https://{region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed",
        data=data.getvalue(),
        headers={"Ocp-Apim-Subscription-Key": key, "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000", "Accept": "application/json",
                 "Pronunciation-Assessment": base64.b64encode(json.dumps(config).encode()).decode()})
    with urllib.request.urlopen(request, timeout=60) as response:
        result = json.load(response)
    best = (result.get("NBest") or [None])[0]
    if result.get("RecognitionStatus") != "Success" or not best: return None
    words = []
    count = len(best.get("Words", []))
    for index, w in enumerate(best.get("Words", [])):
        prosody = w.get("Feedback", {}).get("Prosody", {})
        row = {"w": w["Word"], "start": a+w.get("Offset", 0)/1e7, "end": a+(w.get("Offset", 0)+w.get("Duration", 0))/1e7,
               "score": w.get("AccuracyScore"), "error": w.get("ErrorType", "None"),
               "edge": index < 2 or index >= count-2,
               "flat": "Monotone" in prosody.get("Intonation", {}).get("ErrorTypes", []),
               "breaks": [e for e in prosody.get("Break", {}).get("ErrorTypes", []) if e != "None"],
               "phones": [{"p": p["Phoneme"], "score": p.get("AccuracyScore"),
                           "heard": next((x["Phoneme"] for x in p.get("NBestPhonemes", []) if x["Phoneme"] != p["Phoneme"]), "")}
                          for p in w.get("Phonemes", []) if p.get("AccuracyScore", 100) < 80],
               # Every sound of the word in order, so the review can show how the whole word is said, not only the weak sounds.
               "sounds": [[p["Phoneme"], p.get("AccuracyScore")] for p in w.get("Phonemes", [])]}
        words.append(row)
    return {"start": a, "end": min(b, len(samples)/RATE), "scripted": bool(reference),
            "scores": {k: best.get(v) for k, v in (("accuracy", "AccuracyScore"), ("fluency", "FluencyScore"), ("prosody", "ProsodyScore"), ("completeness", "CompletenessScore"))},
            "words": words}

def pronunciation(samples, summary, script_text):
    key, region = keychain("AZURE_SPEECH_KEY"), keychain("AZURE_SPEECH_REGION")
    if not key or not region: return
    from concurrent.futures import ThreadPoolExecutor
    script = script_text.split() if summary.get("scripted") and script_text.strip() else None
    plan = [p for p in pieces(summary["duration"], summary.get("tokens", []), summary.get("breaks", []), script) if p[1]-p[0] >= 1]
    try:
        with ThreadPoolExecutor(4) as pool:
            parts = [p for p in pool.map(lambda p: assess_piece(samples, p[0], p[1], p[2], key, region), plan) if p]
    except Exception as exc:
        summary["azureError"] = "发音评测没有完成：" + (str(exc)[:120] or type(exc).__name__)
        return
    if not parts:
        summary["azureError"] = "发音评测没有返回结果。"
        return
    weight = lambda name: sum((p["scores"][name] or 0)*(p["end"]-p["start"]) for p in parts)/max(.1, sum(p["end"]-p["start"] for p in parts))
    summary["azure"] = {"scores": {name: round(weight(name)) for name in ("accuracy", "fluency", "prosody", "completeness")}, "parts": parts}

def followup(path, question):
    directory = Path(path).parent
    review = json.loads((directory / "review.json").read_text())
    take = json.loads((directory / "take.json").read_text())
    rows = [r for r in review.get("segments", []) if
            len(ENGLISH.findall(r["text"])) >= 3 or len(CHINESE.findall(r["text"])) >= 4]
    if not rows:
        raise ValueError("这遍回答的转写太短。可以先回听，再录一遍具体的回答。")

    def clean(text):
        return text.replace("<|", "").replace("|>", "")[:420]

    # Limit the context window. Sample across a long answer, including its conclusion.
    if len(rows) > 10:
        rows = [rows[round(i*(len(rows)-1)/9)] for i in range(10)]
    excerpts = [clean(r.get("english") or r["text"]) for r in rows]
    numbered = "\n".join(f"{i+1}. {line}" for i, line in enumerate(excerpts))
    previous_question = clean(take.get("prompt") or question)
    background = ""
    if take["round"] == 1 and take.get("parent"):
        main_id = str(uuid.UUID(take["parent"])).upper()
        source = directory.parent / main_id / "followup.json"
        if source.is_file():
            earlier = json.loads(source.read_text())
            background = "Earlier main answer (context only): " + clean(earlier["quote"]) + "\n"
    interviewer = take["interviewer"].strip()+" " if take.get("interviewer") else "You are conducting a first-round screening interview. Stay with the candidate's experience, motivation or practical arrangements. Use plain English. "
    system = (interviewer + "Select ONE numbered "
              "statement from the candidate. Ask ONE short natural English follow-up about a "
              "specific action, choice or detail in that statement. Reuse its specific terminology. "
              "Probe what the candidate has not explained. Do not repeat the previous question, "
              "invent an event, give advice or answer for them. Output the statement number, a "
              "vertical bar, and your question. Example format: 2 | How did you verify the invoice date?")
    prompt = (f"<|im_start|>system\n{system}<|im_end|>\n<|im_start|>user\n"
              f"{background}Previous question: {previous_question}\nCandidate statements:\n{numbered}"
              "<|im_end|>\n<|im_start|>assistant\n")
    model = coach_model()
    if not model:
        raise ValueError("还没有安装追问模型（约1.1 GB）。按项目说明下载后，追问就能在本机生成；转写和回听不受影响。")
    response = run([str(BIN/"coach"), "-m", model, "-ngl", "0", "-n", "95"], prompt.encode())
    match = re.search(r"(\d+)\s*[|.:)-]\s*([^?\n]+\?)", response)
    index = int(match[1])-1 if match else -1
    valid_index = 0 <= index < len(rows)
    if not valid_index:
        index = max(range(len(rows)), key=lambda i: min(22, len(excerpts[i].split())) + min(10, len(CHINESE.findall(excerpts[i]))))
    row = rows[index]
    candidate = match[2].strip(' "') if valid_index else ""
    stop = set("about after also and are before can could did does first for from had have how into it more our should that the their them then there these they this those to use was were what when which who why will with would you your".split())
    def keywords(text):
        return set(re.findall(r"[a-z]{3,}", text.lower())) - stop
    anchor = excerpts[index]
    if CHINESE.search(anchor):
        anchor = spoken_version(row["text"])
    def grounded(line):
        return (len(line) <= 220 and line.endswith("?") and not CHINESE.search(line)
                and line.lower() != previous_question.lower() and keywords(line) & keywords(anchor))
    if not grounded(candidate):
        request = ("Read the interview answer below as spoken evidence. Ask a single open-ended "
                   "question about one specific detail that needs explanation. Use at least one "
                   "specific noun from the answer in the question. Output only the English question.")
        retry = (f"<|im_start|>system\n{request}<|im_end|>\n<|im_start|>user\n"
                 f"Answer: {clean(anchor)}<|im_end|>\n<|im_start|>assistant\n")
        output = run([str(BIN/"coach"), "-m", model, "-ngl", "0", "-n", "75"], retry.encode())
        question_match = re.search(r"([^?\n]+\?)", output)
        candidate = question_match[1].strip(' "') if question_match else ""
    if not grounded(candidate):
        raise ValueError("未能从这遍的转写中生成具体追问。请先核对转写，或选另一遍回答。")
    return {"question":candidate, "quote":row["text"], "start":row["start"],
            "end":row["end"], "parent":take["id"]}


# Each scenario can name its own setting; recordings made before scenarios existed keep the original one.
SETTING = "a job interview"
TAKE = {}
SCRIPT = ""

if __name__=="__main__":
    try:
        op,path,mode,term,offset=sys.argv[1:6]
        SCRIPT = sys.argv[7] if len(sys.argv) > 7 else ""
        try:
            TAKE = json.loads((Path(path).parent / "take.json").read_text())
            SETTING = TAKE.get("setting") or SETTING
        except (OSError, ValueError):
            pass
        result = followup(path, sys.argv[6]) if op == "followup" else analyze(op,path,mode,term,max(0,float(offset)))
        print(json.dumps(result,ensure_ascii=False))
    except Exception as exc:
        print(json.dumps({"error":str(exc)},ensure_ascii=False))
