"""Render binaural stereo from the 96 kHz eight-channel mix. Use libmysofa with MIT KEMAR."""
import ctypes as ct, os, sys
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy import signal
import pyloudnorm as loud
R=48000
root=Path(__file__).resolve().parents[1]
out=root/'dist'/'hq'
out.mkdir(exist_ok=True)
def filters():
    f,i=ct.c_float,ct.c_int
    fp=ct.POINTER(f)
    lib=ct.CDLL('libmysofa.so.1')
    lib.mysofa_open.argtypes=[ct.c_char_p,f,ct.POINTER(i),ct.POINTER(i)]
    lib.mysofa_open.restype=ct.c_void_p
    lib.mysofa_getfilter_float.argtypes=[ct.c_void_p,f,f,f,fp,fp,fp,fp]
    lib.mysofa_getfilter_float.restype=None
    lib.mysofa_close.argtypes=[ct.c_void_p]
    n,e=i(),i()
    path=os.environ.get('KEMAR_SOFA','/usr/share/libmysofa/MIT_KEMAR_normal_pinna.sofa')
    h=lib.mysofa_open(os.fsencode(path),R,ct.byref(n),ct.byref(e))
    if not h:raise RuntimeError((path,e.value))
    def pair(az,el):
        a,b=np.deg2rad([az,el])
        left,right=(f*n.value)(),(f*n.value)()
        dl,dr=f(),f()
        lib.mysofa_getfilter_float(h,1.4*np.cos(a)*np.cos(b),1.4*np.sin(a)*np.cos(b),1.4*np.sin(b),left,right,ct.byref(dl),ct.byref(dr))
        assert dl.value==dr.value==0
        return np.array([left,right],dtype='d').T
    cen=pair(0,0)
    delay=np.argmax(abs(cen[:,0]))
    kernels=np.zeros((n.value,8,2))
    for idx,az,el,amount in [(0,30,0,.55),(4,110,0,.64),(6,35,45,.8)]:
        ir=pair(az,el)
        ir*=amount/np.sqrt(np.sum(ir**2))
        kernels[:,idx,:]=ir
        kernels[:,idx+1,:]=ir[:,::-1]
    # Keep direct sound for stereo width and mono compatibility.
    kernels[delay,0,0]+=.65
    kernels[delay,1,1]+=.65
    kernels[delay,2,:]=.92
    kernels[delay,3,:]=.25
    lib.mysofa_close(h)
    return kernels,delay
H,offset=filters()
def render(p):
    x,r=sf.read(p)
    assert r==96000 and x.shape[1]==8
    # Polyphase resampling and FFT convolution in float64.
    x=signal.resample_poly(x,1,2,axis=0,window=('kaiser',10.))
    y=np.zeros((len(x),2))
    for j in range(8):
        if j in (2,3):y+=x[:,j,None]*H[offset,j]
        else:y+=signal.oaconvolve(x[:,j,None],H[:,j,:],axes=0)[offset:offset+len(x)]
    y[-240:]*=np.linspace(1,0,240)[:,None]
    if p.stem.startswith('score'):
        ref=.88*x[:,:2]+.92*x[:,2,None]+.34*x[:,4:6]+.25*x[:,6:8]
        y*=np.sqrt(np.mean(ref**2)/np.mean(y**2))
    else:
        y*=10**((-16-loud.Meter(R).integrated_loudness(y))/20)
    peak=np.max(abs(signal.resample_poly(y,4,1,axis=0)))
    y*=min(1,10**(-1.1/20)/peak)
    # Seeded triangular dither at final 24-bit quantization.
    rng=np.random.default_rng(int.from_bytes(p.stem.encode(),'big'))
    q=np.rint(y*8388608+rng.random(y.shape)-rng.random(y.shape))
    assert np.isfinite(q).all() and abs(q).max()<8388608
    sf.write(out/p.name,(q*256).astype('int32'),R,subtype='PCM_24')
    print(p.name,round(20*np.log10(peak),2),flush=True)
if __name__=='__main__':
    source=Path(sys.argv[1]) if len(sys.argv)>1 else root/'masters'
    files=sorted(source.glob('*.flac'))
    assert len(files)==87
    for p in files:render(p)
