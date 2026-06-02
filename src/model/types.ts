export type Point = { x: number; y: number };

export type PanelRole =
  | "front"
  | "back"
  | "left"
  | "right"
  | "bottom"
  | "top"
  | "partition";

export type Panel = {
  id: string;
  name: string;
  width: number;
  height: number;
  thickness: number;
  outline: Point[];
  cutouts: Point[][];
  role: PanelRole;
  meta?: {
    orientation?: PartitionOrientation;
    position?: number;
    height?: number;
    length?: number;
  };
};

export type DimensionMode = "outside" | "inside";
export type JointMode = "finger" | "dado" | "butt";
export type PartitionOrientation = "widthwise" | "lengthwise";
export type PartitionTabStyle = "none" | "bottom-tabs" | "side-tabs" | "full-slot-tab";
export type HandleStyle = "hole" | "angled-top";
export type HandlePanelTarget = "front" | "back" | "left" | "right" | "partitions";

export type HandleCutout = {
  id: string;
  target: HandlePanelTarget;
  style: HandleStyle;
  x: number;
  z: number;
  width: number;
  height: number;
};

export type Partition = {
  id: string;
  orientation: PartitionOrientation;
  position: number;
  height: number;
  thickness: number;
  tabStyle: PartitionTabStyle;
};

export type BoxModel = {
  width: number;
  height: number;
  depth: number;
  materialThickness: number;
  kerf: number;
  clearance: number;
  fingerWidth: number;
  openTop: boolean;
  dimensionMode: DimensionMode;
  jointMode: JointMode;
  notchClearance: number;
  handles: HandleCutout[];
  partitions: Partition[];
};

export type CutLayoutMode = "spaced" | "shared-edge";
export type MachineId = "p2s" | "custom";

export type CutLayoutSettings = {
  mode: CutLayoutMode;
  machineId: MachineId;
  sheetWidth: number;
  sheetHeight: number;
  gap: number;
  showLabels: boolean;
};

export type MachineProfile = {
  id: MachineId;
  name: string;
  maxWidth: number;
  maxHeight: number;
  supportsConveyor?: boolean;
  supportsRotary?: boolean;
};

export type DisplayUnit = "mm" | "in";

export type ResolvedDimensions = {
  outerWidth: number;
  outerHeight: number;
  outerDepth: number;
  innerWidth: number;
  innerHeight: number;
  innerDepth: number;
};

export type ValidationResult = {
  valid: boolean;
  errors: string[];
  warnings: string[];
};

export const defaultModel: BoxModel = {
  width: 250,
  height: 175,
  depth: 400,
  materialThickness: 3,
  kerf: 0.15,
  clearance: 0.1,
  fingerWidth: 12,
  openTop: true,
  dimensionMode: "outside",
  jointMode: "finger",
  notchClearance: 0.15,
  handles: [
    {
      id: "handle-front",
      target: "front",
      style: "hole",
      x: 125,
      z: 45,
      width: 86,
      height: 24,
    },
    {
      id: "handle-back",
      target: "back",
      style: "hole",
      x: 125,
      z: 45,
      width: 86,
      height: 24,
    },
  ],
  partitions: [
    {
      id: "p-width-1",
      orientation: "lengthwise",
      position: 197,
      height: 170,
      thickness: 3,
      tabStyle: "full-slot-tab",
    },
  ],
};
