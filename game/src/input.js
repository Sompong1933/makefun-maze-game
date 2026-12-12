// Keyboard + mouse: WASD/arrows walk, Shift sprints, click pathfinds,
// Space chalks a mark, P pauses, M mutes, R restarts, Enter advances.

export class Input {
  constructor(canvas, hooks) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, inside: false };
    this.hooks = hooks;
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) hooks.onKey?.(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 1280;
      this.mouse.y = ((e.clientY - rect.top) / rect.height) * 720;
      this.mouse.inside = true;
    });
    canvas.addEventListener('mouseleave', () => { this.mouse.inside = false; });
    canvas.addEventListener('click', () => hooks.onClick?.(this.mouse.x, this.mouse.y));
  }

  get dx() {
    return (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0)
         - (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0);
  }

  get dy() {
    return (this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0)
         - (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0);
  }

  get sprint() { return this.keys.has('shift'); }
}
