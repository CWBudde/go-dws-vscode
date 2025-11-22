# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a VS Code extension that provides language support for Go DWS (DelphiWebScript implemented in Go) via integration with the `go-dws-lsp` language server. The extension manages the LSP binary automatically, downloading it from GitHub releases or building from source as a fallback.

## Build and Development Commands

**Compile TypeScript:**
```bash
npm run compile
```

**Watch mode for active development:**
```bash
npm run watch
```

**Lint code:**
```bash
npm run lint
```

**Package extension (creates .vsix):**
```bash
npm run package
```

**Run extension in debug mode:**
Press `F5` in VS Code to launch the Extension Development Host with the compiled extension.

## Architecture

### Server Resolution Strategy (Priority Order)

The extension resolves which LSP binary to use in this order:

1. **User-configured path** (`goDws.server.path` setting) - highest priority
2. **Managed download** - Downloads platform-specific binary from GitHub releases to `globalStorageUri`
3. **Build from source** - Falls back to `go install github.com/CWBudde/go-dws-lsp/cmd/go-dws-lsp@<version>` if download fails
4. **PATH fallback** - Uses `go-dws-lsp` from system PATH as last resort

This logic is in [serverDownloader.ts](src/serverDownloader.ts) in the `resolveServerExecutable` function.

### Key Components

**[extension.ts](src/extension.ts)** - Extension lifecycle and server management
- `activate()` - Extension entry point, registers commands and starts LSP client
- `ensureLanguageServer()` - Manages server startup with promise deduplication
- `restartLanguageServer()` - Restarts server (used on config changes)
- Maintains singleton `client` instance and `startingPromise` for concurrent activation handling

**[serverDownloader.ts](src/serverDownloader.ts)** - Binary acquisition and caching
- `resolveServerExecutable()` - Main entry point implementing priority cascade
- `ensureManagedServer()` - Downloads and caches binaries in global storage
- `buildFromSource()` - Builds using `go install` when releases unavailable
- `getPlatformInfo()` - Detects OS/arch (supports Linux/macOS/Windows on x64/ARM64)
- `verifyChecksum()` - SHA256 verification (checksums currently empty placeholders)
- Stores context globally via `global.__vscodeExtensionContext` for async access

**[lspClient.ts](src/lspClient.ts)** - Language Client configuration
- `createLanguageClient()` - Constructs VSCode LanguageClient with server executable
- Document selector targets `{ scheme: 'file', language: 'go' }`
- Passes trace settings to server via `initializationOptions`

**[features/config.ts](src/features/config.ts)** - Configuration management
- `getConfiguredServerPath()` - Reads `goDws.server.path` setting
- `getTraceSetting()` - Reads `goDws.trace.server` setting
- `onDidChangeConfiguration()` - Listens for config changes and triggers server restart

**[features/commands.ts](src/features/commands.ts)** - VS Code command registration
- `goDws.restartServer` - Restarts language server
- `goDws.showServerInfo` - Shows server status in info message

**[logger.ts](src/logger.ts)** - Centralized logging
- Singleton Logger instance writing to "Go DWS Language Server" output channel
- Methods: `info()`, `warn()`, `error()`
- Used throughout for debugging and user-facing diagnostics

### Version Management

The target LSP version is defined in `serverDownloader.ts`:
```typescript
const LSP_VERSION = 'v0.1.0';
```

When updating the LSP version:
1. Update `LSP_VERSION` constant
2. Populate corresponding checksums in the `CHECKSUMS` map for each platform
3. Update version compatibility table in [README.md](README.md)

### Platform Support

Supported platforms (mapped in `getPlatformInfo()`):
- Linux: x64, ARM64
- macOS: x64, ARM64
- Windows: x64, ARM64

Binary naming: `go-dws-lsp_{os}_{arch}{.exe}`

## Configuration Settings

**`goDws.server.path`** (string, default: empty)
- Custom path to `go-dws-lsp` binary
- Leave empty to use managed binary

**`goDws.trace.server`** ("off" | "messages" | "verbose", default: "off")
- LSP trace level for debugging client-server communication
- Logged to output channel when verbose

## Important Implementation Details

**Global context storage:**
The extension stores the VS Code ExtensionContext in `global.__vscodeExtensionContext` to enable access from async functions in `serverDownloader.ts` that need `globalStorageUri` for caching binaries.

**Configuration change handling:**
Any change to settings under `goDws.*` triggers an automatic language server restart via `onDidChangeConfiguration` listener in [extension.ts](src/extension.ts:27).

**Checksum verification:**
The `CHECKSUMS` map in [serverDownloader.ts](src/serverDownloader.ts:32-39) currently has empty placeholders. When populated, checksums must be SHA256 hashes of the release binaries. Verification happens after download but before making the binary executable.

**Startup promise deduplication:**
The `startingPromise` variable prevents concurrent server starts if extension activates multiple times before server is ready.

## Ecosystem Context

This extension is part of the Go DWS tooling ecosystem:
- **[go-dws](https://github.com/CWBudde/go-dws)** - Core Go implementation of DWScript
- **[go-dws-lsp](https://github.com/CWBudde/go-dws-lsp)** - LSP server (consumed by this extension)
- **go-dws-vscode** (this repo) - VS Code integration

## Testing Strategy

Currently no automated tests exist. See [PLAN.md](PLAN.md) Phase 5 for planned testing improvements including:
- Mock/fixture tests for server manager logic
- Integration smoke tests with headless LanguageClient
- CI matrix testing across platforms
