const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const clamp = (v,min,max) => Math.max(min,Math.min(max,v));

export class Gallery {
  constructor(section) {
    this.section = section;
    this.orbit = section.querySelector(".orbit");
    this.spotlight = section.querySelector(".spotlight");
    this.name = section.querySelector("#pattern-name");
    this.status = section.querySelector("#camera-status");
    this.cameraButton = section.querySelector("#camera");
    this.video = section.querySelector("video");
    this.overlay = section.querySelector(".camera-preview canvas");
    this.preview = section.querySelector(".camera-preview");
    this.rotation = 0;
    this.selected = 0;
    this.session = 0;
    this.visible = false;
    this.hands = [];
    this.init = this.load();
    this.cameraButton.addEventListener("click",() => {
      if (this.starting || this.stream) this.stopCamera();
      else this.startCamera();
    });
    section.querySelector("#previous-pattern").addEventListener("click",() => this.turn(-1));
    section.querySelector("#next-pattern").addEventListener("click",() => this.turn(1));
    section.querySelector("#close-pattern").addEventListener("click",() => { this.spotlight.hidden = true; });
    this.orbit.addEventListener("pointerdown",event => {
      if (event.button !== 0 || !event.isPrimary) return;
      this.ignoreClick = false;
      this.drag = { id:event.pointerId,x:event.clientX,rotation:this.rotation,moved:false };
    });
    this.orbit.addEventListener("pointermove",event => {
      if (!this.drag) return;
      const delta = event.clientX-this.drag.x;
      this.drag.moved ||= Math.abs(delta)>5;
      if(this.drag.moved && !this.orbit.hasPointerCapture(event.pointerId)) this.orbit.setPointerCapture(event.pointerId);
      this.rotation = this.drag.rotation+delta/this.orbit.clientWidth*Math.PI*2;
      this.layout();
    });
    this.orbit.addEventListener("pointerup",() => {
      this.ignoreClick = Boolean(this.drag?.moved);
      this.drag = null;
    });
    this.orbit.addEventListener("pointercancel",() => { this.drag = null; });
    window.addEventListener("resize",() => { if(this.cards) this.layout(); });
    document.addEventListener("visibilitychange",() => {
      if(document.hidden) this.stopCamera();
    });
    window.addEventListener("pagehide",() => this.stopCamera());
  }

  async load() {
    try {
      const response = await fetch(new URL("./assets/album.json",import.meta.url));
      if (!response.ok) throw new Error("Album unavailable");
      this.album = await response.json();
      this.cards = this.album.map((item,index) => {
        const button = document.createElement("button");
        button.className = "pattern";
        button.setAttribute("aria-label","查看"+item.name);
        const img = new Image();
        img.src = new URL("./assets/"+item.file,import.meta.url);
        img.alt = item.name;
        img.draggable = false;
        const label = document.createElement("span");
        label.textContent = item.name;
        button.append(img,label);
        button.addEventListener("click",() => {
          if (this.ignoreClick) { this.ignoreClick = false; return; }
          this.rotation = -index/this.album.length*Math.PI*2;
          this.layout();
          this.open();
        });
        this.orbit.append(button);
        return button;
      });
      this.layout();
    } catch(error) {
      this.status.textContent = "相册素材加载失败，请刷新页面重试。";
      console.error(error);
    }
  }

