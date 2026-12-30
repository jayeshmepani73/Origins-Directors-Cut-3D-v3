"""Render ORIGINS. Run python score-tools/compose.py with Python 3.10+,
NumPy, SciPy, soundfile and ffmpeg with libmp3lame in PATH.
First render downloads the CC0 orchestral samples.
"""
from pathlib import Path
import players
import base64, json, subprocess
import numpy as np
from scipy import ndimage
from ensemble import Orchestra, R, band

# Bass and independently voiced strings, from the bottom up.
HARMONY = {
 'd': (38,45,53,60,64), 'D': (38,45,54,61,66), 'Ds': (38,45,52,57,62),
 'G': (31,50,55,59,66), 'Gs': (31,50,55,57,62), 'g': (31,46,53,58,62),
 'C': (36,43,52,59,64), 'Cs': (36,43,50,55,64), 'F': (29,48,53,57,64),
 'Bb': (34,41,53,57,62), 'B': (35,47,54,57,62), 'a':(33,45,52,60,64),
 'A': (33,45,52,61,64), 'As': (33,45,52,57,62), 'e':(40,47,55,59,62),
 'Eb':(39,46,53,58,63), 'f':(30,49,54,57,64)
}
# Four phrases per scene. Lead notes are beat and pitch pairs.
# The opening fifth and descending second recur, resolving in major at home.
SCORE = [
 ('Eclipse',16,-21,'Ds Ds d d',[0,62,3,69,5,67,9,64,12,65]),
 ('Expansion',16,-16,'Ds Bb F Cs',[1,50,3,57,6,58,8,60,10,69,12,67,14,64]),
 ('Particles',16,-20,'a g F Cs',[1,69,2.5,76,4,77,6,74,9,72,12,67,13.5,64]),
 ('Nuclei',16,-19,'d d Bb Cs',[0,62,3,65,5,69,7,76,8.5,74,10,69,12,67,15,62]),
 ('Light',16,-17,'F Cs Bb F',[0,72,3,79,5,76,8,74,10,69,13,72]),
 ('Dark ages',12,-26,'a a As As',[1,52,7,57,10,62]),
 ('First star',12,-21,'Gs G e D',[0,62,2,69,4,67,6,64,8,66,10,69]),
 ('Cosmic web',12,-19,'B G D A',[0,66,2,69,3,71,4.5,74,6,78,7,76,9,73,11,69]),
 ('Galaxies',12,-17,'G B A D',[0,67,1.5,74,3,78,5,74,6,73,8,69,9,66,10,62]),
 ('Fusion',24,-17,'B A G As',[0,59,4,66,6,64,9,69,12,71,16,74,18,76]),
 ('Supernova',24,-15,'d Bb g Cs',[2,62,6,69,9,70,12,74,15,77,18,76,21,67]),
 ('Nebula',24,-22,'F a g Bb',[0,65,5,72,9,76,12,74,17,69,21,65]),
 ('Nursery',24,-19,'d F Cs Gs',[0,62,5,65,6,69,10,72,12,76,14,79,18,74,20,69]),
 ('Sun',16,-16,'G D e A',[0,67,2,74,4,78,7,76,8,71,11,67,12,69,14,73]),
 ('Planets',16,-19,'D A B G',[0,74,3,69,4,73,6,76,8,78,10,74,11,71,12,67,15,62]),
 ('Molten',16,-17,'g Eb Bb Cs',[0,55,3,62,5,63,7,58,8,65,11,69,13,67]),
 ('Moon',16,-22,'F Cs d Ds',[1,60,3,65,4,64,6,62,8,69,11,76,13,74]),
 ('Oceans',18,-21,'Gs G e Ds',[0,62,3,69,5,67,8,71,10,76,13,71,15,69]),
 ('Single cell',18,-22,'B f G D',[0,66,3,69,6,73,7,76,9,74,11,71,14,69,16,62]),
 ('Oxygen',18,-19,'G A B D',[0,67,2,71,4,74,6,73,8,76,9,78,12,74,14,69,16,66]),
 ('Sea life',18,-18,'e G D A',[0,64,2,71,3,67,6,74,8,71,9,69,11,66,12,62,15,64,17,69]),
 ('Forest',16,-19,'D G e As',[0,66,2,69,4,71,6,74,7,71,9,67,12,69,14,64]),
 ('Canopy',12,-17,'D G B As',[0,62,1.5,69,3,71,4,74,6,78,8,76,9,73,11,69]),
 ('Winter',16,-18,'d g Bb As',[0,50,5,53,8,57,12,52]),
 ('Under roots',12,-24,'a F G Ds',[1,64,4,65,6,62,9,57]),
 ('Prints',16,-20,'Ds G e As',[0,62,3,64,4,67,7,71,9,69,12,64,15,62]),
 ('Stargazer',16,-22,'Ds B G As',[0,62,3,69,5,67,9,64,12,62]),
 ('Bent light',16,-17,'D B G A',[0,62,2,69,3,66,4,71,6,74,8,79,11,78,12,76,14,73]),
 ('Home',16,-19,'D G Ds D',[0,74,3,81,5,79,8,76,10,74,12,66,13,62])
]

