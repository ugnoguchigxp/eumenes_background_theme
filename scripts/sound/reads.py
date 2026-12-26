"""Tells how voices read what they are given: python3 -I reads.py <folder> < {"lines": [{"read": "...", "file": "..."}]}
In the folder are the model that writes down what it hears in kana, and dict/ with two dictionaries (./reads.ts has put
them there). Writes for each line {"split": [...], "doubts": [...], "pace": ...}: the words that the dictionaries read differently,
what is heard otherwise than it is to be read (and how much better that fits), and how many kana are said in a second,
pauses aside; or null if nobody says so much there. A line without a file is only looked up.
(Needs numpy, torch, transformers and ffmpeg.)"""
import difflib
import json
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np

# (The dictionaries have things to say of their own: whoever reads this wants nothing but the rows.)
told, sys.stdout = sys.stdout, sys.stderr
home = sys.argv[1]
sys.path.append(f"{home}/dict")
import pyopenjtalk
from sudachipy import Dictionary

tokens = Dictionary().tokenizer()

ROWS = {"あ": "あかさたなはまやらわがざだばぱゃぁ", "い": "いきしちにひみりぎじびぴぃ", "う": "うくすつぬふむゆるぐずぶぷゅぅ", "えい": "えけせてねへめれげぜでべぺぇ", "おう": "おこそとのほもよろごぞどぼぽょぉ"}
SOFT = str.maketrans("がぎぐげござじずぜぞだでどばびぶべぼぱぴぷぺぽ", "かきくけこさしすせそたてとはひふへほはひふへほ")
NUMBER = "〇一二三四五六七八九十百千万億0-9０-９"
# Both readings are right wherever they stand, or OpenJTalk's is the usual one.
EITHER = {"私", "何", "何時", "明日", "日本", "言う"}


def kana(text):
    """What is said, in hiragana."""
    text = "".join(chr(ord(c) - 96) if "ァ" <= c <= "ヴ" else c for c in text)
    return re.sub("[^ぁ-んー]", "", text.translate(str.maketrans("ぢづをゎゔ", "じずおわぶ")))


def level(text):
    """The same, as long, with ー for each sign that only makes the one before it longer."""
    out, row = "", ""
    for c in text:
        if c == "ー" or any(c in vowels and row == own for vowels, own in ROWS.items()):
            out += "ー"
        else:
            out += c
            row = next((own for own in ROWS.values() if c in own), "")
    return out


def alike(a, b):
    return level(a).replace("ー", "") == level(b).replace("ー", "")


def looked_up(text):
    """How OpenJTalk reads it, and the words that Sudachi reads otherwise: what is written, from where to where that is, how
    Sudachi reads it, and whether the two are likely to differ there and mean nothing by it (numbers; はなし and ばなし)."""
    ours = kana(pyopenjtalk.g2p(text, kana=True))
    words, theirs = [], ""
    for it in tokens.tokenize(text):
        if it.part_of_speech()[0] in ("補助記号", "空白"):
            continue
        own = {"は": "わ", "へ": "え"}.get(it.surface()) or kana(it.reading_form())
        words.append((it.surface(), len(theirs), len(theirs) + len(own)))
        theirs += own
    steps = difflib.SequenceMatcher(None, level(theirs), level(ours), False).get_opcodes()
    # Where a place in one is a place in the other: anywhere within what is the same, else at its ends only.
    begins, ends = {}, {0: 0}
    for kind, i1, i2, j1, j2 in steps:
        for k in range(i2 - i1 + 1) if kind == "equal" else ():
            begins[i1 + k] = ends[i1 + k] = j1 + k
        if kind != "equal":
            begins.setdefault(i1, j1)
            ends[i2] = j2
    split, k, joined = [], 0, 0
    while k < len(words):
        first = last = k
        k += 1
        _, begin, end = words[first]
        if not any(kind != "equal" and i1 < max(end, begin + 1) and i2 > begin for kind, i1, i2, _, _ in steps):
            continue
        while begin not in begins and first:
            first -= 1
            begin = words[first][1]
        while end not in ends and last + 1 < len(words):
            last += 1
            end = words[last][2]
        k = last + 1
        sign = "".join(it for it, _, _ in words[first:k])
        a, b = begins.get(begin, 0), ends.get(end, len(ours))
        while split and split[-1][2] > a:
            split.pop()
        if a >= b or sign in EITHER or not re.search("[一-龠々a-zA-Zａ-ｚＡ-Ｚ]", sign) or alike(ours[a:b], theirs[begin:end]):
            continue
        near = "".join(it for it, _, _ in words[max(0, first - 1) : k])
        weak = bool(re.search(f"[{NUMBER}]", near)) or alike(ours[a:b].translate(SOFT), theirs[begin:end].translate(SOFT))
        if split and split[-1][2] == a and joined == first:
            # (What stands between two words that differ may belong to either.)
            before, a, _, other, was = split.pop()
            sign, weak = before + sign, was and weak
            split.append((sign, a, b, other + theirs[begin:end], weak))
        else:
            split.append((sign, a, b, theirs[begin:end], weak))
        joined = k
    return ours, split


def fits(sound, signs):
    """How likely signs are, given what is heard (CTC): the logarithm."""
    if not signs:
        return float(sound[:, 0].sum())
    path = np.zeros(2 * len(signs) + 1, int)
    path[1::2] = signs
    leap = np.zeros(len(path), bool)
    leap[3::2] = path[3::2] != path[1:-2:2]
    now = np.full(len(path), -np.inf)
    now[:2] = sound[0, path[:2]]
    for heard in sound[1:]:
        one = np.logaddexp(now, np.concatenate(([-np.inf], now[:-1])))
        two = np.concatenate(([-np.inf, -np.inf], now[:-2]))
        now = np.where(leap, np.logaddexp(one, two), one) + heard[path]
    return float(np.logaddexp(now[-1], now[-2]))


