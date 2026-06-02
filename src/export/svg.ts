import type { CutLayoutSettings, Panel, Point } from "../model/types";

const PANEL_GAP = 18;
const LABEL_GAP = 8;

export function panelsToSvg(panels: Panel[], settings: CutLayoutSettings): string {
  return panelsToSheetSvgs(panels, settings)[0]?.svg ?? emptySheetSvg(settings);
}

export function panelsToSheetSvgs(panels: Panel[], settings: CutLayoutSettings): Array<{ filename: string; svg: string }> {
  const placements = layoutPanels(panels, settings);
  const origins = sheetOriginsForLayout(placements, settings);

  return origins.map((origin, index) => {
    const body = placements
      .filter((placement) => placement.sheetX === origin.x)
      .map(({ panel, x, y }) => panelToSvgPaths(panel, x - origin.x, y - origin.y))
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
  let sheetX = margin;
  let sheetY = margin;
  let x = margin;
  let y = margin;
  let rowHeight = 0;

  return panels.map((panel) => {
    const bounds = panelBounds(panel);
    const physicalWidth = bounds.maxX - bounds.minX;
    const physicalHeight = bounds.maxY - bounds.minY;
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
    const placement = { panel, x: x - bounds.minX, y: y - bounds.minY, sheetX };
    x += physicalWidth + gap;
    rowHeight = Math.max(rowHeight, physicalHeight);
    return placement;
  });
}

export function sheetOriginsForLayout(layout: Array<{ panel: Panel; x: number; y: number; sheetX: number }>, settings: CutLayoutSettings) {
  const margin = settings.mode === "shared-edge" ? PANEL_GAP : Math.max(PANEL_GAP, settings.gap);
  const origins: Array<{ x: number; y: number }> = [];
  layout.forEach((item) => {
    if (!origins.some((origin) => origin.x === item.sheetX && origin.y === margin)) origins.push({ x: item.sheetX, y: margin });
  });
  return origins.length > 0 ? origins : [{ x: margin, y: margin }];
}

function panelToSvgPaths(panel: Panel, x: number, y: number): string {
  const outline = pathData(panel.outline, x, y);
  const cutouts = panel.cutouts
    .map((cutout) => `<path d="${pathData(cutout, x, y)}" fill="none" stroke="#d00000" stroke-width="0.1" vector-effect="non-scaling-stroke" />`)
    .join("\n  ");

  return `<g id="${escapeXml(panel.id)}">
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

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function escapeXml(value: string): string {
  return value.replace(/[<>&"]/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[char] ?? char);
}
