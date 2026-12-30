"""Export timed subtitles for linear playback, in both languages for each dub."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'dist'
def load(file):
    return json.loads((root/'film'/file).read_text(encoding='utf-8').split('=',1)[1].rstrip(';\n'))
def stamp(value):
    minutes,ms=divmod(round(value*1000),60000)
    return f'00:{minutes:02d}:{ms//1000:02d}.{ms%1000:03d}'
def wrap(text):
    if len(text)<=40:return text
    spaces=[i for i,c in enumerate(text) if c==' ']
    pos=min(spaces,key=lambda i:abs(i-len(text)/2)-(4 if text[i-1] in '.?!।,' else 0))
    return text[:pos]+'\n'+text[pos+1:]
def main():
    folder=root/'subtitles'
    folder.mkdir(exist_ok=True)
    primary=load('subtitles.js')
    for audio,filename in [('en','voice-bank.js'),('hi','hindi-bank.js')]:
        bank=load(filename)
        for col,language in [(2,'en'),(3,'hi')]:
            lines=['WEBVTT','']
            for i,cue in enumerate(bank):
                for row in (cue[6] if audio=='hi' else primary[i]):
                    lines.extend([stamp(cue[0]+row[0])+' --> '+stamp(cue[0]+row[1]),wrap(row[col]),''])
            (folder/f'{audio}-audio.{language}.vtt').write_text('\n'.join(lines)+'\n',encoding='utf-8')
if __name__=='__main__':main()
