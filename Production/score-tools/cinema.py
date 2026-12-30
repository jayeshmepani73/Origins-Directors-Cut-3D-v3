"""Build independent FLAC assets. Does not write the original MP3 banks."""
import sys, os, subprocess,json
from pathlib import Path
import numpy as np
from scipy import signal
import soundfile as sf
here=Path(__file__).resolve().parent
out=here.parent/'masters'
out.mkdir(exist_ok=True)
def export(name,x):
    assert x.dtype==np.float64 and np.isfinite(x).all() and abs(x).max()<1
    dest=out/(name+'.flac')
    subprocess.run(['ffmpeg','-v','error','-y','-f','f64le','-ar','96000','-ac','8','-channel_layout','0x560f','-i','pipe:0','-c:a','flac','-sample_fmt','s32','-bits_per_raw_sample','24','-compression_level','5','-metadata','title=Origins '+name,'-metadata','WAVEFORMATEXTENSIBLE_CHANNEL_MASK=0x560f',str(dest)],input=x.astype('<f8',copy=False).tobytes(),check=True)
    print(name,len(x),dest.stat().st_size,flush=True)
def music(i):
    import ensemble,players,compose
    ensemble.section.cache_clear()
    ensemble.piano.cache_clear()
    players.raw.cache_clear()
    assert ensemble.R==96000
    import functools
    for module,name,limit in [(ensemble,'section',26),(ensemble,'piano',20),(players,'raw',24)]:
        setattr(module,name,functools.lru_cache(limit)(getattr(module,name).__wrapped__))
    stereo=compose.arrange(i,cinema=True)
    x=np.zeros((len(stereo),8))
    x[:,:2]=stereo[:,:2]
    x[:,2]=.13*stereo[:,:2].mean(axis=1)
    x[:,3]=signal.sosfilt(signal.butter(4,85,fs=96000,output='sos'),x[:,2]*2.4)
    x[:,4:6]=.35*stereo[:,2:]
    high=signal.sosfilt(signal.butter(2,1700,fs=96000,btype='highpass',output='sos'),stereo[:,2:],axis=0)
    x[2304:,6:]=.21*high[:-2304,::-1]
    x[-4800:]*=np.linspace(1,0,4800)[:,None]
    export('score%02d'%i,x)
def speech(lang,i):
    from narrate import work,pace,mix,R
    f='voice' if lang=='en' else 'hindi'
    bank=json.loads((here.parent/'dist'/'film'/(f+'-bank.js')).read_text().split('=',1)[1].rstrip(';\n'))
    start,d,_,_,left,right=bank[i][:6]
    samples=[]
    for j,duration in enumerate([left,d-right-.45]):
        raw,r=sf.read(work/('%s%02d-%d.wav'%('take' if lang=='en' else 'hi',i,j)))
        assert r==R
        size=round(duration*r)
        y=pace(raw,len(raw)/size)
        samples.append(np.pad(y[:size],(0,max(0,size-len(y)))))
    mono=mix(np.r_[samples[0],np.zeros(round((right-left)*R)),samples[1]])
    z=signal.resample_poly(mono,4,1,window=('kaiser',10.))
    x=np.zeros((len(z),8))
    x[:,2]=z
    # Dialogue stays anchored at the screen. Only filtered room reflections go to surrounds and heights.
    reflections=signal.sosfilt(signal.butter(2,[220,5100],fs=96000,btype='bandpass',output='sos'),z)
    for ch,ms,g in [(0,19,.028),(1,23,.028),(4,49,.017),(5,57,.016),(6,71,.009),(7,79,.008)]:
        n=ms*96
        x[n:,ch]=g*reflections[:-n]
    export(lang+'%02d'%i,x)
if __name__=='__main__':
    kind=sys.argv[1]
    if kind=='score':
        os.environ['ORIGINS_CINEMA']='1'
        import players
        players.download()
    elif kind not in ('en','hi'):raise SystemExit('Use score, en or hi')
    for i in range(*map(int,sys.argv[2:])) if len(sys.argv)>2 else range(29):
        if kind=='score':music(i)
        else:speech(kind,i)
