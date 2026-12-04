import { immerseBounds } from "./immerse-bounds.js";

export class AnimationPlayer {
  constructor(canvas, metadata) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.metadata = metadata;
    this.sheets = new Map();
    this.cancel = null;
    this.generation = 0;
  }

  async load(key) {
    if (!this.sheets.has(key)) {
      const image = new Image();
      image.src = new URL(`../v2/assets/${this.metadata[key].file}`, import.meta.url);
      this.sheets.set(key, image.decode().then(() => image).catch(error => {
        this.sheets.delete(key);
        throw error;
      }));
    }
    return this.sheets.get(key);
  }

  draw(key, frame, sheet) {
    const { width, height, columns } = this.metadata[key];
    const top = key === "gather" ? 99 : 0;
    const frameHeight = key === "gather" ? 44 : height;
    if (this.canvas.width !== width || this.canvas.height !== frameHeight) {
      this.canvas.width = width;
      this.canvas.height = frameHeight;
    }
    const x = frame % columns * width;
    const y = Math.floor(frame / columns) * height + top;
    this.context.clearRect(0, 0, width, frameHeight);
    let offsetX = 0;
    let offsetY = 0;
    let scale = 1;
    if (key === "immerse") {
      // Lock the vat width, center and base to their positions in the first frame.
      const [firstLeft, firstRight, firstBottom] = immerseBounds[0];
      const [left, right, bottom] = immerseBounds[frame];
      scale = (firstRight - firstLeft) / (right - left);
      offsetX = (firstLeft + firstRight - (left + right) * scale) / 2;
      offsetY = firstBottom - bottom * scale;
    }
    this.context.drawImage(sheet, x, y, width, frameHeight,
      offsetX, offsetY, width * scale, frameHeight * scale);
    this.canvas.dataset.frame = String(frame);
  }

  async still(key, frame = 0) {
    const generation = this.generation;
    const sheet = await this.load(key);
    if (generation === this.generation) this.draw(key, frame, sheet);
  }

  play(key, first = 0, last = this.metadata[key].frames - 1) {
    this.stop();
    return new Promise((resolve, reject) => {
      let cancelled = false;
      let timer;
      this.cancel = () => {
        cancelled = true;
        clearTimeout(timer);
        resolve(false);
      };
      this.load(key).then(sheet => {
        if (cancelled) return;
        let frame = first;
        const tick = () => {
          this.draw(key, frame, sheet);
          timer = setTimeout(() => {
            if (frame === last) {
              this.cancel = null;
              resolve(true);
            } else {
              frame += last < first ? -1 : 1;
              tick();
            }
          }, this.metadata[key].durations[frame]);
        };
        tick();
      }).catch(error => {
        if (!cancelled) {
          this.cancel = null;
          reject(error);
        }
      });
    });
  }

  stop() {
    this.generation += 1;
    this.cancel?.();
    this.cancel = null;
  }
}
