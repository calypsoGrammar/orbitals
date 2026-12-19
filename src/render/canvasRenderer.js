export class CanvasRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, Math.floor(rect.width));
    this.height = Math.max(320, Math.floor(rect.height));
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  render(simulation, camera) {
    const ctx = this.ctx;
    const width = this.width;
    const height = this.height;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.fillStyle = '#090d14';
    ctx.fillRect(0, 0, width, height);

    this.drawSubtleGrid(ctx, camera, width, height);
    this.drawOrbitsAndSoi(ctx, simulation, camera, width, height);
    this.drawPredictedTrajectory(ctx, simulation, camera, width, height);
    this.drawTrail(ctx, simulation, camera, width, height);
    this.drawBodies(ctx, simulation, camera, width, height);
    this.drawSpacecraft(ctx, simulation, camera, width, height);

    ctx.restore();
  }

  drawSubtleGrid(ctx, camera, width, height) {
    const targetSpacingPx = 110;
    const rawStep = targetSpacingPx / camera.zoom;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const normalized = rawStep / magnitude;
    const step =
      normalized < 2 ? magnitude : normalized < 5 ? magnitude * 2 : magnitude * 5;

    const leftWorld = camera.x - width / (2 * camera.zoom);
    const rightWorld = camera.x + width / (2 * camera.zoom);
    const topWorld = camera.y - height / (2 * camera.zoom);
    const bottomWorld = camera.y + height / (2 * camera.zoom);

    const startX = Math.floor(leftWorld / step) * step;
    const startY = Math.floor(topWorld / step) * step;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();

    for (let wx = startX; wx <= rightWorld; wx += step) {
      const sx = (wx - camera.x) * camera.zoom + width * 0.5;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, height);
    }

    for (let wy = startY; wy <= bottomWorld; wy += step) {
      const sy = (wy - camera.y) * camera.zoom + height * 0.5;
      ctx.moveTo(0, sy);
      ctx.lineTo(width, sy);
    }

    ctx.stroke();
  }

  drawOrbitsAndSoi(ctx, simulation, camera, width, height) {
    const byId = new Map(simulation.bodies.map((body) => [body.id, body]));

    for (const body of simulation.bodies) {
      if (body.parentId !== null && body.orbitColour) {
        const parent = byId.get(body.parentId);
        const center = camera.worldToScreen(parent.x, parent.y, width, height);
        const radiusPx = body.orbitRadius * camera.zoom;
        if (radiusPx > 4) {
          ctx.strokeStyle = body.orbitColour;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(center.x, center.y, radiusPx, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      if (Number.isFinite(body.soiRadius)) {
        const soiPx = body.soiRadius * camera.zoom;
        if (soiPx > 14 && soiPx < width * 3) {
          const pos = camera.worldToScreen(body.x, body.y, width, height);
          ctx.save();
          ctx.setLineDash([4, 6]);
          ctx.strokeStyle =
            body.id === simulation.mission.targetBodyId
              ? 'rgba(224, 108, 79, 0.32)'
              : 'rgba(148, 163, 184, 0.14)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, soiPx, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  drawPredictedTrajectory(ctx, simulation, camera, width, height) {
    const trajectory = simulation.trajectory;
    if (!trajectory || trajectory.points.length < 2) {
      return;
    }

    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = trajectory.impactBodyId
      ? 'rgba(248, 113, 113, 0.72)'
      : 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();

    const first = camera.worldToScreen(trajectory.points[0].x, trajectory.points[0].y, width, height);
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i < trajectory.points.length; i++) {
      const pt = camera.worldToScreen(trajectory.points[i].x, trajectory.points[i].y, width, height);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    ctx.restore();

    const ca = trajectory.closestApproach;
    if (ca && simulation.mission.targetBodyId !== 'earth') {
      const craftPos = camera.worldToScreen(ca.craftX, ca.craftY, width, height);
      const targetPos = camera.worldToScreen(ca.targetX, ca.targetY, width, height);

      ctx.save();
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = ca.insideSoi ? 'rgba(52, 211, 153, 0.85)' : 'rgba(245, 158, 11, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(craftPos.x, craftPos.y);
      ctx.lineTo(targetPos.x, targetPos.y);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = ca.insideSoi ? '#34d399' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(craftPos.x, craftPos.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawTrail(ctx, simulation, camera, width, height) {
    const trail = simulation.trail;
    if (trail.length < 2) {
      return;
    }

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const first = camera.worldToScreen(trail[0].x, trail[0].y, width, height);
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i < trail.length; i++) {
      const pt = camera.worldToScreen(trail[i].x, trail[i].y, width, height);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  }

  drawBodies(ctx, simulation, camera, width, height) {
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textBaseline = 'middle';

    for (const body of simulation.bodies) {
      const pos = camera.worldToScreen(body.x, body.y, width, height);
      const radiusPx = Math.max(body.isStar ? 6 : 3.2, body.radius * camera.zoom);

      if (
        pos.x + radiusPx < -60 ||
        pos.x - radiusPx > width + 60 ||
        pos.y + radiusPx < -60 ||
        pos.y - radiusPx > height + 60
      ) {
        continue;
      }

      if (body.isStar) {
        const glow = ctx.createRadialGradient(
          pos.x,
          pos.y,
          radiusPx * 0.4,
          pos.x,
          pos.y,
          radiusPx * 2.4
        );
        glow.addColorStop(0, 'rgba(245, 197, 66, 0.35)');
        glow.addColorStop(1, 'rgba(245, 197, 66, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, radiusPx * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = body.colour;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, radiusPx, 0, Math.PI * 2);
      ctx.fill();

      const isTarget = body.id === simulation.mission.targetBodyId;
      if (isTarget) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, radiusPx + 4, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = isTarget ? '#f8fafc' : 'rgba(203, 213, 225, 0.78)';
      ctx.fillText(body.name.toUpperCase(), pos.x + radiusPx + 7, pos.y);
    }
  }

  drawSpacecraft(ctx, simulation, camera, width, height) {
    const craft = simulation.spacecraft;
    const pos = camera.worldToScreen(craft.x, craft.y, width, height);

    ctx.save();
    ctx.translate(pos.x, pos.y);

    // Draw a subtle reticle so the spacecraft stays easy to spot when zoomed out to Solar System scale.
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(craft.heading);

    if (craft.burning) {
      const plumeLength = 10 + Math.random() * 7;
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(-6, -3);
      ctx.lineTo(-6 - plumeLength, 0);
      ctx.lineTo(-6, 3);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-5, -4.5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-5, 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
