import { useMemo } from "react";
import type { CutLayoutSettings, DisplayUnit, Panel, Point } from "../model/types";
import { fromMillimeters, roundDisplay, toMillimeters, unitStep } from "../model/units";

type Props = {
  panels: Panel[];
  settings: CutLayoutSettings;
  onSettingsChange: (settings: CutLayoutSettings) => void;
  unit: DisplayUnit;
};

export function CutLayout2D({ panels, settings, onSettingsChange, unit }: Props) {
  const layout = useMemo(() => layoutPanels(panels, settings), [panels, settings]);
  const sheetOrigins = useMemo(() => sheetOriginsForLayout(layout, settings), [layout, settings]);
  const width = Math.max(...layout.map((item) => item.x + panelBounds(item.panel).maxX), settings.sheetWidth, 100) + 20;
  const height = Math.max(...layout.map((item) => item.y + panelBounds(item.panel).maxY + 12), settings.sheetHeight, 100) + 20;

  return (
    <div className="cut-preview">
      <div className="pane-title">
        <h2>Cut Layout</h2>
        <div className="layout-tools">
          <select
            value={settings.mode}
            onChange={(event) => onSettingsChange({ ...settings, mode: event.target.value as CutLayoutSettings["mode"] })}
            aria-label="Cut layout mode"
          >
            <option value="shared-edge">Shared edges</option>
            <option value="spaced">Spaced</option>
          </select>
          <label>
            Sheet W ({unit})
            <input
              type="number"
              min="0"
              step={unitStep(unit, 10)}
              value={roundDisplay(fromMillimeters(settings.sheetWidth, unit))}
              onChange={(event) => onSettingsChange({ ...settings, sheetWidth: toMillimeters(Number(event.target.value), unit) })}
            />
          </label>
          <label>
            Sheet H ({unit})
            <input
              type="number"
              min="0"
              step={unitStep(unit, 10)}
              value={roundDisplay(fromMillimeters(settings.sheetHeight, unit))}
              onChange={(event) => onSettingsChange({ ...settings, sheetHeight: toMillimeters(Number(event.target.value), unit) })}
            />
          </label>
          <label className="compact-check">
            <input
              type="checkbox"
              checked={settings.showLabels}
              onChange={(event) => onSettingsChange({ ...settings, showLabels: event.target.checked })}
            />
            Labels
          </label>
        </div>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} aria-label="2D laser cut layout">
        {sheetOrigins.map((origin, index) => (
          <g key={`sheet-${index}`}>
            <rect x={origin.x} y={origin.y} width={settings.sheetWidth} height={settings.sheetHeight} className="sheet-boundary" />
            <text x={origin.x + 4} y={origin.y + 8} className="sheet-label">Sheet {index + 1}</text>
          </g>
        ))}
        {layout.map(({ panel, x, y }) => (
          <g key={panel.id}>
            <path d={pathData(panel.outline, x, y)} className="svg-outline" />
            {panel.cutouts.map((cutout, index) => (
              <path key={index} d={pathData(cutout, x, y)} className="svg-cutout" />
            ))}
            {settings.showLabels && <text x={x} y={y + panel.height + 7}>{panel.name}</text>}
          </g>
        ))}
      </svg>
    </div>
  );
}

function layoutPanels(panels: Panel[], settings: CutLayoutSettings) {
  const gap = settings.mode === "shared-edge" ? 0 : settings.gap;
  const margin = 10;
  const maxRowWidth = Math.max(120, settings.sheetWidth);
  const maxSheetHeight = Math.max(120, settings.sheetHeight);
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
      y += rowHeight + gap + (settings.showLabels ? 14 : 0);
      rowHeight = 0;
    }
    if (y > sheetY && y + physicalHeight > sheetY + maxSheetHeight) {
      sheetX += maxRowWidth + 30;
      sheetY = margin;
      x = sheetX;
      y = sheetY;
      rowHeight = 0;
    }
    const item = { panel, x: x - bounds.minX, y: y - bounds.minY };
    x += physicalWidth + gap;
    rowHeight = Math.max(rowHeight, physicalHeight);
    return item;
  });
}

function sheetOriginsForLayout(layout: Array<{ panel: Panel; x: number; y: number }>, settings: CutLayoutSettings) {
  const pitch = Math.max(120, settings.sheetWidth) + 30;
  const origins: Array<{ x: number; y: number }> = [];
  layout.forEach((item) => {
    const originX = Math.floor((item.x - 10) / pitch) * pitch + 10;
    if (!origins.some((origin) => origin.x === originX && origin.y === 10)) origins.push({ x: originX, y: 10 });
  });
  return origins.length > 0 ? origins : [{ x: 10, y: 10 }];
}

function panelBounds(panel: Panel) {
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

function pathData(points: Point[], offsetX: number, offsetY: number): string {
  return points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x + offsetX} ${point.y + offsetY}`)
    .join(" ")
    .concat(" Z");
}
