"""Offline recording session. See README for dependencies and model filenames."""
import os, sys, base64, subprocess, json
from pathlib import Path
import numpy as np
from scipy import signal,ndimage
import soundfile as sf
import pyloudnorm as loud
# Phrasing marks are rests between complete thoughts. Rate and emphasis are
# set per phrase. Scene numbers are editing anchors, never speech boundaries.
SCRIPT=[
 (.88,.56,"Take a breath.|Where did that oxygen come from?"),
 (.93,.32,"To find out, we have to go back thirteen point eight billion years.|Everything we can see today was once packed into an incredibly hot, expanding universe."),
 (.95,.42,"Back then, whenever matter met antimatter, they vanished in a flash of energy.|For reasons we still don't understand, a little matter was left over."),
 (.92,.34,"That little bit was enough.|As the universe cooled, protons and neutrons began to stick together. Within minutes, the first helium nuclei had formed."),
 (.94,.41,"Light was still bouncing off free electrons, like headlights in a thick fog.|Nearly four hundred thousand years went by before atoms formed, and the fog cleared."),
 (.90,.53,"The last glow faded.|For millions of years, there wasn't a single star in the sky. But gravity was at work."),
 (.94,.36,"It drew gas together, squeezing it tighter and tighter.|Deep inside the densest clouds, hydrogen began to fuse. And the first stars lit up."),
 (.93,.31,"Now, step back.|The gravity of dark matter drew gas into a vast web. Where the threads crossed, galaxies grew."),
 (.94,.35,"Look closely at those spiral arms. See the little knots of blue?|Each one is a whole neighborhood of young stars, some so hot that they shine blue."),
 (.93,.37,"In the biggest stars, the heat was enough to turn helium into carbon, and carbon into oxygen.|So how did that oxygen get out?"),
 (.92,1.53,"When a massive star ran out of fuel, its core collapsed.|A shock wave tore through the star, casting those atoms into space."),
 (.95,.31,"And there they drifted, in the cold between the stars, sometimes for billions of years.|Mixed with gas and dust from other stars, they became part of the next generation."),
 (.94,.38,"About four and a half billion years ago, one of those clouds began to collapse, right here in the Milky Way.|As it shrank, it spun faster."),
 (.91,.42,"Most of the gas fell toward the center, where a new star was taking shape.|You know this one. Its light still takes about eight minutes to reach us. It's the Sun."),
 (.96,.32,"All around the newborn Sun, the gas and dust left over flattened into a spinning disk.|Grains of dust stuck to one another, and bit by bit, they grew into worlds."),
 (.92,.36,"One of them, the third one out from the Sun, was Earth. Though you'd hardly recognize it.|Rock flowed like water. Iron sank through it, down to the center of the planet."),
 (.93,.36,"Then, in a collision we can only piece together from clues, another world probably struck the young Earth.|The debris clumped together, and became our Moon."),
 (.91,.48,"The ground cooled.|Eventually, rain could fall on the rock and stay there. Water began to collect in oceans."),
 (.92,.52,"Somewhere along the way, life began. We still don't know exactly how.|But by three and a half billion years ago, whole communities of microbes were thriving."),
 (.94,.34,"Some learned to catch sunlight and use it to make food.|As they split water, they released oxygen. Slowly, the air itself began to change."),
 (.94,.32,"Beneath the waves, animals were evolving eyes that could follow movement.|Imagine what a flicker in the water meant. Was it food, or was it hunting you?"),
 (.94,.33,"On land, plants were reaching for the light.|Great forests grew out of the swamps. As the trees fell, the mud buried carbon that had once been in the air."),
 (.92,.38,"Millions of years later, a dinosaur could reach right into the treetops for a mouthful of leaves.|Leaves fed giants."),
 (.95,1.75,"Then, sixty-six million years ago, an asteroid struck.|Dust darkened the sky. With so little light, plants died and food chains collapsed."),
 (.95,.37,"The only dinosaurs to survive were birds.|Some small mammals made it through, too. Over time, one branch of their family tree gave rise to primates."),
 (.92,.35,"And here, in East Africa, we can follow a few of our relatives, step by step.|They walked on ash, and left us these prints."),
 (.94,.43,"Much later, our own species appeared.|When we finally learned to read the light of distant stars, we recognized something familiar. The very elements in our bodies."),
 (.94,.34,"Even the path that light takes tells a story.|A galaxy cluster bends the light, yet most of its mass is invisible."),
 (.89,.65,"Here we are.|Take another breath. Some of the oxygen filling your lungs right now was made inside a star.")
]
R=24000
work=Path(os.getenv('ORIGINS_STUDIO','.')).resolve()
def render():
    import onnxruntime as ort
    from kokoro_onnx import Kokoro
    so=ort.SessionOptions();so.intra_op_num_threads=3;so.inter_op_num_threads=1
    k=Kokoro.from_session(ort.InferenceSession(str(work/'full.onnx'),sess_options=so),str(work/'voices.bin'))
    for i,(speed,rest,line) in enumerate(SCRIPT):
        if i%int(os.getenv('VO_WORKERS','1'))!=int(os.getenv('VO_INDEX','0')):continue
        # Same timbre, with more lift in questions and less in reflective lines.
        emphasis=[-.03,0,.03,.01,.04,-.05,.07,.02,.07,.03,-.06,-.04,0,.04,.07,.01,-.01,-.06,-.02,.03,.08,.04,0,-.07,.04,.01,-.02,.06,-.04][i]
        times=[]
        for n,words in enumerate(line.split('|')):
            wav=work/f'take{i:02}-{n}.wav'
            if not wav.exists():
                lift=emphasis+(.055 if '?' in words else 0)
                v=sum(k.get_voice_style('am_'+name)*weight for name,weight in [('onyx',.425-lift),('michael',.443+lift),('fenrir',.132)])
                rate=speed*(1 if i in (18,20,21,23,26,27) else .927)+(.018 if n==0 and i not in (0,5,13,22,23,28) else -.016)
                x,r=k.create(words,voice=v,speed=rate,lang='en-us',sentence_pause=.32,clause_pause=.095)
                assert r==R
                edges=np.where(np.abs(x)>abs(x).max()*.006)[0]
                x=x[max(0,edges[0]-1100):edges[-1]+2200].astype('d')
                x[:240]*=np.linspace(0,1,240);x[-480:]*=np.linspace(1,0,480)
                sf.write(wav,x,R,subtype='FLOAT')
            times.append(round(sf.info(wav).duration,3))
        print(i, times, sum(times)+rest,flush=True)
