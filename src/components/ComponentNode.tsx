import { useEffect } from 'react';
import { Handle, Position, useUpdateNodeInternals } from '@xyflow/react';
import type { Node, NodeProps } from '@xyflow/react';
import type { Component } from '../model/types';

export type ComponentNodeData = {
  component: Component;
  selectedInterfaceId: string | null;
  onSelectInterface: (id: string) => void;
};
export type ComponentFlowNode = Node<ComponentNodeData, 'component'>;

export function ComponentNode({ id, data, selected }: NodeProps<ComponentFlowNode>) {
  const { component, selectedInterfaceId, onSelectInterface } = data;
  const update = useUpdateNodeInternals();
  const signature = component.interfaces.map((p) => `${p.id}:${p.direction}`).join('|');
  useEffect(() => {
    update(id);
  }, [id, signature, update]);

  return (
    <div className={`node${selected ? ' node-selected' : ''}`}>
      <div className="node-title">{component.name || '(unnamed)'}</div>
      {component.interfaces.length === 0 && <div className="node-empty">No interfaces</div>}
      {component.interfaces.map((p) => {
        const isInput = p.direction === 'input';
        return (
          <div
            key={p.id}
            className={`port port-${p.direction}${selectedInterfaceId === p.id ? ' port-selected' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onSelectInterface(p.id);
            }}
            title={`${p.direction} · ${p.type}`}
          >
            <Handle
              id={p.id}
              type={isInput ? 'target' : 'source'}
              position={isInput ? Position.Left : Position.Right}
              className={`handle handle-${p.type}`}
            />
            <span className="port-name">{p.name || '(unnamed)'}</span>
            <span className={`badge badge-${p.type}`}>{p.type}</span>
          </div>
        );
      })}
    </div>
  );
}
