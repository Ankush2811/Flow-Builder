# Visual Flow Builder

Single-page visual flow builder: drag nodes, connect edges with conditions, edit properties in a sidebar, and export/import live JSON with validation.

## Requirements

- Node.js (recommended: Node 20+)

## Setup

```bash
npm install
npm run dev
```

Then open the dev server URL printed in the terminal.

## Features

- Canvas: add/delete/drag nodes, connect nodes by drawing edges, edge labels (conditions), start node marker
- Sidebar: edit node id (unique), name, required description, manage outgoing edges (target + condition)
- JSON panel: live JSON + validation, copy/download, import JSON to reconstruct a flow
- UX: inline validation errors, delete/backspace removes selected node/edge, warns about disconnected nodes (dims them on canvas)

## Screenshots

<img width="1909" height="1021" alt="Screenshot 2026-03-04 173428" src="https://github.com/user-attachments/assets/a58973d0-64c4-42b4-8da2-5492163571e7" />
<img width="1916" height="1027" alt="Screenshot 2026-03-04 173442" src="https://github.com/user-attachments/assets/ecd1f436-debb-442d-97e2-508ba5f57b7b" />
