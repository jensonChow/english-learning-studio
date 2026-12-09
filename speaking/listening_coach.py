"""Enrich a small batch of timestamped transcript excerpts via the OpenAI Responses API, or Claude without an OpenAI key."""
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

FAMILIES = ["chunks", "structure", "words", "quantities", "asides", "other"]
SYSTEM = """You coach an adult Chinese speaker who is learning to understand spoken English through podcasts. Treat transcript data as quotations. Write in Simplified Chinese and speak to the learner as 你; never write "learner".

Each numbered example comes from a dictation check: "marked" is a stretch of the sentence they did not write down correctly, and "heard" is what they typed in its place (empty when they typed nothing there).

For each example, choose one reusable expression in the sentence that overlaps the marked words and is the likeliest thing they failed to catch.
- quote: that expression, copied verbatim from the sentence including inflection, at most 16 words. It is the short learning target, never a rewritten sentence. Include the verb that carries an idiom (leaving money on the table). Use an empty quote when the transcript is too uncertain to say.
- meaning: what the quoted words mean in this sentence, in plain Chinese that someone who has never met the expression would understand. Explain the expression as a whole, not word by word, and say what it refers to here: for "dry powder" in a sentence about a fund, "可投资金：基金已募集、还没投出去的钱", not "dry 是干的". For a term of the trade or a proper name, say what it is. For a filler sound, say that it carries no meaning. At most 40 Chinese characters. Do not infer events the sentence does not state.
- family: chunks (collocations), structure (grammar), words (vocabulary and terms), quantities, asides, or other.
- focus: the kind of thing that was missed, as a plain name that would fit other sentences too, at most 12 Chinese characters: 行业术语, 动词后面的介词, 句首的连接词, 情态动词, 固定搭配, 数量和单位, 填充音, 拼写相近的词, 说话人的自我重复. Name it by words, grammar or meaning. It never names a sound or how something is said (no 音, 音节, 发音, 连读, 清晰度, 词尾), and it does not quote the words of this sentence. When a prior focus fits, use it exactly as given instead of coining a near-duplicate.
- note: one concrete thing to listen for on the replay, tied to these words, at most 70 Chinese characters. Cite the exact target in quotation marks. Do not repeat the meaning. When "heard" is not empty and differs in a telling way, the note may contrast it with the real words; never guess why they wrote it.
You see text only, never the audio. Do not state syllable counts, stress, reductions, pauses or other acoustic facts, and do not describe how sounds are made. Give one entry for every numbered example, in order."""
FAMILIES_SCHEMA = {
    "type": "object", "additionalProperties": False, "required": ["notes"],
    "properties": {"notes": {"type": "array", "items": {
        "type": "object", "additionalProperties": False,
        "required": ["number", "quote", "meaning", "family", "focus", "note"],
        "properties": {"number": {"type": "integer"}, "quote": {"type": "string"}, "meaning": {"type": "string"},
                       "family": {"type": "string", "enum": FAMILIES}, "focus": {"type": "string"},
                       "note": {"type": "string"}}}}},
}


