"""Recorded orchestral sections for Origins. VSCO 2 Community Edition, CC0."""
import json, os, hashlib, urllib.request, urllib.parse, concurrent.futures
from pathlib import Path
from functools import lru_cache
import numpy as np
from scipy import signal
import soundfile as sf
from ensemble import R, series, band, hz, norm

lib=Path(os.environ.get('ORIGINS_STUDIO','.'))/'samples'
sources=json.loads(Path(__file__).with_name('samples.json').read_text())
def obtain(f):
    path=lib/f
    name,digest=sources[f]
    if not path.exists():
        url='https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/'+urllib.parse.quote(name)
        blob=urllib.request.urlopen(url,timeout=100).read()
        if hashlib.sha256(blob).hexdigest()!=digest:raise ValueError(name)
        path.write_bytes(blob)
    if hashlib.sha256(path.read_bytes()).hexdigest()!=digest:raise ValueError(name)
def download():
    lib.mkdir(exist_ok=True,parents=True)
    with concurrent.futures.ThreadPoolExecutor(5) as pool:list(pool.map(obtain,sources))

def note(f):
    import re
    m=re.search(r'_([A-G])(#?)(\d)_',f)
    if not m:return 0
    a,s,n=m.groups()
    return (int(n)+2)*12+[0,2,4,5,7,9,11]['CDEFGAB'.index(a)]+bool(s)
seats={'hn':-.32,'tb':.28,'cl':.33,'cs':.32,'vn':-.45,'vs':-.38,'bd':.03,'gm':-.08}
catalog={part:sorted([f for f in sources if f.startswith(part+'_') and not f.startswith('cs_spic_F4')]) for part in seats}
@lru_cache(85)
def raw(f):
    x,r=sf.read(lib/f,dtype='float32',always_2d=True)
    if x.shape[1]==1:x=np.repeat(x,2,axis=1)
    start=max(0,np.nonzero(abs(x).max(axis=1)>.055*abs(x).max())[0][0]-int(.013*r))
    x=x[start:start+int(6.2*r)]
    x=band(signal.resample_poly(x,R,r,axis=0),lo=36)
    dur=.25 if f[:2] in ('cs','vs','bd','gm') else 1.2
    return x/np.sqrt(np.mean(x[:int(dur*R)]**2))
def live(o,part,a,d,k,g,attack=.09,tail=.4,variation=0,pan=None):
    if a>12.2 or g<.01:return
    perc=part in ('bd','gm')
    short=part in ('cs','vs')
    pool=catalog[part]
    if perc:pool=[f for f in pool if '_f' in f]
    pitch=0 if perc else min(map(note,pool),key=lambda x:abs(k-x))
    near=[f for f in pool if note(f)==pitch]
    f=near[variation%len(near)]
    rate=2**((k-pitch+o.rng.uniform(-.045,.045))/12)
    wave=raw(f)
    t=series(min(d+tail,(len(wave)-2)/(R*rate)))
    if len(t)<2:return
    pos=t*R*rate
    s=pos.astype('i')
    y=wave[s]+(wave[s+1]-wave[s])*(pos-s)[:,None]
    if short or perc:attack=.003
    env=np.sin(np.minimum(1,t/attack)*1.570796)**2
    env*=np.minimum(1,(t[-1]-t)/tail)**2
    if not short and not perc:env*=.73+.27*np.sin(3.14159*t/(d+tail))
    o.mix(a+o.rng.uniform(0,.019),y*env[:,None],g,seats[part] if pan is None else pan,.45 if not perc else .36)

