# Go DWS

VS Code extension for Go DWS, powered by the `go-dws-lsp` language server.

## Features

- **Language Server Integration**: Full LSP support for Go DWS files including:
  - Diagnostics (errors and warnings)
  - Hover information
  - Go to definition
  - Code completion
  - And more LSP features as they're implemented

- **Automatic Server Management**: The extension automatically downloads and manages the `go-dws-lsp` binary for your platform (Linux, macOS, Windows on x64 and ARM64)

- **Configurable**: Override the managed binary with your own build, adjust trace levels, and more

## Installation

Install from the VS Code Marketplace or VS Code Extensions view by searching for "Go DWS".

The extension will automatically download the appropriate `go-dws-lsp` binary for your platform on first activation.

## Requirements

- VS Code 1.90.0 or newer
- The extension manages the `go-dws-lsp` binary automatically, or you can provide your own (see Settings)

## Settings

Configure the extension through VS Code settings:

### `goDws.server.path`

**Type:** `string`
**Default:** `""` (empty, use managed binary)

Path to a custom `go-dws-lsp` binary. Leave empty to use the automatically managed binary.

Example:
```json
{
  "goDws.server.path": "/path/to/custom/go-dws-lsp"
}
```

### `goDws.trace.server`

**Type:** `"off" | "messages" | "verbose"`
**Default:** `"off"`

Language server trace level for debugging communication between VS Code and the LSP server.

- `off`: No tracing
- `messages`: Trace message headers
- `verbose`: Full message tracing

## Commands

Access these commands via the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`):

### `Go DWS: Restart Language Server`

Restarts the language server. Useful after changing settings or if the server becomes unresponsive.

### `Go DWS: Show Server Info`

Shows information about the current state of the language server.

## Troubleshooting

### Language server not working

1. Set `goDws.trace.server` to `verbose` in settings
2. Run **Go DWS: Restart Language Server** from the Command Palette
3. Check **Output** → **Go DWS Language Server** for diagnostic information

### Manual server installation

If automatic download fails, you can:

1. Download the appropriate `go-dws-lsp` binary for your platform from the [go-dws-lsp releases](https://github.com/CWBudde/go-dws-lsp/releases)
2. Set `goDws.server.path` to point to the downloaded binary
3. Restart the language server

### Platform support

Currently supported platforms:
- Linux (x64, ARM64)
- macOS (x64, ARM64)
- Windows (x64, ARM64)

## Development

### Building from source

```bash
# Install dependencies
npm install

# Compile TypeScript
npm run compile

# Watch mode for development
npm run watch

# Package extension
npm run package
```

### Running the extension

Press `F5` in VS Code to launch the Extension Development Host, or:

```bash
code --extensionDevelopmentPath=.
```

## Ecosystem

Go DWS tooling consists of:

- **[go-dws](https://github.com/CWBudde/go-dws)** - The core Go implementation of DWScript
- **[go-dws-lsp](https://github.com/CWBudde/go-dws-lsp)** - Language Server Protocol implementation
- **go-dws-vscode** (this extension) - VS Code integration

## Version Compatibility

| go-dws-vscode | go-dws-lsp |
|---------------|------------|
| 0.1.x         | ≥0.1.0 <0.2.0 |

## License

MIT - see [LICENSE](LICENSE) for details.
