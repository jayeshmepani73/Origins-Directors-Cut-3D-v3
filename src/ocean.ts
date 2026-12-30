import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/examples/jsm/loaders/DRACOLoader.js'
import {KTX2Loader} from 'three/examples/jsm/loaders/KTX2Loader.js'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import atmosphere from './shaders/depth.glsl'
import light from './shaders/light.glsl'
import grade from './shaders/grade.glsl'
import surface from './shaders/surface.glsl'
import surfaceFragment from './shaders/surface-frag.glsl'
import cfg from '../concept.json'

const V=T.Vector3,clamp=T.MathUtils.clamp
export function sky(sea:boolean,id:number,clock:{value:number}){
 const heat=Number([5,6,7,8,16,17,18,20,21,22,23,24,25].includes(id))
 const shell=new T.Mesh(new T.SphereGeometry(48,32,18),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{clock,sea:{value:+sea},heat:{value:heat},membrane:{value:Number([13,16,19].includes(id))}},
  vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}',
  fragmentShader:atmosphere
 }))
 shell.frustumCulled=false;shell.renderOrder=-15;return shell
}
type Controls={yaw:number,pitch:number,zoom:number,focus:number}
const submerged=cfg.world==='submerged'
const names=['hero_'+cfg.subject,'terrain_or_env','animated_creatures_or_mechanisms','instanced_foliage_or_particles','props_world_dressing','sponge_colonies']
if(!submerged)names.splice(1)
function fallback(index:number){
 const g=new T.Group(),data=new Uint8Array(64*64*4)
 for(let j=0;j<4096;j++){const v=185+32*Math.sin(j*.286)+22*Math.sin(j*3.13);data.set([v,v,v,255],4*j)}
 const tex=new T.DataTexture(data,64,64);tex.needsUpdate=true
 function part(x:number,y:number,z:number,a:number,b:number,c:number,color:number){
  const o=new T.Mesh(new T.SphereGeometry(1,24,16),new T.MeshStandardMaterial({map:tex,color,roughness:.48}))
  o.scale.set(a,b,c);o.position.set(x,y,z);g.add(o);return o
 }
 if(!index){
  for(let j=0;j<14;j++){
   const x=.74-j*.16,w=1-j*.045
   part(x,0,0,.35,.23*w,.36*w,0xc45723)
   for(const s of [-1,1])part(x-.11,-.04,s*.39*w,.149,.047,.44*w,0x428982).rotation.y=s*-.42
  }
  for(const s of [-1,1]){
   part(.88,.22,s*.35,.128,.136,.12,0x031316)
   for(let k=0;k<14;k++)part(.9+.45*Math.sin(k*.17),-.043*k,.19*s,.118-k*.005,.09,.09,0xca692e)
  }
 }else if(index===1)part(0,-1.72,0,12,.41,12,0x4c5746)
 else if(index===2)part(0,0,0,.17,.06,.05,0x729698)
 else for(let i=0;i<27;i++)part(Math.sin(i*7)*6,-1.33,Math.cos(i*2)*4,.15,.4+.23*Math.cos(i),.15,[0,0,0,0x285b50,0x273734,0xb27539][index])
 return g
}
const paths=[new T.CatmullRomCurve3(cfg.chapters.map(c=>new V(...c.eye))),new T.CatmullRomCurve3(cfg.chapters.map(c=>new V(...c.look)))]
function place(paths:T.CatmullRomCurve3[],c:T.PerspectiveCamera,u:number,w:number,h:number,mx:number,my:number,v:Controls,study:boolean){
  const mobile=w/h<.92
  const n=cfg.chapters.length-1,s=clamp(u,0,1)*n,k=Math.min(n-1,Math.floor(s)),f=s-k
  const aim=new V()
  if(study){
   paths[0].getPoint(u,c.position);paths[1].getPoint(u,aim)
   c.fov=T.MathUtils.lerp(cfg.chapters[k].fov,cfg.chapters[k+1].fov,f)
   if(mobile){aim.x+=.52*(1-Math.sin(Math.PI*u));c.fov+=34}
  }else{
   const a=-.62+1.69*u
   c.position.set(Math.sin(a)*(mobile?7.5:5.24),.71+.69*Math.sin(3.1*u),Math.cos(a)*(mobile?7.5:5.24))
   c.fov=(mobile?62:41)-3*Math.sin(u*Math.PI)
   aim.set(mobile?-.12:0,-.08,0)
  }
  const bias=(1-v.focus)
  c.setViewOffset(w,h,mobile?0:study?-.05*w:-.116*w*bias,mobile?.145*h*bias:.04*h*bias,w,h)
  c.position.sub(aim).applyAxisAngle(new V(1,0,0),v.pitch*.65+my*.052).applyAxisAngle(new V(0,1,0),v.yaw+mx*.112).add(aim)
  c.position.y=clamp(c.position.y,-1.04,3.28);c.lookAt(aim);c.zoom=v.zoom;c.updateProjectionMatrix()
 }
