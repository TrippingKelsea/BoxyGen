import { useMemo } from "react";
import type { CutLayoutSettings, DisplayUnit, Panel } from "../model/types";
import { fromMillimeters, roundDisplay, toMillimeters, unitStep } from "../model/units";
import { layoutPanels, pathDataForPlacement, sheetOriginsForLayout, transformPointsForPlacement } from "../export/svg";
import { layoutWarningsForMachine, machineProfiles } from "../model/machines";

type Props = {
  panels: Panel[];
  settings: CutLayoutSettings;
  onSettingsChange: (settings: CutLayoutSettings) => void;
  unit: DisplayUnit;
};

export function CutLayout2D({ panels, settings, onSettingsChange, unit }: Props) {
  const layout = useMemo(() => layoutPanels(panels, settings), [panels, settings]);
  const sheetOrigins = useMemo(() => sheetOriginsForLayout(layout, settings), [layout, settings]);
  const warnings = useMemo(() => layoutWarningsForMachine(settings.sheetWidth, settings.sheetHeight, settings.machineId), [settings.sheetWidth, settings.sheetHeight, settings.machineId]);
  const width = Math.max(...layout.map((item) => placementBounds(item).maxX), settings.sheetWidth, 100) + 20;
  const height = Math.max(...layout.map((item) => placementBounds(item).maxY + 12), settings.sheetHeight, 100) + 20;

  return (
    <div className="cut-preview">
      <div className="pane-title">
        <h2>Cut Layout</h2>
        <div className="layout-tools">
          <select
            value={settings.machineId}
            onChange={(event) => {
              const machineId = event.target.value as CutLayoutSettings["machineId"];
              const machine = machineProfiles.find((item) => item.id === machineId);
              onSettingsChange({
                ...settings,
                machineId,
                sheetWidth: machine?.maxWidth ?? settings.sheetWidth,
                sheetHeight: machine?.maxHeight ?? settings.sheetHeight,
              });
            }}
            aria-label="Machine"
          >
            {machineProfiles.map((machine) => (
              <option key={machine.id} value={machine.id}>{machine.name}</option>
            ))}
            <option value="custom">Custom</option>
          </select>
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
              onChange={(event) => onSettingsChange({ ...settings, machineId: "custom", sheetWidth: toMillimeters(Number(event.target.value), unit) })}
            />
          </label>
          <label>
            Sheet H ({unit})
            <input
              type="number"
              min="0"
              step={unitStep(unit, 10)}
              value={roundDisplay(fromMillimeters(settings.sheetHeight, unit))}
              onChange={(event) => onSettingsChange({ ...settings, machineId: "custom", sheetHeight: toMillimeters(Number(event.target.value), unit) })}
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
      <div className="layout-warnings">
        {warnings.map((warning) => (
          <p key={warning}>{warning}</p>
        ))}
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} aria-label="2D laser cut layout">
        {sheetOrigins.map((origin, index) => (
          <g key={`sheet-${index}`}>
            <rect x={origin.x} y={origin.y} width={settings.sheetWidth} height={settings.sheetHeight} className="sheet-boundary" />
            <text x={origin.x + 4} y={origin.y + 8} className="sheet-label">Sheet {index + 1}</text>
          </g>
        ))}
        {layout.map((placement) => (
          <g key={placement.panel.id}>
            <path d={pathDataForPlacement(placement.panel.outline, placement)} className="svg-outline" />
            {placement.panel.cutouts.map((cutout, index) => (
              <path key={index} d={pathDataForPlacement(cutout, placement)} className="svg-cutout" />
            ))}
            {settings.showLabels && <text x={placement.x} y={placementBounds(placement).maxY + 7}>{placement.panel.name}</text>}
          </g>
        ))}
      </svg>
    </div>
  );
}

function placementBounds(placement: ReturnType<typeof layoutPanels>[number]) {
  const points = [
    ...transformPointsForPlacement(placement.panel.outline, placement),
    ...placement.panel.cutouts.flatMap((cutout) => transformPointsForPlacement(cutout, placement)),
  ];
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
