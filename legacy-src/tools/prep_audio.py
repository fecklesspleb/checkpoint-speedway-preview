#!/usr/bin/env python3
"""Builds the shipped audio (assets/audio/*.ogg + *.mp3 + loops.json) from the recorded,
license-verified source files in assets/audio_src/. No synthesis: files are trimmed, level-matched,
made loop-safe (short crossfade), resampled and encoded with ffmpeg. Sources/licenses: notes/ASSET_LICENSES.md.
"""
import json, os, subprocess, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'assets', 'audio_src')
OUT = os.path.join(HERE, '..', 'assets', 'audio')
TMP = os.path.join(OUT, '_tmp')
os.makedirs(TMP, exist_ok=True)
SR = 44100
loops = {}

def load(name, sr=SR, mono=True):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(SRC, name), '-f', 'f32le', '-ac', '1' if mono else '2', '-ar', str(sr), '-'], check=True, capture_output=True)
    x = np.frombuffer(p.stdout, dtype='<f4').astype(np.float64)
    return x

def lowpass(x, fc, sr=SR):
    a = np.exp(-2 * np.pi * fc / sr); y = np.empty_like(x); acc = 0.0
    for i, v in enumerate(x):
        acc = (1 - a) * v + a * acc; y[i] = acc
    return y

def peak(x, p):
    m = np.max(np.abs(x)) or 1.0
    return x / m * p

def flatten_rms(x, hop=512, max_boost_db=6):
    """Mildly even out RMS so a one-shot body loops without pumping. Gains are capped."""
    env = np.array([np.sqrt(np.mean(x[i:i+hop]**2) + 1e-12) for i in range(0, len(x), hop)])
    env_s = np.interp(np.arange(len(x)), np.arange(len(env)) * hop, env)
    target = np.median(env)
    cap = 10 ** (max_boost_db / 20)
    gain = np.clip(target / env_s, 1 / cap, cap)
    return x * gain

def loopable(x, xf):
    """Blend the tail into the head so a straight loop has no click (shortens by xf samples)."""
    n = len(x) - xf
    w = np.linspace(0, 1, xf)
    y = x[:n].copy()
    y[:xf] = x[:xf] * w + x[n:] * (1 - w)
    return y

def trim_silence(x, thr=0.01):
    idx = np.where(np.abs(x) > thr)[0]
    return x[idx[0]: idx[-1] + 1] if len(idx) else x

def save(name, x, sr=SR, loop=False, ogg_q='3', mp3_k='96k'):
    x = np.clip(x, -1, 1)
    wav = os.path.join(TMP, name + '.wav')
    with wave.open(wav, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((x * 32767).astype('<i2').tobytes())
    enc(wav, name, ogg_q, mp3_k)
    if loop:
        d = len(x) / sr
        loops[name] = [round(0.03, 3), round(d - 0.05, 3)]  # stay clear of MP3 encoder padding

def enc(wav, name, q, k, extra=()):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, *extra, '-c:a', 'libvorbis', '-q:a', q, os.path.join(OUT, name + '.ogg')], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, *extra, '-c:a', 'libmp3lame', '-b:a', k, os.path.join(OUT, name + '.mp3')], check=True)

# Engine: recorded racing-car loop (domasx2, CC0). The game pitch-shifts it with speed.
eng = loopable(peak(load('domasx2_racing_engine_loop_2.wav'), 0.9), int(0.02 * SR))
save('engine', eng, loop=True)

# Off-road rumble: the same recorded loop, low-passed and amplitude-modulated (derived).
t = np.arange(len(eng)) / SR
g = lowpass(eng, 380) * (0.65 + 0.35 * np.sign(np.sin(2 * np.pi * 14 * t)) * 0.5 + 0.35 * 0.5)
g = loopable(peak(np.concatenate([g, g, g]), 0.9), int(0.02 * SR))
save('gravel', g, loop=True)

# Tyre squeal: "Screeching Tires #1" by Dorian CLAIR, BigSoundBank 2368, CC0 1.0.
# Source is a ~2.15 s outdoor one-shot (48 kHz / 24-bit). Take the sustained body
# (0.12-0.90 s), mildly flatten RMS, peak-normalise, and crossfade into a loop.
sk = load('dorian-clair_screeching-tires-1.wav')
sk = flatten_rms(sk[int(0.12 * SR):int(0.90 * SR)])
save('skid', loopable(peak(sk, 0.85), int(0.05 * SR)), loop=True)

# One-shots (all recorded files)
save('crash', peak(trim_silence(load('qubodup-crash.ogg')), 0.95))
save('bump', peak(trim_silence(load('kenney_rpg_doorClose_1.ogg')), 0.85))
save('beep', peak(load('kenney_bong_001.ogg'), 0.8))
save('go', peak(load('kenney_confirmation_004.ogg'), 0.85))
save('checkpoint', peak(load('kenney_confirmation_002.ogg'), 0.85))
save('fanfare', peak(load('kenney_jingles_STEEL12.ogg'), 0.85))
save('click', peak(load('kenney_click_001.ogg'), 0.7))
save('timeup', peak(load('kenney_jingles_STEEL03.ogg'), 0.85))

# Music: recorded track (MintoDog, CC0), stereo, lower bitrate to keep the zip small.
mus = os.path.join(SRC, 'mintodog_pure_raceway_bpm160.ogg')
wav = os.path.join(TMP, 'music_menu.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mus, '-ar', '44100', '-ac', '2', wav], check=True)
enc(wav, 'music_menu', '2', '96k')

mus2 = os.path.join(SRC, 'mintodog_neon_sign_circuit_remake_bpm145.ogg')
wav2 = os.path.join(TMP, 'music_race.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mus2, '-ar', '44100', '-ac', '2', wav2], check=True)
enc(wav2, 'music_race', '2', '96k')

import shutil; shutil.rmtree(TMP)
json.dump(loops, open(os.path.join(OUT, 'loops.json'), 'w'), indent=1)
print('ok', sorted(os.listdir(OUT)))
