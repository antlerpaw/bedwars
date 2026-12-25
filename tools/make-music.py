#!/usr/bin/env python3
# Original Bedwars music, synthesized from scratch (no samples, no AI audio, no copied song).
# Hyperpop/kawaii inspired menu loop + driving battle loop. Audacity-compatible WAV masters
# are written next to the script output when --wav is passed; game ships small OGG.
import math, os, struct, subprocess, sys, wave
import numpy as np
SR=44100
def midi(m): return 440*2**((m-69)/12)
def tone(freq,dur,kind='sine',vol=0.2,slide=0):
    t=np.arange(int(SR*dur))/SR; f=freq*(1+slide*t/max(dur,1e-6))
    ph=2*np.pi*np.cumsum(f)/SR
    if kind=='saw': y=2*(ph/(2*np.pi)%1)-1
    elif kind=='square': y=np.sign(np.sin(ph))*0.6
    elif kind=='tri': y=2*np.abs(2*(ph/(2*np.pi)%1)-1)-1
    else: y=np.sin(ph)+0.3*np.sin(2*ph)
    env=np.minimum(1,t*40)*np.exp(-t*2.2)
    return (y*env*vol).astype(np.float64)
def kick(dur=0.22):
    t=np.arange(int(SR*dur))/SR; f=150*np.exp(-t*18)+45
    return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*14)*0.9
def hat(dur=0.05,vol=0.12):
    rng=np.random.default_rng(7); y=rng.standard_normal(int(SR*dur))
    return np.diff(np.concatenate([[0],y]))*np.exp(-np.arange(len(y))/SR*90)*vol
def snare(dur=0.16):
    rng=np.random.default_rng(11); t=np.arange(int(SR*dur))/SR
    return (rng.standard_normal(len(t))*0.5+np.sin(2*np.pi*190*t)*0.4)*np.exp(-t*22)*0.5
def add(buf,sig,start,pan=0.0):
    i=int(start*SR); n=min(len(sig),len(buf)-i)
    if n<=0: return
    buf[i:i+n,0]+=sig[:n]*math.sqrt((1-pan)/2*2)*0.8
    buf[i:i+n,1]+=sig[:n]*math.sqrt((1+pan)/2*2)*0.8
def render(bpm,bars,chords,melody,drive):
    beat=60/bpm; total=bars*4*beat; buf=np.zeros((int(SR*total),2))
    for bar in range(bars):
        root,chord=chords[bar%len(chords)]; t0=bar*4*beat
        for b in range(4):
            add(buf,kick(),t0+b*beat)
            if drive: add(buf,kick(0.14)*0.5,t0+(b+0.5)*beat)
            add(buf,hat(vol=0.16 if b%2 else 0.09),t0+(b+0.5)*beat,pan=0.3)
            if b in (1,3): add(buf,snare(),t0+b*beat)
            add(buf,tone(midi(root-12),beat*0.9,'saw',0.16),t0+b*beat)
        for j,m in enumerate(chord):
            for step in range(8):
                add(buf,tone(midi(m+12),beat*0.45,'tri',0.07),t0+step*beat/2,pan=-0.4+0.4*j)
        for step,m in enumerate(melody[bar%len(melody)]):
            if m: add(buf,tone(midi(m),beat*0.42,'square',0.10,slide=0.01),t0+step*beat/2,pan=0.15)
    # soft clip + fade loop edges
    buf=np.tanh(buf*1.4)*0.82
    fade=int(SR*0.03); buf[:fade]*=np.linspace(0,1,fade)[:,None]; buf[-fade:]*=np.linspace(1,0,fade)[:,None]
    return buf
# Original progressions/melodies (C major kawaii menu, A minor battle)
menu=render(128,8,[(60,[60,64,67]),(57,[57,60,64]),(53,[53,57,60]),(55,[55,59,62])],
 [[72,0,76,79,76,0,74,72],[69,0,72,76,74,72,0,69],[65,0,69,72,69,0,67,65],[67,0,71,74,79,74,71,0]],drive=False)
battle=render(150,8,[(57,[57,60,64]),(53,[53,57,60]),(60,[60,64,67]),(55,[55,59,62])],
 [[76,0,76,79,81,79,76,74],[72,0,72,76,74,72,69,0],[79,0,76,79,84,79,76,74],[74,76,79,0,81,79,76,74]],drive=True)
out=os.path.join(os.path.dirname(__file__),'..','sounds'); os.makedirs(out,exist_ok=True)
for name,buf in [('menu',menu),('battle',battle)]:
    wav=os.path.join(out,name+'.wav')
    with wave.open(wav,'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(buf,-1,1)*32767).astype('<i2').tobytes())
    ogg=os.path.join(out,name+'.ogg')
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',wav,'-c:a','libvorbis','-q:a','4',ogg],check=True)
    if '--wav' not in sys.argv: os.remove(wav)
    print(name,round(len(buf)/SR,1),'s',os.path.getsize(ogg),'bytes ogg')