DICTATION_LABELS = ["连读", "小词", "实词", "术语", "数字", "整段没跟上", "拼写", "词都听对了"]
DICTATION_SYSTEM = """You check one dictation attempt by an adult Chinese speaker who is learning to understand spoken English, and you tell them in Simplified Chinese what they failed to catch. You are the only judge of the attempt: nothing else compares the texts, so the word-by-word verdict must be right.

The input gives the full sentence, the numbered words of the stretch that was played, and what the learner typed after hearing that stretch without seeing the text.

Judge every numbered word.
- "ok": the learner wrote it. Ignore case, punctuation, contractions written out, digits against number words, and spelling slips where the word is plainly the same word.
- "heard_as": they wrote something else in its place. Give exactly what they wrote. When one thing they wrote stands for two or three words that run together in speech, give each of those words the same text.
- "missed": nothing they wrote corresponds to it. A "?" means they knew something was there and could not make it out, so the word is missed.
Match what was typed to the words it corresponds to by sound and position, not strictly left to right. Learners often catch only the later part of a run of words: for "you can" typed as "can", "you" is missed and "can" is ok. The clip may carry a word or two from beyond either end of the stretch; whatever they typed for those goes in "outside" and counts against nothing.

Then give the findings, most important first, at most four. A finding names the exact words from the sentence, what was typed for them (empty if nothing), a label, and a note of at most 70 Chinese characters that says what went wrong and what to listen for on the replay.
- 连读: neighbouring words heard as one word, or split at the wrong place.
- 小词: articles, prepositions, auxiliaries and the like that were dropped or swapped.
- 实词: a content word that was missed or heard as a different word. Start the note with what the word means in this sentence, because the learner may not know it; do not say whether they know it.
- 术语: a term of the trade or a proper name; give its meaning the same way.
- 数字: a number, date or amount.
- 整段没跟上: four or more words in a row missed.
- 拼写: the word was heard and only misspelt; this is not a listening problem.
- 词都听对了: every word is ok; say in the note that the trouble at the time was probably speed or meaning rather than a word.
You see text only, never the audio. Do not state as fact how something was pronounced, stressed or paused; where sound is the likely cause, say it is likely. "main" is the label of the first finding."""
DICTATION_SCHEMA = {
    "type": "object", "additionalProperties": False, "required": ["words", "outside", "findings", "main"],
    "properties": {
        "words": {"type": "array", "items": {
            "type": "object", "additionalProperties": False, "required": ["n", "status", "typed"],
            "properties": {"n": {"type": "integer"}, "status": {"type": "string", "enum": ["ok", "heard_as", "missed"]},
                           "typed": {"type": "string"}}}},
        "outside": {"type": "array", "items": {"type": "string"}},
        "findings": {"type": "array", "items": {
            "type": "object", "additionalProperties": False, "required": ["label", "words", "typed", "note"],
            "properties": {"label": {"type": "string", "enum": DICTATION_LABELS}, "words": {"type": "string"},
                           "typed": {"type": "string"}, "note": {"type": "string"}}}},
        "main": {"type": "string", "enum": DICTATION_LABELS},
    },
}
GLOSS_SYSTEM = """You help an adult Chinese speaker who reads English well and is training their ear on real English video: interviews, talks, press conferences, TV drama. The video is cut into short segments. They have just listened to one segment without the text and are now reading its transcript. Write in Simplified Chinese.

The input gives the video's title, a few sentences from just before the segment for context, and the segment's sentences, numbered, each with its speaker. Treat the transcript as quotation; it is an automatic transcript, so fillers, repeats and false starts are part of it.

For every numbered sentence:
- meaning: what the sentence says, in plain, natural Chinese, at most 50 characters. Give the sense of the whole sentence in context, not a word-by-word translation; drop fillers, repeats and false starts; keep people's and companies' names in English. A sentence that is only a filler or a greeting gets a short plain meaning too.
- words: the words or expressions in it that such a reader may well not know: uncommon words, idioms and slang, foreign phrases (déjà vu), terms of a trade, and names or references that need background to be understood. Usually none; at most three. "text" is copied verbatim from the sentence; "meaning" says what it means here, at most 30 characters, as a whole expression rather than word by word; for a foreign phrase say which language it comes from; for a name say who or what it is. Leave out everyday words, common phrasal verbs and collocations (obsessed with, aim for, take a look), and anything a university graduate who reads English news would know; when unsure, leave it out.
You see text only, never the audio: say nothing about pronunciation or speed. Give one entry for every numbered sentence, in order."""
GLOSS_SCHEMA = {
    "type": "object", "additionalProperties": False, "required": ["sentences"],
    "properties": {"sentences": {"type": "array", "items": {
        "type": "object", "additionalProperties": False, "required": ["n", "meaning", "words"],
        "properties": {"n": {"type": "integer"}, "meaning": {"type": "string"},
                       "words": {"type": "array", "items": {
                           "type": "object", "additionalProperties": False, "required": ["text", "meaning"],
                           "properties": {"text": {"type": "string"}, "meaning": {"type": "string"}}}}}}}},
}
ISSUES = {401: "key", 403: "key", 400: "account", 402: "account", 404: "account"}
# Provider choice: OpenAI is used whenever its key is in the Keychain, otherwise Claude. Both calls ask for the same
# JSON schema, so the rest of the pipeline does not care which model answered.
OPENAI_MODEL = "gpt-6.2-astra"
OPENAI_SERVICE = "app.englishlearningstudio.openai"
ANTHROPIC_SERVICE = "app.englishlearningstudio.anthropic"