  layout() {
    if (!this.cards) return;
    const n = this.cards.length;
    const radius = this.orbit.clientWidth*.37;
    this.selected = ((Math.round(-this.rotation/(Math.PI*2)*n)%n)+n)%n;
    for (const [i,card] of this.cards.entries()) {
      const angle = this.rotation+i/n*Math.PI*2;
      const depth = Math.cos(angle);
      const x = Math.sin(angle)*radius;
      const y = -depth*Math.min(90,this.orbit.clientHeight*.22);
      const scale = .5+(depth+1)*.25;
      card.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) scale(${scale}) rotate(${-Math.sin(angle)*5}deg)`;
      card.style.zIndex = String(Math.round((depth+1)*100));
      card.style.opacity = String(.42+(depth+1)*.29);
      card.setAttribute("aria-current",String(i === this.selected));
    }
    this.name.textContent = this.album[this.selected].name;
    this.section.dataset.selected = String(this.selected);
    if (!this.spotlight.hidden) this.updateSpotlight();
  }

  turn(delta) {
    if (!this.cards) return;
    this.rotation -= delta/this.cards.length*Math.PI*2;
    this.layout();
  }

  updateSpotlight() {
    const item = this.album[this.selected];
    const image = this.spotlight.querySelector("img");
    image.src = new URL("./assets/"+item.file,import.meta.url);
    image.alt = item.name;
    this.spotlight.querySelector("figcaption").textContent = item.name;
  }

  open() {
    if (!this.album) return;
    this.spotlight.hidden = false;
    this.updateSpotlight();
  }

  setVisible(value) {
    this.visible = value;
    if(value) this.init.then(() => this.layout());
    else this.stopCamera();
  }

  async startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      this.status.textContent = "此浏览器无法开启摄像头。请用 HTTPS 页面和支持摄像头的浏览器打开。";
      return;
    }
    const current = ++this.session;
    this.starting = true;
    this.cameraButton.textContent = "取消开启";
    this.status.textContent = "请允许摄像头访问，正在准备手势识别…";
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:"user",width:{ideal:640},height:{ideal:480} },audio:false });
      if (current !== this.session || !this.visible) { stream.getTracks().forEach(track => track.stop()); return; }
      this.stream = stream;
      this.video.srcObject = stream;
      await this.video.play();
      this.preview.hidden = false;
      if (!this.model) {
        const { FilesetResolver,HandLandmarker } = await import("./vendor/vision_bundle.mjs");
        const vision = await FilesetResolver.forVisionTasks(new URL("./vendor/wasm",import.meta.url).href);
        const options = {
          baseOptions:{ modelAssetPath:new URL("./vendor/hand_landmarker.task",import.meta.url).href,delegate:"GPU" },
          runningMode:"VIDEO",numHands:2,minHandDetectionConfidence:.55,minHandPresenceConfidence:.5,minTrackingConfidence:.5,
        };
        let model;
        try { model = await HandLandmarker.createFromOptions(vision,options); }
        catch {
          options.baseOptions.delegate = "CPU";
          model = await HandLandmarker.createFromOptions(vision,options);
        }
        if (current !== this.session) { model.close(); return; }
        this.model = model;
      }
      if (current !== this.session) return;
      this.starting = false;
      this.cameraButton.textContent = "关闭摄像头";
      this.status.textContent = "掌心正对摄像头，距离约 50–80 厘米。第一只手控制轮盘，第二只手控制缩放。";
      this.lastFrame = -1;
      this.lastDetection = 0;
      const loop = time => {
        if (current !== this.session || !this.stream) return;
        if (time-this.lastDetection>90 && this.video.readyState>=2 && this.video.currentTime !== this.lastFrame) {
          this.lastDetection = time;
          this.lastFrame = this.video.currentTime;
          try {
            const result = this.model.detectForVideo(this.video,time);
            this.processHands(result);
          } catch(error) {
            this.stopCamera();
            this.status.textContent = "手势识别中断，请重新开启。";
            console.error(error);
            return;
          }
        }
        this.cameraFrame = requestAnimationFrame(loop);
      };
      this.cameraFrame = requestAnimationFrame(loop);
    } catch(error) {
      if (current !== this.session) return;
      this.stopCamera();
      this.status.textContent = error.name === "NotAllowedError" ? "摄像头权限未获允许。可在浏览器地址栏开启权限后重试，也可以拖动轮盘。" :
        error.name === "NotFoundError" ? "没有找到摄像头。可继续拖动轮盘浏览。" :
        error.name === "NotReadableError" ? "摄像头暂时无法读取，请关闭其他占用摄像头的应用后重试。" :
        "手势识别加载失败，请检查网络后重试。";
    }
  }

  processHands(result) {
    let hands = result.landmarks.map((points,i) => ({points,label:result.handedness[i]?.[0]?.categoryName}));
    if(this.hands[0] && hands.length>1) {
      hands.sort((a,b) => (a.label === this.hands[0].label ? -1 : 1)-(b.label === this.hands[0].label ? -1 : 1));
    }
    if(hands.length) this.hands = hands;
    else this.hands = [];
    const first = hands[0]?.points;
    let fist = false;
    if (first) {
      const scale = distance(first[0],first[9]);
      const curled = [8,12,16,20].filter(tip => distance(first[tip],first[0])<distance(first[tip-2],first[0])+scale*.12).length;
      fist = curled >= 3;
      if (!fist) {
        const x = 1-(first[4].x+first[8].x)/2;
        const target = -clamp((x-.1)/.8,0,1)*Math.PI*2;
        this.rotation += (target-this.rotation)*.22;
        this.layout();
      }
      this.status.textContent = fist ? "握拳暂停。张开手掌后可继续转动轮盘。" : "正在跟随第一只手。握拳停住，第二只手捏合或张开调整图片。";
    } else {
      this.status.textContent = "将手掌放入镜头，距离约 50–80 厘米。";
    }
    const second = hands[1]?.points;
    if(second) {
      this.open();
      const span = distance(second[4],second[8])/Math.max(.02,distance(second[0],second[9]));
      this.spotlight.style.setProperty("--zoom",String(clamp(.45+span*.7,.55,1.6)));
    }
    this.section.dataset.handCount = String(hands.length);
    this.section.dataset.fist = String(fist);
    this.drawHands(hands);
  }

  drawHands(hands) {
    const canvas = this.overlay;
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext("2d");
    const links = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
    hands.forEach(({points},i) => {
      ctx.strokeStyle = ctx.fillStyle = i === 0 ? "#54b7ff" : "#ff87c4";
      ctx.lineWidth = 3;
      for(const [a,b] of links) {
        ctx.beginPath(); ctx.moveTo(points[a].x*640,points[a].y*480); ctx.lineTo(points[b].x*640,points[b].y*480); ctx.stroke();
      }
      for(const p of points) {
        ctx.beginPath(); ctx.arc(p.x*640,p.y*480,4,0,Math.PI*2); ctx.fill();
      }
    });
  }

  stopCamera() {
    this.session += 1;
    cancelAnimationFrame(this.cameraFrame);
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
    this.starting = false;
    this.video.srcObject = null;
    this.preview.hidden = true;
    this.hands = [];
    this.cameraButton.textContent = "开启手势";
    this.section.dataset.handCount = "0";
    this.status.textContent = "也可以拖动轮盘或点击纹样查看。摄像头画面在本机处理。";
  }
}
