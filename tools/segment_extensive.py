# -*- coding: utf-8 -*-
# Makes an extensive-listening pack (extensive/<id>/) from an AssemblyAI transcript: words.js, the units
# (sentences, a long one split at a clause) and the segments (30-60 s, cut where a unit ends), written into
# material.js together with the hand-written facts in meta.json. Also writes a plain-text dump of every
# segment, to read when writing the sections. The output depends only on its inputs: run it again after
# adding sections to meta.json and the units and segments come out the same. See docs/content-packs.md.
#
# Usage: python3 -I tools/segment_extensive.py <aai.json> <meta.json> <pack dir> <dump.txt>
import json, re, sys

src, meta_path, pack, dump = sys.argv[1:5]
d = json.load(open(src, encoding='utf-8'))
meta = json.load(open(meta_path, encoding='utf-8'))
W = [(w['start'] / 1000, w['end'] / 1000, w['text'], w['speaker']) for w in d['words']]
N = len(W)

# Hand fixes from meta.json, applied before anything is cut (neither adds nor removes a word):
#   relabel  [[first word, last word, letter], ...]  words the transcript gave to the wrong speaker
#   respell  [[as heard, right spelling], ...]       a misheard name or term, matched as a whole word,
#                                                    the punctuation after it kept
for a, b, who in meta.get('relabel', []):
    for i in range(a, b + 1): W[i] = W[i][:3] + (who,)
fixes = dict(meta.get('respell', []))
def respell(t):
    core, tail = re.match(r'^(.*?)([.,!?;:"”’\']*)$', t).groups()
    return fixes[core] + tail if core in fixes else t
W = [(s, e, respell(t), who) for s, e, t, who in W]
TITLES = {'Mr.', 'Mrs.', 'Ms.', 'Dr.', 'Prof.', 'St.'}  # Mr. Chairman: never the end of a sentence
PLACES = {'U.S.', 'U.K.', 'U.N.', 'E.U.'}
def ends_sentence(i):
    t = W[i][2]
    if t in TITLES: return False
    if re.fullmatch(r'(?:[A-Z]\.){2,}', t):  # initials: J.R.R. Tolkien, the U.S. economy, ... in the U.S. Now
        nxt = W[i + 1][2] if i + 1 < N else ''
        return t in PLACES and nxt[:1].isupper()
    return re.search(r'[.!?]["”’\']?$', t) is not None
ends_clause = lambda t: re.search(r'[,;:—–-]["”’\']?$', t) is not None
gap = lambda i: W[i + 1][0] - W[i][1] if i + 1 < N else 9  # pause after word i

# 1. Sentences by the transcript's punctuation; a change of speaker also ends one.
sentences, a = [], 0
for i in range(N):
    if ends_sentence(i) or i == N - 1 or W[i + 1][3] != W[i][3]:
        sentences.append((a, i)); a = i + 1

# 2. A sentence longer than 13 s is split where a clause ends or the speaker pauses, nearest the
#    middle, until every piece is short enough or there is nowhere sensible to split.
LONG, SHORT = 13.0, 3.0
span = lambda a, b: W[b][1] - W[a][0]
def split(a, b):
    if span(a, b) <= LONG: return [(a, b)]
    mid = (W[a][0] + W[b][1]) / 2
    best = None
    for i in range(a, b):
        if span(a, i) < SHORT or span(i + 1, b) < SHORT: continue
        clause, pause = ends_clause(W[i][2]), gap(i)
        if not clause and pause < .25: continue
        score = abs(W[i][1] - mid) - (2.0 if clause else 0) - 4 * min(pause, 1)
        if best is None or score < best[0]: best = (score, i)
    if best is None: return [(a, b)]
    i = best[1]
    return split(a, i) + split(i + 1, b)
units = [u for s in sentences for u in split(*s)]
true_end = {b for _, b in sentences}

# 3. Segments: consecutive units, best partition by dynamic programming. Each segment should run
#    30-60 s (ideal 45); cuts are cheaper at a real sentence end, after a longer pause, and where
#    the speaker changes.
U = len(units)
def cost(i, j):  # units i..j as one segment
    dur = W[units[j][1]][1] - W[units[i][0]][0]
    if dur > 75 and j > i: return None
    c = ((dur - 45) / 12) ** 2
    if dur < 30: c += (30 - dur) * .8
    if dur > 60: c += (dur - 60) * .8
    b = units[j][1]
    if j < U - 1:
        c -= 1.5 * min(gap(b), 2)
        if b not in true_end: c += 2.5
        if W[b][3] != W[b + 1][3]: c -= 2
    return c
INF = float('inf'); best = [INF] * (U + 1); back = [0] * (U + 1); best[0] = 0
for j in range(1, U + 1):
    for i in range(j - 1, -1, -1):
        c = cost(i, j - 1)
        if c is None: break
        if best[i] + c < best[j]: best[j] = best[i] + c; back[j] = i
segments, j = [], U
while j > 0: segments.append((back[j], j - 1)); j = back[j]
segments.reverse()

# Speaker runs, as [first word, letter].
runs = [[0, W[0][3]]] + [[i, W[i][3]] for i in range(1, N) if W[i][3] != W[i - 1][3]]

r3 = lambda x: round(x, 3)
cut = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
with open(pack + '/words.js', 'w', encoding='utf-8') as f:
    f.write("'use strict';\n// Word timings for extensive listening: [start s, end s, text]. Never add, remove or reorder words once published.\n")
    f.write('window.EXTENSIVE_WORDS=' + json.dumps([[r3(s), r3(e), t] for s, e, t, _ in W], ensure_ascii=False, separators=(',', ':')) + ';\n')
with open(pack + '/material.js', 'w', encoding='utf-8') as f:
    f.write("'use strict';\n// One extensive-listening material. units are sentences as word ranges (a long one split at a clause),\n"
            "// segments are runs of units, 30-60 s each. Like words.js, units and segments never change once published:\n"
            "// saved practice refers to them by index. See docs/content-packs.md.\n")
    f.write('EXTENSIVE_LIBRARY.register({\n')
    for k in ('id', 'title', 'show', 'speaker', 'kind', 'media', 'mediaType', 'cover', 'duration', 'added', 'transcript', 'people', 'sections'):
        if k in meta: f.write('  %s:%s,\n' % (k, cut(meta[k])))
    f.write('  speakers:%s,\n' % cut(runs))
    f.write('  units:%s,\n' % cut([list(u) for u in units]))
    f.write('  segments:%s\n' % cut([list(s) for s in segments]))
    f.write('});\n')

durs = [W[units[j][1]][1] - W[units[i][0]][0] for i, j in segments]
ulen = [span(a, b) for a, b in units]
print('words', N, 'sentences', len(sentences), 'units', U, 'unit max %.1f s' % max(ulen), 'units >13s', sum(x > 13 for x in ulen))
print('segments', len(segments), 'min %.1f max %.1f' % (min(durs), max(durs)), 'under 30:', sum(x < 30 for x in durs), 'over 60:', sum(x > 60 for x in durs))
with open(dump, 'w', encoding='utf-8') as f:
    for k, (i, j) in enumerate(segments):
        a, b = units[i][0], units[j][1]
        f.write('## %d  %s-%s  (%.0f s, %d units)\n' % (k, '%d:%02d' % divmod(int(W[a][0]), 60), '%d:%02d' % divmod(int(W[b][1]), 60), W[b][1] - W[a][0], j - i + 1))
        for u in range(i, j + 1):
            ua, ub = units[u]
            f.write('  [%s] %s\n' % (W[ua][3], ' '.join(w[2] for w in W[ua:ub + 1])))
