import type { BoxModel, Panel, Partition, Point } from "../model/types";
import { handleCutoutsForPanel } from "./handles";
import { getFingerCount, rectCutout, rectangle } from "./joints";
import { resolveDimensions } from "./panels";

export function partitionLength(model: BoxModel, partition: Partition): number {
  const dims = resolveDimensions(model);
  return partition.orientation === "widthwise" ? dims.innerDepth : dims.innerWidth;
}

export function partitionPanel(model: BoxModel, partition: Partition): Panel {
  const length = partitionLength(model, partition);
  const outline = partitionOutline(model, partition, length);
  const cutouts = [...crossingNotches(model, partition), ...handleCutoutsForPanel(model, "partition")];

  return {
    id: partition.id,
    name: `${partition.orientation === "widthwise" ? "Widthwise" : "Lengthwise"} divider`,
    width: length,
    height: partition.height,
    thickness: partition.thickness,
    outline,
    cutouts,
    role: "partition",
    meta: {
      orientation: partition.orientation,
      position: partition.position,
      height: partition.height,
      length,
    },
  };
}

function partitionOutline(model: BoxModel, partition: Partition, length: number): Point[] {
  const hasBottomTabs = partition.tabStyle === "bottom-tabs" || partition.tabStyle === "full-slot-tab";
  const hasSideTabs = partition.tabStyle === "side-tabs" || partition.tabStyle === "full-slot-tab";
  const endExclusion = partitionEndExclusion(model);

  if (!hasSideTabs) {
    return hasBottomTabs
      ? partitionBottomTabbedRect(length, partition.height, partition.thickness, model.fingerWidth, endExclusion)
      : rectangle(length, partition.height);
  }

  const sideTabDepth = model.materialThickness;
  const sideTabHeight = Math.min(partition.height, model.height) * 0.28;
  const sideTabTop = centeredTabTop(partition.height, sideTabHeight);
  const sideTabBottom = sideTabTop + sideTabHeight;
  const points: Point[] = [
    { x: 0, y: 0 },
    { x: length, y: 0 },
    { x: length, y: sideTabTop },
    { x: length + sideTabDepth, y: sideTabTop },
    { x: length + sideTabDepth, y: sideTabBottom },
    { x: length, y: sideTabBottom },
    { x: length, y: partition.height },
  ];

  if (hasBottomTabs) {
    points.push({ x: length, y: partition.height });
    appendPartitionBottomTabs(points, length, partition.height, partition.thickness, model.fingerWidth, endExclusion);
  } else {
    points.push({ x: 0, y: partition.height });
  }

  points.push(
    { x: 0, y: sideTabBottom },
    { x: -sideTabDepth, y: sideTabBottom },
    { x: -sideTabDepth, y: sideTabTop },
    { x: 0, y: sideTabTop },
    { x: 0, y: 0 },
  );

  return simplify(points);
}

function partitionBottomTabbedRect(length: number, height: number, tabDepth: number, preferredFingerWidth: number, endExclusion: number) {
  const points: Point[] = [{ x: 0, y: 0 }, { x: length, y: 0 }, { x: length, y: height }];
  appendPartitionBottomTabs(points, length, height, tabDepth, preferredFingerWidth, endExclusion);
  points.push({ x: 0, y: 0 });
  return simplify(points);
}

function appendPartitionBottomTabs(
  points: Point[],
  length: number,
  height: number,
  tabDepth: number,
  preferredFingerWidth: number,
  endExclusion: number,
) {
  const count = getFingerCount(length, preferredFingerWidth);
  const finger = length / count;

  for (let i = 0; i < count; i++) {
    const x0 = length - i * finger;
    const x1 = length - (i + 1) * finger;
    const protrudes = i % 2 === 0 && x1 >= endExclusion && x0 <= length - endExclusion;
    const y = protrudes ? height + tabDepth : height;
    points.push({ x: x0, y }, { x: x1, y }, { x: x1, y: height });
  }
}

