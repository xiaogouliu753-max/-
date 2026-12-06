import { AnimationPlayer } from './player.js';
import { scenes, dyes } from './scenes.js';
import { Gallery } from '../v2/gallery.js';
import { Weaving } from '../v4/weaving.js';
import { Home } from './home.js';
const craft=document.querySelector('#craft'), composition=document.querySelector('.composition');
const silk=document.querySelector('.silk'), image=silk.querySelector('img'), canvas=silk.querySelector('canvas');
const caption=document.querySelector('.caption'), guide=document.querySelector('.interaction-guide');
const back=document.querySelector('#back'), restart=document.querySelector('#restart'), hint=document.querySelector('#hint');
const vats=document.querySelector('.vats'), loadError=document.querySelector('#load-error');
const metadata=await fetch('./assets/animations.json').then(r=>{if(!r.ok)throw Error('Animation metadata unavailable');return r.json();});
const player=new AnimationPlayer(canvas,metadata), weaving=new Weaving(document.querySelector('#weaving'));
let gallery,index=0,token=0,busy=false,played=false,dye=0,phase=0,progress=0,drag,suppressClick=false;
const history=[], captions=new Map();
const home=new Home(document.querySelector('#home'),metadata,async()=>{
 history.length=0;index=0;played=false;dye=0;phase=0;
 await selectTab('craft');silk.focus({preventScroll:true});
});
const drawer=document.querySelector('.process-drawer'), toggle=drawer.querySelector('button'), processList=document.querySelector('#process-list');
function openDrawer(value){drawer.classList.toggle('open',value);toggle.setAttribute('aria-expanded',String(value));processList.inert=!value;}
let pinned=false;
function closeDrawer(){pinned=false;openDrawer(false);}
for(const name of ['pointerenter','focusin'])drawer.addEventListener(name,()=>openDrawer(true));
drawer.addEventListener('pointerleave',()=>{if(!pinned&&!drawer.contains(document.activeElement))openDrawer(false);});
drawer.addEventListener('focusout',event=>{if(!pinned&&!drawer.contains(event.relatedTarget))openDrawer(false);});
toggle.addEventListener('click',()=>{pinned=!pinned;openDrawer(pinned);});
document.addEventListener('pointerdown',event=>{if(!drawer.contains(event.target))closeDrawer();});
document.addEventListener('keydown',event=>{if(event.key==='Escape'){closeDrawer();toggle.focus();openDrawer(false);}});
scenes.forEach((scene,i)=>{const li=document.createElement('li'),button=document.createElement('button');button.textContent=scene.title;button.dataset.step=i;button.addEventListener('click',()=>{history.push(snapshot());index=i;played=false;phase=0;dye=0;selectTab('craft');closeDrawer();});li.append(button);processList.querySelector('ol').append(li);});
function place(node,[x,y,w,h]){Object.assign(node.style,{left:`${x/72.48}%`,top:`${y/36}%`,width:`${w/72.48}%`,height:`${h/36}%`});}
function loadCaption(scene){if(!captions.has(scene.caption.file)){const img=new Image();img.src=new URL('../v2/assets/'+scene.caption.file,import.meta.url);captions.set(scene.caption.file,img.decode().then(()=>img).catch(e=>{captions.delete(scene.caption.file);throw e;}));}return captions.get(scene.caption.file);}
function fadeIn(node){node.classList.remove('visible');void node.offsetWidth;requestAnimationFrame(()=>{if(!craft.hidden)node.classList.add('visible');});}
function dismissGuide(){guide.hidden=true;guide.classList.remove('visible');}
function setBusy(value){busy=value;silk.classList.toggle('busy',value);silk.setAttribute('aria-disabled',String(value));if(value)dismissGuide();}
function updateGuide(){
  if(busy||scenes[index].weaving||craft.hidden)return;
  const scene=scenes[index];let x=60,y=56,text='点击';
  if(scene.drag){text='按住鼠标，向左拖动';x=65;y=58;}
  if(scene.split!==undefined&&!played){x=phase===0?24:88;y=54;text=phase===0?'点击左侧，捆束丝线':'点击右侧，完成捆束';}
  if(scene.dye){if(dye<dyes.length){x=(5660+280)/72.48;y=(600+dye*420+260)/36;text=`点击${dyes[dye].name}色染缸`;}else{x=50;y=53;text='点击中间染经，继续';}}
  guide.style.left=x+'%';guide.style.top=y+'%';guide.classList.toggle('drag-guide',Boolean(scene.drag));
  guide.querySelector('img').src=scene.drag?'../v3/assets/drag-guide.png':'../v3/assets/click-guide.png';guide.querySelector('span').textContent=text;
  guide.hidden=false;fadeIn(guide);
}
function updateVats(){[...vats.children].forEach((button,i)=>{button.disabled=busy||i!==dye;button.classList.toggle('current',!busy&&i===dye);button.classList.toggle('done',i<dye);});hint.textContent=dye<dyes.length?`点击${dyes[dye].name}色染缸`:'染色完成，点击中间染经继续';}
function selectTab(tab){player.stop();token++;drag=null;for(const b of document.querySelectorAll('[data-tab]')){b.setAttribute('aria-pressed',String(b.dataset.tab===tab));document.getElementById(b.dataset.tab).hidden=b.dataset.tab!==tab;}if(tab==='gallery'&&!gallery)gallery=new Gallery(document.querySelector('#gallery'));gallery?.setVisible(tab==='gallery');weaving.setVisible(tab==='craft'&&!!scenes[index].weaving);home.setVisible(tab==='home');if(tab==='craft')return render();dismissGuide();}
for(const button of document.querySelectorAll('[data-tab]')){
 const entry=window.craftLayout.navigation[button.dataset.tab];button.style.left=`${(entry.hit[0]+764)/72.48}%`;button.style.width=`${entry.hit[1]/72.48}%`;
 for(const [selected,item]of [[false,entry.normal],[true,entry.selected]]){const img=new Image();img.src='../assets/'+item.file;img.alt='';img.dataset.selected=selected;const[x,y,w,h]=item.rect;Object.assign(img.style,{left:`${(x-entry.hit[0])/entry.hit[1]*100}%`,top:`${y/440*100}%`,width:`${w/entry.hit[1]*100}%`,height:`${h/440*100}%`});button.append(img);}
 button.addEventListener('click',()=>selectTab(button.dataset.tab));
}
for(const[i,color]of dyes.entries()){const button=document.createElement('button');button.className='vat';button.setAttribute('aria-label',color.name+'色染缸');const img=new Image();img.src='../v2/assets/染缸'+color.name+'.webp';img.alt='';button.append(img);place(button,[5660,600+i*420,560,456]);button.addEventListener('click',()=>applyDye(i));vats.append(button);}
function snapshot(){return{index,played,dye,phase};}
function fail(error){console.error(error);setBusy(false);loadError.hidden=false;}
async function render(){
 const current=++token;player.stop();for(const a of silk.getAnimations())a.cancel();setBusy(true);loadError.hidden=true;hint.textContent='正在加载工艺素材…';
 const scene=scenes[index],isWeaving=!!scene.weaving;craft.dataset.step=index;craft.dataset.title=scene.title;craft.dataset.phase=phase;
 processList.querySelectorAll('li button').forEach((b,i)=>{if(i===index)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
 weaving.setVisible(isWeaving);for(const node of[composition,document.querySelector('.fan'),document.querySelector('.textile')])node.hidden=isWeaving;
 restart.hidden=!isWeaving;back.disabled=history.length===0;
 if(isWeaving){caption.classList.remove('visible');hint.textContent='选择纹样，移动手掌旋转，张合手指展开经纬';setBusy(false);return;}
 document.querySelector('.textile').style.backgroundImage=`url('../v2/assets/background-${scene.bg}.webp')`;
 silk.classList.toggle('drag',!!scene.drag);silk.classList.remove('dragging');vats.hidden=!scene.dye;
 image.hidden=!!scene.animation;canvas.hidden=!scene.animation;silk.setAttribute('aria-label',scene.drag?'按住蚕茧向左拖动，也可以按回车继续':`点击查看${scene.title}`);
 try{
  const captionPromise=loadCaption(scene);
  if(scene.object){place(silk,scene.object.rect);image.src=new URL(scene.object.file,import.meta.url);await image.decode();if(scene.drag){progress=index===0?0:.55;setRibbon(progress);}}
  else{place(silk,scene.animation.rect);let frame=scene.animation.first;if(scene.dye)frame=dye?dyes[dye-1].range[1]:0;else if(played)frame=scene.animation.last??metadata[scene.animation.key].frames-1;else if(scene.split!==undefined&&phase===1)frame=scene.split;await player.still(scene.animation.key,frame);}
  const img=await captionPromise;if(current!==token)return;
  if(scene.drop)await silk.animate([{transform:'translateY(-140%)'},{transform:'translateY(0)'}],{duration:650,easing:'ease-out'}).finished;
  if(current!==token)return;
  caption.src=img.src;caption.alt=scene.title;place(caption,scene.caption.rect);fadeIn(caption);setBusy(false);
  hint.textContent=scene.drag?'按住素材，从右向左拖动':scene.split!==undefined&&!played?(phase===0?'先点击左侧捆束丝线':'左侧已捆好，再点击右侧'):scene.animation&&!played?'点击工艺素材，观看变化':'点击工艺素材，继续下一步';
  if(scene.dye)updateVats();updateGuide();
 }catch(error){if(current===token)fail(error);}
}
function moveNext(){if(index===scenes.length-1)return;history.push(snapshot());index++;played=false;phase=0;if(scenes[index].dye)dye=0;render();}
async function activate(event){
 if(busy||drag||suppressClick){suppressClick=false;return;}const scene=scenes[index];
 if(scene.drag){if(event.detail===0)moveNext();return;}
 if(scene.dye&&dye<dyes.length)return;
 if(scene.split!==undefined&&!played&&event.detail!==0){const bounds=composition.getBoundingClientRect();const left=event.clientX<bounds.left+bounds.width*.56;if(left!==(phase===0))return;}
 dismissGuide();
 if(scene.animation&&!played&&!scene.dye){
  const previous=snapshot(),current=token;setBusy(true);const{key,first,last}=scene.animation;
  const start=scene.split!==undefined&&phase===1?scene.split+1:first,end=scene.split!==undefined&&phase===0?scene.split:last??metadata[key].frames-1;
  try{const done=await player.play(key,start,end);if(!done||current!==token)return;history.push(previous);if(scene.split!==undefined&&phase===0){phase=1;craft.dataset.phase=phase;hint.textContent='左侧已捆好，请点击右侧';}else{played=true;phase=scene.split!==undefined?2:0;craft.dataset.phase=phase;hint.textContent='点击工艺素材，继续下一步';}setBusy(false);back.disabled=false;updateGuide();}catch(error){if(current===token)fail(error);}return;
 }
 moveNext();
}
async function applyDye(selected){if(busy||selected!==dye)return;const previous=snapshot(),current=token;setBusy(true);updateVats();hint.textContent=`${dyes[selected].name}色染经中`;try{const[first,last]=dyes[selected].range;const done=await player.play('colors',first,last);if(!done||current!==token)return;history.push(previous);dye++;setBusy(false);back.disabled=false;updateVats();updateGuide();}catch(error){if(current===token)fail(error);}}
back.addEventListener('click',()=>{const previous=history.pop();if(!previous)return;({index,played,dye,phase}=previous);render();});
restart.addEventListener('click',()=>{index=0;played=false;dye=0;phase=0;history.length=0;render();});loadError.addEventListener('click',render);
silk.addEventListener('pointerdown',event=>{if(busy||!event.isPrimary||event.button!==0||!scenes[index].drag)return;drag={id:event.pointerId,x:event.clientX,start:progress,moved:false};silk.setPointerCapture(event.pointerId);silk.classList.add('dragging');});
silk.addEventListener('pointermove',event=>{if(!drag||event.pointerId!==drag.id)return;const distance=drag.x-event.clientX;drag.moved||=Math.abs(distance)>3;if(drag.moved)dismissGuide();progress=Math.max(0,Math.min(1,drag.start+distance/(composition.clientWidth*.34)));setRibbon(progress);const next=progress>=.55?1:0;if(index!==next){if(next===1)history.push({index:0,played:false,dye:0,phase:0});else if(history.at(-1)?.index===0)history.pop();index=next;craft.dataset.step=index;craft.dataset.title=scenes[index].title;const current=token;loadCaption(scenes[index]).then(img=>{if(current!==token||index!==next)return;caption.src=img.src;caption.alt=scenes[index].title;place(caption,scenes[index].caption.rect);fadeIn(caption);}).catch(fail);back.disabled=history.length===0;}});
function setRibbon(value){const a=scenes[0].object.rect,b=scenes[1].object.rect;place(silk,a.map((n,i)=>n+(b[i]-n)*value));}
function finishDrag(event){if(drag?.id!==event.pointerId)return;suppressClick=drag.moved;drag=null;silk.classList.remove('dragging');if(progress===1)moveNext();}
silk.addEventListener('pointerup',finishDrag);silk.addEventListener('pointercancel',finishDrag);silk.addEventListener('click',activate);
selectTab('home');
export { weaving, home };
