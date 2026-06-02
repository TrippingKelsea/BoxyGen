import type { CutLayoutSettings, Panel, Point } from "../model/types";
import { layoutPanels, pathDataForPlacement, sheetOriginsForLayout, transformPointsForPlacement, type PanelPlacement } from "./svg";

const CUT_COLOR = 0x9926ff;
const PROCESSING_TYPE = "VECTOR_CUTTING";
const LAYER_COLOR = "#fe0002";
const ORIGIN_COLOR = "#d00000";

type XcsPoint = { x: number; y: number };

type XcsObject = {
  id: string;
  angle: number;
  width: number;
  height: number;
  x: number;
  y: number;
  isClosePath: boolean;
  isFill: boolean;
  lockRatio: boolean;
  offsetX: number;
  offsetY: number;
  zOrder: number;
  localSkew: XcsPoint;
  pivot: XcsPoint;
  scale: XcsPoint;
  skew: XcsPoint;
  type: "PATH";
  name: null;
  fillColor: number;
  lineColor: number;
  groupTag: string;
  layerTag: string;
  layerColor: string;
  visible: boolean;
  originColor: string;
  enableTransform: boolean;
  visibleState: boolean;
  lockState: boolean;
  resourceOrigin: string;
  graphicX: number;
  graphicY: number;
  dPath: string;
  points: [];
  fillRule: "nonzero";
  isCompoundPath: boolean;
};

type XcsCutDisplay = {
  processingType: string;
  data: Record<string, unknown>;
  isFill: boolean;
  type: "PATH";
  processIgnore: boolean;
};

type XcsCanvas = {
  id: string;
  title: string;
  displays: XcsObject[];
};

export function panelsToXcsProject(panels: Panel[], settings: CutLayoutSettings): string {
  const placements = layoutPanels(panels, settings);
  const origins = sheetOriginsForLayout(placements, settings);
  const canvases: XcsCanvas[] = [];
  const cutData: Array<[string, unknown]> = [];

  origins.forEach((origin, sheetIndex) => {
    const canvasId = newId();
    const objects: XcsObject[] = [];
    const displays: Array<[string, XcsCutDisplay]> = [];
    const sheetPlacements = placements.filter((placement) => placement.sheetX === origin.x);

    sheetPlacements
      .forEach((placement) => {
        const panel = placement.panel;
        const localPlacement = { ...placement, x: placement.x - origin.x, y: placement.y - origin.y };
        const paths = [panel.outline, ...panel.cutouts];
        paths.forEach((points, pathIndex) => {
          const object = pathToXcsObject(points, localPlacement, objects.length, `${panel.id}-${pathIndex}`);
          objects.push(object);
          displays.push([object.id, makeCutDisplay()]);
        });
      });

    canvases.push({
      id: canvasId,
      title: canvasTitle(sheetPlacements.map((placement) => placement.panel), sheetIndex),
      displays: objects,
    });
    cutData.push([
      canvasId,
      {
        mode: "LASER_PLANE",
        data: {
          LASER_PLANE: {
            material: 0,
            thickness: null,
            perimeter: null,
            diameter: null,
            isProcessByLayer: false,
            pathPlanning: "auto",
            fillPlanning: "separate",
            scanDirection: "topToBottom",
          },
        },
        displays: {
          dataType: "Map",
          value: displays,
        },
        needUpdateCanvas: false,
      },
    ]);
  });

  const project = {
    canvasId: canvases[0]?.id ?? newId(),
    canvas: canvases,
    extId: "P2S",
    device: {
      id: "P2S",
      power: 55,
      data: {
        dataType: "Map",
        value: cutData,
      },
      materialList: [],
      materialTypeList: [],
    },
    version: "2.1.1",
    created: Date.now(),
    modify: Date.now(),
    ua: typeof navigator === "undefined" ? "" : navigator.userAgent,
    meta: [],
  };

  return JSON.stringify(project);
}