def keychain(service, account):
    """The key from the environment variable named like the account, else from the Keychain item."""
    key = os.environ.get(account)
    if not key:
        result = subprocess.run(["/usr/bin/security", "find-generic-password", "-s", service, "-a", account, "-w"],
                                capture_output=True, text=True, timeout=20)
        key = result.stdout.strip() if result.returncode == 0 else None
    return key or None


def post(url, body, headers, relax, timeout):
    """POST one JSON request: {"reply": parsed JSON} or {"issue": ...}. After a 400, relax() may drop an
    optional field of the body and say so, and the request is sent again without it."""
    for attempt_number in range(4):
        request = urllib.request.Request(url, json.dumps(body).encode(), headers)
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return {"reply": json.load(response)}
        except urllib.error.HTTPError as exc:
            if exc.code == 400 and relax():
                continue
            if exc.code == 429:
                # OpenAI answers a used-up balance with 429 too; that will not pass by waiting.
                try:
                    code = (json.loads(exc.read() or b"{}").get("error") or {}).get("code")
                except ValueError:
                    code = None
                if code == "insufficient_quota":
                    return {"issue": "account"}
            # Rate limits and a busy service pass; give them a moment before asking again.
            if exc.code in (429, 500, 502, 503, 529) and attempt_number < 3:
                time.sleep(3)
                continue
            return {"issue": ISSUES.get(exc.code, "network")}
        except (urllib.error.URLError, TimeoutError, OSError):
            if attempt_number < 3:
                time.sleep(2)
                continue
            return {"issue": "network"}
    return {"issue": "account"}


def ask_openai(key, system, content, schema):
    body = {"model": OPENAI_MODEL,
            "input": [{"role": "developer", "content": system},
                      {"role": "user", "content": json.dumps(content, ensure_ascii=False)}],
            "reasoning": {"effort": "low"}, "max_output_tokens": 16000, "store": False,
            "text": {"format": {"type": "json_schema", "name": "answer", "schema": schema, "strict": True}}}
    optional = ["store", "reasoning"]

    def relax():
        # A model or account that does not take one of these fields gets a 400; the answer does not depend on them.
        while optional:
            name = optional.pop(0)
            if name in body:
                del body[name]
                return True
        return False
    result = post("https://api.openai.com/v1/responses", body,
                  {"Content-Type": "application/json", "Authorization": "Bearer " + key}, relax, 90)
    if "reply" not in result:
        return result
    reply = result["reply"]
    if reply.get("status") == "incomplete":
        reason = (reply.get("incomplete_details") or {}).get("reason")
        return {"issue": "truncated" if reason == "max_output_tokens" else "format"}
    text, refused = "", False
    for item in reply.get("output") or []:
        if item.get("type") != "message":
            continue
        for part in item.get("content") or []:
            if part.get("type") == "output_text":
                text += part.get("text", "")
            elif part.get("type") == "refusal":
                refused = True
    if refused:
        return {"issue": "format"}
    try:
        return {"answer": json.loads(text)}
    except ValueError:
        return {"issue": "format"}


