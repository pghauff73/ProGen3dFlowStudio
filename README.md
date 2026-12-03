# ProGen3d Flow Studio

A visual protodesign workspace: place components on a canvas, define their interfaces, and draw directed connections that show what is *intended* to flow between them. The result is an editable design you can review and hand off. There is no simulation or calculated flow — directional arrows only.

Built with React, TypeScript, Vite and [@xyflow/react](https://reactflow.dev).

## Setup

```bash
npm install
npm run dev      # launch at http://localhost:5173
npm test         # unit tests (Vitest)
npm run build    # type-check + production build into dist/
```

## Try the example

1. Run `npm run dev` and open http://localhost:5173. The first launch shows a coolant loop: Reservoir → Pump → Heat exchanger → Reservoir.
2. Click a component (or an interface row) to inspect and rename it; drag components to move them.
3. Select a component and use **+ Add interface** to add a named interface with a direction (input / output / bidirectional), a type (fluid / electrical / signal / mechanical / custom) and notes.
4. Drag from an interface handle to another to create a connection. Select it to name it and describe what it carries (e.g. "coolant", "24 V power"). Inputs sit on the left of a component, outputs and bidirectional interfaces on the right.
5. Try connecting the Reservoir's *Coolant out* to the Pump's *Power in*: the connection is allowed but flagged with a type-mismatch warning. Invalid links (input as source, output as destination, duplicates, same interface) are rejected with an explanation.
6. Delete a component or interface from the inspector: the confirmation lists the connections that will be removed too.
7. The **Connections** list in the inspector shows every source, destination and flow description.
8. **Export JSON** saves a versioned design file; **Import JSON** loads one. Invalid files are rejected with a list of problems and your current design is kept. **New blank design** starts empty; **Load example** restores the example.

The design is autosaved to your browser's local storage.

## Structure

- `src/model/` — canvas-independent design model, validation (`validation.ts`), editing operations (`ops.ts`) and JSON serialization (`serialization.ts`), with tests in `model.test.ts`.
- `src/components/`, `src/App.tsx` — the React Flow canvas and inspector UI.

Components and interfaces have stable IDs; connections reference interface IDs, so renaming never breaks links.