export function bottomSlotsForPartitions(model: BoxModel): Point[][] {
  const dims = resolveDimensions(model);
  return model.partitions
    .filter((partition) => partition.tabStyle === "bottom-tabs" || partition.tabStyle === "full-slot-tab")
    .flatMap((partition) => {
      const slotWidth = partition.thickness + model.clearance + model.kerf;
      const runLength = partition.orientation === "widthwise" ? dims.innerDepth : dims.innerWidth;
      const slots = partitionFingerSlots(runLength, slotWidth, model.fingerWidth, model.clearance + model.kerf, partitionEndExclusion(model));
      if (partition.orientation === "widthwise") {
        const x = model.materialThickness + partition.position - slotWidth / 2;
        return slots.map((slot) => rectCutout(x, model.materialThickness + slot.start, slotWidth, slot.length));
      }
      const y = model.materialThickness + partition.position - slotWidth / 2;
      return slots.map((slot) => rectCutout(model.materialThickness + slot.start, y, slot.length, slotWidth));
    });
}

export function sideSlotsForPartitions(model: BoxModel, role: "front" | "back" | "left" | "right"): Point[][] {
  const dims = resolveDimensions(model);
  const wallHeight = dims.innerHeight;
  return model.partitions
    .filter((partition) => partition.tabStyle === "side-tabs" || partition.tabStyle === "full-slot-tab")
    .flatMap((partition) => {
      const slotWidth = partition.thickness + model.clearance + model.kerf;
      const slotHeight = Math.min(partition.height, model.height) * 0.28;
      const y = Math.max(0, wallHeight - partition.height + centeredTabTop(partition.height, slotHeight));
      if ((role === "front" || role === "back") && partition.orientation === "widthwise") {
        const x = wallSlotCenterForPartition(model, partition) - slotWidth / 2;
        return [rectCutout(x, y, slotWidth, slotHeight)];
      }
      if ((role === "left" || role === "right") && partition.orientation === "lengthwise") {
        const x = wallSlotCenterForPartition(model, partition) - slotWidth / 2;
        return [rectCutout(x, y, slotWidth, slotHeight)];
      }
      return [];
    });
}

function wallSlotCenterForPartition(model: BoxModel, partition: Partition) {
  return model.materialThickness + partition.position;
}

function centeredTabTop(height: number, tabHeight: number) {
  return Math.max(0, (height - tabHeight) / 2);
}

function crossingNotches(model: BoxModel, partition: Partition): Point[][] {
  const crossers = model.partitions.filter((candidate) => candidate.orientation !== partition.orientation);
  return crossers.map((crosser) => {
    const notchWidth = crosser.thickness + model.notchClearance;
    const halfHeight = Math.min(partition.height, crosser.height) / 2 + model.notchClearance / 2;
    const x = crosser.position - notchWidth / 2;

    // Widthwise dividers get bottom-up notches; lengthwise dividers get top-down notches.
    if (partition.orientation === "widthwise") {
      return rectCutout(x, 0, notchWidth, halfHeight);
    }
    return rectCutout(x, partition.height - halfHeight, notchWidth, halfHeight);
  });
}

function partitionFingerSlots(runLength: number, slotWidth: number, preferredFingerWidth: number, clearance: number, endExclusion: number) {
  const count = getFingerCount(runLength, preferredFingerWidth);
  const finger = runLength / count;
  const slots: Array<{ start: number; length: number }> = [];

  for (let i = 0; i < count; i += 2) {
    const start = i * finger - clearance / 2;
    const length = Math.max(slotWidth, finger + clearance);
    if (start < endExclusion || start + length > runLength - endExclusion) continue;
    slots.push({ start, length });
  }

  return slots;
}

function partitionEndExclusion(model: BoxModel) {
  return Math.max(model.fingerWidth, model.materialThickness * 3);
}

function simplify(points: Point[]): Point[] {
  return points.filter((point, index) => {
    const previous = points[index - 1];
    return !previous || previous.x !== point.x || previous.y !== point.y;
  });
}
