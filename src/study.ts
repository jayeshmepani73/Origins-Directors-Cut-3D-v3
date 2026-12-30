import {WebGLRenderer,MathUtils} from 'three'
import Lenis from 'lenis'
import {gsap} from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import {Ocean,LiteOcean} from './ocean'
import config from '../concept.json'
const $=<T extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<T>(selector)!
document.title=config.title+' • Origins'
const chapters=config.chapters,canvas=$<HTMLCanvasElement>('canvas'),box=$('#loading'),stage=$('main')
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const ctx=canvas.getContext('webgl2',{alpha:false,antialias:false})
let stage3d:Ocean|LiteOcean|undefined,visible=true,dirty=true,active=-1,progress=0
const controls={yaw:0,pitch:0,zoom:1,focus:0}
const stops=chapters.map((_,i)=>chapters.slice(0,i).reduce((a,c)=>a+c.scroll,0))
const total=stops[stops.length-1]
const state={s:0}
function title(i:number){
 if(i===active)return
 active=i;const chapter=chapters[i]
 $('small').textContent=config.kicker
 $('h1').textContent=chapter.name;$('p').textContent=chapter.copy
 $('output').textContent=String(i+1).padStart(2,'0')+' / '+String(chapters.length).padStart(2,'0')
 $<HTMLButtonElement>('#back').disabled=i===0;$<HTMLButtonElement>('#next').disabled=i===chapters.length-1
 if(!reduced)gsap.fromTo('small,h1,p',{clipPath:'inset(0 0 100% 0)',y:21},{clipPath:'inset(0 0 0% 0)',y:0,duration:.78,ease:'power3.out',stagger:.08,overwrite:true})
}
function move(){
 const k=Math.max(0,stops.findLastIndex(a=>a<=state.s))
 const f=MathUtils.clamp((state.s-stops[k])/chapters[k].scroll,0,1)
 const e=MathUtils.smoothstep(f,chapters[k].linger/2,1-chapters[k].linger/2)
 const shot=k+e;progress=(reduced?Math.round(shot):shot)/(chapters.length-1)
 title(Math.round(shot));$('i').style.transform='scaleX('+(.025+.975*progress)+')';dirty=true
}
gsap.registerPlugin(ScrollTrigger)
const lenis=new Lenis({lerp:.115,smoothWheel:!reduced,autoRaf:false})
lenis.on('scroll',ScrollTrigger.update)
const timeline=gsap.timeline({scrollTrigger:{trigger:stage,pin:true,scrub:reduced?true:.78,start:'top top',end:()=>'+='+innerHeight*total,invalidateOnRefresh:true}})
timeline.to(state,{s:total,duration:total,ease:'none',onUpdate:move})
const jump=(d:number)=>lenis.scrollTo(stops[MathUtils.clamp(active+d,0,chapters.length-1)]*innerHeight,{immediate:reduced})
$('#next').onclick=()=>jump(1);$('#back').onclick=()=>jump(-1)
addEventListener('keydown',e=>{if(e.key==='ArrowRight')jump(1);if(e.key==='ArrowLeft')jump(-1)})
let mx=0,my=0,yaw=0,start=0,drag=false,now=0,stamp=0,slow=0
canvas.onpointerdown=e=>{drag=true;start=e.clientX;canvas.setPointerCapture(e.pointerId)}
canvas.onlostpointercapture=()=>drag=false
canvas.onpointermove=e=>{
 if(!reduced){mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5}
 if(drag){yaw+=(start-e.clientX)*.009;start=e.clientX}
 dirty=true
}
canvas.ondblclick=()=>{yaw=0;dirty=true}
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;dirty=true}).observe(stage)
let low=!ctx||innerWidth<700||(navigator.hardwareConcurrency||8)<5
function resize(){
 const w=stage.clientWidth,h=stage.clientHeight,ratio=Math.min(devicePixelRatio,1.75,Math.sqrt((low?740000:1960000)/(w*h)))
 stage3d?.r.setSize(Math.round(w*ratio),Math.round(h*ratio),false);dirty=true
}
function reveal(){
 if(reduced)box.remove()
 else gsap.to(box,{clipPath:'inset(0% 0% 100% 0%)',duration:1.15,ease:'power3.inOut',onComplete:()=>{box.remove()}})
}
function still(){
 stage3d=undefined;canvas.style.background='center / cover url(world/reference.jpg)'
 $('#status').textContent='Still reference · WebGL2 unavailable';reveal()
}
function tick(time:number,delta:number){
 lenis.raf(time*1000)
 if(document.hidden||!visible||!stage3d||(!dirty&&reduced))return
 if(low&&time-stamp<.031&&!dirty)return
 stamp=time
 if(!low&&delta>34&&++slow>45){low=true;resize()}
 if(!reduced)now+=Math.min(.06,delta*.001)
 controls.yaw=reduced?yaw:MathUtils.damp(controls.yaw,yaw,8,delta/1000)
 stage3d.render(progress,now,stage.clientWidth,stage.clientHeight,mx,my,controls,low,true)
 dirty=false
}
move()
gsap.ticker.add(tick)
addEventListener('resize',resize)
if(ctx){
 const renderer=new WebGLRenderer({canvas,context:ctx})
 renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{
  $('#status').textContent='Shader error';console.error(gl.getShaderInfoLog(vertex),gl.getShaderInfoLog(fragment))
 }
 const ocean=new Ocean(renderer,v=>box.textContent='Preparing scene    /    '+Math.round(v*100)+'%')
 ocean.ready.then(()=>{
  stage3d=ocean;resize()
  $('#status').textContent=ocean.replacements.length?'Simplified geometry':'Scroll to travel   ·   Drag to orbit'
  reveal()
 }).catch(err=>{console.error(err);still()})
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();still()})
 canvas.addEventListener('webglcontextrestored',()=>location.reload())
 }else{
 const lite=new LiteOcean(canvas,v=>box.textContent='Preparing scene    /    '+Math.round(v*100)+'%')
 lite.ready.then(()=>{
  stage3d=lite;resize()
  $('#status').textContent='Orbit by dragging   ·   3D lite'
  reveal()
 }).catch(still)
}
