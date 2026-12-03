import { DIRECTIONS, INTERFACE_TYPES } from './types';
import type { Component, Connection, Design, Port } from './types';

export const FORMAT = 'progen3d-flow-studio';
export const CURRENT_VERSION = 1;

export function serializeDesign(design: Design): string {
  return JSON.stringify({ format: FORMAT, version: CURRENT_VERSION, design }, null, 2);
}

export type ParseResult = { ok: true; design: Design } | { ok: false; errors: string[] };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Parses and strictly validates a design file. Never throws. */
export function parseDesign(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['The file is not valid JSON.'] };
  }
  if (!isObj(raw) || raw.format !== FORMAT) {
    return { ok: false, errors: [`This is not a ProGen3d Flow Studio design file (missing format "${FORMAT}").`] };
  }
  if (typeof raw.version !== 'number') {
    return { ok: false, errors: ['The file has no numeric "version".'] };
  }
  if (raw.version > CURRENT_VERSION) {
    return {
      ok: false,
      errors: [`The file uses version ${raw.version}, but this app only supports up to version ${CURRENT_VERSION}.`],
    };
  }
  if (raw.version < 1) {
    return { ok: false, errors: [`Unsupported file version ${raw.version}.`] };
  }
  if (!isObj(raw.design)) return { ok: false, errors: ['The file has no "design" object.'] };

  const errors: string[] = [];
  const d = raw.design;
  const name = typeof d.name === 'string' ? d.name : 'Imported design';
  if (!Array.isArray(d.components)) errors.push('"components" must be an array.');
  if (!Array.isArray(d.connections)) errors.push('"connections" must be an array.');
  if (errors.length) return { ok: false, errors };

  const components: Component[] = [];
  const interfaceIds = new Set<string>();
  const componentIds = new Set<string>();

  (d.components as unknown[]).forEach((c, i) => {
    const label = `Component #${i + 1}`;
    if (!isObj(c)) return errors.push(`${label} is not an object.`);
    if (typeof c.id !== 'string' || !c.id) return errors.push(`${label} has no id.`);
    if (componentIds.has(c.id)) errors.push(`${label}: duplicate component id "${c.id}".`);
    componentIds.add(c.id);
    if (typeof c.name !== 'string') errors.push(`${label} has no name.`);
    const pos = c.position;
    if (!isObj(pos) || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) {
      errors.push(`${label} has an invalid canvas position.`);
    }
    if (!Array.isArray(c.interfaces)) {
      errors.push(`${label} "interfaces" must be an array.`);
      return;
    }
    const ports: Port[] = [];
    c.interfaces.forEach((p: unknown, j: number) => {
      const pl = `${label} interface #${j + 1}`;
      if (!isObj(p)) return errors.push(`${pl} is not an object.`);
      if (typeof p.id !== 'string' || !p.id) return errors.push(`${pl} has no id.`);
      if (interfaceIds.has(p.id)) errors.push(`${pl}: duplicate interface id "${p.id}".`);
      interfaceIds.add(p.id);
      if (typeof p.name !== 'string') errors.push(`${pl} has no name.`);
      if (!DIRECTIONS.includes(p.direction as never)) errors.push(`${pl} has an invalid direction.`);
      if (!INTERFACE_TYPES.includes(p.type as never)) errors.push(`${pl} has an invalid type.`);
      ports.push({
        id: p.id,
        name: String(p.name ?? ''),
        direction: p.direction as Port['direction'],
        type: p.type as Port['type'],
        notes: typeof p.notes === 'string' ? p.notes : '',
      });
    });
    components.push({
      id: c.id,
      name: String(c.name ?? ''),
      notes: typeof c.notes === 'string' ? c.notes : '',
      position: isObj(pos) ? { x: Number(pos.x), y: Number(pos.y) } : { x: 0, y: 0 },
      interfaces: ports,
    });
  });

  const connections: Connection[] = [];
  const connectionIds = new Set<string>();
  (d.connections as unknown[]).forEach((c, i) => {
    const label = `Connection #${i + 1}`;
    if (!isObj(c)) return errors.push(`${label} is not an object.`);
    if (typeof c.id !== 'string' || !c.id) return errors.push(`${label} has no id.`);
    if (connectionIds.has(c.id)) errors.push(`${label}: duplicate connection id "${c.id}".`);
    connectionIds.add(c.id);
    if (typeof c.sourceInterfaceId !== 'string' || !interfaceIds.has(c.sourceInterfaceId)) {
      errors.push(`${label} refers to a missing source interface.`);
    }
    if (typeof c.targetInterfaceId !== 'string' || !interfaceIds.has(c.targetInterfaceId)) {
      errors.push(`${label} refers to a missing destination interface.`);
    }
    connections.push({
      id: c.id,
      name: typeof c.name === 'string' ? c.name : '',
      description: typeof c.description === 'string' ? c.description : '',
      sourceInterfaceId: String(c.sourceInterfaceId),
      targetInterfaceId: String(c.targetInterfaceId),
    });
  });

  if (errors.length) return { ok: false, errors };
  return { ok: true, design: { name, components, connections } };
}
