import type { CutLayoutSettings, Panel, Point } from "../model/types";

const PANEL_GAP = 18;
const LABEL_GAP = 8;

export type PanelPlacement = {
  panel: Panel;
  x: number;
  y: number;
  sheetX: number;
  rotation: 0 | 90;
  bounds: ReturnType<typeof panelBounds>;
};

export function panelsToSvg(panels: Panel[], settings: CutLayoutSettings): string {
  return panelsToSheetSvgs(panels, settings)[0]?.svg ?? emptySheetSvg(settings);
}

export function panelsToSheetSvgs(panels: Panel[], settings: CutLayoutSettings): Array<{ filename: string; svg: string }> {
  const placements = layoutPanels(panels, settings);
  const origins = sheetOriginsForLayout(placements, settings);

  return origins.map((origin, index) => {
    const body = placements
      .filter((placement) => placement.sheetX === origin.x)
      .map((placement) => panelToSvgPaths({ ...placement, x: placement.x - origin.x, y: placement.y - origin.y }))
      .join("\n");

    return {
      filename: `boxygen-sheet-${index + 1}.svg`,
      svg: sheetSvg(settings, body),
    };
  });
}

function sheetSvg(settings: CutLayoutSettings, body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${round(settings.sheetWidth)}mm" height="${round(settings.sheetHeight)}mm" viewBox="0 0 ${round(settings.sheetWidth)} ${round(settings.sheetHeight)}">
  <desc>BoxyGen laser cut sheet. Units are millimeters. Import at 1:1 scale.</desc>
  ${body}
</svg>`;
}

function emptySheetSvg(settings: CutLayoutSettings): string {
  return sheetSvg(settings, "");
}

export function downloadSvg(filename: string, svg: string) {
  const blob = new Blob([svg], { type: "image/svg+xml" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function downloadSheetSvgs(panels: Panel[], settings: CutLayoutSettings) {
  panelsToSheetSvgs(panels, settings).forEach((file, index) => {
    window.setTimeout(() => downloadSvg(file.filename, file.svg), index * 150);
  });
}

export function layoutPanels(panels: Panel[], settings: CutLayoutSettings) {
  const gap = settings.mode === "shared-edge" ? 0 : settings.gap;
  const margin = settings.mode === "shared-edge" ? PANEL_GAP : Math.max(PANEL_GAP, settings.gap);
  const maxRowWidth = Math.max(100, settings.sheetWidth);
  const maxSheetHeight = Math.max(100, settings.sheetHeight);
  const orderedPanels = orderPanelsForLayout(panels);
  let sheetX = margin;
  let sheetY = margin;
  let x = margin;
  let y = margin;
  let rowHeight = 0;

  return orderedPanels.map((panel): PanelPlacement => {
    const bounds = panelBounds(panel);
    const rotation = preferredRotation(bounds, maxRowWidth, maxSheetHeight);
    const size = rotatedSize(bounds, rotation);
    const physicalWidth = size.width;
    const physicalHeight = size.height;
    if (x > sheetX && x + physicalWidth > sheetX + maxRowWidth) {
      x = sheetX;
      y += rowHeight + gap + LABEL_GAP;
      rowHeight = 0;
    }
    if (y > sheetY && y + physicalHeight > sheetY + maxSheetHeight) {
      sheetX += maxRowWidth + PANEL_GAP * 2;
      sheetY = margin;
      x = sheetX;
      y = sheetY;
      rowHeight = 0;
    }
    const placement = { panel, x, y, sheetX, rotation, bounds };
    x += physicalWidth + gap;
    rowHeight = Math.max(rowHeight, physicalHeight);
    return placement;
  });
}

export function sheetOriginsForLayout(layout: PanelPlacement[], settings: CutLayoutSettings) {
  const margin = settings.mode === "shared-edge" ? PANEL_GAP : Math.max(PANEL_GAP, settings.gap);
  const origins: Array<{ x: number; y: number }> = [];
  layout.forEach((item) => {
    if (!origins.some((origin) => origin.x === item.sheetX && origin.y === margin)) origins.push({ x: item.sheetX, y: margin });
  });
  return origins.length > 0 ? origins : [{ x: margin, y: margin }];
}

function panelToSvgPaths(placement: PanelPlacement): string {
  const outline = pathDataForPlacement(placement.panel.outline, placement);
  const cutouts = placement.panel.cutouts
    .map((cutout) => `<path d="${pathDataForPlacement(cutout, placement)}" fill="none" stroke="#d00000" stroke-width="0.1" vector-effect="non-scaling-stroke" />`)
    .join("\n  ");

  return `<g id="${escapeXml(placement.panel.id)}">
  <path d="${outline}" fill="none" stroke="#d00000" stroke-width="0.1" vector-effect="non-scaling-stroke" />
  ${cutouts}
</g>`;
}

export function panelBounds(panel: Panel) {
  const points = [...panel.outline, ...panel.cutouts.flat()];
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

export function pathData(points: Point[], offsetX: number, offsetY: number): string {
  return points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${round(point.x + offsetX)} ${round(point.y + offsetY)}`)
    .join(" ")
    .concat(" Z");
}

export function pathDataForPlacement(points: Point[], placement: Pick<PanelPlacement, "x" | "y" | "rotation" | "bounds">): string {
  return transformPointsForPlacement(points, placement)
    .map((point, index) => `${index === 0 ? "M" : "L"} ${round(point.x)} ${round(point.y)}`)
    .join(" ")
    .concat(" Z");
}

export function transformPointsForPlacement(points: Point[], placement: Pick<PanelPlacement, "x" | "y" | "rotation" | "bounds">): Point[] {
  const width = placement.bounds.maxX - placement.bounds.minX;
  return points.map((point) => {
    const localX = point.x - placement.bounds.minX;
    const localY = point.y - placement.bounds.minY;
    if (placement.rotation === 90) {
      return {
        x: placement.x + localY,
        y: placement.y + width - localX,
      };
    }
    return {
      x: placement.x + localX,
      y: placement.y + localY,
    };
  });
}

function orderPanelsForLayout(panels: Panel[]): Panel[] {
  const rank: Record<Panel["role"], number> = {
    bottom: 0,
    front: 1,
    back: 2,
    left: 3,
    right: 4,
    top: 5,
    partition: 6,
  };
  return [...panels].sort((a, b) => rank[a.role] - rank[b.role]);
}

function preferredRotation(bounds: ReturnType<typeof panelBounds>, maxSheetWidth: number, maxSheetHeight: number): 0 | 90 {
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  const fitsUnrotated = width <= maxSheetWidth && height <= maxSheetHeight;
  const fitsRotated = height <= maxSheetWidth && width <= maxSheetHeight;
  if (!fitsUnrotated && fitsRotated) return 90;
  if (fitsUnrotated && fitsRotated && height > width && height > maxSheetHeight * 0.7) return 90;
  return 0;
}

function rotatedSize(bounds: ReturnType<typeof panelBounds>, rotation: 0 | 90) {
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  return rotation === 90 ? { width: height, height: width } : { width, height };
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function escapeXml(value: string): string {
  return value.replace(/[<>&"]/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[char] ?? char);
}
