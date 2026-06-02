import type { BoxModel, HandleCutout, PanelRole, Point } from "../model/types";

export function handleCutoutsForPanel(model: BoxModel, role: PanelRole): Point[][] {
  return model.handles
    .filter((handle) => handleApplies(handle, role))
    .map((handle) => handleToPath(handle))
    .filter((path) => path.length > 0);
}

export function handleApplies(handle: HandleCutout, role: PanelRole): boolean {
  if (handle.target === "partitions") return role === "partition";
  return handle.target === role;
}

function handleToPath(handle: HandleCutout): Point[] {
  const halfWidth = handle.width / 2;
  const halfHeight = handle.height / 2;
  const left = handle.x - halfWidth;
  const right = handle.x + halfWidth;
  const top = handle.z - halfHeight;
  const bottom = handle.z + halfHeight;

  if (handle.style === "angled-top") {
    const shoulder = Math.min(handle.width * 0.22, handle.height);
    // This path intentionally crosses the top edge so the laser creates an open angled hand notch.
    return [
      { x: left, y: -1 },
      { x: right, y: -1 },
      { x: right - shoulder, y: bottom },
      { x: left + shoulder, y: bottom },
    ];
  }

  return roundedSlot(handle.x, handle.z, handle.width, handle.height, 12);
}

function roundedSlot(cx: number, cy: number, width: number, height: number, segments: number): Point[] {
  const radius = Math.min(width, height) / 2;
  const straight = Math.max(0, width - radius * 2);
  const leftCx = cx - straight / 2;
  const rightCx = cx + straight / 2;
  const points: Point[] = [];

  for (let i = 0; i <= segments; i++) {
    const angle = -Math.PI / 2 + (Math.PI * i) / segments;
    points.push({ x: rightCx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius });
  }
  for (let i = 0; i <= segments; i++) {
    const angle = Math.PI / 2 + (Math.PI * i) / segments;
    points.push({ x: leftCx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius });
  }

  return points;
}
