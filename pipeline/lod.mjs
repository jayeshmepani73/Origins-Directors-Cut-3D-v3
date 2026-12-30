import {NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {prune,simplify,weld} from '@gltf-transform/functions'
import {MeshoptSimplifier} from 'meshoptimizer'
import fs from 'node:fs'
const folder='dist/world/'
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
await MeshoptSimplifier.ready
const manifest=JSON.parse(fs.readFileSync(folder+'manifest.json'))
for(const [name,record] of Object.entries(manifest.assets)){
 const doc=await io.read('assets/'+name+'.glb')
 const root=doc.getRoot()
 for(const tex of root.listTextures())tex.dispose()
 for(const mat of root.listMaterials())for(const ext of mat.listExtensions())ext.dispose()
 for(const mesh of root.listMeshes())for(const p of mesh.listPrimitives()){
  p.setAttribute('TEXCOORD_0',null)
 }
 await doc.transform(prune(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:name.startsWith('hero_')?.28:.16,error:.008}))
 const bytes=await io.writeBinary(doc)
 record.lod={file:name+'.lite.glb',bytes:bytes.length,triangles:root.listMeshes().reduce((s,m)=>s+m.listPrimitives().reduce((k,p)=>k+p.getIndices().getCount()/3,0),0)}
 console.log(name,record.lod);fs.writeFileSync(folder+record.lod.file,bytes)
}
fs.writeFileSync(folder+'manifest.json',JSON.stringify(manifest,null,2))
