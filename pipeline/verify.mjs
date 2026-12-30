import {NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import draco from 'draco3dgltf'
import v from 'gltf-validator'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import path from 'node:path'
const dir='dist/world/'
const manifest=JSON.parse(fs.readFileSync(dir+'manifest.json','utf8'))
const cfg=JSON.parse(fs.readFileSync('concept.json','utf8'))
assert.equal(cfg.subject,manifest.subject)
assert.deepEqual(cfg.chapters,manifest.chapters)
assert(cfg.chapters.length>=5&&cfg.chapters.length<=7)
for(const shot of cfg.chapters)assert(shot.scroll>0&&shot.linger>=0&&shot.linger<.4&&shot.fov>0&&shot.fov<150)
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco.createDecoderModule()})
const warnings=new Set()
let count=0
for(const a of Object.values(manifest.assets))for(const model of [a,a.lod]){
 const b=fs.readFileSync(dir+model.file)
 assert.equal(b.length,model.bytes)
 const result=await v.validateBytes(b)
 assert.equal(result.issues.numErrors,0,model.file)
 for(const msg of result.issues.messages)if(msg.severity===1)warnings.add(msg.code)
 const doc=await io.readBinary(b)
 let triangles=0
 for(const mesh of doc.getRoot().listMeshes())for(const prim of mesh.listPrimitives()){
   const p=prim.getAttribute('POSITION')
   assert(p.getArray().every(Number.isFinite))
   const index=prim.getIndices().getArray()
   assert(index.every(i=>i<p.getCount()))
   triangles+=index.length/3
 }
 assert.equal(triangles,model.triangles)
 if(model.file==='animated_creatures_or_mechanisms.glb')assert(doc.getRoot().listAnimations().length)
 console.log(model.file,triangles)
 count++
}
console.log(count+' glTFs decoded. Validator warnings:',Array.from(warnings))
const basis=process.env.BASISU||path.resolve('node_modules/basisu/bin/'+process.platform+'/'+process.arch+'/basisu')
for(const tex of fs.readdirSync('assets/textures').filter(n=>n.endsWith('.ktx2'))){
 const log=execFileSync(basis,['-validate','assets/textures/'+tex],{encoding:'utf8'})
 assert(log.includes('Success'));console.log(tex,'transcoded')
}
