import { describeInterface, findInterface } from './lookup';
import type { Connection, Design, Issue } from './types';

/**
 * Validates a (possibly not yet created) link between two interfaces.
 * `ignoreConnectionId` excludes an existing connection from duplicate checks (for edits).
 */
export function validateLink(
  design: Design,
  sourceInterfaceId: string,
  targetInterfaceId: string,
  ignoreConnectionId?: string,
): Issue[] {
  const issues: Issue[] = [];
  const source = findInterface(design, sourceInterfaceId);
  const target = findInterface(design, targetInterfaceId);

  if (!source) {
    issues.push({ severity: 'error', code: 'missing-source', message: 'The source interface no longer exists.' });
  }
  if (!target) {
    issues.push({ severity: 'error', code: 'missing-target', message: 'The destination interface no longer exists.' });
  }
  if (!source || !target) return issues;

  if (source.port.id === target.port.id) {
    issues.push({
      severity: 'error',
      code: 'same-interface',
      message: 'A connection cannot start and end at the same interface.',
    });
    return issues;
  }

  if (source.port.direction === 'input') {
    issues.push({
      severity: 'error',
      code: 'source-direction',
      message: `${describeInterface(design, source.port.id)} is an input, so flow cannot start there. Use an output or bidirectional interface as the source.`,
    });
  }
  if (target.port.direction === 'output') {
    issues.push({
      severity: 'error',
      code: 'target-direction',
      message: `${describeInterface(design, target.port.id)} is an output, so flow cannot end there. Use an input or bidirectional interface as the destination.`,
    });
  }

  const duplicate = design.connections.some(
    (c) =>
      c.id !== ignoreConnectionId &&
      c.sourceInterfaceId === sourceInterfaceId &&
      c.targetInterfaceId === targetInterfaceId,
  );
  if (duplicate) {
    issues.push({
      severity: 'error',
      code: 'duplicate',
      message: 'These two interfaces are already connected in this direction.',
    });
  }

  if (source.port.type !== target.port.type) {
    issues.push({
      severity: 'warning',
      code: 'type-mismatch',
      message: `Type mismatch: source is "${source.port.type}" but destination is "${target.port.type}". Check that this connection is intended.`,
    });
  }
  return issues;
}

export function validateConnection(design: Design, connection: Connection): Issue[] {
  return validateLink(design, connection.sourceInterfaceId, connection.targetInterfaceId, connection.id);
}

export function hasErrors(issues: Issue[]): boolean {
  return issues.some((i) => i.severity === 'error');
}

export function validateDesign(design: Design): Record<string, Issue[]> {
  const result: Record<string, Issue[]> = {};
  for (const c of design.connections) {
    result[c.id] = validateConnection(design, c);
  }
  return result;
}
