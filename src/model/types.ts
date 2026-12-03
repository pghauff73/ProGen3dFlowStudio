export type Direction = 'input' | 'output' | 'bidirectional';
export type InterfaceType = 'fluid' | 'electrical' | 'signal' | 'mechanical' | 'custom';

export const DIRECTIONS: Direction[] = ['input', 'output', 'bidirectional'];
export const INTERFACE_TYPES: InterfaceType[] = ['fluid', 'electrical', 'signal', 'mechanical', 'custom'];

export interface Port {
  id: string;
  name: string;
  direction: Direction;
  type: InterfaceType;
  notes: string;
}

export interface Component {
  id: string;
  name: string;
  notes: string;
  position: { x: number; y: number };
  interfaces: Port[];
}

/** A directed link. Endpoints reference interface IDs, never names. */
export interface Connection {
  id: string;
  name: string;
  description: string;
  sourceInterfaceId: string;
  targetInterfaceId: string;
}

export interface Design {
  name: string;
  components: Component[];
  connections: Connection[];
}

export interface Issue {
  severity: 'error' | 'warning';
  code:
    | 'missing-source'
    | 'missing-target'
    | 'same-interface'
    | 'source-direction'
    | 'target-direction'
    | 'duplicate'
    | 'type-mismatch';
  message: string;
}