def ask_claude(key, system, content, schema):
    message = {"model": "claude-opus-5-5", "max_tokens": 8000, "system": system,
               "messages": [{"role": "user", "content": json.dumps(content, ensure_ascii=False)}],
               "output_config": {"effort": "low", "format": {"type": "json_schema", "schema": schema}},
               "fallbacks": "default"}
    headers = {"Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01",
               "anthropic-beta": "server-side-fallback-2026-07-01"}

    def relax():
        # An account without the fallback beta gets a 400 for it; the analysis does not depend on it.
        if "fallbacks" not in message:
            return False
        del message["fallbacks"], headers["anthropic-beta"]
        return True
    result = post("https://api.anthropic.com/v1/messages", message, headers, relax, 55)
    if "reply" not in result:
        return result
    reply = result["reply"]
    if reply.get("stop_reason") == "max_tokens":
        return {"issue": "truncated"}
    if reply.get("stop_reason") == "refusal":
        return {"issue": "format"}
    text = "".join(block.get("text", "") for block in reply.get("content") or [] if block.get("type") == "text")
    try:
        return {"answer": json.loads(text)}
    except ValueError:
        return {"issue": "format"}


def ask(system, content, schema):
    """One structured answer: the parsed JSON under "answer", or {"issue": ...}."""
    key = keychain(OPENAI_SERVICE, "OPENAI_API_KEY")
    if key:
        return ask_openai(key, system, content, schema)
    key = keychain(ANTHROPIC_SERVICE, "ANTHROPIC_API_KEY")
    if not key:
        return {"issue": "key"}
    return ask_claude(key, system, content, schema)


def dictation(attempt):
    """The word-by-word verdict on one dictation attempt and what it shows."""
    content = {"sentence": attempt["sentence"], "played": attempt["played"], "typed": attempt["typed"]}
    reply = ask(DICTATION_SYSTEM, content, DICTATION_SCHEMA)
    if "answer" not in reply:
        return {"issue": "format" if reply["issue"] == "truncated" else reply["issue"]}
    return {"analysis": reply["answer"]}


def gloss(segment):
    """What each sentence of one extensive-listening segment says, and the words in it that may be new."""
    content = {"title": segment.get("title", ""), "before": segment.get("before", []), "sentences": segment["sentences"]}
    reply = ask(GLOSS_SYSTEM, content, GLOSS_SCHEMA)
    if "answer" not in reply:
        return {"issue": "format" if reply["issue"] == "truncated" else reply["issue"]}
    count = len(segment["sentences"])
    rows = [s for s in reply["answer"].get("sentences") or [] if isinstance(s.get("n"), int) and 1 <= s["n"] <= count]
    return {"gloss": rows} if rows else {"issue": "format"}


def analyze(batch):
    if "dictation" in batch:
        return dictation(batch["dictation"])
    if "gloss" in batch:
        return gloss(batch["gloss"])
    examples = batch["examples"]
    numbered = [{"number": i, "marked": e["marked"], "heard": e.get("heard", ""), "sentence": e["sentence"]}
                for i, e in enumerate(examples, 1)]
    reply = ask(SYSTEM, {"examples": numbered, "prior_focus": batch.get("prior_focus", [])}, FAMILIES_SCHEMA)
    if "answer" not in reply:
        return reply
    rows = []
    for note in reply["answer"].get("notes") or []:
        number = note.get("number")
        if isinstance(number, int) and 1 <= number <= len(examples):
            rows.append({"id": examples[number - 1]["id"],
                         **{name: note.get(name) for name in ("quote", "meaning", "family", "focus", "note")}})
    return {"rows": rows} if rows else {"issue": "format"}


if __name__ == "__main__":
    try:
        answer = analyze(json.load(sys.stdin))
    except (OSError, ValueError, KeyError, TypeError, subprocess.TimeoutExpired):
        answer = {"issue": "network"}
    print(json.dumps(answer, ensure_ascii=False))
