"""Run from the project root with blender -b -t 8 --python-exit-code 1 -P build_assets.py"""
import bpy as b, numpy as np, json, random, math, struct, zlib, os
from math import pi, sin, cos, exp
from pathlib import Path
from mathutils import Vector as V
root=Path(__file__).resolve().parent
out=root/'assets'
tex=out/'textures'
tex.mkdir(exist_ok=True,parents=True)
cfg=json.loads((root/'concept.json').read_text())
rng=random.Random(cfg['seed'])
rnd=rng.uniform
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=12
sc.cycles.use_denoising=False
sc.cycles.caustics_reflective=True
sc.cycles.caustics_refractive=True
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.world=b.data.worlds.new('Skylight')
sc.world.color=(.014,.07,.095)
def png(name,data):
    a=np.uint8(np.clip(data*255,0,255))
    if a.ndim==2:a=np.repeat(a[:,:,None],3,axis=2)
    def chunk(k,d):return struct.pack('>I',len(d))+k+d+struct.pack('>I',zlib.crc32(k+d))
    (tex/(name+'.png')).write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',a.shape[1],a.shape[0],8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(b'\0'+row.tobytes() for row in a)))+chunk(b'IEND',b''))
def field(name):
    # Periodic warped ridges with a band-limited granular component.
    y,x=np.mgrid[:512,:512]*pi/256
    noise=sum(np.sin(x*rng.randint(2,f)+y*rng.randint(-f,f)+rnd(-3,3))/f**.45 for f in [4,8,16,32,64,128,216] for i in range(3))*.24
    ridge=np.cos(12*x+1.4*np.sin(y*3)+noise*2) if name=='sediment' else np.sin(25*y+.75*np.sin(7*x)+noise*1.4)
    h=.48+.38*noise+.078*ridge
    dx,dy=[(np.roll(h,1,a)-np.roll(h,-1,a))*.95 for a in (1,0)]
    n=np.stack([dx,-dy,np.ones_like(h)],axis=-1)
    png(name+'_normal',.5+.5*n/np.linalg.norm(n,axis=2)[:,:,None])
    png(name+'_height',h)
    png(name+'_albedo',.52+.69*h)
    png(name+'_orm',np.stack([.71+.38*h,.98-.38*h,np.zeros_like(h)],axis=-1))
    png(name+'_clearcoat',np.stack([.45+.5*h,.81-.45*h,np.zeros_like(h)],axis=-1))
for key in ['shell','sediment']:field(key)
mats={}
def material(name,color):
    m=b.data.materials.new(name);m.use_nodes=True
    nodes=m.node_tree.nodes;bs=nodes.get('Principled BSDF')
    rgb=tuple((int(color[i:i+2],16)/255)**2.2 for i in (1,3,5))
    bs.inputs['Base Color'].default_value=(*rgb,1)
    bs.inputs['Roughness'].default_value=.12 if name=='eye' else .42 if name in ['cuticle','fin','rim'] else .83
    if name in ['cuticle','eye','fin','rim']:
        bs.inputs['Coat Weight'].default_value=.72
        bs.inputs['Coat Roughness'].default_value=.17
    if name=='eye':
        bs.inputs['Transmission Weight'].default_value=.21
        bs.inputs['IOR'].default_value=1.46
    image=nodes.new('ShaderNodeTexImage')
    image.image=b.data.images.load(str(tex/(('sediment' if name in ['sand','stone'] else 'shell')+'_normal.png')),check_existing=True)
    image.image.colorspace_settings.name='Non-Color'
    normal=nodes.new('ShaderNodeNormalMap')
    normal.inputs['Strength'].default_value=.42
    m.node_tree.links.new(image.outputs[0],normal.inputs['Color'])
    m.node_tree.links.new(normal.outputs[0],bs.inputs['Normal'])
    mats[name]=m
