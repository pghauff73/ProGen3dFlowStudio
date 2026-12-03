import { exampleDesign } from './model/example';
import { parseDesign, serializeDesign } from './model/serialization';
import type { Design } from './model/types';

const KEY = 'progen3d-flow-studio:design';

export function loadDesign(): Design {
  try {
    const text = localStorage.getItem(KEY);
    if (text) {
      const r = parseDesign(text);
      if (r.ok) return r.design;
    }
  } catch {
    /* storage unavailable */
  }
  return exampleDesign();
}

export function saveDesign(design: Design): void {
  try {
    localStorage.setItem(KEY, serializeDesign(design));
  } catch {
    /* storage unavailable or full; autosave is best-effort */
  }
}
