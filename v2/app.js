import { AnimationPlayer } from "./player.js";
import { scenes, dyes } from "./scenes.js";
import { Gallery } from "./gallery.js";

const craft = document.querySelector("#craft");
const composition = document.querySelector(".composition");
const silk = document.querySelector(".silk");
const image = silk.querySelector("img");
const canvas = silk.querySelector("canvas");
const caption = document.querySelector(".caption");
const back = document.querySelector("#back");
const restart = document.querySelector("#restart");
const hint = document.querySelector("#hint");
const vats = document.querySelector(".vats");
const loadError = document.querySelector("#load-error");
const metadata = await fetch("./assets/animations.json").then(response => {
  if (!response.ok) throw new Error("Animation metadata unavailable");
  return response.json();
});
const player = new AnimationPlayer(canvas, metadata);
const gallery = new Gallery(document.querySelector("#gallery"));
let index = 0;
let token = 0;
let busy = false;
let played = false;
let dye = 0;
let captionTimer;
let drag;
let progress = 0;
let suppressClick = false;
const history = [];

function place(node, [x,y,w,h]) {
  Object.assign(node.style, {
    left: `${x/72.48}%`, top: `${y/36}%`, width: `${w/72.48}%`, height: `${h/36}%`,
  });
}

for (const button of document.querySelectorAll("[data-tab]")) {
  const entry = window.craftLayout.navigation[button.dataset.tab];
  button.style.left = `${(entry.hit[0]+764)/72.48}%`;
  button.style.width = `${entry.hit[1]/72.48}%`;
  for (const [selected, item] of [[false,entry.normal],[true,entry.selected]]) {
    const img = new Image();
    img.src = "../assets/" + item.file;
    img.alt = "";
    img.dataset.selected = selected;
    const [x,y,w,h] = item.rect;
    Object.assign(img.style, { left: `${(x-entry.hit[0])/entry.hit[1]*100}%`,top: `${y/440*100}%`,width: `${w/entry.hit[1]*100}%`,height: `${h/440*100}%` });
    button.append(img);
  }
  button.addEventListener("click", () => {
    hideCaption();
    player.stop();
    busy = false;
    token += 1;
    drag = null;
    for (const other of document.querySelectorAll("[data-tab]")) {
      other.setAttribute("aria-pressed", String(other === button));
      document.getElementById(other.dataset.tab).hidden = other !== button;
    }
    gallery.setVisible(button.dataset.tab === "gallery");
    if (button.dataset.tab === "craft") render();
  });
}

for (const [i, color] of dyes.entries()) {
  const button = document.createElement("button");
  button.className = "vat";
  button.setAttribute("aria-label", color.name+"色染缸");
  const img = new Image();
  img.src = "./assets/染缸"+color.name+".webp";
  img.alt = "";
  button.append(img);
  place(button,[5660,600+i*420,560,456]);
  button.addEventListener("click", () => applyDye(i));
  vats.append(button);
}

