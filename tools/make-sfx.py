import math,struct,wave,os,random
SR=44100
def save(path,samples):
    os.makedirs(os.path.dirname(path),exist_ok=True)
    peak=max(1e-9,max(abs(x) for x in samples)); samples=[x/peak*0.85 for x in samples]
    with wave.open(path,'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR)
        w.writeframes(b''.join(struct.pack('<h',int(max(-1,min(1,x))*32767)) for x in samples))
def tone(dur,f0,f1=None,vol=1,shape='sine',delay=0):
    n=int(SR*(dur+delay)); out=[0.0]*n; f1=f1 or f0; ph=0
    for i in range(int(SR*delay),n):
        t=(i/SR-delay); f=f0+(f1-f0)*(t/dur); ph+=2*math.pi*f/SR
        env=abs(math.sin(math.pi*min(1,t/dur)))**1.5
        v=math.sin(ph)+0.35*math.sin(2*ph)+0.12*math.sin(3*ph)
        if shape=='square': v=math.tanh(2*math.sin(ph))
        out[i]=vol*env*v
    return out
def mix(*tracks):
    n=max(len(t) for t in tracks); out=[0.0]*n
    for t in tracks:
        for i,v in enumerate(t): out[i]+=v
    return out
def noise(dur,vol=.5,delay=0,lp=.2):
    random.seed(7); out=[0.0]*int(SR*(dur+delay)); y=0
    for i in range(int(SR*delay),len(out)):
        t=i/SR-delay; y+=lp*(random.uniform(-1,1)-y); out[i]=vol*y*math.exp(-t*12)
    return out
S={
 'click':tone(.09,900,1400,.8),
 'pop':tone(.14,500,1100,1),
 'eat':mix(tone(.12,620,980,1),tone(.12,1240,1680,.5,delay=.05)),
 'coin':mix(tone(.1,1318,1318,.8),tone(.22,1760,1760,.8,delay=.08)),
 'sparkle':mix(*[tone(.18,f,f,.55,delay=i*.06) for i,f in enumerate([1568,2093,2637,3136])]),
 'jump':tone(.28,400,1200,.9),
 'hit':mix(tone(.16,300,90,1,'square'),noise(.12,.4)),
 'hurt':tone(.25,800,300,.9,'square'),
 'win':mix(*[tone(.3,f,f,.7,delay=i*.1) for i,f in enumerate([523,659,784,1046,1318])]),
 'lose':mix(*[tone(.35,f,f*.9,.7,delay=i*.14) for i,f in enumerate([659,523,392,262])]),
 'bed':mix(noise(.4,.8,lp=.08),tone(.4,220,55,1,'square')),
 'power':tone(.35,440,1760,.8),
}
import sys
for root in sys.argv[1:]:
    for name,s in S.items(): save(os.path.join(root,'sounds',name+'.wav'),s)
    print(root, len(S))
