export type Selection =
  | { kind: 'component'; id: string }
  | { kind: 'interface'; id: string }
  | { kind: 'connection'; id: string }
  | null;
