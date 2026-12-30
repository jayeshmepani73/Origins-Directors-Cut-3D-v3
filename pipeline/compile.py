"""Compile and link the expanded shaders against Mesa's surfaceless EGL ES 3.0 driver."""
import ctypes as c, os
from pathlib import Path
os.environ['EGL_PLATFORM']='surfaceless'
e=c.CDLL('libEGL.so.1');g=c.CDLL('libGLESv2.so.2')
ptr=c.c_void_p;I=c.c_int
for key in ['eglGetDisplay','eglCreateContext']:getattr(e,key).restype=ptr
display=ptr(e.eglGetDisplay(0))
assert e.eglInitialize(display,None,None)
config=ptr();num=I()
assert e.eglChooseConfig(display,(I*5)(0x3040,0x40,0x3033,1,0x3038),c.byref(config),1,c.byref(num)) and num.value
ctx=ptr(e.eglCreateContext(display,config,0,(I*3)(0x3098,3,0x3038)))
assert e.eglMakeCurrent(display,0,0,ctx)
for p in sorted(Path('/tmp/shader-test').glob('*.vert')):
    program=g.glCreateProgram();ok=I();log=c.create_string_buffer(8000)
    for ext,typ in [('vert',0x8B31),('frag',0x8B30)]:
        s=g.glCreateShader(typ);text=c.c_char_p(p.with_suffix('.'+ext).read_bytes())
        g.glShaderSource(s,1,c.byref(text),None);g.glCompileShader(s);g.glGetShaderiv(s,0x8B81,c.byref(ok))
        if not ok.value:
            g.glGetShaderInfoLog(s,len(log),0,log);raise ValueError((p,ext,log.value))
        g.glAttachShader(program,s)
    g.glLinkProgram(program);g.glGetProgramiv(program,0x8B82,c.byref(ok))
    if not ok.value:
        g.glGetProgramInfoLog(program,len(log),0,log);raise ValueError((p,log.value))
    print(p.stem,'linked')
