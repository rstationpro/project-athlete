import type { UserSettings } from '../../types/schema';
import type { MeasurementKind } from '../../domain/dataViews';
import { fromCm, fromKg, toCm, toKg } from '../../domain/time';

type Units = Pick<UserSettings, 'weightUnit' | 'distanceUnit'>;

/** Display unit for a measurement kind. */
export function unitFor(kind: MeasurementKind, units: Units) {
  if (kind === 'weight') return units.weightUnit;
  if (kind === 'percent') return '%';
  if (kind === 'seconds') return '秒';
  return units.distanceUnit;
}

/** Canonical (kg, cm, s, %) to display units. */
export function toDisplay(kind: MeasurementKind, value: number, units: Units) {
  if (kind === 'weight') return fromKg(value, units.weightUnit);
  if (kind === 'girth' || kind === 'jump') return fromCm(value, units.distanceUnit);
  return value;
}

/** Display units back to canonical. */
export function toCanonical(kind: MeasurementKind, value: number, units: Units) {
  if (kind === 'weight') return toKg(value, units.weightUnit);
  if (kind === 'girth' || kind === 'jump') return toCm(value, units.distanceUnit);
  return value;
}

export const fixed = (value: number, places = 1) => {
  const text = value.toFixed(places);
  return text.includes('.') ? text.replace(/\.?0+$/, '') : text;
};

/** Precision for a unit when shown to the user. */
export const placesFor = (unit: string) => (unit === 'm' ? 2 : 1);

/** Starts a browser download of text content. */
export function downloadText(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
