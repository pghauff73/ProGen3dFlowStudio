import { describeInterface, findInterface } from '../model/lookup';
import { connectionsForInterfaces } from '../model/ops';
import { DIRECTIONS, INTERFACE_TYPES } from '../model/types';
import type { Design, Direction, InterfaceType } from '../model/types';
import { validateConnection } from '../model/validation';
import type { Selection } from '../selection';

export interface InspectorActions {
  select: (s: Selection) => void;
  renameDesign: (name: string) => void;
  updateComponent: (id: string, patch: { name?: string; notes?: string }) => void;
  deleteComponent: (id: string) => void;
  addInterface: (componentId: string) => void;
  updateInterface: (id: string, patch: { name?: string; notes?: string; direction?: Direction; type?: InterfaceType }) => void;
  deleteInterface: (id: string) => void;
  updateConnection: (id: string, patch: { name?: string; description?: string }) => void;
  deleteConnection: (id: string) => void;
}

interface Props {
  design: Design;
  selection: Selection;
  actions: InspectorActions;
}

export function Inspector({ design, selection, actions }: Props) {
  return (
    <aside className="inspector">
      <section>
        <h2>Inspector</h2>
        {selection?.kind === 'component' && <ComponentPanel design={design} id={selection.id} actions={actions} />}
        {selection?.kind === 'interface' && <InterfacePanel design={design} id={selection.id} actions={actions} />}
        {selection?.kind === 'connection' && <ConnectionPanel design={design} id={selection.id} actions={actions} />}
        {!selection && (
          <>
            <label>
              Design name
              <input value={design.name} onChange={(e) => actions.renameDesign(e.target.value)} />
            </label>
            <p className="hint">Select a component, interface or connection to edit it.</p>
          </>
        )}
      </section>
      <ConnectionsList design={design} selection={selection} actions={actions} />
    </aside>
  );
}

function ComponentPanel({ design, id, actions }: { design: Design; id: string; actions: InspectorActions }) {
  const c = design.components.find((x) => x.id === id);
  if (!c) return <p className="hint">Component not found.</p>;
  return (
    <div className="panel">
      <h3>Component</h3>
      <label>
        Name
        <input value={c.name} onChange={(e) => actions.updateComponent(id, { name: e.target.value })} />
      </label>
      <label>
        Notes
        <textarea value={c.notes} onChange={(e) => actions.updateComponent(id, { notes: e.target.value })} />
      </label>
      <h4>Interfaces</h4>
      <ul className="list">
        {c.interfaces.map((p) => (
          <li key={p.id}>
            <button className="link" onClick={() => actions.select({ kind: 'interface', id: p.id })}>
              {p.name || '(unnamed)'} <small>{p.direction} · {p.type}</small>
            </button>
          </li>
        ))}
        {c.interfaces.length === 0 && <li className="hint">None yet.</li>}
      </ul>
      <button onClick={() => actions.addInterface(id)}>+ Add interface</button>{' '}
      <button className="danger" onClick={() => actions.deleteComponent(id)}>Delete component</button>
    </div>
  );
}

function InterfacePanel({ design, id, actions }: { design: Design; id: string; actions: InspectorActions }) {
  const found = findInterface(design, id);
  if (!found) return <p className="hint">Interface not found.</p>;
  const { component, port } = found;
  const links = connectionsForInterfaces(design, [id]);
  return (
    <div className="panel">
      <h3>Interface</h3>
      <p className="hint">
        On{' '}
        <button className="link" onClick={() => actions.select({ kind: 'component', id: component.id })}>
          {component.name}
        </button>
      </p>
      <label>
        Name
        <input value={port.name} onChange={(e) => actions.updateInterface(id, { name: e.target.value })} />
      </label>
      <label>
        Direction
        <select value={port.direction} onChange={(e) => actions.updateInterface(id, { direction: e.target.value as Direction })}>
          {DIRECTIONS.map((d) => <option key={d}>{d}</option>)}
        </select>
      </label>
      <label>
        Type
        <select value={port.type} onChange={(e) => actions.updateInterface(id, { type: e.target.value as InterfaceType })}>
          {INTERFACE_TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>
      </label>
      <label>
        Notes
        <textarea value={port.notes} onChange={(e) => actions.updateInterface(id, { notes: e.target.value })} />
      </label>
      <h4>Connections</h4>
      <ul className="list">
        {links.map((l) => (
          <li key={l.id}>
            <button className="link" onClick={() => actions.select({ kind: 'connection', id: l.id })}>
              {l.name || '(unnamed)'}
            </button>
          </li>
        ))}
        {links.length === 0 && <li className="hint">Not connected.</li>}
      </ul>
      <button className="danger" onClick={() => actions.deleteInterface(id)}>Delete interface</button>
    </div>
  );
}

function ConnectionPanel({ design, id, actions }: { design: Design; id: string; actions: InspectorActions }) {
  const c = design.connections.find((x) => x.id === id);
  if (!c) return <p className="hint">Connection not found.</p>;
  const issues = validateConnection(design, c);
  return (
    <div className="panel">
      <h3>Connection</h3>
      <p>
        <button className="link" onClick={() => actions.select({ kind: 'interface', id: c.sourceInterfaceId })}>
          {describeInterface(design, c.sourceInterfaceId)}
        </button>
        {' → '}
        <button className="link" onClick={() => actions.select({ kind: 'interface', id: c.targetInterfaceId })}>
          {describeInterface(design, c.targetInterfaceId)}
        </button>
      </p>
      <IssueList issues={issues} />
      <label>
        Name
        <input value={c.name} onChange={(e) => actions.updateConnection(id, { name: e.target.value })} />
      </label>
      <label>
        What it carries
        <textarea
          value={c.description}
          placeholder="e.g. coolant, 24 V power, control signal"
          onChange={(e) => actions.updateConnection(id, { description: e.target.value })}
        />
      </label>
      <button className="danger" onClick={() => actions.deleteConnection(id)}>Delete connection</button>
    </div>
  );
}

function IssueList({ issues }: { issues: { severity: string; message: string }[] }) {
  if (issues.length === 0) return null;
  return (
    <ul className="issues">
      {issues.map((i, n) => (
        <li key={n} className={`issue-${i.severity}`}>
          <strong>{i.severity === 'error' ? 'Error: ' : 'Warning: '}</strong>
          {i.message}
        </li>
      ))}
    </ul>
  );
}

function ConnectionsList({ design, selection, actions }: { design: Design; selection: Selection; actions: InspectorActions }) {
  return (
    <section>
      <h2>Connections ({design.connections.length})</h2>
      {design.connections.length === 0 && <p className="hint">Drag from one interface handle to another to connect them.</p>}
      <ul className="conn-list">
        {design.connections.map((c) => {
          const issues = validateConnection(design, c);
          const bad = issues.length > 0;
          return (
            <li key={c.id} className={selection?.kind === 'connection' && selection.id === c.id ? 'active' : ''}>
              <button className="link block" onClick={() => actions.select({ kind: 'connection', id: c.id })}>
                <strong>{c.name || '(unnamed)'}</strong>
                {bad && <span className={`flag flag-${issues.some((i) => i.severity === 'error') ? 'error' : 'warning'}`} title={issues.map((i) => i.message).join('\n')}>⚠</span>}
                <div>{describeInterface(design, c.sourceInterfaceId)} → {describeInterface(design, c.targetInterfaceId)}</div>
                <div className="hint">{c.description || 'No description'}</div>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
