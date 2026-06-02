import { Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import type {
  BoxModel,
  HandleCutout,
  HandlePanelTarget,
  HandleStyle,
  JointMode,
  Partition,
  PartitionOrientation,
  PartitionTabStyle,
  ValidationResult,
  DisplayUnit,
} from "../model/types";
import { fromMillimeters, roundDisplay, toMillimeters, unitStep } from "../model/units";

type Props = {
  model: BoxModel;
  validation: ValidationResult;
  unit: DisplayUnit;
  onChange: (model: BoxModel) => void;
  onUnitChange: (unit: DisplayUnit) => void;
};

const jointModes: JointMode[] = ["finger", "dado", "butt"];
const orientations: PartitionOrientation[] = ["widthwise", "lengthwise"];
const tabStyles: PartitionTabStyle[] = ["none", "bottom-tabs", "side-tabs", "full-slot-tab"];
const handleTargets: HandlePanelTarget[] = ["front", "back", "left", "right", "partitions"];
const handleStyles: HandleStyle[] = ["hole", "angled-top"];

export function Controls({ model, validation, unit, onChange, onUnitChange }: Props) {
  const update = <K extends keyof BoxModel>(key: K, value: BoxModel[K]) => onChange({ ...model, [key]: value });
  const updatePartition = (id: string, patch: Partial<Partition>) => {
    onChange({ ...model, partitions: model.partitions.map((partition) => (partition.id === id ? { ...partition, ...patch } : partition)) });
  };
  const updateHandle = (id: string, patch: Partial<HandleCutout>) => {
    onChange({ ...model, handles: model.handles.map((handle) => (handle.id === id ? { ...handle, ...patch } : handle)) });
  };

  return (
    <div className="controls">
      <ControlGroup title="Box">
        <label>
          Units
          <select value={unit} onChange={(event) => onUnitChange(event.target.value as DisplayUnit)}>
            <option value="mm">Millimeters</option>
            <option value="in">Inches</option>
          </select>
        </label>
        <NumberField label="Width" value={model.width} unit={unit} onChange={(value) => update("width", value)} />
        <NumberField label="Height" value={model.height} unit={unit} onChange={(value) => update("height", value)} />
        <NumberField label="Depth" value={model.depth} unit={unit} onChange={(value) => update("depth", value)} />
        <label>
          Dimensions
          <select value={model.dimensionMode} onChange={(event) => update("dimensionMode", event.target.value as BoxModel["dimensionMode"])}>
            <option value="outside">Outside</option>
            <option value="inside">Inside</option>
          </select>
        </label>
        <label className="check-row">
          <input type="checkbox" checked={model.openTop} onChange={(event) => update("openTop", event.target.checked)} />
          Open top
        </label>
      </ControlGroup>

      <ControlGroup title="Material & Joints">
        <NumberField label="Outer thickness" value={model.materialThickness} unit={unit} step={0.1} onChange={(value) => update("materialThickness", value)} />
        <NumberField label="Kerf" value={model.kerf} unit={unit} step={0.01} onChange={(value) => update("kerf", value)} />
        <NumberField label="Clearance" value={model.clearance} unit={unit} step={0.01} onChange={(value) => update("clearance", value)} />
        <NumberField label="Finger width" value={model.fingerWidth} unit={unit} step={0.5} onChange={(value) => update("fingerWidth", value)} />
        <NumberField label="Notch clearance" value={model.notchClearance} unit={unit} step={0.01} onChange={(value) => update("notchClearance", value)} />
        <label>
          Joint mode
          <select value={model.jointMode} onChange={(event) => update("jointMode", event.target.value as JointMode)}>
            {jointModes.map((mode) => (
              <option key={mode} value={mode}>
                {mode}
              </option>
            ))}
          </select>
        </label>
      </ControlGroup>

      <ControlGroup
        title="Handles"
        action={
          <button className="icon-button" title="Add handle cutout" onClick={() => onChange({ ...model, handles: [...model.handles, newHandle(model)] })}>
            <Plus size={16} />
          </button>
        }
      >
        {model.handles.map((handle, index) => (
          <div className="partition-editor" key={handle.id}>
            <div className="partition-head">
              <strong>Handle {index + 1}</strong>
              <button
                className="icon-button"
                title="Remove handle cutout"
                onClick={() => onChange({ ...model, handles: model.handles.filter((item) => item.id !== handle.id) })}
              >
                <Trash2 size={15} />
              </button>
            </div>
            <label>
              Panel
              <select value={handle.target} onChange={(event) => updateHandle(handle.id, { target: event.target.value as HandlePanelTarget })}>
                {handleTargets.map((target) => (
                  <option key={target} value={target}>
                    {target}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Style
              <select value={handle.style} onChange={(event) => updateHandle(handle.id, { style: event.target.value as HandleStyle })}>
                {handleStyles.map((style) => (
                  <option key={style} value={style}>
                    {style}
                  </option>
                ))}
              </select>
            </label>
            <NumberField label="X position" value={handle.x} unit={unit} onChange={(value) => updateHandle(handle.id, { x: value })} />
            <NumberField label="Height from top (Z)" value={handle.z} unit={unit} onChange={(value) => updateHandle(handle.id, { z: value })} />
            <NumberField label="Width" value={handle.width} unit={unit} onChange={(value) => updateHandle(handle.id, { width: value })} />
            <NumberField label="Height" value={handle.height} unit={unit} onChange={(value) => updateHandle(handle.id, { height: value })} />
          </div>
        ))}
      </ControlGroup>

      <ControlGroup
        title="Partitions"
        action={
          <button className="icon-button" title="Add partition" onClick={() => onChange({ ...model, partitions: [...model.partitions, newPartition(model)] })}>
            <Plus size={16} />
          </button>
        }
      >
        {model.partitions.map((partition, index) => (
          <div className="partition-editor" key={partition.id}>
            <div className="partition-head">
              <strong>Partition {index + 1}</strong>
              <button
                className="icon-button"
                title="Remove partition"
                onClick={() => onChange({ ...model, partitions: model.partitions.filter((item) => item.id !== partition.id) })}
              >
                <Trash2 size={15} />
              </button>
            </div>
            <label>
              Orientation
              <select value={partition.orientation} onChange={(event) => updatePartition(partition.id, { orientation: event.target.value as PartitionOrientation })}>
                {orientations.map((orientation) => (
                  <option key={orientation} value={orientation}>
                    {orientation}
                  </option>
                ))}
              </select>
            </label>
            <NumberField label="Position" value={partition.position} unit={unit} onChange={(value) => updatePartition(partition.id, { position: value })} />
            <NumberField label="Height" value={partition.height} unit={unit} onChange={(value) => updatePartition(partition.id, { height: value })} />
            <NumberField label="Thickness" value={partition.thickness} unit={unit} step={0.1} onChange={(value) => updatePartition(partition.id, { thickness: value })} />
            <label>
              Tab style
              <select value={partition.tabStyle} onChange={(event) => updatePartition(partition.id, { tabStyle: event.target.value as PartitionTabStyle })}>
                {tabStyles.map((style) => (
                  <option key={style} value={style}>
                    {style}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ))}
      </ControlGroup>

      {(validation.errors.length > 0 || validation.warnings.length > 0) && (
        <div className="messages">
          {validation.errors.map((error) => (
            <p className="error" key={error}>{error}</p>
          ))}
          {validation.warnings.map((warning) => (
            <p className="warning" key={warning}>{warning}</p>
          ))}
        </div>
      )}
    </div>
  );
}

function ControlGroup({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="control-group">
      <div className="control-title">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function NumberField({
  label,
  value,
  unit,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  unit: DisplayUnit;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label>
      {label} ({unit})
      <input
        type="number"
        min="0"
        step={unitStep(unit, step)}
        value={roundDisplay(fromMillimeters(value, unit))}
        onChange={(event) => onChange(toMillimeters(Number(event.target.value), unit))}
      />
    </label>
  );
}

function newPartition(model: BoxModel): Partition {
  const index = model.partitions.length + 1;
  return {
    id: `partition-${Date.now()}-${index}`,
    orientation: index % 2 === 0 ? "lengthwise" : "widthwise",
    position: index % 2 === 0 ? model.depth / 2 : model.width / 2,
    height: Math.max(1, model.height - 5),
    thickness: 3,
    tabStyle: "full-slot-tab",
  };
}

function newHandle(model: BoxModel): HandleCutout {
  const index = model.handles.length + 1;
  return {
    id: `handle-${Date.now()}-${index}`,
    target: index % 2 === 0 ? "back" : "front",
    style: "hole",
    x: model.width / 2,
    z: 45,
    width: 86,
    height: 24,
  };
}
