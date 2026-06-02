import type { BoxModel, Panel, Point, ResolvedDimensions, ValidationResult } from "../model/types";
import { handleCutoutsForPanel } from "./handles";
import { bottomSlotsForPartitions, partitionPanel, sideSlotsForPartitions } from "./partitions";
import { getFingerCount, makeDadoEdgeSlots, makeFingerSlots, rectangle } from "./joints";

export function resolveDimensions(model: BoxModel): ResolvedDimensions {
  const t = model.materialThickness;
  if (model.dimensionMode === "inside") {
    return {
      innerWidth: model.width,
      innerHeight: model.height,
      innerDepth: model.depth,
      outerWidth: model.width + t * 2,
      outerHeight: model.height + t,
      outerDepth: model.depth + t * 2,
    };
  }
  return {
    outerWidth: model.width,
    outerHeight: model.height,
    outerDepth: model.depth,
    innerWidth: model.width - t * 2,
    innerHeight: model.height - t,
    innerDepth: model.depth - t * 2,
  };
}

export function validateModel(model: BoxModel): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const dims = resolveDimensions(model);

  if (model.width <= 0 || model.height <= 0 || model.depth <= 0) errors.push("Dimensions must be greater than zero.");
  if (model.materialThickness <= 0) errors.push("Material thickness must be greater than zero.");
  if (model.fingerWidth < 2) errors.push("Finger width must be at least 2mm.");
  if (dims.innerWidth <= 0 || dims.innerHeight <= 0 || dims.innerDepth <= 0) errors.push("Outer dimensions are too small for the selected material thickness.");
  if (model.kerf < 0 || model.clearance < 0 || model.notchClearance < 0) errors.push("Kerf and clearances cannot be negative.");

  model.partitions.forEach((partition, index) => {
    const limit = partition.orientation === "widthwise" ? dims.innerWidth : dims.innerDepth;
    if (partition.position <= 0 || partition.position >= limit) {
      errors.push(`Partition ${index + 1} position must be inside the box.`);
    }
    if (partition.height <= 0) errors.push(`Partition ${index + 1} height must be greater than zero.`);
    if (partition.thickness <= 0) errors.push(`Partition ${index + 1} thickness must be greater than zero.`);
    if (partition.height > dims.innerHeight) warnings.push(`Partition ${index + 1} is taller than the usable inner height.`);
  });

  model.handles.forEach((handle, index) => {
    if (handle.width <= 0 || handle.height <= 0) errors.push(`Handle ${index + 1} size must be greater than zero.`);
    if (handle.z < 0) errors.push(`Handle ${index + 1} height from top cannot be negative.`);
  });

  return { valid: errors.length === 0, errors, warnings };
}

export function generatePanels(model: BoxModel): Panel[] {
  const dims = resolveDimensions(model);
  const t = model.materialThickness;
  const wallHeight = dims.innerHeight;
  const frontBackOutline = model.jointMode === "finger"
    ? makeWallPanelOutline(dims.outerWidth, wallHeight, t, model.fingerWidth, true, cornerExclusion(model))
    : rectangle(dims.outerWidth, wallHeight);
  const leftRightOutline = model.jointMode === "finger"
    ? makeWallPanelOutline(dims.outerDepth, wallHeight, t, model.fingerWidth, false, cornerExclusion(model))
    : rectangle(dims.outerDepth, wallHeight);
  const bottomOutline = rectangle(dims.outerWidth, dims.outerDepth);

  const frontBackCutouts = (role: "front" | "back") => [
    ...edgeCutouts(model, dims.outerWidth, wallHeight, "bottom"),
    ...sideSlotsForPartitions(model, role),
    ...handleCutoutsForPanel(model, role),
  ];
  const leftRightCutouts = (role: "left" | "right") => [
    ...edgeCutouts(model, dims.outerDepth, wallHeight, "bottom"),
    ...sideSlotsForPartitions(model, role),
    ...handleCutoutsForPanel(model, role),
  ];

  const panels: Panel[] = [
    {
      id: "bottom",
      name: "Bottom",
      width: dims.outerWidth,
      height: dims.outerDepth,
      thickness: t,
      outline: bottomOutline,
      cutouts: [...bottomSlotsForPartitions(model), ...bottomWallSlots(model)],
      role: "bottom",
    },
    {
      id: "front",
      name: "Front",
      width: dims.outerWidth,
      height: wallHeight,
      thickness: t,
      outline: frontBackOutline,
      cutouts: frontBackCutouts("front"),
      role: "front",
    },
    {
      id: "back",
      name: "Back",
      width: dims.outerWidth,
      height: wallHeight,
      thickness: t,
      outline: frontBackOutline,
      cutouts: frontBackCutouts("back"),
      role: "back",
    },
    {
      id: "left",
      name: "Left",
      width: dims.outerDepth,
      height: wallHeight,
      thickness: t,
      outline: leftRightOutline,
      cutouts: leftRightCutouts("left"),
      role: "left",
    },
    {
      id: "right",
      name: "Right",
      width: dims.outerDepth,
      height: wallHeight,
      thickness: t,
      outline: leftRightOutline,
      cutouts: leftRightCutouts("right"),
      role: "right",
    },
  ];

  if (!model.openTop) {
    panels.push({
      id: "top",
      name: "Top",
      width: dims.outerWidth,
      height: dims.outerDepth,
      thickness: t,
      outline: bottomOutline,
      cutouts: [],
      role: "top",
    });
  }

  return [...panels, ...model.partitions.map((partition) => partitionPanel(model, partition))];
}

