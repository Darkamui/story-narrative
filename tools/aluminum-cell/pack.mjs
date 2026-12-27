/* global process, console, Buffer */
// geometry only GLB + layout + stones + separate WebP textures in two sizes
import {createRequire} from 'module';import {pathToFileURL} from 'url';import fs from 'fs';
const rq=createRequire(import.meta.url);const im=n=>import(pathToFileURL(rq.resolve(n)).href);
const {NodeIO}=await im('@gltf-transform/core');const X=await im('@gltf-transform/extensions');const F=await im('@gltf-transform/functions');
const sharp=rq('sharp');const {MeshoptEncoder,MeshoptDecoder}=await im('meshoptimizer');await MeshoptEncoder.ready;
const O='cell/out/',what=process.argv.slice(2);
if(what.includes('geo')){
const io=new NodeIO().registerExtensions(X.ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const doc=await io.read('cell/geo.glb'),root=doc.getRoot();let bad=0;
for(const m of root.listMeshes())for(const p of m.listPrimitives()){const t=p.getAttribute('TANGENT');if(m.getName().match(/bath|metal/)||p.getMaterial()?.getName()==='web_m'){p.setAttribute('TEXCOORD_0',null).setAttribute('TANGENT',null);continue}
 if(!t)continue;const v=[];for(let i=0;i<t.getCount();i++){t.getElement(i,v);if(!(Math.abs(Math.hypot(v[0],v[1],v[2])-1)<.05)){t.setElement(i,[1,0,0,1]);bad++}}}
console.log('MARK fixed tangents',bad,'meshes',root.listMeshes().length);
await doc.transform(F.weld(),F.reorder({encoder:MeshoptEncoder}),F.quantize({quantizePosition:15,quantizeNormal:10,quantizeTexcoord:15,quantizeColor:8}));
doc.createExtension(X.EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:X.EXTMeshoptCompression.EncoderMethod.FILTER});
await io.write(O+'cell.glb',doc);
const L=JSON.parse(fs.readFileSync('cell/layout.json','utf8')),own=[...new Set(L.rocks.map(r=>r[12]).filter(Boolean))].sort();
L.rocks.sort((a,b)=>a[0]-b[0]||b[11]-a[11]);
const max=Math.max(...L.rocks.flatMap(r=>r.slice(8,11)));const a=new Int16Array(L.rocks.length*12);
L.rocks.forEach((r,i)=>a.set([r[0],...r.slice(1,4).map(x=>Math.round(x*1000)),...r.slice(4,8).map(x=>Math.round(x*32767)),...r.slice(8,11).map(x=>Math.round(x/max*32767)),own.indexOf(r[12])],i*12));
fs.writeFileSync(O+'stones.bin',Buffer.from(a.buffer));fs.copyFileSync('cell/vis.bin',O+'vis.bin');
fs.writeFileSync(O+'layout.json',JSON.stringify({types:Object.fromEntries(Object.entries(L.types).map(([k,v])=>[k,v.sheet])),parts:L.inst.map(i=>[i.n,i.t,...i.p.map(x=>+x.toFixed(4)),i.r]),stones:{scale:max,owners:own},vis:L.vis}));
}
const set=async(k,n,px,q)=>{const f=`cell/tex/${k}_${n}.png`,s=sharp(f),m=await s.metadata();px=Math.min(px,m.width);
 await s.resize(px,px,{kernel:'lanczos3'}).webp(n==='col'?{quality:q}:{quality:q,smartSubsample:true}).toFile(`${O}${k}_${n}_${px}.webp`)};
await Promise.all(what.filter(w=>w.length===1).flatMap(k=>k==='b'||k==='a'?[set(k,'col',2048,84),set(k,'nrm',2048,84),set(k,'orm',1024,80),set(k,'col',512,78),set(k,'nrm',512,78),set(k,'orm',512,74)]
 :[set(k,'col',4096,80),set(k,'col',2048,80),set(k,'nrm',2048,84),set(k,'orm',2048,76),set(k,'col',1024,74),set(k,'nrm',1024,76),set(k,'orm',1024,72)]));
for(const f of fs.readdirSync(O))console.log(f,(fs.statSync(O+f).size/1e6).toFixed(2));
