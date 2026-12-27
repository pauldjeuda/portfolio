// Allege le modele 3D : textures en WebP, maillages simplifies, donnees compressees
import {NodeIO} from '@gltf-transform/core'; import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplifyPrimitive,prune,dedup,resample,textureCompress,meshopt} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'fs';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const [src,out]=process.argv.slice(2), d=await io.read(src);
await d.transform(dedup(),weld(),resample());
const R={Chemise:.42,Pantalon:.55,Col:.4,Baskets:.6,Semelles:.5,Lacets:.6,Surpiqures:.5,Coutures:.5,Emmanchures:.5,Piqures:.5,Ordi:.6,Corps:.75};
let n=0; for(const m of d.getRoot().listMeshes()) for(const p of m.listPrimitives()){const r=R[m.getName().replace(/\.\d+$/,'')]; if(r) simplifyPrimitive(p,{simplifier:MeshoptSimplifier,ratio:r,error:.004,lockBorder:false}); n+=p.getIndices().getCount()/3}
const big=/skin$/, mid=/scarf|eye|lash/;
for(const t of d.getRoot().listTextures()){const s=t.getName()+t.getURI(); const w=/skin(?!_mr)/.test(s)?2048:/ballon/.test(s)?512:/skin_mr/.test(s)?512:/scarf/.test(s)?768:512; let i=sharp(Buffer.from(t.getImage())); t.setImage(await i.resize(w,w,{fit:'inside',withoutEnlargement:true}).webp({quality:/_n/.test(s)?82:86}).toBuffer()).setMimeType('image/webp')}
const {EXTTextureWebP}=await import('@gltf-transform/extensions'); d.createExtension(EXTTextureWebP).setRequired(true);
await d.transform(prune({keepAttributes:false}),meshopt({encoder:MeshoptEncoder,level:'high',quantizePosition:14,quantizeNormal:9,quantizeTexcoord:12}));
await io.write(out,d); console.log(Math.round(n),'triangles',(fs.statSync(out).size/1e6).toFixed(2),'Mo');
