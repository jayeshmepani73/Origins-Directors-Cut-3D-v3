import { NodeIO } from '@gltf-transform/core'
import {ALL_EXTENSIONS,KHRTextureBasisu} from '@gltf-transform/extensions'
import {draco,instance,prune,weld} from '@gltf-transform/functions'
import draco3d from 'draco3dgltf'
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import validator from 'gltf-validator'
import sharp from 'sharp'
const cfg=JSON.parse(fs.readFileSync('concept.json'))
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
 'draco3d.encoder':await draco3d.createEncoderModule(),'draco3d.decoder':await draco3d.createDecoderModule()
})
const folder='assets/textures/', web='dist/world/'
const encoder=process.env.BASISU||path.resolve('node_modules/basisu/bin/'+process.platform+'/'+process.arch+'/basisu')
const files=['hero_'+cfg.subject,'terrain_or_env','animated_creatures_or_mechanisms','instanced_foliage_or_particles','props_world_dressing','sponge_colonies']
const manifest={...cfg,assets:{}}
await sharp(folder+'bed_ao.png').removeAlpha().toColourspace('srgb').png().toFile(folder+'occlusion.png')
for(const file of files){
 const doc=await io.read('assets/'+file+'.glb'),root=doc.getRoot(),cache=new Map()
 const tex=(name)=>{
   if(cache.has(name))return cache.get(name)
   const input=folder+name+'.png',dest=folder+name+'.ktx2'
   if(!fs.existsSync(dest)||fs.statSync(input).mtimeMs>fs.statSync(dest).mtimeMs)
     execFileSync(encoder,['-ktx2','-uastc','-uastc_level','1','-mipmap',...(name.endsWith('albedo')?[]:['-linear']),'-file',input,'-output_file',dest])
   const t=doc.createTexture(name).setImage(fs.readFileSync(dest)).setMimeType('image/ktx2')
   cache.set(name,t);return t
 }
 if(!cfg.source||file!==files[0]){
   doc.createExtension(KHRTextureBasisu).setRequired(true)
   for(const m of root.listMaterials()){
     const prefix=['sand','stone'].includes(m.getName())?'sediment':'shell'
     const scale=m.getName()==='sand'?14:1
     if(scale>1)for(const mesh of root.listMeshes())for(const p of mesh.listPrimitives()){
       const uv=p.getAttribute('TEXCOORD_0')
       p.setAttribute('TEXCOORD_1',uv.clone().setArray(uv.getArray().slice()))
       const a=uv.getArray();for(let i=0;i<a.length;i++)a[i]*=scale
     }
     m.setBaseColorTexture(tex(prefix+'_albedo')).setNormalTexture(tex(prefix+'_normal')).setNormalScale(.43)
     m.setMetallicRoughnessTexture(tex(prefix+'_orm')).setMetallicFactor(0)
     m.setOcclusionTexture(tex(scale>1?'occlusion':prefix+'_orm'))
     if(scale>1)m.getOcclusionTextureInfo().setTexCoord(1)
     const coat=m.getExtension('KHR_materials_clearcoat')
     if(coat)coat.setClearcoatTexture(tex(prefix+'_clearcoat')).setClearcoatRoughnessTexture(tex(prefix+'_clearcoat')).setClearcoatNormalTexture(tex(prefix+'_normal')).setClearcoatNormalScale(.26)
   }
 }
 await doc.transform(prune(),weld(),instance({min:3}),draco({method:'edgebreaker',quantizePosition:15,quantizeNormal:12,quantizeTexcoord:14}))
 const data=await io.writeBinary(doc)
 const check=await validator.validateBytes(data,{uri:file+'.glb',maxIssues:100})
 if(check.issues.numErrors){console.log(check.issues.messages.slice(-6));throw Error(file+' invalid')}
 const decoded=await io.readBinary(data)
 const count=decoded.getRoot().listMeshes().reduce((s,m)=>s+m.listPrimitives().reduce((k,p)=>k+p.getIndices().getCount()/3,0),0)
 const json=JSON.parse(Buffer.from(data.slice(20,20+new DataView(data.buffer,data.byteOffset).getUint32(12,true))).toString())
 manifest.assets[file]={file:file+'.glb',bytes:data.length,triangles:count,extensions:json.extensionsUsed,validationErrors:check.issues.numErrors,validationWarnings:check.issues.numWarnings}
 fs.writeFileSync(web+file+'.glb',data)
 console.log(file,count,data.length,json.extensionsUsed)
}
fs.writeFileSync(web+'manifest.json',JSON.stringify(manifest,null,2))
await sharp('assets/Cycles.png').jpeg({quality:93}).toFile(web+'reference.jpg')
