import type { Component, Design, Port } from './types';

export function findInterface(
  design: Design,
  interfaceId: string,
): { component: Component; port: Port } | undefined {
  for (const component of design.components) {
    const port = component.interfaces.find((p) => p.id === interfaceId);
    if (port) return { component, port };
  }
  return undefined;
}

export function describeInterface(design: Design, interfaceId: string): string {
  const found = findInterface(design, interfaceId);
  return found ? `${found.component.name} › ${found.port.name}` : '(missing interface)';
}