function edgeCutouts(model: BoxModel, width: number, height: number, side: "bottom") {
  if (model.jointMode === "finger") {
    return [];
  }
  if (model.jointMode === "dado") {
    return makeDadoEdgeSlots(width, height, side, model.materialThickness, model.clearance + model.kerf);
  }
  return [];
}

function bottomWallSlots(model: BoxModel) {
  const dims = resolveDimensions(model);
  if (model.jointMode === "butt") return [];
  if (model.jointMode === "dado") {
    const slot = model.materialThickness + model.clearance + model.kerf;
    return [
      { x: 0, y: 0, width: dims.outerWidth, height: slot },
      { x: 0, y: dims.outerDepth - slot, width: dims.outerWidth, height: slot },
      { x: 0, y: 0, width: slot, height: dims.outerDepth },
      { x: dims.outerWidth - slot, y: 0, width: slot, height: dims.outerDepth },
    ].map((r) => rectangle(r.width, r.height).map((p) => ({ x: p.x + r.x, y: p.y + r.y })));
  }
  return [
    ...bottomEdgeFingerSlots(dims.outerWidth, "front", model),
    ...bottomEdgeFingerSlots(dims.outerWidth, "back", model),
    ...bottomEdgeFingerSlots(dims.outerDepth, "left", model),
    ...bottomEdgeFingerSlots(dims.outerDepth, "right", model),
  ];
}

function bottomEdgeFingerSlots(edgeLength: number, edge: "front" | "back" | "left" | "right", model: BoxModel) {
  const dims = resolveDimensions(model);
  const slotWidth = model.materialThickness + model.clearance + model.kerf;
  const edgeInset = Math.max(0.2, (model.clearance + model.kerf) / 2);
  const exclusion = cornerExclusion(model);
  const slots = makeFingerSlots(edgeLength, model.materialThickness, "bottom", model.materialThickness, model.fingerWidth, model.clearance + model.kerf, 0);

  return slots.flatMap((slot) => {
    const minX = Math.min(...slot.map((point) => point.x));
    const maxX = Math.max(...slot.map((point) => point.x));
    if (minX < exclusion || maxX > edgeLength - exclusion) return [];
    const length = maxX - minX;

    if (edge === "front") return [rectangle(length, slotWidth).map((point) => ({ x: point.x + minX, y: point.y + edgeInset }))];
    if (edge === "back") return [rectangle(length, slotWidth).map((point) => ({ x: point.x + minX, y: point.y + dims.outerDepth - slotWidth - edgeInset }))];
    if (edge === "left") return [rectangle(slotWidth, length).map((point) => ({ x: point.x + edgeInset, y: point.y + minX }))];
    return [rectangle(slotWidth, length).map((point) => ({ x: point.x + dims.outerWidth - slotWidth - edgeInset, y: point.y + minX }))];
  });
}

function makeWallPanelOutline(
  width: number,
  height: number,
  thickness: number,
  preferredFingerWidth: number,
  verticalStartWithTab: boolean,
  exclusion: number,
): Point[] {
  const bottomClearY = Math.max(0, height - exclusion);
  const points: Point[] = [{ x: 0, y: 0 }, { x: width, y: 0 }];

  appendRightEdge(points, width, bottomClearY, thickness, preferredFingerWidth, verticalStartWithTab);
  points.push({ x: width, y: height });
  appendBottomEdge(points, width, height, thickness, preferredFingerWidth, exclusion);
  points.push({ x: 0, y: bottomClearY });
  appendLeftEdge(points, bottomClearY, thickness, preferredFingerWidth, verticalStartWithTab);

  return simplify(points);
}

function appendRightEdge(points: Point[], width: number, usableHeight: number, thickness: number, preferredFingerWidth: number, startWithTab: boolean) {
  const count = getFingerCount(usableHeight, preferredFingerWidth);
  const step = usableHeight / count;

  for (let i = 0; i < count; i++) {
    const y0 = i * step;
    const y1 = (i + 1) * step;
    const protrudes = startWithTab ? i % 2 === 0 : i % 2 === 1;
    const x = protrudes ? width : width - thickness;
    points.push({ x, y: y0 }, { x, y: y1 }, { x: width, y: y1 });
  }
}

function appendBottomEdge(points: Point[], width: number, height: number, thickness: number, preferredFingerWidth: number, exclusion: number) {
  const count = getFingerCount(width, preferredFingerWidth);
  const step = width / count;

  for (let i = 0; i < count; i++) {
    const x0 = width - i * step;
    const x1 = width - (i + 1) * step;
    const protrudes = i % 2 === 0 && x1 >= exclusion && x0 <= width - exclusion;
    const y = protrudes ? height + thickness : height;
    points.push({ x: x0, y }, { x: x1, y }, { x: x1, y: height });
  }
}

function appendLeftEdge(points: Point[], usableHeight: number, thickness: number, preferredFingerWidth: number, startWithTab: boolean) {
  const count = getFingerCount(usableHeight, preferredFingerWidth);
  const step = usableHeight / count;

  for (let i = 0; i < count; i++) {
    const y0 = usableHeight - i * step;
    const y1 = usableHeight - (i + 1) * step;
    const protrudes = startWithTab ? i % 2 === 0 : i % 2 === 1;
    const x = protrudes ? 0 : thickness;
    points.push({ x, y: y0 }, { x, y: y1 }, { x: 0, y: y1 });
  }
}

function cornerExclusion(model: BoxModel) {
  return Math.max(model.fingerWidth, model.materialThickness * 3);
}

function simplify(points: Point[]): Point[] {
  return points.filter((point, index) => {
    const previous = points[index - 1];
    return !previous || previous.x !== point.x || previous.y !== point.y;
  });
}
