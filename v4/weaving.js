import { Gallery } from '../v2/gallery.js';
import { LoomRenderer } from './loom-renderer.js';
import { handControl, GestureSignal, clamp } from './weave-input.js';
export class Weaving {
 constructor(section){
  this.section=section;this.canvas=section.querySelector('#weave-canvas');this.cameraButton=section.querySelector('#weave-camera');this.video=section.querySelector('video');this.preview=section.querySelector('.weave-preview');this.status=section.querySelector('#weave-status');
  this.session=0;this.selected=0;this.rx=0;this.ry=0;this.spread=0;this.visible=false;this.signal=new GestureSignal();this.input=handControl(null);this.hands=[];
  this.cameraButton.addEventListener('click',()=>{this.section.classList.add('guide-complete');if(this.stream||this.starting)this.stopCamera();else this.startCamera();});
  ['植物纹','器物纹','几何纹','自然物象纹'].forEach((name,i)=>{const b=document.createElement('button');b.textContent=`${i+1} ${name}`;b.setAttribute('aria-pressed',String(i===0));b.addEventListener('click',()=>this.select(i));section.querySelector('.weave-patterns').append(b);});
  this.canvas.addEventListener('pointerdown',event=>{if(event.button!==0||!event.isPrimary)return;this.fixed=null;this.pointer={x:event.clientX,y:event.clientY,rx:this.rx,ry:this.ry};this.canvas.setPointerCapture(event.pointerId);this.section.classList.add('guide-complete');});
  this.canvas.addEventListener('pointermove',event=>{if(!this.pointer)return;this.ry=clamp(this.pointer.ry+(event.clientX-this.pointer.x)/200,-Math.PI,Math.PI);this.rx=clamp(this.pointer.rx+(event.clientY-this.pointer.y)/200,-Math.PI/2,Math.PI/2);});
  for(const name of ['pointerup','pointercancel'])this.canvas.addEventListener(name,()=>{this.pointer=null;});
  this.canvas.addEventListener('wheel',event=>{event.preventDefault();this.fixed=null;this.spread=clamp(this.spread+event.deltaY*.0003,0,2);this.section.classList.add('guide-complete');},{passive:false});
  window.addEventListener('keydown',event=>{if(this.visible&&event.key==='1'){event.preventDefault();this.select((this.selected+1)%4);}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)this.stopCamera();});window.addEventListener('pagehide',()=>this.stopCamera());
 }
 async init(){this.renderer=new LoomRenderer();await this.renderer.init(this.canvas);this.section.dataset.ready='true';this.section.classList.add('loaded');this.status.textContent='移动手掌旋转，张合拇指与食指展开经纬。也可拖动、滚轮操作，按 1 切换纹样。';}
 select(index){this.selected=index;this.section.dataset.pattern=String(index+1);[...this.section.querySelector('.weave-patterns').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));}
 setVisible(value){const generation=this.generation=(this.generation??0)+1;this.visible=value;this.section.hidden=!value;cancelAnimationFrame(this.frame);if(!value){this.stopCamera();return;}if(!this.ready){this.status.textContent='正在加载原生经纬线束…';this.ready=this.init().catch(error=>{this.ready=null;this.status.textContent='编织素材加载失败，请离开此步骤后重试。';console.error(error);});}this.ready.then(()=>{if(generation!==this.generation||!this.visible||!this.renderer?.textures)return;const loop=time=>{if(generation!==this.generation||!this.visible)return;if(!this.lastDraw||time-this.lastDraw>=32){this.draw(time);this.lastDraw=time;}this.frame=requestAnimationFrame(loop);};this.frame=requestAnimationFrame(loop);});}
 draw(time){
  if(this.stream){const control=this.signal.update(this.input,time/1000);this.rx=control.rx;this.ry=control.ry;this.spread=control.distance;}
  const amplitude=this.fixed?.amplitude??Math.max(0,this.spread*10+Math.sin(time/1000)*.02+.06);
  this.renderer.draw(amplitude,this.fixed?.rx??this.rx,this.fixed?.ry??this.ry,this.selected);
  Object.assign(this.section.dataset,{amplitude:String(amplitude),rotationX:String(this.rx),rotationY:String(this.ry)});
 }
 setFixedState({amplitude=.06,rx=0,ry=0,pattern=0}){this.fixed={amplitude,rx,ry};this.select(pattern);this.renderer.draw(amplitude,rx,ry,pattern);}
 processHands(result){this.input=handControl(result.landmarks[0]);this.section.dataset.handCount=String(result.landmarks.length);this.status.textContent=this.input.active?'手势已识别。移动手掌旋转，张合拇指与食指展开或收拢经纬。':'将手掌放入镜头，移动手掌旋转，张合拇指与食指展开经纬。';}
 async startCamera(){
  if(!navigator.mediaDevices?.getUserMedia){this.status.textContent='请使用 HTTPS 页面和支持摄像头的浏览器。';return;}
  const current=++this.session;this.starting=true;this.fixed=null;this.cameraButton.textContent='取消开启';this.status.textContent='请允许摄像头访问，正在准备手势识别…';
  try{
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
   if(current!==this.session||!this.visible){stream.getTracks().forEach(t=>t.stop());return;}this.stream=stream;this.video.srcObject=stream;await this.video.play();this.preview.hidden=false;
   if(!this.model){const{FilesetResolver,HandLandmarker}=await import('../v2/vendor/vision_bundle.mjs');const vision=await FilesetResolver.forVisionTasks(new URL('../v2/vendor/wasm',import.meta.url).href);const options={baseOptions:{modelAssetPath:new URL('../v2/vendor/hand_landmarker.task',import.meta.url).href,delegate:'GPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.55,minHandPresenceConfidence:.5,minTrackingConfidence:.5};let model;try{model=await HandLandmarker.createFromOptions(vision,options);}catch{options.baseOptions.delegate='CPU';model=await HandLandmarker.createFromOptions(vision,options);}if(current!==this.session){model.close();return;}this.model=model;}
   if(current!==this.session)return;this.starting=false;this.cameraButton.textContent='关闭摄像头';this.lastFrame=-1;this.lastDetection=0;this.signal=new GestureSignal();
   const loop=time=>{if(current!==this.session||!this.stream)return;if(time-this.lastDetection>30&&this.video.readyState>=2&&this.video.currentTime!==this.lastFrame){this.lastDetection=time;this.lastFrame=this.video.currentTime;try{this.processHands(this.model.detectForVideo(this.video,time));}catch(error){this.stopCamera();this.status.textContent='手势识别中断，请重新开启。';console.error(error);return;}}this.cameraFrame=requestAnimationFrame(loop);};this.cameraFrame=requestAnimationFrame(loop);
  }catch(error){if(current!==this.session)return;this.stopCamera();this.status.textContent=error.name==='NotAllowedError'?'摄像头权限未开启，也可拖动和滚轮操作。':'摄像头未能启动，请检查设备后重试。';}
 }
 stopCamera(){Gallery.prototype.stopCamera.call(this);this.input=handControl(null);this.rx=0;this.ry=0;this.spread=0;this.signal=new GestureSignal();this.cameraButton.textContent='开启编织手势';this.status.textContent='移动手掌旋转，张合手指展开经纬。也可拖动、滚轮操作，按 1 切换纹样。';}
}
