import { stepResponse } from './assets/td-filter.js';
export const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
export function handControl(points){
 if(!points)return{active:false,x:.5,y:.5,distance:0};
 const a=points[4],b=points[8];
 return{active:true,x:(a.x+b.x)/2,y:1-(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y,(a.z??0)-(b.z??0))};
}
function response(age){if(age<=0)return 0;if(age>=2)return 1;const position=age*24,index=Math.floor(position);return stepResponse[index]+(stepResponse[index+1]-stepResponse[index])*(position-index);}
export class GestureSignal {
 constructor(){this.events=[];this.baseline=-.05/.95*3;this.lastRaw=this.baseline;this.lastTime=null;}
 update(input,time){
  if(this.lastTime!==null&&time<this.lastTime){this.events=[];this.baseline=-.05/.95*3;this.lastRaw=this.baseline;}
  this.lastTime=time;const raw=(input.distance-.05)/.95*3;
  if(raw!==this.lastRaw){this.events.push({time,delta:raw-this.lastRaw});this.lastRaw=raw;}
  while(this.events.length&&this.events[0].time<=time-2)this.baseline+=this.events.shift().delta;
  const value=this.events.reduce((sum,event)=>sum+event.delta*response(time-event.time),this.baseline);
  return{distance:clamp(value,0,2),rx:input.active?(50-input.y*100)*Math.PI/180:0,ry:input.active?(input.x*200-100)*Math.PI/180:0};
 }
}
