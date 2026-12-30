"""Check every exported scene, channel count, cue length and lossless PCM checksum."""
import json,subprocess,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'dist'
def bank(name):
    return json.loads((root/'film'/(name+'-bank.js')).read_text().split('=',1)[1].rstrip(';\n'))
times={'score':[14.5]*29,'en':[r[1] for r in bank('voice')],'hi':[r[1] for r in bank('hindi')]}
def verify(p):
    kind,i=p.stem[:-2],int(p.stem[-2:])
    with p.open('rb') as f:
        h=f.read(42)
        assert h[:4]==b'fLaC' and h[4]&127==0,p
        v=int.from_bytes(h[18:26],'big')
        assert (v>>44,1+((v>>41)&7),1+((v>>36)&31))==(48000,2,24),p
        assert abs((v&((1<<36)-1))/48000-times[kind][i])<.001,p
    md5=subprocess.check_output(['ffmpeg','-v','error','-xerror','-threads','1','-i',str(p),'-map','0:a','-c:a','pcm_s24le','-f','md5','-']).decode().strip()
    assert md5=='MD5='+h[26:42].hex(),(p,md5,h[26:42].hex())
    print('Verified',p.name,flush=True)
if __name__=='__main__':
    for p in (map(Path,sys.argv[1:]) if len(sys.argv)>1 else (root/'hq'/f'{k}{i:02}.flac' for k in times for i in range(29))):
        verify(p)
