const MIN_ZOOM = 0.032;
const MAX_ZOOM = 8.0;

export class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.zoom = 1.0;
    this.focusMode = 'earth';
    this.panOffsetX = 0;
    this.panOffsetY = 0;
  }

  setFocus(mode, zoom = null) {
    this.focusMode = mode;
    this.panOffsetX = 0;
    this.panOffsetY = 0;
    if (zoom !== null) {
      this.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
    }
  }

  updateFromSimulation(simulation) {
    let anchorX = 0;
    let anchorY = 0;

    if (this.focusMode === 'craft') {
      anchorX = simulation.spacecraft.x;
      anchorY = simulation.spacecraft.y;
    } else if (this.focusMode === 'system') {
      anchorX = 0;
      anchorY = 0;
    } else {
      const target = simulation.bodies.find((body) => body.id === this.focusMode);
      if (target) {
        anchorX = target.x;
        anchorY = target.y;
      }
    }

    this.x = anchorX + this.panOffsetX;
    this.y = anchorY + this.panOffsetY;
  }

  panByScreenDelta(dx, dy) {
    this.panOffsetX -= dx / this.zoom;
    this.panOffsetY -= dy / this.zoom;
  }

  zoomByFactor(factor) {
    this.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.zoom * factor));
  }

  worldToScreen(wx, wy, width, height) {
    return {
      x: (wx - this.x) * this.zoom + width * 0.5,
      y: (wy - this.y) * this.zoom + height * 0.5,
    };
  }
}
