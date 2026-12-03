import { describe, expect, it } from 'vitest';
import { exampleDesign } from './example';
import {
  addComponent,
  addConnection,
  addInterface,
  connectionsForComponent,
  emptyDesign,
  removeComponent,
  removeInterface,
  updateComponent,
  updateInterface,
} from './ops';
import { parseDesign, serializeDesign } from './serialization';
import { validateDesign, validateLink } from './validation';

const codes = (i: { code: string }[]) => i.map((x) => x.code);

describe('connection rules', () => {
  it('accepts the example design with no issues', () => {
    const d = exampleDesign();
    for (const issues of Object.values(validateDesign(d))) expect(issues).toEqual([]);
  });

  it('rejects an input used as source and an output used as destination', () => {
    const d = exampleDesign();
    expect(codes(validateLink(d, 'if_pump_in', 'if_res_in'))).toContain('source-direction');
    expect(codes(validateLink(d, 'if_res_out', 'if_hx_out'))).toContain('target-direction');
  });

  it('rejects missing endpoints and self links', () => {
    const d = exampleDesign();
    expect(codes(validateLink(d, 'nope', 'if_pump_in'))).toContain('missing-source');
    expect(codes(validateLink(d, 'if_res_out', 'nope'))).toContain('missing-target');
    expect(codes(validateLink(d, 'if_res_out', 'if_res_out'))).toContain('same-interface');
  });

  it('rejects duplicate links', () => {
    const d = exampleDesign();
    const r = addConnection(d, 'if_res_out', 'if_pump_in');
    expect(r.ok).toBe(false);
    expect(codes(r.issues)).toContain('duplicate');
  });

  it('flags type mismatches as warnings but still allows them', () => {
    const d = exampleDesign();
    const r = addConnection(d, 'if_res_out', 'if_pump_pwr');
    expect(r.ok).toBe(true);
    expect(r.issues).toHaveLength(1);
    expect(r.issues[0].severity).toBe('warning');
    expect(r.issues[0].message).toMatch(/fluid.*electrical/);
  });

  it('allows bidirectional interfaces at either end', () => {
    let d = emptyDesign();
    const a = addComponent(d, 'A', { x: 0, y: 0 });
    const b = addComponent(a.design, 'B', { x: 0, y: 0 });
    const pa = addInterface(b.design, a.id, { direction: 'bidirectional' });
    const pb = addInterface(pa.design, b.id, { direction: 'bidirectional' });
    d = pb.design;
    expect(addConnection(d, pa.id, pb.id).ok).toBe(true);
    expect(addConnection(d, pb.id, pa.id).ok).toBe(true);
  });

  it('keeps links when components and interfaces are renamed', () => {
    let d = exampleDesign();
    d = updateComponent(d, 'cmp_pump', { name: 'Main pump' });
    d = updateInterface(d, 'if_pump_in', { name: 'Inlet' });
    expect(d.connections).toHaveLength(3);
    for (const issues of Object.values(validateDesign(d))) expect(issues).toEqual([]);
  });

  it('detects a direction change that invalidates an existing link', () => {
    const d = updateInterface(exampleDesign(), 'if_res_out', { direction: 'input' });
    expect(codes(validateDesign(d)['con_res_pump'])).toContain('source-direction');
  });
});

describe('deletion cleanup', () => {
  it('reports and removes connections when a component is deleted', () => {
    const d = exampleDesign();
    expect(connectionsForComponent(d, 'cmp_pump').map((c) => c.id).sort()).toEqual(['con_pump_hx', 'con_res_pump']);
    const after = removeComponent(d, 'cmp_pump');
    expect(after.components.map((c) => c.id)).toEqual(['cmp_reservoir', 'cmp_hx']);
    expect(after.connections.map((c) => c.id)).toEqual(['con_hx_res']);
  });

  it('removes connections when an interface is deleted', () => {
    const after = removeInterface(exampleDesign(), 'if_hx_out');
    expect(after.connections.map((c) => c.id)).toEqual(['con_res_pump', 'con_pump_hx']);
    expect(after.components.find((c) => c.id === 'cmp_hx')!.interfaces).toHaveLength(1);
    for (const issues of Object.values(validateDesign(after))) expect(issues).toEqual([]);
  });
});

describe('JSON round trip', () => {
  it('preserves the full design', () => {
    const d = updateComponent(exampleDesign(), 'cmp_hx', { position: { x: 123, y: -45 }, notes: 'Note ✓' });
    const r = parseDesign(serializeDesign(d));
    expect(r).toEqual({ ok: true, design: d });
  });

  it('writes a versioned file', () => {
    const f = JSON.parse(serializeDesign(emptyDesign()));
    expect(f.version).toBe(1);
    expect(f.format).toBe('progen3d-flow-studio');
  });

  it('rejects invalid input with explanations', () => {
    const bad = (s: string) => {
      const r = parseDesign(s);
      expect(r.ok).toBe(false);
      return r.ok ? [] : r.errors;
    };
    expect(bad('{oops')[0]).toMatch(/not valid JSON/);
    expect(bad('{"a":1}')[0]).toMatch(/not a ProGen3d/);
    expect(bad(JSON.stringify({ format: 'progen3d-flow-studio', version: 99, design: {} }))[0]).toMatch(/version 99/);

    const d = exampleDesign();
    d.connections[0].targetInterfaceId = 'ghost';
    expect(bad(serializeDesign(d)).join(' ')).toMatch(/missing destination/);

    const e = exampleDesign();
    e.components[1].interfaces[0].id = 'if_res_out';
    expect(bad(serializeDesign(e)).join(' ')).toMatch(/duplicate interface id/);
  });
});
