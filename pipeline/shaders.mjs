// Expand the real Three r160 include graph before offline GLES compilation.
import fs from 'node:fs'
import {WebGLProgram} from 'three/src/renderers/webgl/WebGLProgram.js'
import {build} from 'esbuild'
const dir='/tmp/shader-test/'
fs.mkdirSync(dir,{recursive:true})
await build({entryPoints:['src/ocean.ts'],outfile:dir+'stage.mjs',bundle:true,format:'esm',platform:'node',loader:{'.glsl':'text'}})
global.window={}
const {Ocean,sky}=await import(dir+'stage.mjs')
const T=window.THREE
function pair(name,src,extra={}){
 const gl={VERTEX_SHADER:'vert',FRAGMENT_SHADER:'frag',createShader:t=>t,shaderSource:(type,content)=>fs.writeFileSync(dir+name+'.'+type,content)}
 const api=new Proxy(gl,{get:(target,k)=>target[k]||(()=>{})})
 const args={isWebGL2:true,precision:'highp',shaderName:name,shaderType:'ShaderMaterial',defines:{},toneMapping:T.ACESFilmicToneMapping,envMapCubeUVHeight:null,outputColorSpace:T.SRGBColorSpace,numClipIntersection:0,numClippingPlanes:0,numDirLights:0,numHemiLights:0,numSpotLights:0,numPointLights:0,numRectAreaLights:0,numSpotLightShadows:0,numSpotLightMaps:0,numSpotLightShadowsWithMaps:0,numPointLightShadows:0,numDirLightShadows:0,...extra,vertexShader:src.vertexShader,fragmentShader:src.fragmentShader}
 new WebGLProgram({getContext:()=>api,debug:{checkShaderErrors:false}},name,args,{})
}
const glsl=file=>fs.readFileSync('src/shaders/'+file+'.glsl','utf8')
pair('sky',sky(true,0,{value:0}).material)
pair('waves',{vertexShader:glsl('surface'),fragmentShader:glsl('surface-frag')})
pair('grade',{vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:glsl('grade')})
for(let i=0;i<6;i++){
 const m=new T.MeshStandardMaterial();m.name=i===0?'eye':'shell'
 Ocean.prototype.patch.call({time:{value:0},cheap:{value:0}},m,i)
 const src={...T.ShaderLib.physical,uniforms:{}}
 m.onBeforeCompile(src)
 pair('material'+i,src,{numDirLights:2,numHemiLights:1,numDirLightShadows:1,shadowMapEnabled:true,shadowMapType:T.PCFSoftShadowMap,instancing:i===3||i===5,fog:true,useFog:true,fogExp2:true,normalMap:true,normalMapUv:'uv',normalMapTangentSpace:true,map:true,mapUv:'uv',aoMap:true,aoMapUv:'uv',defines:{STANDARD:'',PHYSICAL:''},clearcoat:true})
}
