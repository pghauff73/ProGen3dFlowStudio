import { newId } from './ids';
import { validateLink, hasErrors } from './validation';
import type { Connection, Design, Direction, InterfaceType, Issue, Port } from './types';

export function emptyDesign(name = 'Untitled design'): Design {
  return { name, components: [], connections: [] };
}

export function addComponent(design: Design, name: string, position: { x: number; y: number }): { design: Design; id: string } {
  const id = newId('cmp');
  return {
    id,
    design: { ...design, components: [...design.components, { id, name, notes: '', position, interfaces: [] }] },
  };
}

export function updateComponent(
  design: Design,
  id: string,
  patch: Partial<{ name: string; notes: string; position: { x: number; y: number } }>,
): Design {
  return { ...design, components: design.components.map((c) => (c.id === id ? { ...c, ...patch } : c)) };
}

export function addInterface(
  design: Design,
  componentId: string,
  init: Partial<Omit<Port, 'id'>> = {},
): { design: Design; id: string } {
  const id = newId('if');
  const port: Port = {
    id,
    name: init.name ?? 'New interface',
    direction: init.direction ?? 'input',
    type: init.type ?? 'fluid',
    notes: init.notes ?? '',
  };
  return {
    id,
    design: {
      ...design,
      components: design.components.map((c) =>
        c.id === componentId ? { ...c, interfaces: [...c.interfaces, port] } : c,
      ),
    },
  };
}

export function updateInterface(
  design: Design,
  interfaceId: string,
  patch: Partial<{ name: string; notes: string; direction: Direction; type: InterfaceType }>,
): Design {
  return {
    ...design,
    components: design.components.map((c) => ({
      ...c,
      interfaces: c.interfaces.map((p) => (p.id === interfaceId ? { ...p, ...patch } : p)),
    })),
  };
}

/** Connections that would be removed if the given interfaces were deleted. */
export function connectionsForInterfaces(design: Design, interfaceIds: string[]): Connection[] {
  const ids = new Set(interfaceIds);
  return design.connections.filter((c) => ids.has(c.sourceInterfaceId) || ids.has(c.targetInterfaceId));
}

export function connectionsForComponent(design: Design, componentId: string): Connection[] {
  const component = design.components.find((c) => c.id === componentId);
  return component ? connectionsForInterfaces(design, component.interfaces.map((p) => p.id)) : [];
}

export function removeInterface(design: Design, interfaceId: string): Design {
  const doomed = new Set(connectionsForInterfaces(design, [interfaceId]).map((c) => c.id));
  return {
    ...design,
    components: design.components.map((c) => ({
      ...c,
      interfaces: c.interfaces.filter((p) => p.id !== interfaceId),
    })),
    connections: design.connections.filter((c) => !doomed.has(c.id)),
  };
}

export function removeComponent(design: Design, componentId: string): Design {
  const doomed = new Set(connectionsForComponent(design, componentId).map((c) => c.id));
  return {
    ...design,
    components: design.components.filter((c) => c.id !== componentId),
    connections: design.connections.filter((c) => !doomed.has(c.id)),
  };
}

export type AddConnectionResult =
  | { ok: true; design: Design; id: string; issues: Issue[] }
  | { ok: false; issues: Issue[] };

/** Adds a connection unless it has errors. Warnings (e.g. type mismatch) are returned but do not block. */
export function addConnection(
  design: Design,
  sourceInterfaceId: string,
  targetInterfaceId: string,
  extra: { name?: string; description?: string } = {},
): AddConnectionResult {
  const issues = validateLink(design, sourceInterfaceId, targetInterfaceId);
  if (hasErrors(issues)) return { ok: false, issues };
  const id = newId('con');
  const connection: Connection = {
    id,
    name: extra.name ?? '',
    description: extra.description ?? '',
    sourceInterfaceId,
    targetInterfaceId,
  };
  return { ok: true, id, issues, design: { ...design, connections: [...design.connections, connection] } };
}

export function updateConnection(
  design: Design,
  id: string,
  patch: Partial<{ name: string; description: string }>,
): Design {
  return { ...design, connections: design.connections.map((c) => (c.id === id ? { ...c, ...patch } : c)) };
}

export function removeConnection(design: Design, id: string): Design {
  return { ...design, connections: design.connections.filter((c) => c.id !== id) };
}