RATE = 16_000
MOMENT = RATE // 100


def wave(file):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", file, "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def phrases(all, pause):
    """From where to where somebody speaks without a pause of so many seconds."""
    if len(all) < MOMENT or not all.any():
        return []
    loud = np.sqrt((all[: len(all) // MOMENT * MOMENT].reshape(-1, MOMENT) ** 2).mean(1))
    found = []
    for i in np.flatnonzero(loud > loud.max() / 80):
        if found and i - found[-1][1] <= pause * 100:
            found[-1][1] = i
        else:
            found.append([i, i])
    return [(a * MOMENT, (b + 1) * MOMENT) for a, b in found if b - a >= 5]


class Ear:
    def __init__(self):
        import torch
        from safetensors.torch import load_file
        from transformers import WavLMConfig, WavLMModel

        self.torch = torch
        self.on = "mps" if torch.backends.mps.is_available() else "cpu"
        config = json.load(open(f"{home}/config.json"))
        parts = load_file(f"{home}/model.safetensors")
        part = lambda name: {key[len(name) :]: it for key, it in parts.items() if key.startswith(name)}
        for name in ("auto_map", "architectures", "model_type"):
            config.pop(name, None)
        # (What it knows of kana is in this layer: those above it are not needed.)
        self.layer = config["kana_ctc_layer"]
        model = WavLMModel(WavLMConfig(**config))
        model.load_state_dict(part("encoder."))
        model.encoder.layers = model.encoder.layers[: self.layer]
        size, nn = config["hidden_size"], torch.nn
        head = nn.Sequential(nn.LayerNorm(size), nn.Linear(size, size), nn.GELU(), nn.Dropout(0), nn.Linear(size, config["kana_vocab_size"]))
        head.load_state_dict(part("kana_head."))
        self.model, self.head = model.eval().to(self.on), head.eval().to(self.on)
        self.signs = json.load(open(f"{home}/tokenizer.json"))["model"]["vocab"]
        self.names = {number: sign for sign, number in self.signs.items()}

    def hears(self, all, pause):
        """How likely each sign is in each fiftieth of a second."""
        heard = []
        for begin, end in phrases(all, pause):
            part = all[max(0, begin - RATE // 10) : end + RATE // 10]
            part = np.pad(part / np.abs(part).max() / 2, RATE // 5)
            real = len(part) // 320
            # (Lengths that it has had before go ten times as fast.)
            part = np.pad(part, (0, -len(part) % (RATE // 2)))
            with self.torch.no_grad():
                told = self.model(self.torch.from_numpy(part)[None].to(self.on), output_hidden_states=True).hidden_states[self.layer]
                heard.append(self.head(told)[0, :real].float().log_softmax(-1).cpu().numpy())
        return np.concatenate(heard).astype(np.float64) if heard else None

    def writes(self, sound):
        most = sound.argmax(1)
        return kana("".join(self.names[int(it)] for it, before in zip(most, [0, *most]) if it and it != before))

    def fits(self, sound, text):
        return fits(sound, [self.signs[c] for c in text if c in self.signs])


def judged(ear, all, text, split):
    """Which reading of each word fits, and where something else fits better than any. Nothing, if too little is heard."""
    sound = ear.hears(all, 0.25)
    if sound is None or not np.isfinite(ear.fits(sound, text)):
        return None
    either, moved = [], 0
    for sign, begin, end, other, weak in split:
        begin, end = begin + moved, end + moved
        ours, changed = text[begin:end], text[:begin] + other + text[end:]
        better = ear.fits(sound, changed) > ear.fits(sound, text)
        if better or not weak:
            either.append({"word": sign, "ours": ours, "other": other, "heard": other if better else ours})
        if better:
            text, moved = changed, moved + len(other) - len(ours)
    said, own = ear.writes(sound), ear.fits(sound, text)
    found = []
    for kind, i1, i2, j1, j2 in difflib.SequenceMatcher(None, text, said, False).get_opcodes():
        changed = text[:i1] + said[j1:j2] + text[i2:]
        if kind != "equal" and not alike(text, changed) and (more := ear.fits(sound, changed) - own) > 2:
            found.append((more, changed, {"before": text[max(0, i1 - 4) : i1], "read": text[i1:i2], "heard": said[j1:j2], "after": text[i2 : i2 + 4]}))
    if found:
        # (Cut at each pause it loses the ends of a phrase now and then, and cut at few its middle: it hears twice.)
        again = ear.hears(all, 0.7)
        own = ear.fits(again, text)
        if np.isfinite(own):
            found = [((more + ear.fits(again, changed) - own) / 2, changed, it) for more, changed, it in found]
    doubts = [{**it, "more": round(more, 1)} for more, _, it in sorted(found, key=lambda it: -it[0])]
    pace = len(level(text).replace("ー", "")) / sum(b - a for a, b in phrases(all, 0.25)) * RATE
    return {"split": either, "doubts": doubts, "pace": pace}


lines = json.load(sys.stdin)["lines"]
files = [it["file"] for it in lines if it.get("file")]
with ThreadPoolExecutor(4) as readers:
    waves = dict(zip(files, readers.map(wave, files)))
ear = Ear() if files else None
rows = []
for line in lines:
    text, split = looked_up(line["read"])
    if line.get("file"):
        rows.append(judged(ear, waves[line["file"]], text, split))
    else:
        rows.append({"split": [{"word": sign, "ours": text[a:b], "other": other} for sign, a, b, other, weak in split if not weak], "doubts": []})
json.dump(rows, told, ensure_ascii=False, allow_nan=False)
