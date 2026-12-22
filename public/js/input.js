// Mouse / touch steering and boost input.
export class Input {
  constructor() {
    this.angle = 0;
    this.boost = false;
    this.moved = false;

    const steer = (event) => {
      const dx = event.clientX - window.innerWidth / 2;
      const dy = event.clientY - window.innerHeight / 2;
      if (Math.hypot(dx, dy) > 10) {
        this.angle = Math.atan2(dy, dx);
        this.moved = true;
      }
    };

    window.addEventListener('pointermove', steer);
    window.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button === 0) this.boost = true;
    });
    window.addEventListener('pointerup', () => { this.boost = false; });
    window.addEventListener('pointercancel', () => { this.boost = false; });
    window.addEventListener('blur', () => { this.boost = false; });

    window.addEventListener('keydown', (event) => {
      if (event.code === 'Space' || event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
        this.boost = true;
        event.preventDefault();
      }
    });
    window.addEventListener('keyup', (event) => {
      if (event.code === 'Space' || event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
        this.boost = false;
      }
    });

    const button = document.getElementById('boost-btn');
    if (button) {
      button.addEventListener('pointerdown', (event) => { event.preventDefault(); this.boost = true; });
      button.addEventListener('pointerup', () => { this.boost = false; });
      button.addEventListener('pointercancel', () => { this.boost = false; });
    }
  }
}
