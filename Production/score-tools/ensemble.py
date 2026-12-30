"""A miniature synthetic orchestra. No recordings, samples or soundfonts."""
from functools import lru_cache
import numpy as np
from scipy import signal
from math import pi
import os
R = 96000 if os.getenv('ORIGINS_CINEMA')=='1' else 32000
N = int(14.5*R)

def hz(key):
    return 440.0 * 2**((key-69)/12)
def series(d):
    return np.arange(round(R*d), dtype=np.float32)/R
def band(x, lo=0, hi=0, order=2):
    filt = signal.butter(order, [lo,hi] if hi and lo else lo or hi,
        'band' if hi and lo else 'high' if lo else 'low', fs=R, output='sos')
    return signal.sosfilt(filt, x, axis=0).astype('f')
def norm(x):
    return (x/(np.sqrt(np.mean(x*x)) + 1e-12)).astype('f')
def stereo(x, p):
    v = (p+1)*pi/4
    if x.ndim == 1: x = x[:, None]
    return x * np.array([np.cos(v), np.sin(v)], 'f')
def curve(x, *pairs):
    return np.interp(x, pairs[::2], pairs[1::2]).astype('f')

@lru_cache(180)
def section(name, k):
    # Voiced waves with resonant bodies. Each player has distinct intonation,
    # independent bow pressure, drift, onset and an orchestral seat.
    rng = np.random.default_rng(int(k*71) + sum(map(ord,name)))
    f = hz(k)
    t = series(7)
    out = np.zeros((len(t),2),'f')
    size = {'bass':1,'choir':7,'strings':6,'flute':2,'horn':4}[name]
    for i in range(size):
        h = np.arange(1,min(82,int(10400/f)))
        freq = h*f
        def peak(center,bw):
            return np.exp(-((freq - center*rng.uniform(.95,1.05))/bw)**2)
        if name=='strings':
            amp = (.8+1.6*peak(260,90)+1.15*peak(510,120)+1.42*peak(1050,210)
                   +2.24*peak(2450,500)) / h**1.18
        elif name=='choir':
            amp = (.055+1.7*peak(575,130)+peak(1100,150)+.65*peak(2600,180))/h**.95
        elif name=='flute':
            amp = np.exp(-.85*(h-1))
        elif name=='horn':
            amp = (1.5*peak(260,160)+.97*peak(510,170)+.27*peak(900,290)+.13)/h**.63
        else:
            amp = np.exp(-.98*(h-1))
        phase = rng.uniform(-.32,.32,len(h))
        table = np.fft.irfft(np.r_[0, amp*np.exp(1j*phase)],n=2048).astype('f')
        vibrato = np.sin(t*(2*pi*rng.uniform(4.25,5.35))+i) * np.minimum(t*1.5,1)
        drift = curve(t,*np.column_stack([np.arange(25)/3,rng.normal(0,1.9,25)]).flatten())
        cents = drift + rng.normal(0,3.55)+vibrato*(5.4 if name!='horn' else 2.1)
        cents -= (7 if name=='strings' else 4)*np.exp(-20*t)
        if name=='bass': cents *= .1
        position = np.cumsum((1+cents*.0005776)*f/R,dtype='d')
        x = table[(position*2048+rng.integers(2048)).astype('i')%2048]
        x *= .83+.17*np.sin(2*pi*rng.uniform(.31,.69)*t+i)
        out += stereo(x, .83*(2*i/(size-1)-1) if size>1 else 0)
    if name in ['flute','strings']:
        noise = norm(band(rng.standard_normal(out.shape,dtype='f'),1900,6900))
        out = norm(out)+(.034 if name=='flute' else .013)*noise
    return norm(band(out,hi={'choir':3950,'horn':2250,'strings':5100,'bass':265,'flute':4900}[name]))

@lru_cache(150)
def piano(k, glass):
    # Inharmonic strings, a quiet hammer transient and a sympathetic soundboard.
    rng = np.random.default_rng(k*63+glass)
    f = hz(k)
    t = series(5.8)
    out = np.zeros(len(t),'f')
    for n in range(1,min(21,int(13200/f))):
        partial = n*f*(1+(0.000174 if glass else 0.000062)*(n*n-1))
        tone = np.sin((2*pi*partial)*t+rng.uniform(0,.16))
        tone *= .72+.28*np.cos(t*2*pi*(.34+n*.096))
        tone *= np.exp(-t*((.66 if glass else .9)+.14*n+.00039*f))
        out += tone * (n**(-1.43 if glass else -1.18)) * rng.uniform(.83,1.13)
    hammer = norm(band(rng.standard_normal(len(t),dtype='f'),400,4300))
    out += (.008 if glass else .062)*hammer*np.exp(-t*36)
    out *= 1-np.exp(-t*380)
    return out/np.sqrt(np.mean(out[:3200]**2))

