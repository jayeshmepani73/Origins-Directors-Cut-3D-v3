"""Build the offline edition without duplicating the six WebGL textures."""
import base64
import json
import re
import sys
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED,ZIP_STORED

root=Path(__file__).resolve().parent
dist=root/'dist'
html=(dist/'index.html').read_text(encoding='utf-8')
pattern=r'<script id="fileMaps">window.localMaps=(.*?);</script>'
found=re.search(pattern,html)
maps=json.loads(found[1]) if found else {}
textures={dist/'film'/(k+'.jpg'):k for k in ('earthday','earthnight','earthclouds','sun','moon','galaxy')}
for path,key in textures.items():
    if path.is_file():
        maps[key]='data:image/jpeg;base64,'+base64.b64encode(path.read_bytes()).decode()
    elif key not in maps:
        raise FileNotFoundError(path)
    elif '--extract-maps' in sys.argv:
        path.write_bytes(base64.b64decode(maps[key].split(',',1)[1]))
if '--extract-maps' in sys.argv:
    if found:
        (dist/'index.html').write_text(re.sub(pattern,'',html),encoding='utf-8')
    print('Separate JPEG textures ready in dist/film')
    sys.exit()
pieces=[root/x for x in ('README.md','SOURCES.md','PHOTO-CREDITS.md','package.py','check.cjs','score-tools/samples.json')]
pieces+=sorted((root/'score-tools').glob('*.py'))
pieces+=[p for p in sorted(dist.rglob('*')) if p.is_file() and p not in textures
         and p.suffix in {'.flac','.vtt','.ttf','.woff2','.css','.js','.svg','.jpg','.webp','.txt','.html'}
         and p.name not in {'qa.html','check.html'} and not p.name.startswith('.')]
output=dist/'Origins.zip'
with ZipFile(output,'w',compression=ZIP_DEFLATED,compresslevel=9) as archive:
    for path in pieces:
        name='Origins/'+path.relative_to(root).as_posix()
        if path==dist/'index.html':
            tag='<script src="vendor/three.min.js">'
            local='<script id="fileMaps">window.localMaps='+json.dumps(maps)+';</script>'
            archive.writestr(name,re.sub(pattern,'',html).replace(tag,local+tag).encode('utf-8'))
        else:
            archive.write(path,name,compress_type=ZIP_STORED if path.suffix==".flac" else ZIP_DEFLATED)
with ZipFile(output) as archive:
    if archive.testzip() is not None:
        raise ValueError('Damaged archive')
    print(f'Verified {len(archive.namelist())} files in {output.name} ({output.stat().st_size:,} bytes)')