function hideCaption() {
  clearTimeout(captionTimer);
  caption.classList.remove("visible");
}
function showCaption() {
  clearTimeout(captionTimer);
  captionTimer = setTimeout(() => {
    if (!busy && !drag && !craft.hidden) caption.classList.add("visible");
  },100);
}
function setBusy(value) {
  busy = value;
  silk.classList.toggle("busy",value);
  silk.setAttribute("aria-disabled",String(value));
}
function updateVats() {
  for (const [i,button] of [...vats.children].entries()) {
    button.disabled = busy || i !== dye;
    button.classList.toggle("current", !busy && i === dye);
    button.classList.toggle("done",i < dye);
  }
  hint.textContent = dye < dyes.length ? `点击${dyes[dye].name}色染缸` : "染色完成，点击彩色经线继续";
}
function fail(error) {
  console.error(error);
  setBusy(false);
  loadError.hidden = false;
}
async function render() {
  const current = ++token;
  player.stop();
  for (const animation of silk.getAnimations()) animation.cancel();
  hideCaption();
  setBusy(true);
  loadError.hidden = true;
  const scene = scenes[index];
  craft.dataset.step = String(index);
  craft.dataset.title = scene.title;
  document.querySelector(".textile").style.backgroundImage = `url("./assets/background-${scene.bg}.webp")`;
  caption.src = "./assets/" + scene.caption.file;
  caption.alt = scene.title;
  place(caption,scene.caption.rect);
  back.disabled = history.length === 0;
  restart.hidden = true;
  silk.classList.toggle("drag", Boolean(scene.drag));
  silk.classList.remove("dragging");
  vats.hidden = !scene.dye;
  image.hidden = Boolean(scene.animation);
  canvas.hidden = !scene.animation;
  silk.setAttribute("aria-label",scene.drag ? "按住蚕茧向左拖动，也可以按回车继续" : `点击查看${scene.title}`);
  try {
    if (scene.object) {
      place(silk,scene.object.rect);
      image.src = new URL(scene.object.file,import.meta.url);
      await image.decode();
      if (scene.drag) progress = 0;
    } else {
      place(silk,scene.animation.rect);
      let frame = scene.animation.first;
      if (scene.dye) frame = dye ? dyes[dye-1].range[1] : 0;
      if (scene.endStill) frame = 66;
      if (played && !scene.dye) frame = scene.animation.last ?? metadata[scene.animation.key].frames-1;
      await player.still(scene.animation.key,frame);
    }
    await caption.decode();
    if (current !== token) return;
    if (scene.drop) {
      await silk.animate([{ transform:"translateY(-140%)" },{ transform:"translateY(0)" }],{ duration:650,easing:"ease-out" }).finished;
    }
    if (current !== token) return;
    setBusy(false);
    hint.textContent = scene.drag ? "按住蚕茧，向左拖动" : scene.animation && !played && !scene.endStill ? "点击工艺素材，观看变化" : "点击工艺素材，继续下一步";
    if (scene.dye) updateVats();
    if (scene.final && played) {
      hint.textContent = "织造成布";
      restart.hidden = false;
    }
    showCaption();
  } catch (error) {
    if (current === token) fail(error);
  }
}
function snapshot() { return { index,played,dye }; }
function moveNext() {
  if (index === scenes.length-1) return;
  history.push(snapshot());
  index += 1;
  played = false;
  if (scenes[index].dye) dye = 0;
  render();
}
async function activate(event) {
  if (busy || drag || suppressClick) { suppressClick = false; return; }
  const scene = scenes[index];
  if (scene.drag) {
    if (event.detail === 0) moveNext();
    else showCaption();
    return;
  }
  if (scene.dye && dye < dyes.length) { updateVats(); return; }
  if (scene.animation && !played && !scene.endStill && !scene.dye) {
    hideCaption();
    setBusy(true);
    const current = token;
    const {key,first,last} = scene.animation;
    try {
      const done = await player.play(key,first,last ?? metadata[key].frames-1);
      if (!done || current !== token) return;
      played = true;
      setBusy(false);
      hint.textContent = "点击工艺素材，继续下一步";
      if (scene.final) {
        restart.hidden = false;
        hint.textContent = "织造成布";
      }
      showCaption();
    } catch(error) { if(current === token) fail(error); }
    return;
  }
  if (!scene.final) moveNext();
}
async function applyDye(selected) {
  if (busy || selected !== dye) return;
  history.push(snapshot());
  hideCaption();
  setBusy(true);
  updateVats();
  hint.textContent = `${dyes[selected].name}色染经中`;
  const current = token;
  try {
    const [first,last] = dyes[selected].range;
    const done = await player.play("colors",first,last);
    if (!done || current !== token) return;
    dye += 1;
    setBusy(false);
    updateVats();
    showCaption();
  } catch(error) {
    if(current === token) { history.pop(); fail(error); updateVats(); }
  }
}
back.addEventListener("click", () => {
  const previous = history.pop();
  if (!previous) return;
  ({ index,played,dye } = previous);
  render();
});
restart.addEventListener("click", () => {
  index = 0; played = false; dye = 0; history.length = 0;
  render();
});
loadError.addEventListener("click",render);
silk.addEventListener("pointerdown",event => {
  if (busy || !event.isPrimary || event.button !== 0) return;
  hideCaption();
  if (!scenes[index].drag) return;
  drag = { id:event.pointerId,x:event.clientX,start:progress,moved:false };
  silk.setPointerCapture(event.pointerId);
  silk.classList.add("dragging");
});
silk.addEventListener("pointermove",event => {
  if (!drag || event.pointerId !== drag.id) return;
  const distance = drag.x-event.clientX;
  drag.moved ||= Math.abs(distance)>3;
  progress = Math.max(0,Math.min(1,drag.start+distance/(composition.clientWidth*.34)));
  const first = scenes[0].object.rect;
  const last = scenes[1].object.rect;
  place(silk,first.map((n,i) => n+(last[i]-n)*progress));
});
function finishDrag(event) {
  if (drag?.id !== event.pointerId) { showCaption(); return; }
  suppressClick = drag.moved;
  drag = null;
  silk.classList.remove("dragging");
  if (progress === 1) moveNext();
  else if (progress === 0) showCaption();
}
silk.addEventListener("pointerup",finishDrag);
silk.addEventListener("pointercancel",finishDrag);
silk.addEventListener("click",activate);
window.addEventListener("pointerup",() => { if(!drag && (!scenes[index].drag || progress === 0)) showCaption(); });
await render();
