import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  Controls,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
} from '@xyflow/react';
import type { Connection as FlowConnection, Edge, OnNodesChange } from '@xyflow/react';
import { ComponentNode } from './components/ComponentNode';
import type { ComponentFlowNode } from './components/ComponentNode';
import { Inspector } from './components/Inspector';
import type { InspectorActions } from './components/Inspector';
import { exampleDesign } from './model/example';
import { findInterface } from './model/lookup';
import {
  addComponent,
  addConnection,
  addInterface,
  connectionsForComponent,
  connectionsForInterfaces,
  emptyDesign,
  removeComponent,
  removeConnection,
  removeInterface,
  updateComponent,
  updateConnection,
  updateInterface,
} from './model/ops';
import { parseDesign, serializeDesign } from './model/serialization';
import type { Design } from './model/types';
import { hasErrors, validateConnection, validateLink } from './model/validation';
import type { Selection } from './selection';
import { loadDesign, saveDesign } from './storage';

const nodeTypes = { component: ComponentNode };

function connectionLabels(design: Design, ids: string[]): string {
  return ids
    .map((id) => design.connections.find((c) => c.id === id))
    .map((c) => `• ${c?.name || '(unnamed)'}`)
    .join('\n');
}

function Studio() {
  const [design, setDesign] = useState<Design>(loadDesign);
  const [selection, setSelection] = useState<Selection>(null);
  const [message, setMessage] = useState<{ kind: 'error' | 'warning' | 'info'; lines: string[] } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => saveDesign(design), [design]);

  const notify = (kind: 'error' | 'warning' | 'info', ...lines: string[]) => setMessage({ kind, lines });

  const nodes = useMemo<ComponentFlowNode[]>(
    () =>
      design.components.map((component) => ({
        id: component.id,
        type: 'component',
        position: component.position,
        selected: selection?.kind === 'component' && selection.id === component.id,
        data: {
          component,
          selectedInterfaceId: selection?.kind === 'interface' ? selection.id : null,
          onSelectInterface: (id: string) => setSelection({ kind: 'interface', id }),
        },
      })),
    [design.components, selection],
  );

  const edges = useMemo<Edge[]>(
    () =>
      design.connections.flatMap((c) => {
        const s = findInterface(design, c.sourceInterfaceId);
        const t = findInterface(design, c.targetInterfaceId);
        if (!s || !t) return [];
        const issues = validateConnection(design, c);
        const color = hasErrors(issues) ? '#d32f2f' : issues.length ? '#e08a00' : '#37474f';
        return [
          {
            id: c.id,
            source: s.component.id,
            sourceHandle: s.port.id,
            target: t.component.id,
            targetHandle: t.port.id,
            label: c.name || undefined,
            selected: selection?.kind === 'connection' && selection.id === c.id,
            markerEnd: { type: MarkerType.ArrowClosed, color, width: 20, height: 20 },
            style: { stroke: color, strokeWidth: 2 },
            animated: false,
          },
        ];
      }),
    [design, selection],
  );

  const onNodesChange = useCallback<OnNodesChange<ComponentFlowNode>>((changes) => {
    setDesign((d) => {
      let next = d;
      for (const ch of changes) {
        if (ch.type === 'position' && ch.position) {
          next = updateComponent(next, ch.id, { position: ch.position });
        }
      }
      return next;
    });
  }, []);

  const onConnect = useCallback(
    (conn: FlowConnection) => {
      if (!conn.sourceHandle || !conn.targetHandle) {
        return notify('error', 'Connections must start and end on an interface handle.');
      }
      let from = conn.sourceHandle;
      let to = conn.targetHandle;
      // Dragging from an input back to an output is a reversed (but valid) gesture.
      if (hasErrors(validateLink(design, from, to)) && !hasErrors(validateLink(design, to, from))) {
        [from, to] = [to, from];
      }
      const result = addConnection(design, from, to);
      if (!result.ok) return notify('error', 'Connection not created:', ...result.issues.map((i) => i.message));
      setDesign(result.design);
      setSelection({ kind: 'connection', id: result.id });
      if (result.issues.length) notify('warning', ...result.issues.map((i) => i.message));
      else setMessage(null);
    },
    [design],
  );

  const actions: InspectorActions = {
    select: setSelection,
    renameDesign: (name) => setDesign((d) => ({ ...d, name })),
    updateComponent: (id, patch) => setDesign((d) => updateComponent(d, id, patch)),
    deleteComponent: (id) => {
      const doomed = connectionsForComponent(design, id).map((c) => c.id);
      const name = design.components.find((c) => c.id === id)?.name;
      const text =
        doomed.length > 0
          ? `Delete "${name}"? These connections will also be removed:\n${connectionLabels(design, doomed)}`
          : `Delete "${name}"?`;
      if (!window.confirm(text)) return;
      setDesign(removeComponent(design, id));
      setSelection(null);
    },
    addInterface: (componentId) => {
      const r = addInterface(design, componentId);
      setDesign(r.design);
      setSelection({ kind: 'interface', id: r.id });
    },
    updateInterface: (id, patch) => setDesign((d) => updateInterface(d, id, patch)),
    deleteInterface: (id) => {
      const found = findInterface(design, id);
      const doomed = connectionsForInterfaces(design, [id]).map((c) => c.id);
      const text =
        doomed.length > 0
          ? `Delete interface "${found?.port.name}"? These connections will also be removed:\n${connectionLabels(design, doomed)}`
          : `Delete interface "${found?.port.name}"?`;
      if (!window.confirm(text)) return;
      setDesign(removeInterface(design, id));
      setSelection(found ? { kind: 'component', id: found.component.id } : null);
    },
    updateConnection: (id, patch) => setDesign((d) => updateConnection(d, id, patch)),
    deleteConnection: (id) => {
      setDesign(removeConnection(design, id));
      setSelection(null);
    },
  };

  const onAddComponent = () => {
    const n = design.components.length;
    const r = addComponent(design, `Component ${n + 1}`, { x: 80 + (n % 5) * 40, y: 80 + (n % 5) * 40 });
    setDesign(r.design);
    setSelection({ kind: 'component', id: r.id });
  };

  const confirmReplace = () => window.confirm('Replace the current design? Unsaved work will be lost (export it first if needed).');

  const onNew = () => {
    if (!confirmReplace()) return;
    setDesign(emptyDesign());
    setSelection(null);
    setMessage(null);
  };

  const onExample = () => {
    if (!confirmReplace()) return;
    setDesign(exampleDesign());
    setSelection(null);
    setMessage(null);
  };

  const onExport = () => {
    const blob = new Blob([serializeDesign(design)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(design.name || 'design').replace(/[^\w-]+/g, '_')}.flow.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    const result = parseDesign(await file.text());
    if (!result.ok) {
      notify('error', `Import failed — "${file.name}" was not loaded. Your current design is unchanged.`, ...result.errors);
      return;
    }
    setDesign(result.design);
    setSelection(null);
    notify('info', `Imported "${file.name}".`);
  };

  return (
    <div className="app">
      <header className="toolbar">
        <strong className="brand">ProGen3d Flow Studio</strong>
        <button onClick={onAddComponent}>+ Add component</button>
        <span className="spacer" />
        <button onClick={onNew}>New blank design</button>
        <button onClick={onExample}>Load example</button>
        <button onClick={() => fileInput.current?.click()}>Import JSON</button>
        <button onClick={onExport}>Export JSON</button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            void onImport(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </header>
      {message && (
        <div className={`banner banner-${message.kind}`} role={message.kind === 'error' ? 'alert' : 'status'}>
          <div>
            {message.lines.map((l, i) => <div key={i}>{l}</div>)}
          </div>
          <button onClick={() => setMessage(null)} aria-label="Dismiss">×</button>
        </div>
      )}
      <main className="workspace">
        <div className="canvas">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onConnect={onConnect}
            onNodeClick={(_, n) => setSelection({ kind: 'component', id: n.id })}
            onEdgeClick={(_, e) => setSelection({ kind: 'connection', id: e.id })}
            onPaneClick={() => setSelection(null)}
            deleteKeyCode={null}
            onInit={(rf) => setTimeout(() => void rf.fitView({ padding: 0.2, maxZoom: 1 }), 100)}
            nodesConnectable
          >
            <Background />
            <Controls showInteractive={false} />
          </ReactFlow>
          {design.components.length === 0 && (
            <div className="empty-hint">Blank design — click “+ Add component” to begin.</div>
          )}
        </div>
        <Inspector design={design} selection={selection} actions={actions} />
      </main>
    </div>
  );
}

export function App() {
  return (
    <ReactFlowProvider>
      <Studio />
    </ReactFlowProvider>
  );
}
