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
      image.src = new URL(`./assets/${this.metadata[key].file}`, import.meta.url);
      this.sheets.set(key, image.decode().then(() => image).catch(error => {
        this.sheets.delete(key);
        throw error;
      }));
    }
    return this.sheets.get(key);
  }

  draw(key, frame, sheet) {
    const { width, height, columns } = this.metadata[key];
    this.canvas.width = width;
    this.canvas.height = height;
    this.context.clearRect(0, 0, width, height);
    this.context.drawImage(sheet, frame % columns * width, Math.floor(frame / columns) * height, width, height, 0, 0, width, height);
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