def mix(x):
    def filt(x,f,kind='highpass'):
        return signal.sosfilt(signal.butter(2,f,kind,fs=R,output='sos'),x)
    x=filt(x,59)
    x+=.11*filt(x,165,'lowpass')+.18*filt(x,[1400,3900],'bandpass')
    # Narrow-band sibilance control followed by gentle speech levelling.
    hiss=filt(x,5420)
    rms=lambda y,n:np.sqrt(np.maximum(1e-10,ndimage.uniform_filter1d(y*y,n)))
    x-=hiss*np.clip((rms(hiss,540)/rms(x,540)-.37)*.86,0,.5)
    env=rms(x,2450)
    x*=ndimage.uniform_filter1d(np.maximum(1,env/(.54*env.max()))**(-.52),1600)
    # Short, very quiet room. Keep dialogue centered.
    t=np.arange(10800)/R
    ir=np.random.default_rng(42).normal(size=len(t))*np.exp(-t*14)*(t>.024)
    wet=signal.fftconvolve(x,ir/np.linalg.norm(ir))
    y=np.pad(x,(0,len(ir)-1))+.068*filt(wet,3900,'lowpass')
    y*=10**((-16-loud.Meter(R).integrated_loudness(y))/20)
    peak=ndimage.maximum_filter1d(abs(y),size=850)
    y/=ndimage.uniform_filter1d(np.maximum(1,peak/.77),365)
    return y
