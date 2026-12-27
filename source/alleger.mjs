// Allege le modele 3D : textures en WebP, maillages simplifies, donnees compressees
import {NodeIO} from '@gltf-transform/core'; import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplifyPrimitive,prune,dedup,resample,textureCompress,meshopt} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'fs';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const [src,out]=process.argv.slice(2), d=await io.read(src);
const racine=d.getRoot(), GARDE=5; // expressions utilisees par les animations : clignements, sourire, bouche ouverte, sourcils hauts
// 1. on retire les expressions jamais jouees et leurs normales
for(const a of racine.listAnimations()) for(const c of a.listChannels()) if(c.getTargetPath()==='weights'){
  const o=c.getSampler().getOutput(), k=c.getTargetNode().getMesh().listPrimitives()[0].listTargets().length; if(k<=GARDE) continue;
  const v=o.getArray(); c.getSampler().setOutput(o.clone().setArray(Float32Array.from(v.filter((x,i)=>i%k<GARDE)))) }
for(const m of racine.listMeshes()) for(const p of m.listPrimitives()) p.listTargets().forEach((t,i)=>{ if(i>=GARDE){p.removeTarget(t);t.dispose()} else t.setAttribute('NORMAL',null) });
for(const m of racine.listMeshes()) if(m.getWeights().length>GARDE){ m.setWeights(m.getWeights().slice(0,GARDE)); m.setExtras({...m.getExtras(),targetNames:m.getExtras().targetNames.slice(0,GARDE)}) }
await d.transform(dedup(),weld(),resample());
// 2. le corps est coupe en deux : le visage garde ses expressions, le reste n'en a pas besoin
for(const n of racine.listNodes().filter(n=>/^Corps/.test(n.getMesh()?.getName()||''))){
  const m=n.getMesh(), p=m.listPrimitives()[0], ix=p.getIndices().getArray(), nb=p.getAttribute('POSITION').getCount(), bouge=new Uint8Array(nb);
  for(const t of p.listTargets()){const a=t.getAttribute('POSITION').getArray(); for(let i=0;i<nb;i++) if(Math.abs(a[i*3])+Math.abs(a[i*3+1])+Math.abs(a[i*3+2])>2e-5) bouge[i]=1}
  const v=[],c=[]; for(let i=0;i<ix.length;i+=3) (bouge[ix[i]]||bouge[ix[i+1]]||bouge[ix[i+2]]?v:c).push(ix[i],ix[i+1],ix[i+2]);
  const q=p.clone(); for(const t of q.listTargets()) q.removeTarget(t); const b=p.getIndices().getBuffer();
  p.setIndices(d.createAccessor().setType('SCALAR').setArray(new Uint32Array(v)).setBuffer(b)); q.setIndices(d.createAccessor().setType('SCALAR').setArray(new Uint32Array(c)).setBuffer(b));
  const m2=d.createMesh('Reste').addPrimitive(q), n2=d.createNode('Reste').setMesh(m2).setSkin(n.getSkin()).setMatrix(n.getMatrix()); const par=n.getParentNode(); par?par.addChild(n2):racine.listScenes()[0].addChild(n2); m.setName('Visage');
  console.log('visage',v.length/3,'reste',c.length/3)
}
const R={Chemise:.30,Pantalon:.40,Col:.4,Baskets:.6,Semelles:.5,Lacets:.6,Surpiqures:.5,Coutures:.5,Emmanchures:.5,Piqures:.5,Ordi:.35,Ballon:.6,Visage:.8,Reste:.5};
let n=0; for(const m of d.getRoot().listMeshes()) for(const p of m.listPrimitives()){const r=R[m.getName().replace(/\.\d+$/,'')]; if(r) simplifyPrimitive(p,{simplifier:MeshoptSimplifier,ratio:r,error:.004,lockBorder:/Visage|Reste/.test(m.getName())}); n+=p.getIndices().getCount()/3}
const big=/skin$/, mid=/scarf|eye|lash/;
for(const t of d.getRoot().listTextures()){const s=t.getName()+t.getURI(); const w=/skin(?!_mr)/.test(s)?1536:/skin_mr|_n|lash/.test(s)?256:/pants/.test(s)?512:384; let i=sharp(Buffer.from(t.getImage())); t.setImage(await i.resize(w,w,{fit:'inside',withoutEnlargement:true}).webp({quality:/_n/.test(s)?76:82}).toBuffer()).setMimeType('image/webp')}
const {EXTTextureWebP}=await import('@gltf-transform/extensions'); d.createExtension(EXTTextureWebP).setRequired(true);
await d.transform(prune({keepAttributes:false}),meshopt({encoder:MeshoptEncoder,level:'high',quantizationVolume:'scene',quantizePosition:16,quantizeNormal:8,quantizeTexcoord:12}));
await io.write(out,d); console.log(Math.round(n),'triangles',(fs.statSync(out).size/1e6).toFixed(2),'Mo');
