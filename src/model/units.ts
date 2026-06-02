import type { DisplayUnit } from "./types";

const MM_PER_INCH = 25.4;

export function fromMillimeters(value: number, unit: DisplayUnit): number {
  return unit === "in" ? value / MM_PER_INCH : value;
}

export function toMillimeters(value: number, unit: DisplayUnit): number {
  return unit === "in" ? value * MM_PER_INCH : value;
}

export function unitStep(unit: DisplayUnit, mmStep: number): number {
  return unit === "in" ? roundDisplay(mmStep / MM_PER_INCH) : mmStep;
}

export function roundDisplay(value: number): number {
  return Math.round(value * 1000) / 1000;
}
