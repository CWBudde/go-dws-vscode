# go-dws-vscode Integration Plan - Todo List

## Phase 1: Research and Planning

- [ ] **Research upstream go-dws-lsp capabilities**: Research go-dws-lsp capabilities including CLI flags, diagnostics, completion, hover, rename, semantic tokens, and code actions. Confirm binary name and default stdio transport.
- [ ] **Investigate distribution options**: Investigate distribution options since no GitHub releases exist yet. Plan fallback to 'go install' from source for short-term distribution.
- [ ] **Define version source of truth**: Decide on tracking tagged commit/semantic version in package.json (e.g., goDws.server.version) and document version bumping process.

## Phase 2: Managed Server Acquisition

- [ ] **Implement build vs download strategy**: Implement strategy to detect upstream release assets; fallback to `go install github.com/CWBudde/go-dws-lsp/cmd/go-dws-lsp@<ref>` if none available.
- [ ] **Implement binary caching**: Cache built binaries under `${globalStoragePath}/server/<version>/<platform>` with proper executable bit handling.
- [ ] **Add prerequisite checks for Go toolchain**: Add checks for Go toolchain availability when building from source, with actionable error messages if missing.
- [ ] **Wire download/build progress UI**: Use withProgress to report download/build steps (fetch deps, compile, verify checksum/version output).
- [ ] **Validate binary functionality**: After build/download, run 'go-dws-lsp -version' or '--help' to validate binary usability before launching client.
- [ ] **Implement auto-update mechanism**: On extension activation, compare cached version with desired; rebuild/re-download if mismatch or binary missing.
- [ ] **Maintain custom path override support**: Ensure managed binary is default when config empty, while maintaining custom path override option.

## Phase 3: Launch Configuration & Settings

- [ ] **Extend configuration schema**: Add settings: goDws.server.version (pinned commit/tag), goDws.server.logLevel, goDws.server.logFile, goDws.server.transport, goDws.server.tcpPort.
- [ ] **Adapt resolveServerExecutable for settings**: Modify resolveServerExecutable to return {command, args} including log-level and transport flags from settings.
- [ ] **Propagate tracing configuration**: Map goDws.trace.server to VS Code client trace and set appropriate server log level defaults.
- [ ] **Improve showServerInfo command**: Enhance goDws.showServerInfo to include resolved binary path, version, log level, and managed vs user-supplied status.

## Phase 4: Commands & UX Improvements

- [ ] **Add Open Server Logs command**: Add "Go DWS: Open Server Logs" command to reveal log file or output channel, integrating with new log settings.
- [ ] **Add Rebuild Managed Server command**: Add "Go DWS: Rebuild Managed Server" command to force refresh the cached binary.
- [ ] **Implement status bar item for server state**: Add status bar item showing server state (running/starting/error) with tooltip linking to logs.
- [ ] **Improve error handling and user feedback**: When server start fails, surface specific reasons (missing Go, build failure) with quick actions (open logs, retry with PATH binary).

## Phase 5: Testing & CI

- [ ] **Create mock/fixture tests for server manager**: Create mock/fixture tests for server manager using temp dirs and fake executables to test download/build logic.
- [ ] **Add integration smoke test**: Add Node.js integration smoke test script that builds go-dws-lsp and runs LanguageClient in headless mode.
- [ ] **Adjust CI workflow for Go and cross-platform testing**: Install Go 1.21+ in GitHub Actions, cache Go build artifacts & npm deps, run smoke test on Ubuntu/macOS/Windows matrix.

## Phase 6: Documentation

- [ ] **Update README documentation**: Update README with managed server behavior, Go prerequisites, new settings, and troubleshooting steps.
- [ ] **Update CHANGELOG**: Add CHANGELOG entries for managed download feature, new commands, and configuration keys.
- [ ] **Maintain version mapping documentation**: Maintain table mapping extension versions to pinned go-dws-lsp commit/tag once releases become available.

## Phase 7: Open Questions / Follow-up Research

- [ ] **Investigate nightly builds automation**: Investigate automating GitHub Actions to build and attach nightly build assets for consumption until upstream releases.
- [ ] **Confirm --version flag availability**: Confirm if go-dws-lsp exposes --version flag; if not, file upstream issue or submit PR to add it for cache validation.
- [ ] **Confirm Windows build specifics**: Confirm Windows build requirements including .exe suffix and any specific environment variables for Go compilation.
- [ ] **Determine licensing and size constraints**: Determine licensing and size constraints for potentially bundling prebuilt binaries in VSIX packages.

## Notes

- Extension scaffolding, build tooling, and CI stubs are already in place
- Language client currently boots with user-provided binary or PATH fallback
- Only minimal commands exist; diagnostics rely on upstream defaults
- No GitHub releases for go-dws-lsp yet; short-term distribution via source build