def score(o,i,harmony,melody,beat):
    # Two related pulse cells: 3+3+2 and 2+2+3+1. Push through the bar
    # line, then land on the next camera mark. Positive warp accelerates.
    energy=[.24,1,.38,.57,.88,.08,.52,.69,.98,1,1,.24,.64,1,.8,1,.4,.14,.24,.48,.76,.96,.23,.91,1][i]
    pulse=[0,36,24,32,24,0,0,24,36,48,16,0,36,32,48,40,0,0,18,24,36,32,0,32,0][i]
    warp={1:.16,3:.24,7:.19,8:.12,9:.34,12:.27,14:.18,15:.3,18:.12,19:.17,20:.23,21:-.24,23:.21}.get(i,0)
    # The last ostinato under the lensing arcs falls away before Earth.
    total={9:10.95,15:5.42,23:8.8}.get(i,12)
    def pos(j):
        x=j/max(1,pulse)
        return total*(x+warp*x*(1-x))
    for n in range(pulse):
        a=pos(n)
        if i==10 and a<4:continue
        b,l,m,h,top=harmony[int(a//3)]
        accent=n%8 in ((0,3,6) if i%2 else (0,2,4,7))
        scale=(.54+.48*a/total)*energy*o.rng.uniform(.88,1.1)
        length=pos(n+1)-a
        if energy>=.58 or accent:
            key=[b+12,l,m,l,b+12,m,l,m][n%8]
            live(o,'cs',a,length*.8,key,scale*(1.26 if accent else .69),tail=.145,variation=n//2+n)
        if i in (2,3,7,8,9,12,13,14,15,18,19,20,21,23):
            key=[h,top,m+12,top,h,top+12,m+12,top][n%8]
            live(o,'vs',a+.013,length*.69,key,scale*(.85 if accent else .64),tail=.13,variation=n//3)
        if accent and energy>.57:
            t=series(min(.72,length*1.7))
            phase=2*np.pi*hz(b-12 if b>=37 else b)*t
            bass=np.tanh(1.26*np.sin(phase)+.38*np.sin(phase*2)+.11*np.sin(phase*3))
            o.mix(a,bass*np.minimum(1,95*t)*np.exp(-t*5),scale*1.51,0,.05)
    for j,(b,l,m,h,top) in enumerate(harmony):
        a=j*3
        if i==5:continue
        live(o,'cl',a,2.85,l,.4+energy*.64,.36,.77)
        if i not in (0,17,22) or j>=2:
            live(o,'vn',a,2.93,top+12,.27+energy*.31,.96,.79)
        if energy>.8 and (i!=24 or j<3):
            live(o,'hn',a,2.73,l,.71,.29,.47)
            live(o,'tb',a,2.77,b if b>=37 else b+12,.53,.11,.43)
            live(o,'hn',a+.06,2.58,m,.49,.43,.69,pan=.15)
            o.bow(a,2.96,h+12,.5,'choir',.02,.78,.97)
        if energy>.62 and i!=24:
            live(o,'bd',a,1.8,-3,.99*energy,tail=.52,variation=j+i)
            for n,v in enumerate([1.125,1.5,2.63] if j%2 else [.75,2.25]):
                live(o,'gm',a+v,.57,-4+3*n,energy*(.71 if n else .49),tail=.36,variation=j+n,pan=(-1)**n*.41)
    for n,(position,k) in enumerate(melody):
        a=position*beat
        d=(melody[n+1][0]*beat if n+1<len(melody) else 12)-a
        if i==5:continue
        live(o,'cl' if energy<.38 else 'vn',a,d,k-12 if energy<.38 else k,1.27 if i!=17 else .84,min(.21,.21*d),.41)
        if energy>=.78:
            live(o,'hn',a+.006,d,k-12,1.24,min(.14,d*.18),.36)
            live(o,'vn',a+.043,d,k+12,.48,.24,.39,pan=-.19)
    # Transition rolls and massed impacts are placed on visual events.
    if o.i==25:return
    for a in {0:[6],1:[0],4:[0],6:[1.5],8:[0],10:[0],13:[0],15:[6],21:[0],24:[0,4.5]}.get(i,[]):
        for part,k,g in [('bd',-5,2.24),('gm',-2,1.56),('gm',4,.74)]:
            live(o,part,a,2,k,g,tail=.79,variation=i)
        o.hit(a,4.6,'sub')
        o.air(a,3.7,.68,250,6100,0,.011)
    for stop in {0:[5.84],3:[12],7:[12],9:[11.12],12:[12],15:[5.58],20:[12],23:[9.36]}.get(i,[]):
        for n in range(14):
            k=n/14
            live(o,'gm',stop-3.2*(1-k)**1.58,.24,2+3*k,.14+.8*k*k,tail=.2,variation=n,pan=.46*(-1)**n)
        o.air(stop-4.88,5.04,.84,120,2900,0,.95)
        o.air(stop-1.95,2,.4,2400,9300,0,.97)
