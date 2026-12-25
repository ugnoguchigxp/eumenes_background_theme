"""Tells how near sounds are to words: python3 -I like.py <folder of the model> < {"files": [...], "words": [...]}
Writes one row of likenesses for each file, in the order of the words. (Needs numpy, torch, transformers and ffmpeg.)"""
import json
import subprocess
import sys

import numpy as np
import torch
from transformers import ClapConfig, ClapModel, ClapProcessor

LONG = 480_000

home = sys.argv[1]
asked = json.load(sys.stdin)
model = ClapModel(ClapConfig.from_pretrained(home)).eval()
# (Nothing but numbers is taken out of it.)
model.load_state_dict(torch.load(f"{home}/pytorch_model.bin", map_location="cpu", weights_only=True), strict=False)
reader = ClapProcessor.from_pretrained(home)


def told(found):
    found = getattr(found, "pooler_output", found)
    return found / found.norm(dim=-1, keepdim=True)


def heard(file):
    """All of it, ten seconds at a time: of what is longer the reader would take ten seconds by chance."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", file, "-ac", "1", "-ar", "48000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    all = np.frombuffer(raw, np.float32)
    many = max(1, round(len(all) / LONG))
    return np.array_split(all, many) if many > 1 else [all[:LONG]]


def sound(part):
    return told(model.get_audio_features(**reader(audio=part[:LONG], sampling_rate=48000, return_tensors="pt")))[0]


with torch.no_grad():
    words = told(model.get_text_features(**reader(text=asked["words"], return_tensors="pt", padding=True)))
    rows = [torch.stack([words @ sound(part) for part in heard(file)]).mean(0).tolist() for file in asked["files"]]
json.dump(rows, sys.stdout)