export class Ocean {
 readonly scene=new T.Scene()
 readonly eye=new T.PerspectiveCamera(39,1,.028,80)
 readonly time={value:0}
 readonly sun=new T.DirectionalLight(0xffdfae,3.4)
 readonly target=new T.WebGLRenderTarget(8,8,{depthBuffer:true})
 readonly screen=new T.Scene()
 readonly flat=new T.OrthographicCamera(-1,1,1,-1,0,2)
 readonly pixel=new T.Vector2()
 readonly cheap={value:0}
 readonly paths=paths
 readonly swim=new T.CatmullRomCurve3([new V(-4,.4,-3),new V(0,.69,-2.5),new V(4,.3,-3),new V(2,-.5,-5),new V(-3,.14,-4.6)],true)
 readonly swimmers:T.Group[]=[]
 readonly actors:T.Object3D[]=[]
 readonly anim:T.AnimationMixer[]=[]
 readonly ready:Promise<void>
 readonly replacements:string[]=[]
 constructor(readonly r:T.WebGLRenderer,progress:(n:number)=>void=()=>{}){
  this.scene.fog=new T.FogExp2(submerged?0x05444e:0x10131b,submerged?.151:.036)
  this.scene.add(sky(submerged,0,this.time))
  const pm=new T.PMREMGenerator(r),room=new RoomEnvironment()
  this.scene.environment=pm.fromScene(room,.04).texture;pm.dispose();room.dispose()
  this.sun.position.set(3.8,6,1.2);this.sun.castShadow=true
  Object.assign(this.sun.shadow.camera,{top:4,bottom:-4,left:-5,right:5,near:.15,far:16})
  this.sun.shadow.camera.updateProjectionMatrix()
  this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.normalBias=.012;this.sun.shadow.bias=-.00026
  const edge=new T.DirectionalLight(0x64efff,3.3);edge.position.set(-2,2,-4)
  this.scene.add(this.sun,edge,new T.HemisphereLight(0x96eaff,0x294a49,.78))
  const top=new T.Mesh(new T.PlaneGeometry(45,45,175,175),new T.ShaderMaterial({uniforms:{filmTime:this.time},vertexShader:surface,fragmentShader:surfaceFragment,transparent:true,side:T.DoubleSide,depthWrite:false}))
  top.position.y=3.6;top.rotation.x=-Math.PI/2;if(submerged)this.scene.add(top)
  const hdr=r.extensions.has('EXT_color_buffer_float')
  this.target.texture.type=hdr?T.HalfFloatType:T.UnsignedByteType
  const post=new T.ShaderMaterial({uniforms:{frame:{value:this.target.texture},time:this.time,pixel:{value:this.pixel},cheap:this.cheap},vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:grade,depthTest:false,depthWrite:false})
  this.screen.add(new T.Mesh(new T.PlaneGeometry(2,2),post))
  this.ready=this.load(progress)
 }
 async load(progress:(v:number)=>void){
  const draco=new DRACOLoader().setDecoderPath('world/draco/').setWorkerLimit(2)
  const ktx=new KTX2Loader().setTranscoderPath('world/basis/').setWorkerLimit(2).detectSupport(this.r)
  const loader=new GLTFLoader().setDRACOLoader(draco).setKTX2Loader(ktx)
  let n=0
  await Promise.all(names.map(async(name,i)=>{
   let group:T.Group
   try{
    const thrift=Boolean((navigator as any).connection?.saveData)
    const gltf=await loader.loadAsync('world/'+name+(thrift?'.lite.glb':'.glb')).catch(()=>{
     this.replacements.push(name+' LOD')
     return loader.loadAsync('world/'+name+'.lite.glb')
    });group=gltf.scene
    if(gltf.animations.length){
     const mixer=new T.AnimationMixer(group)
     mixer.clipAction(gltf.animations[0]).play();this.anim.push(mixer)
    }
   }catch(err){console.warn('Procedural replacement',name,err);this.replacements.push(name);group=fallback(i)}
   group.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    o.castShadow=i!==1&&i!==2;o.receiveShadow=true
    for(const mat of Array.isArray(o.material)?o.material:[o.material]){
     if(!(mat instanceof T.MeshStandardMaterial))continue
     mat.envMapIntensity=.28
     if(mat instanceof T.MeshPhysicalMaterial&&mat.transmission>0){
      // Small opaque eye highlight in the real-time pass avoids repeating the whole draw list.
      mat.transmission=0;mat.clearcoat=1;mat.roughness=.14
     }
     if(submerged)this.patch(mat,i)
    }
   })
   this.actors[i]=group
   if(i===2){
    for(let j=0;j<9;j++){
     const pod=new T.Group();pod.add(j===0?group:group.clone());this.swimmers.push(pod);this.scene.add(pod)
    }
   }else this.scene.add(group)
   progress(++n/names.length)
  }))
  draco.dispose();ktx.dispose()
 }
 patch(m:T.MeshStandardMaterial,i:number){
  const deform=i===0&&!cfg.source?
  'float train=filmTime*4.12+position.x*6.6; float tip=smoothstep(.12,.64,abs(position.z)); transformed.y+=.158*tip*sin(train)+.064*smoothstep(.33,1.75,-position.x)*sin(train*.6); transformed.z+=.092*smoothstep(.1,1.77,-position.x)*sin(train*.52); transformed.x+=.057*smoothstep(1.,1.45,position.x)*sin(filmTime*1.58);':
  i===3?'transformed.x+=.073*max(position.y,0.)*sin(filmTime*1.35+position.x*2.);':
  i===2?'transformed.z+=.04*sin(position.x*16.+filmTime*7.)*smoothstep(.0,.24,-position.x);':''
  m.customProgramCacheKey=()=>String(i)+m.name
  m.onBeforeCompile=s=>{
   s.uniforms.filmTime=this.time;s.uniforms.economy=this.cheap
   s.vertexShader='uniform float filmTime;varying vec3 oceanPosition;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+deform).replace('#include <project_vertex>','#include <project_vertex>\noceanPosition=(vec4(mvPosition.xyz,1.)*viewMatrix).xyz+cameraPosition;')
   const lens=m.name==='eye'?`
    vec2 hex=oceanPosition.xy*370.;
    hex.x+=.5*mod(floor(hex.y),2.);
    float iris=1.-smoothstep(.09,.45,length(fract(hex)-.5));
    outgoingLight+=vec3(.036,.104,.085)*iris*(1.-smoothstep(.55,1.9,length(fwidth(hex))));
    `:''
   s.fragmentShader=light+'\nuniform float economy;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    ${lens}
    vec2 uvOcean=oceanPosition.xz-oceanPosition.y*vec2(.58,.26);
    float f=economy>.5?.0:caustic(uvOcean*2.5+filmTime*.09)*caustic(uvOcean*1.74-filmTime*.046);
    float mist=1.-exp(-.049*length(vViewPosition));
    outgoingLight*=vec3(1.,1.07,1.11)*(.82+.24*sin(uvOcean.x*3.3+sin(uvOcean.y*2.+filmTime*.52))+.98*f);
    outgoingLight=mix(outgoingLight,vec3(.004,.059,.068),mist);
    #include <opaque_fragment>`)
  }
 }
 render(u:number,t:number,w:number,h:number,mx:number,my:number,v:Controls,low:boolean,study=false){
  this.time.value=t;this.cheap.value=Number(low)
  const r=this.r,c=this.eye,mobile=w/h<.92
  const [x,y]=[r.domElement.width,r.domElement.height]
  this.target.setSize(x,y);this.pixel.set(1/x,1/y)
  place(this.paths,c,u,w,h,mx,my,v,study)
  if(submerged&&this.actors[0]){this.actors[0].position.y=.064*Math.sin(t*1.43);this.actors[0].rotation.z=.04*Math.sin(t*.91)}
  this.anim.forEach(m=>m.setTime(t))
  this.swimmers.forEach((o,i)=>{
   const a=(100+t*.034+i*.027)%1
   this.swim.getPointAt(a,o.position);o.position.y+=.38*Math.sin(i*8+t*.54);o.position.z+=.16*(i%4)
   const d=this.swim.getTangentAt(a);o.rotation.y=-Math.atan2(d.z,d.x);o.visible=!low||i<3
  })
  const old=[r.toneMapping,r.toneMappingExposure,r.autoClear,r.shadowMap.enabled,r.shadowMap.type,r.getRenderTarget()] as const
  try{
   r.autoClear=true;r.shadowMap.enabled=!low;r.shadowMap.type=T.PCFSoftShadowMap
   r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.1
   r.setRenderTarget(this.target);r.render(this.scene,c)
   r.setRenderTarget(null);r.render(this.screen,this.flat)
  }finally{
   r.setRenderTarget(old[5]);r.toneMapping=old[0];r.toneMappingExposure=old[1];r.autoClear=old[2];r.shadowMap.enabled=old[3];r.shadowMap.type=old[4]
  }
 }
}
Object.assign(window,{THREE:T,SeaStage:Ocean,specimenSky:sky})