def arrange(i,cinema=False):
    name,count,target,chords,lead=SCORE[i]
    scene=i
    # Orchestration families. Reprise the opening harmony on the footprints.
    i={22:8,23:5,24:17,25:0,26:22,27:23,28:24}.get(scene,scene)
    melody=list(zip(lead[::2],lead[1::2]))
    beat = 12/count
    o = Orchestra(scene)
    rng = o.rng
    intimate = i in (0,5,11,16,17,18,22,24)
    epic = i in (1,4,8,9,10,13,15,23)
    choir = i in (0,1,4,6,8,10,11,13,16,19,23,24)
    harmony = [HARMONY[k] for k in chords.split()]
    for j,voicing in enumerate(harmony):
        a=3*j
        bass,*upper = voicing
        o.bow(a,2.91,bass,.80 if epic else .49,'bass',0,.16 if epic else .48,.59)
        for q,k in enumerate(upper):
            o.bow(a,2.97,k, (.56,.47,.34,.25)[q] * (.67 if intimate else 1),
                  'strings', [.33,-.04,-.43,.04][q], .54 if epic else .91,.82)
            if choir and q>0:
                o.bow(a+.12,2.84,k+12,.19,'choir',.17*q-.34,.91,1.18)
        if epic:
            o.bow(a,2.94,upper[0],.42,'horn',.21,.37,.61)
            o.bow(a,2.87,bass+12,.49,'horn',-.12,.26,.68)
        if i in (0,5,16,17,22,24):
            o.key(a,bass+12,.76,-.22)
            o.key(a+.077,upper[0]+12,.49,.31)
        if i in (2,3,7,12,14,18,19,20,21,23):
            pattern = [0,1,3,2,1,2] if count in (18,12,24) else [0,2,1,2,3,2,1,2]
            for n,degree in enumerate(pattern):
                at = a+n*3/len(pattern)+rng.uniform(0,.026)
                strength = (.63 if n%3==0 else .41)*rng.uniform(.8,1)
                pitch = upper[degree]+12
                o.key(at,pitch,strength,np.sin(n*1.12)*.49,i in (2,7,14,18))
                if i in (14,19,23):
                    o.bow(at,.18,pitch-12,.39,'strings',.18,.041,.24)
    for n,(pos,k) in enumerate(melody):
        a=pos*beat
        d=(melody[n+1][0]*beat if n+1<len(melody) else 12)-a
        g=rng.uniform(.89,1.14)
        if epic or i in (17,19,20,21):
            voice = 'horn' if i in (1,9,10,13,15,23) else 'flute'
            o.bow(a,d,k-(12 if voice=='horn' else 0),.66*g,voice,-.07,.17,.48)
            o.bow(a,d,k,.52*g,'strings',-.23,.28,.6)
        if not epic or i in (4,23):
            o.key(a,k,g*(1.33 if intimate else .95),.02,i in (2,6,11,18))
            if i in (0,6,11,16,22,24):
                o.key(a+.042,k+12,.25,.37,True)
        if i in (0,4,6,8,11,16,22,24):
            o.bow(a+.08,d,k,.24 if i!=24 else .44,'strings',-.28,.48,1)
    if i in (1,2,3,7,8,9,10,12,13,14,15,18,19,20,21,23):
        period = 3 if count==18 else 4
        for n in range(0,count,period):
            a=n*beat
            gain=1 if epic else .43
            o.hit(a,gain*2.3,'sub')
            if i in (1,3,8,9,10,13,15,19,20,23):
                o.hit(a+beat*1.5,gain*.96,'drum',-.28)
                o.hit(a+beat*2,gain*1.3,'drum',.31)
            if i in (2,3,7,9,12,14,18,20,21):
                for t in np.arange(.5,period,1):
                    o.hit(a+beat*t,.17*rng.uniform(.4,1),'hat',rng.uniform(-.48,.48))
            if i in (3,8,9,13,15,19,23):
                for off in [0,.75,1.5,2.5,3.25]:
                    t=a+off*beat
                    if t<12:
                        o.bow(t,.19,harmony[int(t//3)][0]+12,.8,'strings',.1,.028,.27)
    if i in (1,4,6,8,10,13,15,19,23):
        o.hit(.04,4.4 if i in (1,10) else 2.3,'sub')
        o.hit(.06,.68 if epic else .29,'swell',-.18)
        o.air(0,3.77,1.03,38,192,0,.14)
    if i in (0,3,5,7,9,12,15,18,20,22,23):
        o.air(8.04,4.79,.46 if epic else .18,160,1120,-.14,.79)
        o.air(10.29,2.21,.33 if epic else .12,740,6200,.31,.77)
    if i in (0,2,4,6,7,11,12,14,22,23):
        for _ in range(18):
            a=rng.uniform(.3,11.97)
            k=rng.choice(harmony[int(a//3)][2:])+24
            o.key(a,k,rng.uniform(.05,.24),rng.uniform(-.93,.93),True)
    if i in (9,10,13,15):
        o.air(0,12.5,.53,54,530,0,.43 if i!=9 else .89)
        for _ in range(175):
            o.air(rng.uniform(0,11.98),rng.uniform(.021,.12),
                  rng.uniform(.03,.25),650,5900,rng.uniform(-1,1),.04)
    if i in (17,18,19,20):
        for a,p in [(0,-.51),(3.72,.47),(7.9,-.14)]:
            o.air(a,5.66,.6,100,814,p,.58)
            o.air(a+.83,4.21,.16 if i==17 else .044,620,3840,-p,.63)
        for _ in range(40 if i in (18,20) else 12):
            k=rng.uniform(346,1260)
            o.chirp(rng.uniform(0,11.94),rng.uniform(.031,.108),rng.uniform(.08,.26),
                    k,1.35*k,rng.uniform(-.86,.86))
    if i==21:
        for t in [0,3,6]:
            o.air(t,6,.13,590,3700,-.32,.68)
        for a,p,f in [(.39,.66,2390),(4.3,-.69,1870),(8.9,.32,2710)]:
            for n in range(4):
                o.chirp(a+.142*n,.118,.13,f*.88,f*(1.15-.066*n),p)
    players.score(o,i,harmony,melody,beat)
    if scene==22:
        o.air(7.5,4.2,1.21,84,2440,.34,.95)
    if scene==23:
        for key in [38,45,50]:players.live(o,'tb',0,1.8,key,1.2,.07,.98)
        o.hit(0,6.1,'sub')
        players.live(o,'bd',0,2,-4,2.3,tail=.95)
        o.air(0,3.95,1.25,67,1630,0,.014)
    if scene==25:
        for at in [0,1.5,3,4.5,6]:
            players.live(o,'cs',at,.36,50,.75,tail=.24,variation=int(at*2))

    out=o.render()
    # Hold back the noise floor before the core collapse. The impact and
    # last reprise get their full dynamics even in the music-only mix.
    arcs={
        0:[0,.31,3,.36,5.78,.76,6,1.3,10,1,12,.86],
        5:[0,1,3,.52,6,.18,9,.39,12,1.08],
        9:[0,.68,7,1,11.05,1.33,11.22,0,14.5,0],
        10:[0,1.4,1,1.32,4,.82,11,.62],
        15:[0,.7,5.5,1.06,5.69,.02,5.97,.02,6,1.44,8,1,12,.43],
        23:[0,.63,6,1,9.12,1.47,9.52,.05,12,0],
        24:[0,1.27,3,1,4.4,1.22,6,1,8,.74,10.32,.05,11,0]
    }
    if scene==22:arcs[i]=[0,.77,6,1.12,11,1.38,11.54,0,14.5,0]
    if scene==23:arcs[i]=[0,1.18,2,.97,4,.19,7,.1,12,.35]
    if scene==25:arcs[i]=[0,.55,4,.83,8,1.11,12,1]
    if i in arcs:
        curve=arcs[i]
        out*=np.interp(np.arange(len(out))/R,curve[::2],curve[1::2])[:,None]
    target=[-19,-15,-20,-18,-16,-27,-19,-17,-15,-16,-14.7,-22,-18,-15,-17,-15,-21,-24,-22,-19,-17,-15.5,-23,-17,-15.5][i]
    # Match perceived energy after a low cut and high shelf, with a linked
    # stereo peak safety envelope. Preserve the dynamics of each scene.
    target={22:-16,23:-20,24:-23,25:-20}.get(scene,target)
    weighted=band(out[:,:2],lo=51)+.49*band(out[:,:2],lo=1570)
    energy=np.mean(np.sum(weighted[:12*R]**2,axis=1))
    out *= 10**((target+.69)/20)/np.sqrt(energy)
    peak = ndimage.maximum_filter1d(np.max(abs(out),axis=1),size=3000)
    out /= ndimage.uniform_filter1d(np.maximum(1,peak/.68),size=2667)[:,None]
    return out if cinema else np.ascontiguousarray(out,dtype='<f4')

def encode(x):
    cmd=['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-f','f32le',
         '-ar',str(R),'-ac','2','-i','pipe:0','-codec:a','libmp3lame',
         '-b:a','128k','-write_xing','0','-id3v2_version','0','-f','mp3','pipe:1']
    return base64.b64encode(subprocess.check_output(cmd,input=x.tobytes())).decode()

if __name__=='__main__':
    players.download()
    bank=[]
    for i,(name,*_) in enumerate(SCORE):
        x=arrange(i)
        bank.append(encode(x))
        print(f'{i:2d} {name:18s} peak={abs(x).max():.3f} rms={np.std(x):.4f}',flush=True)
    output=Path(__file__).resolve().parents[1]/'dist/film/score-bank.js'
    output.write_text('// ORIGINS  |  Original instrumental score. See score-tools/compose.py.\n'
                      +'window.originsBank='+json.dumps(bank)+';\n')
    print(f'Wrote {output.name} ({output.stat().st_size:,} bytes)')