for name,color in cfg['palette'].items():material(name,color)
def mesh(name,vs,fs,uv,kind):
    g=b.data.meshes.new(name);g.from_pydata(vs,[],fs);g.update()
    g.materials.append(mats[kind])
    layer=g.uv_layers.new()
    for poly,coords in zip(g.polygons,uv):
        poly.use_smooth=True
        for idx,co in zip(poly.loop_indices,coords):layer.data[idx].uv=co
    obj=b.data.objects.new(name,g);sc.collection.objects.link(obj)
    return obj
def sweep(name,path,radii,kind,sides=16,axis=(0,1,0)):
    path=list(map(V,path));a=V(axis);vs=[];fs=[];uv=[]
    for i,p in enumerate(path):
        t=(path[min(i+1,len(path)-1)]-path[max(i-1,0)]).normalized()
        if abs(t.dot(a))>.999:a=t.orthogonal()
        a=(a-t*a.dot(t)).normalized();d=t.cross(a)
        r,q=radii[i]
        for j in range(sides):
            f=2*pi*j/sides
            vs.append(p+a*r*cos(f)+d*q*sin(f))
            if i:
                k=(i-1)*sides+j;l=(i-1)*sides+(j+1)%sides
                fs.append((k,l,l+sides,k+sides))
                u,v=j/sides,(i-1)/(len(path)-1);U,W=(j+1)/sides,i/(len(path)-1)
                uv.append([(u,v),(U,v),(U,W),(u,W)])
    for end in (0,len(path)-1):
        ids=list(range(sides))
        if not end:ids.reverse()
        fs.append(tuple(end*sides+j for j in ids))
        uv.append([(.5+.5*cos(2*pi*j/sides),.5+.5*sin(2*pi*j/sides)) for j in ids])
    return mesh(name,vs,fs,uv,kind)