def pace(x,rate):
    if abs(rate-1)<.007:return x
    # Pitch-preserving adjustment with extra tail for overlap-add.
    raw=['-f','f32le','-ar',str(R),'-ac','1']
    cmd=['ffmpeg','-v','error',*raw,'-i','pipe:0','-af',f'atempo={rate}',*raw,'pipe:1']
    y=subprocess.check_output(cmd,input=np.pad(x,(0,3600)).astype('<f4').tobytes())
    return np.frombuffer(y,dtype='<f4')[:round(len(x)/rate)]

# Film entrance, internal rest, then English and Hindi phrase lengths in seconds.
# Keep the two hits on the same frame while allowing different spoken cadences.
BEATS={
 0:(.62,1.44,(1.325,2.53),(1.63,2.32)),
 5:(54.57,1.46,(2.1,6.52),(2.67,6.47)),
 6:(65.95,.36,(3.42,6.59),(3.49,7.10)),
 7:(79.25,.62,(1.48,7.05),(2.05,6.98)),
 9:(102.22,.83,(6.51,2.53),(6.35,2.68)),
 10:(115.44,2.14,(3.59,4.46),(3.59,4.25)),
 16:(185.87,.57,(6.24,3.02),(6.28,3.18)),
 17:(199.38,1.04,(1.65,6.85),(2.19,6.84)),
 22:(258.85,.58,(7.05,1.96),(7.52,2.12)),
 23:(271.73,2.12,(3.51,5.15),(3.51,5.14)),
 25:(295.6,.65,(5.47,2.99),(5.97,3.03)),
 27:(319.7,.55,(2.96,5.27),(3.19,6.86)),
 28:(332.5,1.42,(1.29,6.63),(1.59,6.66)),
}

def pack():
    bank=[]
    starts=[.62,6.85,18.45,30,41.98,54,65.95,77.6,89.65,102.22,
            115.44,126.63,138.65,149.5,161.7,173.6,185.87,198.9,210.96,
            223,235.1,247,258.85,271.73,283.45,295.6,307.48,319.7,331.6]
    for i,(_,rest,line) in enumerate(SCRIPT):
        at=starts[i]
        a,b=[sf.read(work/f'take{i:02}-{n}.wav')[0] for n in range(2)]
        until=starts[i+1] if i<28 else 344
        raw=(len(a)+len(b))/R
        gap=np.clip(until-at-rest-raw,.76,1.41 if i%3 else 1.28)
        rate=raw/(until-at-rest-gap)
        if i in (10,23,28):rate=1
        if i in BEATS:
            at,rest,(lt,rt),_=BEATS[i]
            a,b=pace(a,len(a)/R/lt),pace(b,len(b)/R/rt)
        else:
            a,b=pace(a,rate),pace(b,rate)
        first=round(len(a)/R,3)
        x=mix(np.r_[a,np.zeros(round(rest*R)),b])
        dur=round(len(x)/R,3)
        print(i,at,dur,round(until-at-dur+.45,2),'directed' if i in BEATS else round(rate,3))
        assert at+dur<until,(i,dur)
        cmd=['ffmpeg','-v','error','-f','f32le','-ar',str(R),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-b:a','64k','-write_xing','0','-id3v2_version','0','-f','mp3','pipe:1']
        b=subprocess.check_output(cmd,input=x.astype('<f4').tobytes())
        bank.append([at,dur,line.replace('|',' '),base64.b64encode(b).decode(),first,round(first+rest,3)])
    (Path(__file__).resolve().parents[1]/'dist/film/voice-bank.js').write_text('window.voiceBank='+json.dumps(bank)+';\n')
if __name__=='__main__':
    if '--mix-only' not in sys.argv:render()
    if "--takes-only" not in sys.argv:pack()
