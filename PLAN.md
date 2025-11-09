# go-dws-vscode Extension Plan

## Immediate implementation tasks

1. Initialize `package.json` with VS Code extension basics (name, publisher, activation events, contributes stubs).
2. Add TS build plumbing (`tsconfig.json`, npm scripts, dev dependencies like `typescript`, `@types/vscode`, `vscode-languageclient`).
3. Scaffold `src/` with `extension.ts`, `lspClient.ts`, `serverDownloader.ts`, `logger.ts`, and `features/` folder containing `commands.ts`, `config.ts`.
4. Provide baseline configs (`.vscode/launch.json`, `.vscode/tasks.json`) and placeholder media/assets folders.
5. Ensure `README.md`, `CHANGELOG.md`, and `LICENSE` exist (initial stubs are fine).

## 1. Repo setup

**Repo:** `CWBudde/go-dws-vscode`

**Initial structure:**

```txt
go-dws-vscode/
  package.json
  package-lock.json / pnpm-lock.yaml
  tsconfig.json
  src/
    extension.ts
    lspClient.ts
    serverDownloader.ts
    logger.ts
    features/
      commands.ts
      config.ts
  media/
    icon.png
  syntaxes/        (optional: tmLanguage.json if you add syntax later)
  .vscode/
    launch.json
    tasks.json
  .github/
    workflows/
      ci.yml
      release.yml
  README.md
  LICENSE
  CHANGELOG.md
```

Key points:

* Use **TypeScript**.
* Target minimal VS Code engine (e.g. `"vscode": "^1.90.0"` or similar).
* Keep everything under `src/` with a single `extension.ts` entry.

---

## 2. Extension concept

Goal: a lightweight language client for `go-dws-lsp`.

### `package.json` essentials

* Extension ID & metadata:

  ```json
  {
    "name": "go-dws",
    "displayName": "Go DWS",
    "publisher": "cwbudde",
    "engines": { "vscode": "^1.90.0" },
    "categories": ["Programming Languages"],
    "activationEvents": [
      "onLanguage:go",
      "onStartupFinished"
    ],
    "main": "./out/extension.js"
  }
  ```

* Contribute language (if appropriate):

  ```json
  "contributes": {
    "languages": [
      {
        "id": "go",
        "aliases": ["Go"],
        "extensions": [".go"]
      }
    ]
  }
  ```

* Configuration:

  ```json
  "contributes": {
    "configuration": {
      "title": "Go DWS",
      "properties": {
        "goDws.server.path": {
          "type": "string",
          "default": "",
          "description": "Path to a custom go-dws-lsp binary. Leave empty to use the managed one."
        },
        "goDws.trace.server": {
          "type": "string",
          "enum": ["off", "messages", "verbose"],
          "default": "off",
          "description": "LSP trace level."
        }
      }
    },
    "commands": [
      {
        "command": "goDws.restartServer",
        "title": "Go DWS: Restart Language Server"
      },
      {
        "command": "goDws.showServerInfo",
        "title": "Go DWS: Show Server Info"
      }
    ]
  }
  ```

---

## 3. Wire up the language client

### `src/lspClient.ts`

Use `vscode-languageclient/node`.

Core outline:

```ts
import * as vscode from 'vscode';
import {
  LanguageClient,
  LanguageClientOptions,
  ServerOptions,
} from 'vscode-languageclient/node';
import { getServerCommand } from './serverDownloader';

let client: LanguageClient | undefined;

export async function startClient(context: vscode.ExtensionContext) {
  const serverCommand = await getServerCommand(context); // resolved path to go-dws-lsp

  const serverOptions: ServerOptions = {
    command: serverCommand,
    args: [],
    options: {}
  };

  const clientOptions: LanguageClientOptions = {
    documentSelector: [{ scheme: 'file', language: 'go' }],
    synchronize: {
      configurationSection: 'goDws'
    },
    outputChannelName: 'Go DWS Language Server'
  };

  client = new LanguageClient(
    'goDwsLanguageServer',
    'Go DWS Language Server',
    serverOptions,
    clientOptions
  );

  await client.start();
}

export async function stopClient() {
  if (client) {
    await client.stop();
    client = undefined;
  }
}

export function getClient() {
  return client;
}
```

### `src/extension.ts`

```ts
import * as vscode from 'vscode';
import { startClient, stopClient, getClient } from './lspClient';

export async function activate(context: vscode.ExtensionContext) {
  await startClient(context);

  context.subscriptions.push(
    vscode.commands.registerCommand('goDws.restartServer', async () => {
      await stopClient();
      await startClient(context);
    }),
    vscode.commands.registerCommand('goDws.showServerInfo', () => {
      const client = getClient();
      vscode.window.showInformationMessage(
        client
          ? `Go DWS LSP running. Version: (reported by server or config).`
          : `Go DWS LSP is not running.`
      );
    })
  );
}

export async function deactivate(): Promise<void> {
  await stopClient();
}
```

