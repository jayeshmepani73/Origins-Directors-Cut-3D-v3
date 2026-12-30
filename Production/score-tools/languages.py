"""Build two offline timed-text tracks against each recorded performance."""
from hindi import LINES, work, en, dist
from narrate import BEATS, SCRIPT, R, mix, pace
import subprocess, numpy as np, soundfile as sf, base64, json, re
# Each anchor ends a thought. English and Hindi cuts carry the same meaning.
anchors=[
 ('',''),('','today'),('antimatter,',''),('','together.'),('electrons,','by'),
 ('','sky.'),('','fuse.'),('','web.'),('arms.','stars,'),('carbon,',''),
 ('','star,'),('stars,','stars,'),('clouds',''),('center,','us.'),('over','another,'),
 ('Earth.','water.'),('clues,','together,'),('','there.'),('began.','ago,'),('','oxygen.'),
 ('eyes','meant.'),('','swamps.'),('treetops',''),('','died'),('','too.'),
 ('Africa,','ash,'),('','stars,'),('','light,'),('','breath.')]
def chunks(i,n):
    eng=SCRIPT[i][2].split('|')[n]
    hi=LINES[i].split('|')[n].split('/')
    key=anchors[i][n]
    if not key:return [[eng,hi[0]]]
    cut=eng.index(key)+len(key)
    assert len(hi)==2
    return [[eng[:cut],hi[0]],[eng[cut:].strip(),hi[1]]]
def boundary(x,parts,language):
    # Place a clause boundary in a quiet region near its expected text fraction.
    def weight(s):
        if language:return len(re.sub('[़्]','',s))
        return len(s)
    a,b=[weight(part[language]) for part in parts]
    center=np.clip(a/(a+b),.32,.68)
    blocks=x[:len(x)//240*240].reshape(-1,240)
    rms=np.sqrt(np.mean(blocks**2,axis=1))
    power=np.convolve(rms,np.ones(7)/7,mode='same')
    cost=np.clip(power/(np.percentile(power,80)+1e-6),0,1)+((np.arange(len(blocks))/len(blocks)-center)/.15)**2
    cost[:115]=cost[-115:]=100
    return cost.argmin()*.01
def cues(i,a,b,rest,language):
    rows=[]
    for n,x in enumerate((a,b)):
        parts=chunks(i,n)
        base=0 if not n else len(a)/R+rest
        cuts=[0]+([boundary(x,parts,language)] if len(parts)==2 else [])+[len(x)/R]
        for j,pair in enumerate(parts):
            rows.append([round(base+cuts[j],3),round(base+cuts[j+1],3),*pair])
    return rows
def english():
    rows=[]
    for i,(_,d,words,raw,l,r) in enumerate(en):
        wav=subprocess.check_output(['ffmpeg','-loglevel','error','-i','pipe:0','-f','f32le','pipe:1'],input=base64.b64decode(raw))
        x=np.frombuffer(wav,dtype='<f4')[1105:]
        data=cues(i,x[:round(l*R)],x[round(r*R):round((d-.45)*R)],r-l,0)
        assert ' '.join(y[2] for y in data)==words,(i,data,words)
        assert ' '.join(y[3] for y in data)==LINES[i].replace('/',' ').replace('|',' ')
        rows.append(data)
    return rows
def render():
    banks=[]
    for i,words in enumerate(LINES):
        if '--wait' in sys.argv:
            import time
            while not all((work/f'hi{i:02}-{n}.wav').exists() for n in (0,1)):time.sleep(1)
        xs=[sf.read(work/f'hi{i:02}-{n}.wav')[0] for n in [0,1]]
        start,d,_,_,left,right=en[i]
        rest=round(right-left,3)
        total=d-.45-rest
        original=np.array([len(x)/R for x in xs])
        # Keep impact pauses locked to the film. Else allow the new language
        # its own cadence, keeping the same cue entrances.
        if i+1<len(en) and i not in (10,23):
            total+=max(0,min(original.sum()-total,en[i+1][0]-start-d-.27))
        ratio=original[0]/original.sum()
        target=total*np.clip(ratio,(left-.95)/total,(left+.95)/total)
        if i in (10,23):target=left
        rates=original/np.array([target,total-target])
        if i in BEATS:rates=original/np.array(BEATS[i][3])
        print(i,original.round(2),rates.round(2),flush=True)
        a,b=[pace(x,r) for x,r in zip(xs,rates)]
        data=cues(i,a,b,rest,1)
        y=mix(np.r_[a,np.zeros(round(rest*R)),b])
        mp3=subprocess.check_output(['ffmpeg','-v','error','-f','f32le','-ar',str(R),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-b:a','64k','-write_xing','0','-id3v2_version','0','-f','mp3','pipe:1'],input=y.astype('<f4').tobytes())
        banks.append([start,round(len(y)/R,3),words.replace('/',' ').replace('|',' '),base64.b64encode(mp3).decode(),round(len(a)/R,3),round(len(a)/R+rest,3),data])
    return banks
def save(path,key,data):
    (dist/path).write_text('window.'+key+'='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
if __name__=='__main__':
    import sys
    if '--hi' not in sys.argv:save('subtitles.js','subtitles',english())
    if '--en' not in sys.argv:save('hindi-bank.js','hindiBank',render())
