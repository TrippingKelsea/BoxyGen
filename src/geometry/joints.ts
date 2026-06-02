import type { Point } from "../model/types";

type FingerEdgeConfig = boolean | { fingered: boolean; startWithTab?: boolean };
type EdgeName = "top" | "right" | "bottom" | "left";

export function rectangle(width: number, height: number): Point[] {
  return [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];
}

export function rectCutout(x: number, y: number, width: number, height: number): Point[] {
  return rectangle(width, height).map((point) => ({ x: point.x + x, y: point.y + y }));
}

export function makeFingeredRect(
  width: number,
  height: number,
  thickness: number,
  preferredFingerWidth: number,
  edges: Partial<Record<EdgeName, FingerEdgeConfig>> = {
    top: true,
    right: true,
    bottom: true,
    left: true,
  },
): Point[] {
  const horizontalCount = getFingerCount(width, preferredFingerWidth);
  const verticalCount = getFingerCount(height, preferredFingerWidth);
  const points: Point[] = [{ x: 0, y: 0 }];
  const top = normalizeEdgeConfig(edges.top, true);
  const right = normalizeEdgeConfig(edges.right, true);
  const bottom = normalizeEdgeConfig(edges.bottom, true);
  const left = normalizeEdgeConfig(edges.left, true);

  appendEdge(points, "top", width, height, width, thickness, horizontalCount, top.fingered, top.startWithTab);
  appendEdge(points, "right", width, height, height, thickness, verticalCount, right.fingered, right.startWithTab);
  appendEdge(points, "bottom", width, height, width, thickness, horizontalCount, bottom.fingered, bottom.startWithTab);
  appendEdge(points, "left", width, height, height, thickness, verticalCount, left.fingered, left.startWithTab);

  return simplify(points);
}

export function makeFingerSlots(
  panelWidth: number,
  panelHeight: number,
  side: "top" | "right" | "bottom" | "left",
  thickness: number,
  preferredFingerWidth: number,
  clearance: number,
  startIndex = 1,
): Point[][] {
  const edgeLength = side === "top" || side === "bottom" ? panelWidth : panelHeight;
  const count = getFingerCount(edgeLength, preferredFingerWidth);
  const finger = edgeLength / count;
  const slots: Point[][] = [];

  for (let i = startIndex; i < count; i += 2) {
    const along = i * finger - clearance / 2;
    const slotLength = Math.max(0.5, finger + clearance);
    const slotDepth = thickness + clearance;
    if (side === "top") slots.push(rectCutout(along, 0, slotLength, slotDepth));
    if (side === "bottom") slots.push(rectCutout(along, panelHeight - slotDepth, slotLength, slotDepth));
    if (side === "left") slots.push(rectCutout(0, along, slotDepth, slotLength));
    if (side === "right") slots.push(rectCutout(panelWidth - slotDepth, along, slotDepth, slotLength));
  }

  return slots;
}

export function makeDadoEdgeSlots(
  panelWidth: number,
  panelHeight: number,
  side: "top" | "right" | "bottom" | "left",
  thickness: number,
  clearance: number,
): Point[][] {
  const inset = thickness * 1.5;
  const slotDepth = thickness + clearance;
  if (side === "top") return [rectCutout(inset, 0, panelWidth - inset * 2, slotDepth)];
  if (side === "bottom") return [rectCutout(inset, panelHeight - slotDepth, panelWidth - inset * 2, slotDepth)];
  if (side === "left") return [rectCutout(0, inset, slotDepth, panelHeight - inset * 2)];
  return [rectCutout(panelWidth - slotDepth, inset, slotDepth, panelHeight - inset * 2)];
}

export function getFingerCount(length: number, preferred: number): number {
  const raw = Math.max(3, Math.round(length / Math.max(2, preferred)));
  return raw % 2 === 0 ? raw + 1 : raw;
}

function appendEdge(
  points: Point[],
  side: "top" | "right" | "bottom" | "left",
  width: number,
  height: number,
  length: number,
  thickness: number,
  count: number,
  fingered: boolean,
  startWithTab: boolean,
) {
  const step = length / count;
  const push = (x: number, y: number) => points.push({ x, y });

  if (!fingered) {
    if (side === "top") push(width, 0);
    if (side === "right") push(width, height);
    if (side === "bottom") push(0, height);
    if (side === "left") push(0, 0);
    return;
  }

  for (let i = 0; i < count; i++) {
    const protrudes = startWithTab ? i % 2 === 0 : i % 2 === 1;
    if (side === "top") {
      const x0 = i * step;
      const x1 = (i + 1) * step;
      const y = protrudes ? -thickness : 0;
      push(x0, y);
      push(x1, y);
      push(x1, 0);
    } else if (side === "right") {
      const y0 = i * step;
      const y1 = (i + 1) * step;
      const x = protrudes ? width + thickness : width;
      push(x, y0);
      push(x, y1);
      push(width, y1);
    } else if (side === "bottom") {
      const x0 = width - i * step;
      const x1 = width - (i + 1) * step;
      const y = protrudes ? height + thickness : height;
      push(x0, y);
      push(x1, y);
      push(x1, height);
    } else {
      const y0 = height - i * step;
      const y1 = height - (i + 1) * step;
      const x = protrudes ? -thickness : 0;
      push(x, y0);
      push(x, y1);
      push(0, y1);
    }
  }
}

function normalizeEdgeConfig(config: FingerEdgeConfig | undefined, defaultStartWithTab: boolean) {
  if (typeof config === "boolean") return { fingered: config, startWithTab: defaultStartWithTab };
  return {
    fingered: config?.fingered ?? false,
    startWithTab: config?.startWithTab ?? defaultStartWithTab,
  };
}

function simplify(points: Point[]): Point[] {
  return points.filter((point, index) => {
    const previous = points[index - 1];
    return !previous || previous.x !== point.x || previous.y !== point.y;
  });
}
