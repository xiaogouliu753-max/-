import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {handControl,GestureSignal} from './weave-input.js';
import {scenes} from './scenes.js';
const meta=JSON.parse(await readFile(new URL('./assets/td-geometry.json',import.meta.url)));
const buffer=await readFile(new URL('./assets/td-positions.bin',import.meta.url));
const positions=new Float32Array(buffer.buffer,buffer.byteOffset,buffer.byteLength/4);
const uvBuffer=await readFile(new URL('./assets/td-uv.bin',import.meta.url));
const uv=new Float32Array(uvBuffer.buffer,uvBuffer.byteOffset,uvBuffer.byteLength/4);
assert.equal(positions.length,meta.amplitudes.length*meta.vertices*3);
assert.equal(meta.strands*meta.pointsPerStrand,meta.vertices);
let maxUVError=0;
for(let state=0;state<meta.amplitudes.length;state++)for(let i=0;i<meta.vertices;i++)for(let axis=0;axis<2;axis++){
 const expected=uv[(state*meta.vertices+i)*2+axis],value=positions[(state*meta.vertices+i)*3+axis];
 const bounds=meta.bounds[state];maxUVError=Math.max(maxUVError,Math.abs(expected-(value-bounds.min[axis])/(bounds.max[axis]-bounds.min[axis])));
}
assert(maxUVError<1e-6);
const hand=Array.from({length:21},()=>({x:.5,y:.5,z:0}));hand[4]={x:.2,y:.4,z:-.1};hand[8]={x:.3,y:.6,z:-.05};
const control=handControl(hand);assert(Math.abs(control.distance-Math.sqrt(.0525))<1e-12);assert.equal(control.x,.25);assert.equal(control.y,.5);
assert.deepEqual(handControl(null),{active:false,x:.5,y:.5,distance:0});
const signal=new GestureSignal();let output;for(let i=0;i<=240;i++)output=signal.update({...control,distance:1},i/60);
assert.equal(output.distance,2);assert.equal(output.rx,0);assert(Math.abs(output.ry+50*Math.PI/180)<1e-12);
for(let i=241;i<=480;i++)output=signal.update(handControl(null),i/60);
assert.equal(output.distance,0);assert.equal(output.rx,0);assert.equal(output.ry,0);
const nativeResponse=JSON.parse(await readFile(new URL('./assets/td-filter-response.json',import.meta.url)));
const measuredSignal=new GestureSignal();let maxFilterError=0;
for(const [time,expected]of nativeResponse){
 const result=measuredSignal.update({active:true,x:.5,y:.5,distance:time>=3?1:0},time);
 if(time>=3)maxFilterError=Math.max(maxFilterError,Math.abs(result.distance-Math.max(0,Math.min(2,expected))));
}
assert(maxFilterError<1e-6);
assert.equal(scenes[3].split,24);assert(!scenes.some(s=>['取丝晾干','解扎露白','排经上机','织造成布'].includes(s.title)));
console.log(JSON.stringify({result:'PASS',vertices:meta.vertices,strands:meta.strands,states:meta.amplitudes.length,maxUVError,maxFilterError,gesture:'3D pinch, measured native Gaussian response, rotation/remap/clamp, lost-hand reset',split:24}));