def ell(name,pos,r,kind,n=24):
    a=np.linspace(.013,pi-.013,n//2+1)
    return sweep(name,[(pos[0]-r[0]*cos(t),pos[1],pos[2]) for t in a],[(r[1]*sin(t),r[2]*sin(t)) for t in a],kind,n)
def tube(name,path,r,kind,n=12):
    return sweep(name,path,[(v,v) for v in r],kind,n)
def merge(objs,name):
    b.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    b.context.view_layer.objects.active=objs[0]
    b.ops.object.join()
    objs[0].name=name
    return objs[0]
done=set()
def export(name,join=False):
    objects=[o for o in sc.objects if o.type=='MESH' and o not in done]
    if name.startswith('hero_') and cfg['source']:
        objects=list(sc.objects)
    if join:objects=[merge(objects,name)]
    b.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    b.context.view_layer.objects.active=objects[0]
    b.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',use_selection=True,export_yup=True,export_extras=True,export_tangents=False)
    done.update(objects)
def swimmer():
    ell('Cranial shield',(.66,0,.05),(.46,.355,.247),'cuticle',64)
    for i in range(14):
        f=i/14;x=.51-i*.131;w=.384*(1-.8*f**1.75);z=.06-.15*f**2
        ell('Tergite',(x,0,z),(.227-.07*f,w,w*.553),'cuticle',36)
        a=np.linspace(-1.42,1.42,19)
        tube('Keel',[(x+.048-.1*cos(t),w*sin(t),z+.558*w*cos(t)) for t in a],[.009]*19,'rim')
        for k in (-1,1):
            length=.52*(1-f**1.65)*min(1,.66+.22*i)
            def point(t):return (x-.31*t*t,k*(.5*w+t*length),z-.055-.058*sin(pi*t)+.048*t*t)
            ts=np.linspace(0,1,16)
            sweep('Flap',[point(t) for t in ts],[(.17*(1-.45*f)*(.02+1-t**2)**.65,.046*(1.02-t**2)**.68) for t in ts],'fin',16,(1,0,0))
            for j in (-1,1):
                tube('Flap vein',[(point(t)[0]+.093*j*(1-t),point(t)[1],point(t)[2]+.038*(1-t*t)) for t in ts],[.008*(1.1-t) for t in ts],'rim',6)
    for k in (-1,1):
        for i in range(3):
            ts=np.linspace(0,1,16)
            sweep('Tail vane',[(-1.14-.74*t+.13*i*t,k*(.06+(.18+i*.15)*t),-.06+.18*t*t) for t in ts],[(.028*(1.01-t**2),.096*(.04+sin(pi*t))**.54) for t in ts],'fin',18,(0,0,1))
        tube('Peduncle',[(.73,.19*k,.1),(.81,.34*k,.21),(.88,.409*k,.25)],[.093,.066,.073],'rim',24)
        ell('Compound eye',(.89,k*.422,.262),(.14,.102,.12),'eye',48)
        def claw(t):return (.924+.5*sin(t*2.15),k*(.185+.098*sin(t*pi)),-.035-.57*t**1.55)
        for i in range(14):
            u=i/14;t=(i+1)/14;r=.106*(1-.78*u)
            tube('Articulated claw',[claw(max(0,u-.006)),claw(u+.013),claw(t)],[r*.85,r,r*.77],'cuticle' if i%3 else 'rim',20)
            a,y,z=claw(u+.025)
            h=.235*(1-u)**.66
            tube('Endite',[(a,y,z),(a-.07,y*.9,z-h*.64),(a-.145*(1-u),y*.76,z-h)],[r*.41,r*.22,.002],'rim')
    for i in range(24):
        t=i*pi/12
        tube('Mouth',[(.76+.153*cos(t),.153*sin(t),-.13),(.76+.078*cos(t),.078*sin(t),-.256)],[.036,.009],'rim')
if cfg['source']:b.ops.import_scene.gltf(filepath=str(root/cfg['source']))
else:swimmer()
export('hero_'+cfg['subject'],not cfg['source'])
hero_objects=set(sc.objects)
def bed(x,y):return -1.38+.073*sin(x*2+y)+.065*sin(3*y-.64*x)+.043*sin(x*8+sin(y*4))+.022*sin(x*17+y*7)
n=129
vs=[(x,y,bed(x,y)) for y in np.linspace(-8,10,n) for x in np.linspace(-10,10,n)]
faces=[];uv=[]
for j in range(n-1):
    for i in range(n-1):
        k=j*n+i;faces.append((k,k+1,k+n+1,k+n))
        uv.append([(u/(n-1),v/(n-1)) for u,v in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]])
floor=mesh('Ripple field',vs,faces,uv,'sand')
# Empty, unlinked active image is the Cycles bake target.
m=mats['sand'];im=b.data.images.new('Occlusion',512,512)
im.colorspace_settings.name='Non-Color'
target=m.node_tree.nodes.new('ShaderNodeTexImage');target.image=im
m.node_tree.nodes.active=target
export('terrain_or_env')
for i in range(108):
    x,y=rnd(-7,7),rnd(-4,6);a=rnd(.06,.58)
    o=ell('Basalt',(x,y,bed(x,y)-.07),(a,a*rnd(.45,1),a*rnd(.48,1.12)),'stone',14)
    for p in o.data.vertices:p.co.z+=rnd(-.09,.09)*a
export('props_world_dressing',True)
def branch(p,d,r,depth):
    q=p+d
    tube('Stipe',[p,(p+q)*.5+V((.02,0,.01)),q],[r,r*.8,r*.68],'frond',8)
    if depth:
        for k in [-1,1]:branch(q,V((d.x*.5+k*rnd(.07,.19),rnd(-.073,.073),d.z*rnd(.47,.88))),r*.64,depth-1)
    else:ell('Bud',q,(.023,.021,.04),'rim',8)
def spawn(prototype,count):
    for i in range(count):
        x,y=rnd(-7,7),rnd(-4,7)
        if abs(x)<1.85 and abs(y)<1.55:continue
        o=prototype.copy();sc.collection.objects.link(o);o.location=(x,y,bed(x,y)-.09)
        o.rotation_euler.z=rnd(0,6);o.scale*=rnd(.42,1.36)
