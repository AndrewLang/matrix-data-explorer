# Matrix Data Explorer

Matrix Data Explorer is a desktop workspace for browsing, querying, and inspecting data across multiple source types from one interface.

It is built with Angular and Tauri. The frontend provides the shell, tabs, SQL/query editor, result grid, row inspector, saved queries, and settings. The Rust backend owns local app storage, encrypted secrets, provider connections, metadata trees, query execution, and previews.

## What It Does

- Connects to data sources such as PostgreSQL, MySQL, SQL Server, SQLite, MongoDB, Redis, Elasticsearch, Docker, SSH, S3, and Azure Blob Storage.
- Shows a left-side data source tree with provider or custom group organization.
- Opens tables, collections, keys, files, containers, and query tabs in a central tab workspace.
- Runs SQL or provider-specific commands and displays results in a filterable data grid.
- Supports row inspection with formatted/raw value viewers for JSON, XML, images, text, and binary data.
- Saves reusable queries by data source and folder.
- Stores connection secrets through a local encrypted vault.
- Persists workspace tabs, pane layout, settings, and data source metadata locally.

## Tech Stack

- Angular 22
- Tauri 2
- Rust
- Tailwind CSS 4
- Monaco Editor
- SQLite app database via `rusqlite`
- Provider libraries including `sqlx`, `mongodb`, `redis`, `tiberius`, `bollard`, `reqwest`, and `russh`

## Development

Install dependencies:

```bash
pnpm install
```

Run the Angular dev server:

```bash
pnpm start
```

Run the Tauri desktop app in development:

```bash
pnpm dev
```

Build the frontend:

```bash
pnpm build
```

Check the Rust backend:

```bash
cargo check --manifest-path src-tauri/Cargo.toml
```

## Project Layout

- `src/app` - Angular application code
- `src/app/shell` - main desktop shell, panes, tabs, status bar
- `src/app/data-grid` - query/result grid and export support
- `src/app/row-inspector` - selected row details panel
- `src/app/query-editor` - Monaco query editor and query helpers
- `src/app/ui` - reusable UI components
- `src-tauri/src/providers` - backend provider implementations
- `src-tauri/src/stores` - local SQLite-backed stores
- `src-tauri/src/services` - data source manager and connection lifecycle

## Status

This project is under active development. The current focus is making the desktop data exploration workflow fast, consistent, and useful across heterogeneous data sources.
