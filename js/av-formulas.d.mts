export type LedWallInput = { mode?: unknown; pitchMm: number; cabinetWidthMm: number; cabinetHeightMm: number; cabinetPixelsWide?: number | null; cabinetPixelsHigh?: number | null; rotated?: boolean; cabinetsWide: number; cabinetsHigh: number; targetWidthFt?: number; targetHeightFt?: number; targetWidthPx?: number; targetHeightPx?: number };
export type LedWallLayout = { mode: 'layout' | 'targetSize' | 'targetRaster' | 'custom'; rotated: boolean; rasterGiven: boolean; enteredPixelsWide: number; enteredPixelsHigh: number; pitchDerivedWide: number; pitchDerivedHigh: number; cabinetWidthMm: number; cabinetHeightMm: number; cabinetPixelsWide: number; cabinetPixelsHigh: number; cabinetsWide: number; cabinetsHigh: number; wallWidthMm: number; wallHeightMm: number; wallWidthPx: number; wallHeightPx: number };
export function loadAmps(watts: number, volts: number, powerFactor: number): number;
export function throwDistance(width: number, ratio: number): number;
export function throwRatio(distance: number, width: number): number;
export function imageWidth(distance: number, ratio: number): number;
export function ledWallLayout(input: LedWallInput): LedWallLayout;
export function ledViewingRule(pitchMm: number): { minimumM: number; optimalM: number };
export function acuityMaxPitchMm(distanceM: number): number;