export function downloadXcsProject(panels: Panel[], settings: CutLayoutSettings) {
  const blob = new Blob([panelsToXcsProject(panels, settings)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "boxygen-project.xcs";
  anchor.click();
  URL.revokeObjectURL(url);
}

function pathToXcsObject(points: Point[], placement: PanelPlacement, zOrder: number, idSuffix: string): XcsObject {
  const absolutePoints = transformPointsForPlacement(points, placement);
  const bounds = pointBounds(absolutePoints);
  const id = newId(idSuffix);
  const groupTag = newId(`group-${idSuffix}`);

  return {
    id,
    name: null,
    angle: 0,
    width: round(bounds.maxX - bounds.minX),
    height: round(bounds.maxY - bounds.minY),
    x: round(bounds.minX),
    y: round(bounds.minY),
    isClosePath: true,
    isFill: false,
    lockRatio: true,
    offsetX: round(bounds.minX),
    offsetY: round(bounds.minY),
    zOrder,
    groupTag,
    layerTag: LAYER_COLOR,
    layerColor: LAYER_COLOR,
    visible: true,
    originColor: ORIGIN_COLOR,
    enableTransform: true,
    visibleState: true,
    lockState: false,
    resourceOrigin: "",
    localSkew: { x: 0, y: 0 },
    pivot: { x: 0, y: 0 },
    scale: { x: 1, y: 1 },
    skew: { x: 0, y: 0 },
    type: "PATH",
    fillColor: CUT_COLOR,
    lineColor: CUT_COLOR,
    graphicX: round(bounds.minX),
    graphicY: round(bounds.minY),
    dPath: pathDataForPlacement(points, placement),
    points: [],
    fillRule: "nonzero",
    isCompoundPath: false,
  };
}

function makeCutDisplay(): XcsCutDisplay {
  return {
    processingType: PROCESSING_TYPE,
    data: {
      VECTOR_CUTTING: {
        materialType: "customize",
        planType: "official",
        parameter: {
          customize: {
            power: 1,
            speed: 16,
            repeat: 1,
            cuttingDrop: false,
            cuttingDropValue: 1,
            enableBreakPoint: false,
            breakPointSize: 0.5,
            breakPointCount: 2,
            breakPointMode: "count",
            breakPointDistance: 100,
            breakPointPower: 0,
            enableKerf: false,
            kerfDistance: 0,
          },
        },
      },
      VECTOR_ENGRAVING: {
        materialType: "customize",
        planType: "official",
        parameter: {
          customize: {
            power: 1,
            speed: 20,
            repeat: 1,
            enableKerf: false,
            kerfDistance: 0,
          },
        },
      },
      FILL_VECTOR_ENGRAVING: {
        materialType: "customize",
        planType: "official",
        parameter: {
          customize: {
            power: 1,
            speed: 80,
            repeat: 1,
            density: 100,
            bitmapScanMode: "zMode",
          },
        },
      },
    },
    isFill: false,
    type: "PATH",
    processIgnore: false,
  };
}

function canvasTitle(panels: Panel[], fallbackIndex: number): string {
  const roles = new Set(panels.map((panel) => panel.role));
  const labels: string[] = [];

  if (roles.has("bottom")) labels.push("Bottom");
  if (roles.has("front") || roles.has("back")) labels.push(roles.has("front") && roles.has("back") ? "Fronts" : roles.has("front") ? "Front" : "Back");
  if (roles.has("left") || roles.has("right")) labels.push(roles.has("left") && roles.has("right") ? "Sides" : roles.has("left") ? "Left" : "Right");
  if (roles.has("top")) labels.push("Top");

  const insertCount = panels.filter((panel) => panel.role === "partition").length;
  if (insertCount === 1) labels.push("Insert 1");
  else if (insertCount > 1) labels.push(`Inserts 1-${insertCount}`);

  return labels.length > 0 ? labels.join(" + ") : `Sheet ${fallbackIndex + 1}`;
}

function pointBounds(points: Point[]) {
  return points.reduce(
    (bounds, point) => ({
      minX: Math.min(bounds.minX, point.x),
      minY: Math.min(bounds.minY, point.y),
      maxX: Math.max(bounds.maxX, point.x),
      maxY: Math.max(bounds.maxY, point.y),
    }),
    { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
  );
}

function newId(seed?: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  const input = `${Date.now()}-${Math.random()}-${seed ?? ""}`;
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  const hex = Math.abs(hash).toString(16).padStart(12, "0");
  return `00000000-0000-4000-b000-${hex.slice(0, 12)}`;
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}
