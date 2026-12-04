import { Gallery } from "../v2/gallery.js";

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export class Weaving {
  constructor(section) {
    this.section=section;
    this.canvas=section.querySelector("#weave-canvas");
    this.cameraButton=section.querySelector("#weave-camera");
    this.video=section.querySelector("video");
    this.preview=section.querySelector(".weave-preview");
    this.status=section.querySelector("#weave-status");
    this.hands=[];
    this.session=0;
    this.selected=0;
    this.rx=0;
    this.ry=0;
    this.spread=0;
    this.visible=false;
    this.cameraButton.addEventListener("click",()=>{
      if(this.stream || this.starting) this.stopCamera();
      else Gallery.prototype.startCamera.call(this);
    });
    const names=["植物纹","器物纹","几何纹","自然物象纹"];
    names.forEach((name,i)=>{
      const button=document.createElement("button");
      button.textContent=`${i+1} ${name}`;
      button.setAttribute("aria-pressed",String(i===0));
      button.addEventListener("click",()=>this.select(i));
      section.querySelector(".weave-patterns").append(button);
    });
    this.canvas.addEventListener("pointerdown",event=>{
      if(event.button!==0 || !event.isPrimary) return;
      this.pointer={x:event.clientX,y:event.clientY,rx:this.rx,ry:this.ry};
      this.canvas.setPointerCapture(event.pointerId);
    });
    this.canvas.addEventListener("pointermove",event=>{
      if(!this.pointer) return;
      this.ry=this.pointer.ry+(event.clientX-this.pointer.x)/200;
      this.rx=this.pointer.rx+(event.clientY-this.pointer.y)/200;
    });
    for(const name of ["pointerup","pointercancel"]) this.canvas.addEventListener(name,()=>{this.pointer=null;});
    this.canvas.addEventListener("wheel",event=>{
      event.preventDefault();
      this.spread=clamp(this.spread+event.deltaY*.001,0,1);
    },{passive:false});
    window.addEventListener("keydown",event=>{
      if(this.visible && event.key==="1") {event.preventDefault();this.select((this.selected+1)%4);}
    });
    document.addEventListener("visibilitychange",()=>{if(document.hidden)this.stopCamera();});
    window.addEventListener("pagehide",()=>this.stopCamera());
    this.ready=null;
  }

  async init() {
    const gl=this.canvas.getContext("webgl",{alpha:true,antialias:true,premultipliedAlpha:false});
    if(!gl) throw new Error("WebGL unavailable");
    this.gl=gl;
    const shader=(type,source)=>{
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    const program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,`
      precision mediump float;
      attribute vec2 uv;
      uniform float aspect,rx,ry,spread,time,pixel;
      varying vec2 tex;
      varying float light;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        tex=uv;
        float n=hash(uv);
        vec3 p=vec3((uv.x-.5)*1.8,(.5-uv.y)*2.4,sin(uv.x*32.+time)*.025);
        p+=vec3(sin(n*45.),cos(n*37.),sin(n*54.))*spread*.75;
        p.y+=sin(uv.x*70.+time*.7)*spread*.08;
        p.yz=mat2(cos(rx),-sin(rx),sin(rx),cos(rx))*p.yz;
        p.xz=mat2(cos(ry),-sin(ry),sin(ry),cos(ry))*p.xz;
        float perspective=3.5/(3.5-p.z);
        gl_Position=vec4(p.x/aspect*perspective,p.y*perspective*.72,0.,1.);
        gl_PointSize=pixel*mix(1.8,2.9,spread)*perspective;
        light=1.+spread*.25;
      }`));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
      precision mediump float;
      uniform sampler2D image;
      uniform float spread,pass;
      varying vec2 tex;
      varying float light;
      void main(){
        vec4 color=texture2D(image,tex);
        if(pass<.5){gl_FragColor=vec4(color.rgb*1.2,color.a*.85);return;}
        float d=length(gl_PointCoord-.5);
        if(d>.72)discard;
        float glow=smoothstep(.72,.15,d)*.3;
        gl_FragColor=vec4(color.rgb*light,glow*color.a);
      }`));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    this.program=program;
    this.uniforms={};
    for(const name of ["aspect","rx","ry","spread","time","pixel","pass"])this.uniforms[name]=gl.getUniformLocation(program,name);
    const coords=[];
    const lines=[];
    for(let y=0;y<112;y++)for(let x=0;x<84;x++){
      const u=x/83,v=y/111;
      coords.push(u,v);
      if(x<83)lines.push(u,v,(x+1)/83,v);
      if(y<111)lines.push(u,v,u,(y+1)/111);
    }
    this.count=coords.length/2;
    this.lineCount=lines.length/2;
    this.points=gl.createBuffer();
    this.lines=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,this.lines);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(lines),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.points);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(coords),gl.STATIC_DRAW);
    this.uv=gl.getAttribLocation(program,"uv");
    gl.enableVertexAttribArray(this.uv);gl.vertexAttribPointer(this.uv,2,gl.FLOAT,false,0,0);
    this.textures=await Promise.all([1,2,3,4].map(async n=>{
      const image=new Image();image.src=new URL(`./assets/weave-${n}.webp`,import.meta.url);
      await image.decode();
      const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      return texture;
    }));
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    this.section.dataset.ready="true";
  }

  select(index) {
    this.selected=index;
    this.section.dataset.pattern=String(index+1);
    [...this.section.querySelector(".weave-patterns").children].forEach((button,i)=>button.setAttribute("aria-pressed",String(i===index)));
  }
  setVisible(value) {
    this.visible=value;
    this.section.hidden=!value;
    cancelAnimationFrame(this.frame);
    if(!value){this.stopCamera();return;}
    if(!this.ready) {
      this.status.textContent="正在加载编织纹样…";
      this.ready=this.init().then(()=>{
        if(!this.stream && !this.starting) this.status.textContent="移动手掌旋转织锦，张合手指控制扩散。也可拖动、滚轮操作，按 1 切换纹样。";
      }).catch(error=>{
        this.status.textContent="编织画面加载失败，请刷新页面重试。";
        console.error(error);
      });
    }
    this.ready.then(()=>{
      if(!this.visible || !this.textures)return;
      const loop=time=>{
        if(!this.visible)return;
        this.draw(time);
        this.frame=requestAnimationFrame(loop);
      };
      this.frame=requestAnimationFrame(loop);
    });
  }
  draw(time) {
    const gl=this.gl;
    const ratio=Math.min(devicePixelRatio,2);
    const w=Math.round(this.canvas.clientWidth*ratio),h=Math.round(this.canvas.clientHeight*ratio);
    if(this.canvas.width!==w || this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
    gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.program);gl.bindTexture(gl.TEXTURE_2D,this.textures[this.selected]);
    const values={aspect:w/h,rx:this.rx,ry:this.ry,spread:this.spread,time:time*.001,pixel:h/420};
    for(const [key,value]of Object.entries(values))gl.uniform1f(this.uniforms[key],value);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.lines);gl.vertexAttribPointer(this.uv,2,gl.FLOAT,false,0,0);
    gl.uniform1f(this.uniforms.pass,0);gl.drawArrays(gl.LINES,0,this.lineCount);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.points);gl.vertexAttribPointer(this.uv,2,gl.FLOAT,false,0,0);
    gl.uniform1f(this.uniforms.pass,1);
    gl.drawArrays(gl.POINTS,0,this.count);
  }
  processHands(result) {
    const hand=result.landmarks[0];
    this.section.dataset.handCount=String(result.landmarks.length);
    if(!hand){this.status.textContent="将手掌放入镜头，移动手掌旋转，张合拇指与食指控制扩散。";return;}
    const x=1-(hand[4].x+hand[8].x)/2;
    const y=(hand[4].y+hand[8].y)/2;
    this.ry+=((x-.5)*3.49-this.ry)*.2;
    this.rx+=((.5-y)*1.745-this.rx)*.2;
    const pinch=Math.hypot(hand[4].x-hand[8].x,hand[4].y-hand[8].y);
    this.spread+=(clamp(pinch*4,0,1)-this.spread)*.2;
    this.status.textContent="手势已识别。移动手掌旋转，张开手指扩散，捏合聚拢。按 1 切换纹样。";
  }
  stopCamera() {
    Gallery.prototype.stopCamera.call(this);
    this.cameraButton.textContent="开启编织手势";
    this.status.textContent="移动手掌旋转织锦，张合手指控制扩散。也可拖动、滚轮操作，按 1 切换纹样。";
  }
}
