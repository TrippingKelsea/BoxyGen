import { useMemo, useState } from "react";
import { Controls } from "./components/Controls";
import { CutLayout2D } from "./components/CutLayout2D";
import { Preview3D } from "./components/Preview3D";
import { generatePanels, validateModel } from "./geometry/panels";
import { defaultModel, type BoxModel, type CutLayoutSettings, type DisplayUnit } from "./model/types";
import { downloadSheetSvgs } from "./export/svg";
import { downloadXcsProject } from "./export/xcs";

export function App() {
  const [model, setModel] = useState<BoxModel>(defaultModel);
  const [displayUnit, setDisplayUnit] = useState<DisplayUnit>("mm");
  const [layoutSettings, setLayoutSettings] = useState<CutLayoutSettings>({
    mode: "shared-edge",
    machineId: "p2s",
    sheetWidth: 600,
    sheetHeight: 300,
    gap: 18,
    showLabels: true,
  });
  const validation = useMemo(() => validateModel(model), [model]);
  const panels = useMemo(() => (validation.valid ? generatePanels(model) : []), [model, validation.valid]);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <h1>BoxyGen</h1>
          <div className="export-actions">
            <button
              onClick={() => downloadSheetSvgs(panels, layoutSettings)}
              disabled={!validation.valid}
            >
              Export SVG
            </button>
            <button
              onClick={() => downloadXcsProject(panels, layoutSettings)}
              disabled={!validation.valid}
              title="Experimental legacy XCS project export"
            >
              Export XCS
            </button>
          </div>
        </div>
        <Controls model={model} onChange={setModel} validation={validation} unit={displayUnit} onUnitChange={setDisplayUnit} />
      </aside>
      <main className="workspace">
        <section className="preview-pane">
          <Preview3D model={model} panels={panels} />
        </section>
        <section className="layout-pane">
          <CutLayout2D panels={panels} settings={layoutSettings} onSettingsChange={setLayoutSettings} unit={displayUnit} />
        </section>
      </main>
    </div>
  );
}
