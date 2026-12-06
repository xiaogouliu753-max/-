import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const metadata=JSON.parse(await readFile(new URL('./assets/animations.json',import.meta.url)));
const sources=JSON.parse(await readFile(new URL('./assets/sources.json',import.meta.url)));
for(const [key,file,frames,duration]of [['home','home.gif',82,8200],['immerse','immerse.gif',53,5300]]){
 const original=await readFile(new URL('./assets/'+file,import.meta.url));
 assert.equal(createHash('sha256').update(original).digest('hex'),sources[key].sha256);
 assert.equal(metadata[key].frames,frames);assert.equal(metadata[key].durations.reduce((a,b)=>a+b,0),duration);
 const [x,y,w,h]=metadata[key].crop;assert(x>=0&&y>=0&&x+w<=metadata[key].width&&y+h<=metadata[key].height);
}
for(const [key,file]of [['title','home-title.png'],['background','home-background.png']]){
 const bytes=await readFile(new URL('./assets/'+file,import.meta.url));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),sources[key].sha256);
}
console.log('PASS: original home/immersion GIF and title/background PNG hashes, frame counts, durations, crop bounds.');