def hall():
    rng = np.random.default_rng(65)
    t = series(4.4)
    s = rng.standard_normal((len(t),2),dtype='f')
    s = band(s,95,5400)
    early = 1-np.exp(-np.maximum(t-.033,0)*25)
    s *= (np.exp(-t*1.92)*early)[:,None]
    return s/np.sqrt(np.sum(s*s,axis=0))
HALL = hall()

class Orchestra:
    def __init__(self,i):
        self.i = i
        self.rng = np.random.default_rng(406+i)
        self.buses = np.zeros((2,N,2),'d' if R==96000 else 'f')
    def mix(self,a,x,g,p=0,send=.52):
        n=max(0,round(a*R))
        if n>=N: return
        x=stereo(x[:N-n],p)*g
        self.buses[0,n:n+len(x)] += x
        self.buses[1,n:n+len(x)] += x*send
    def bow(self,a,len_,k,g,name='strings',p=0,att=.48,rel=1.1):
        a += self.rng.uniform(0,.034)
        length = min(6.97,len_+rel)
        t=series(length)
        sound=section(name,k)
        start=self.rng.integers(len(sound)-len(t)+1)
        pressure = .78+.22*np.sin(t*pi/max(len_,.12))
        env = np.sin(np.minimum(t/att,1)*pi/2)
        env *= np.sin(np.clip((length-t)/rel,0,1)*pi/2)**2
        self.mix(a,sound[start:start+len(t)]*(env*pressure)[:,None],g,p,
                 .12 if name=='bass' else (.73 if name=='choir' else .47))
    def key(self,a,k,g,p=0,glass=False):
        self.mix(a,piano(k,glass),g,p,.87 if glass else .52)
    def hit(self,a,g,kind='drum',p=0):
        t=series(3.4)
        noise=self.rng.standard_normal(len(t),dtype='f')
        if kind=='hat':
            x = norm(band(noise,4200,12400))*np.exp(-t*26)
        elif kind=='swell':
            x = norm(band(noise,1250,9500))*np.exp(-t*2.1)
        else:
            sub = kind=='sub'
            base = 42 if sub else 67
            phase=2*pi*(base*t+(1-np.exp(-t*14))*(3.1 if sub else 1.8))
            x = np.sin(phase)*np.exp(-t*(3.25 if sub else 6))
            for factor in [1.48,2.09,3.15]:
                x+=.28*np.sin(factor*phase)*np.exp(-t*factor*3.9)
            x += .6*norm(band(noise,74,194))*np.exp(-t*7)
            x += (.14 if sub else .59)*norm(band(noise,270,1800))*np.exp(-t*39)
        self.mix(a,x*np.minimum(t*150,1),g,p,.26 if kind=='sub' else .62)
    def air(self,a,d,g,low,high,p=0,rise=.35):
        t=series(d)
        s=norm(band(self.rng.standard_normal((len(t),2),dtype='f'),low,high))
        env=curve(t/d,0,0,rise,1,1,0)**1.55
        self.mix(a,s*env[:,None],g,p,.4)
    def chirp(self,a,d,g,f0,f1,p):
        t=series(d)
        x=np.sin(2*pi*(t*f0+(f1-f0)*t*t/(2*d)))
        self.mix(a,x*np.sin(pi*t/d)**2,g,p,.62)
    def render(self):
        dry,wet=self.buses
        room=signal.oaconvolve(wet,HALL,axes=0)[:N]
        out=dry+room
        if R==96000:out=np.column_stack((out,room))
        out = signal.sosfilt(signal.butter(3,29,fs=R,btype='highpass',output='sos'),out,axis=0) if R==96000 else band(out,lo=29,order=3)
        out[:320] *= np.linspace(0,1,320)[:,None]
        out[-R:] *= np.linspace(1,0,R)[:,None]**2
        return out