---

## 4. Handling the LSP binary

This is the important part. Strategy: **managed download with optional override**.

### Config behavior

1. If `goDws.server.path` is set → use that.
2. Else:

   * Resolve platform & arch.
   * Check if binary exists in extension storage.
   * If missing, download from `go-dws-lsp` GitHub Releases.
   * Make executable, validate checksum (keep checksums in code or a small JSON).

### `src/serverDownloader.ts` outline

Implementation steps:

* Detect platform:

  ```ts
  function getPlatformTuple() {
    const platform = process.platform;    // 'win32', 'darwin', 'linux'
    const arch = process.arch;            // 'x64', 'arm64', etc.
    // Map to your release asset naming scheme
    return { platform, arch };
  }
  ```

* Determine release tag:

  * Hardcode or configure: e.g. `"v0.1.0"` or use a small compatibility map.

* Build asset URL like:

  * `https://github.com/CWBudde/go-dws-lsp/releases/download/v0.1.0/go-dws-lsp_<os>_<arch>`

* Download logic:

  * Use `https` / `node-fetch` (as dep) to download into `context.globalStorageUri`.
  * Verify checksum (store expected checksums in a local map keyed by asset name).
  * Set `fs.chmod` to `0o755`.

Return the final path to `lspClient.ts`.

(If later you publish binaries as an npm package instead, you’d swap this for a `require.resolve` or similar.)

---

## 5. Features in v0

Keep v0 focused and shippable:

1. Basic LSP wiring:

   * initialization
   * diagnostics
   * hover
   * go-to-definition
   * completion

2. Commands:

   * Restart server
   * Show server info
   * Open logs (maybe later: `goDws.openLogs`)

3. Configuration:

   * `goDws.server.path`
   * `goDws.trace.server`

4. Logging:

   * Simple `logger.ts` wrapper writing to `OutputChannel`.

Once that works reliably, you can iterate into:

* Code actions
* Formatting
* Code lens / references
* Integration with your playground (e.g. “Run in Go DWS Playground” command later).

---

## 6. Development ergonomics

### `.vscode/launch.json`

Add two configs:

1. Attach to extension host.
2. Launch Extension Development Host.

Example:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Run Go DWS Extension",
      "type": "extensionHost",
      "request": "launch",
      "runtimeExecutable": "${execPath}",
      "args": ["--extensionDevelopmentPath=${workspaceFolder}"],
      "outFiles": ["${workspaceFolder}/out/**/*.js"],
      "preLaunchTask": "npm: compile"
    }
  ]
}
```

### `tasks.json`

* `npm: compile` → `tsc -p ./`
* `npm: watch` → `tsc -w`

---

## 7. CI/CD

Use GitHub Actions.

### `ci.yml`

* Trigger: on PR + push.
* Steps:

  * `npm ci` (or `pnpm install --frozen-lockfile`)
  * `npm run lint`
  * `npm test`
  * `npm run compile`

### `release.yml`

Trigger on tag or manual dispatch:

1. Build extension: `npx vsce package`
2. Publish:

   * VS Code Marketplace: `vsce publish`
   * Open VSX: `npx ovsx publish`
3. Optionally: assert that configured `go-dws-lsp` version exists.

Keep marketplace tokens as secrets, obviously.

---

## 8. Documentation

In `README.md`:

* One-liner:

  * “VS Code extension for Go DWS, powered by the go-dws-lsp language server.”
* Install instructions.
* Requirements:

  * Either bundled/managed server or note: “Requires go-dws-lsp vX.Y.Z+”.
* Settings:

  * List config keys.
* Troubleshooting:

  * “Set `goDws.trace.server` to `verbose` and run ‘Go DWS: Restart Language Server’.”
  * “Check Output › Go DWS Language Server.”

Also add an “Ecosystem” section with links to:

* `go-dws`
* `go-dws-lsp`
* (future) `go-dws-playground`

---

## 9. Versioning strategy

Simple and robust:

* `go-dws-lsp` uses SemVer with potential protocol changes called out.
* `go-dws-vscode`:

  * Minor bump when updating required/favored LSP version.
  * Patch for extension-only fixes.
* Maintain a tiny table in README:

```txt
go-dws-vscode 0.1.x → go-dws-lsp >=0.1.0 <0.2.0
```
