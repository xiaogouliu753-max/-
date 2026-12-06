import { AnimationPlayer } from './player.js';

export class Home {
  constructor(section, metadata, onStart) {
    this.section = section;
    this.canvas = section.querySelector('canvas');
    this.poster = section.querySelector('.home-poster');
    this.title = section.querySelector('.home-title');
    this.start = section.querySelector('#home-start');
    this.status = section.querySelector('#home-status');
    this.retry = section.querySelector('#home-retry');
    this.player = new AnimationPlayer(this.canvas, metadata);
    this.dancer = section.querySelector('.home-dancer');
    this.last = metadata.home.frames - 1;
    this.generation = 0;
    this.completed = false;
    this.visible = false;
    this.player.onFrame = frame => this.placeEnding(frame);
    this.resizeObserver = new ResizeObserver(() => this.placeEnding(Number(this.canvas.dataset.frame ?? 0)));
    this.resizeObserver.observe(section);
    this.start.addEventListener('click', onStart);
    this.retry.addEventListener('click', () => this.setVisible(true));
  }

  placeEnding(frame) {
    if (this.section.hidden) return;
    const stage = this.section.querySelector('.home-stage').getBoundingClientRect();
    const canvasBottom = stage.top + this.dancer.offsetTop + this.dancer.offsetHeight;
    const remaining = Math.max(0, this.section.getBoundingClientRect().bottom - canvasBottom);
    const progress = Math.max(0, Math.min(1, (frame - 65) / (this.last - 65)));
    this.dancer.style.transform = `translateY(${remaining * progress}px)`;
  }

  async setVisible(visible) {
    const generation = ++this.generation;
    this.visible = visible;
    this.player.stop();
    if (!visible) return;
    this.retry.hidden = true;
    this.section.setAttribute('aria-busy', 'true');
    try {
      const frame = Number(this.canvas.dataset.frame ?? 0);
      await Promise.all([this.player.still('home', frame), this.title.decode()]);
      if (generation !== this.generation) return;
      this.poster.hidden = true;
      this.canvas.hidden = false;
      this.status.hidden = true;
      this.section.setAttribute('aria-busy', 'false');
      if (!this.completed) {
        this.section.dataset.state = 'playing';
        const done = await this.player.play('home', frame, this.last);
        if (!done || generation !== this.generation) return;
        this.completed = true;
      }
      this.section.dataset.state = 'complete';
      this.title.hidden = false;
      this.start.hidden = false;
      requestAnimationFrame(() => {
        if (generation === this.generation) this.section.classList.add('home-complete');
      });
    } catch (error) {
      if (generation !== this.generation) return;
      console.error(error);
      this.section.setAttribute('aria-busy', 'false');
      this.status.hidden = false;
      this.status.textContent = '首页素材加载失败，请重试。';
      this.retry.hidden = false;
    }
  }
}
