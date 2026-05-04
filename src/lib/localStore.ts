import type { TrackerData } from './data';

const KEY = 'feige-life-tracker';

import initialData from '../../data/tracker.json';

export function loadData(): TrackerData {
  if (typeof window === 'undefined') return initialData as TrackerData;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  // First load: use initial data
  const data = initialData as TrackerData;
  saveData(data);
  return data;
}

export function saveData(data: TrackerData): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch { /* ignore */ }
}

export function exportJSON(data: TrackerData): string {
  return JSON.stringify(data, null, 2);
}

export function importJSON(json: string): TrackerData {
  const data = JSON.parse(json) as TrackerData;
  saveData(data);
  return data;
}
