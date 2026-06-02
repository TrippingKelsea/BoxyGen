import type { MachineId, MachineProfile } from "./types";

export const machineProfiles: MachineProfile[] = [
  {
    id: "p2s",
    name: "xTool P2S",
    maxWidth: 600,
    maxHeight: 300,
    supportsConveyor: true,
    supportsRotary: true,
  },
];

export function machineProfileFor(id: MachineId): MachineProfile | undefined {
  return machineProfiles.find((machine) => machine.id === id);
}

export function layoutWarningsForMachine(sheetWidth: number, sheetHeight: number, machineId: MachineId): string[] {
  if (machineId === "custom") return [];
  const machine = machineProfileFor(machineId);
  if (!machine) return [];

  const warnings: string[] = [];
  if (sheetWidth > machine.maxWidth || sheetHeight > machine.maxHeight) {
    warnings.push(`${machine.name} work area is ${machine.maxWidth} x ${machine.maxHeight}mm without passthrough or rotary setup.`);
    if (machine.supportsConveyor) warnings.push(`${machine.name} can use conveyor/passthrough workflows, but this layout currently exports fixed-bed canvases only.`);
    if (machine.supportsRotary) warnings.push(`${machine.name} rotary work is not modeled for flat box panels.`);
  }
  return warnings;
}