branch(V((0,0,0)),V((0,0,.32)),.047,4)
plant=merge([o for o in sc.objects if o not in done],'Branching colony')
spawn(plant,86);plant.location=(-2,.3,-1.38)
export('instanced_foliage_or_particles')
for i in range(6):
    x,y=rnd(-.29,.29),rnd(-.23,.23);r=rnd(.09,.178);h=rnd(.49,1.15)
    path=[(x*(1+t*t),y*(1+t),h*t) for t in [0,.22,.6,.89,.97,1]]
    tube('Sponge',path,[.45*r,.48*r,.82*r,r,r,.93*r],'sponge',22)
    ell('Osculum',path[-1],(.83*r,.85*r,.009),'stone',20)
colony=merge([o for o in sc.objects if o not in done],'Filter feeders')
spawn(colony,51);colony.location=(-2.45,1.3,-1.4)
export('sponge_colonies')
# Secondary swimmer with glTF cyclic transform animation.
fish=ell('Nekton',(0,0,0),(.185,.044,.074),'fin')
sweep('Caudal fin',[(-.12,0,0),(-.24,0,0)],[(.024,.018),(.006,.076)],'rim')
ell('Eye',(.1,-.038,.02),(.014,.012,.014),'eye',12)
fish=merge([o for o in sc.objects if o not in done],'Nekton')
for frame,z in [(1,0),(21,.11),(41,0),(61,-.11),(81,0)]:
    fish.location.z=z;fish.keyframe_insert(data_path='location',frame=frame)
sc.frame_end=81;sc.frame_set(1)
export('animated_creatures_or_mechanisms')
fish.hide_render=True
if cfg['world']!='submerged':
    for obj in sc.objects:
        if obj.type=='MESH' and obj not in hero_objects:obj.hide_render=True
    floor.hide_render=False
b.ops.object.select_all(action='DESELECT');floor.select_set(True);b.context.view_layer.objects.active=floor
sc.cycles.samples=4
b.ops.object.bake(type='AO',margin=6)
im.filepath_raw=str(tex/'bed_ao.png');im.file_format='PNG';im.save()
def aim(o,pt):o.rotation_euler=(V(pt)-o.location).to_track_quat('-Z','Y').to_euler()
def light(loc,col,power,size):
    b.ops.object.light_add(type='AREA',location=loc)
    o=b.context.object;o.data.energy=power;o.data.color=col;o.data.shape='DISK';o.data.size=size;aim(o,(0,0,0))
light((1,-2,3.8),(1,.77,.51),245,1.6)
light((-2,2,2),(.18,.78,1),465,1.4)
light((4,-3,0),(.38,.65,1),66,2)
b.ops.mesh.primitive_cube_add(size=22)
fog=b.context.object;fog.hide_render=cfg['world']!='submerged';vol=b.data.materials.new('Water column');vol.use_nodes=True
nodes=vol.node_tree.nodes;nodes.remove(nodes.get('Principled BSDF'))
v=nodes.new('ShaderNodeVolumeScatter');v.inputs['Density'].default_value=.026;v.inputs['Color'].default_value=(.15,.62,.73,1);v.inputs['Anisotropy'].default_value=.42
vol.node_tree.links.new(v.outputs[0],nodes.get('Material Output').inputs['Volume']);fog.data.materials.append(vol)
b.ops.object.camera_add(location=(2.8,-4.55,1.48));sc.camera=b.context.object;aim(sc.camera,(0,0,-.18));sc.camera.data.lens=49
sc.render.resolution_x=1440;sc.render.resolution_y=810;sc.render.resolution_percentage=100
sc.cycles.samples=int(os.getenv('SAMPLES','96'))
sc.render.filepath=str(out/'Cycles.png')
b.ops.render.render(write_still=True)