// A CPU depth pass keeps orbit, focus and body movement on devices without WebGL2.
// The same Blender meshes are reduced with meshoptimizer and keep their material IDs.
export class LiteOcean{
 readonly eye=new T.PerspectiveCamera(39,1,.028,80)
 readonly group=new T.Scene()
 readonly ready:Promise<void>
 readonly replacements:string[]=[]
 readonly drawMesh=(window as any).meshFallback(T)
 readonly r={setSize:(w:number,h:number,..._:unknown[])=>{this.canvas.width=w;this.canvas.height=h}}
 readonly ctx:CanvasRenderingContext2D
 readonly fins:{p:T.BufferAttribute,base:Float32Array}[]=[]
 readonly school:T.Group[]=[]
 readonly frustum=new T.Frustum()
 constructor(readonly canvas:HTMLCanvasElement,report:(v:number)=>void=()=>{}){
  this.ctx=canvas.getContext('2d')!
  const loader=new GLTFLoader();let done=0
  this.ready=Promise.all(names.map(async(name,i)=>{
    const g=await loader.loadAsync('world/'+name+'.lite.glb').then(a=>a.scene).catch(()=>{
     this.replacements.push(name);return fallback(i)
    })
    g.traverse(m=>{
     if(!(m instanceof T.Mesh))return
     m.material.map=null;m.material.userData.swim=i===0?1:i===2?2:3
     if(!i&&!cfg.source&&submerged){
      const p=m.geometry.getAttribute('position') as T.BufferAttribute
      this.fins.push({p,base:Float32Array.from(p.array)})
     }
     if(i===1)m.material.color.set(0x2f5c56)
     if(i===5&&m.material.name==='sponge')m.material.color.set(0x97552a)
    })
    if(i===2){
     for(let j=0;j<6;j++){const fish=g.clone();this.school.push(fish);this.group.add(fish)}
    }else this.group.add(g)
    report(++done/names.length)
  })).then(()=>{})
 }
 render(u:number,t:number,w:number,h:number,mx:number,my:number,v:Controls,low:boolean,study=false){
  place(paths,this.eye,u,w,h,mx,my,v,study)
  for(const {p,base} of this.fins)for(let i=0;i<base.length;i+=3){
   const xx=base[i],z=base[i+2],wave=t*4.12+xx*6.6
   p.array[i+1]=base[i+1]+T.MathUtils.smoothstep(Math.abs(z),.12,.64)*.157*Math.sin(wave)+.054*Math.sin(t*1.43)
   p.array[i+2]=z+.092*T.MathUtils.smoothstep(-xx,.1,1.77)*Math.sin(wave*.52)
  }
  this.school.forEach((fish,i)=>{
   fish.position.set(((t*.51+i*.45)%12)-5,.4+.27*Math.sin(8*i+t*.46),-2.7+.39*Math.sin(i*3))
   fish.rotation.y=.24*Math.sin(t*5+i)
  })
  this.eye.updateMatrixWorld();this.group.updateMatrixWorld()
  this.frustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(this.eye.projectionMatrix,this.eye.matrixWorldInverse))
  this.group.traverse(m=>{if(m instanceof T.Mesh)m.visible=this.frustum.intersectsObject(m)&&m.matrixWorld.elements[14]<8})
  const c=this.ctx
  c.setTransform(this.canvas.width/w,0,0,this.canvas.height/h,0,0)
  const g=c.createLinearGradient(0,0,0,h)
  g.addColorStop(0,submerged?'#23888a':'#1d2029');g.addColorStop(.5,submerged?'#044151':'#121522');g.addColorStop(1,submerged?'#031821':'#04060a')
  c.fillStyle=g;c.fillRect(0,0,w,h)
  this.drawMesh.draw(this.group,this.eye,c,w,h,low)
  if(!submerged)return
  c.save();c.globalCompositeOperation='screen';c.translate(w*.58,0);c.transform(1,0,-.43,1,0,0)
  for(let j=-4;j<=5;j++){
   const x=w*(.14*j+.046*Math.sin(.22*t+j)),r=w*(.035+.02*Math.cos(j*23))
   const col=c.createLinearGradient(x-r,0,x+r,0)
   col.addColorStop(0,'#97fff000');col.addColorStop(.5,'#a4fff011');col.addColorStop(1,'#97fff000')
   c.fillStyle=col;c.fillRect(x-r,0,2*r,h)
  }
  c.restore()
 }
}
Object.assign(window,{LiteOcean})
