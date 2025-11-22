# go-dws-vscode Integration Plan - Todo List

## Phase 1: Research and Planning

- [x] **1.1 Research upstream go-dws-lsp capabilities**: Research go-dws-lsp capabilities including CLI flags, diagnostics, completion, hover, rename, semantic tokens, and code actions. Confirm binary name and default stdio transport.
- [x] **1.2 Investigate distribution options**: Investigate distribution options since no GitHub releases exist yet. Plan fallback to 'go install' from source for short-term distribution.
- [x] **1.3 Define version source of truth**: Decided on tracking tagged releases in LSP_VERSION constant in serverDownloader.ts (currently v0.1.0).

## Phase 2: Managed Server Acquisition

- [x] **2.1 Implement download strategy**: Implemented download from GitHub releases with platform detection and redirect following.
- [x] **2.2 Add fallback to `go install` if download fails**: Add fallback to `go install github.com/CWBudde/go-dws-lsp/cmd/go-dws-lsp@<ref>` when releases are not available.
- [x] **2.3 Implement binary caching**: Cache downloaded binaries in `${globalStoragePath}` with proper executable bit handling on Unix systems.
- [x] **2.4 Add prerequisite checks for Go toolchain**: Enhanced checkGoAvailability with version parsing (minimum Go 1.21), comprehensive error messages with installation URLs, and actionable guidance for common failure scenarios (network, permissions, etc.).
- [x] **2.5 Wire download/build progress UI**: Implemented withProgress notifications for download/build steps with detailed progress reporting (download size, checksum verification, compilation steps).
- [x] **2.6 Implement checksum verification**: Implemented SHA256 checksum verification (currently checksums are empty placeholders).
- [ ] **2.7 Add actual checksums to CHECKSUMS map**: Populate the CHECKSUMS constant with actual SHA256 hashes for each platform binary.
- [ ] **2.8 Validate binary functionality**: After build/download, run 'go-dws-lsp -version' or '--help' to validate binary usability before launching client.
- [x] **2.9 Implement auto-update mechanism**: Binary is re-downloaded if missing from cache.
- [ ] **2.10 Add version comparison for updates**: Compare cached version with desired LSP_VERSION and re-download if mismatch.
- [x] **2.11 Maintain custom path override support**: Custom path via goDws.server.path setting takes priority over managed binary.

## Phase 3: Launch Configuration & Settings

- [x] **3.1 Implement basic configuration schema**: Added goDws.server.path and goDws.trace.server settings.
- [ ] **3.2 Extend configuration schema further**: Add additional settings: goDws.server.version (pinned commit/tag), goDws.server.logLevel, goDws.server.logFile, goDws.server.transport, goDws.server.tcpPort.
- [x] **3.3 Implement basic resolveServerExecutable**: Returns {command, args} structure with platform-specific binary selection.
- [ ] **3.4 Add launch arguments support**: Modify resolveServerExecutable to include log-level and transport flags from settings.
- [x] **3.5 Propagate tracing configuration**: goDws.trace.server is passed to language client initialization options.
- [x] **3.6 Implement basic showServerInfo command**: Command exists and shows basic server information.
- [ ] **3.7 Enhance showServerInfo command**: Include resolved binary path, version, log level, and managed vs user-supplied status.

## Phase 4: Commands & UX Improvements

- [x] **4.1 Implement basic restartServer command**: "Go DWS: Restart Language Server" command is functional.
- [x] **4.2 Implement basic showServerInfo command**: "Go DWS: Show Server Info" command is functional.
- [ ] **4.3 Add Open Server Logs command**: Add "Go DWS: Open Server Logs" command to reveal log file or output channel, integrating with new log settings.
- [ ] **4.4 Add Rebuild Managed Server command**: Add "Go DWS: Rebuild Managed Server" command to force refresh the cached binary.
- [ ] **4.5 Implement status bar item for server state**: Add status bar item showing server state (running/starting/error) with tooltip linking to logs.
- [ ] **4.6 Improve error handling and user feedback**: When server start fails, surface specific reasons (missing Go, build failure) with quick actions (open logs, retry with PATH binary).

## Phase 5: Testing & CI

- [x] **5.1 Set up basic CI workflow**: GitHub Actions CI configured with Node.js setup, lint, and compile steps.
- [ ] **5.2 Create mock/fixture tests for server manager**: Create mock/fixture tests for server manager using temp dirs and fake executables to test download/build logic.
- [ ] **5.3 Add integration smoke test**: Add Node.js integration smoke test script that builds go-dws-lsp and runs LanguageClient in headless mode.
- [ ] **5.4 Adjust CI workflow for Go and cross-platform testing**: Install Go 1.21+ in GitHub Actions, cache Go build artifacts & npm deps, run smoke test on Ubuntu/macOS/Windows matrix.

## Phase 6: Documentation

- [x] **6.1 Update README documentation**: README has comprehensive documentation including managed server behavior, settings, commands, and troubleshooting.
- [x] **6.2 Add basic version mapping documentation**: README includes version compatibility table.
- [x] **6.3 Migrate to ESLint v9 flat config**: Successfully migrated linting configuration and resolved all issues.
- [ ] **6.4 Update CHANGELOG with recent changes**: Add detailed CHANGELOG entries for managed download feature, new commands, configuration keys, and ESLint migration.
- [ ] **6.5 Document version bumping process**: Document the process for updating LSP_VERSION and populating checksums when new releases are available.

## Phase 7: Open Questions / Follow-up Research

- [ ] **7.1 Investigate nightly builds automation**: Investigate automating GitHub Actions to build and attach nightly build assets for consumption until upstream releases.
- [ ] **7.2 Confirm --version flag availability**: Confirm if go-dws-lsp exposes --version flag; if not, file upstream issue or submit PR to add it for cache validation.
- [ ] **7.3 Confirm Windows build specifics**: Confirm Windows build requirements including .exe suffix and any specific environment variables for Go compilation.
- [ ] **7.4 Determine licensing and size constraints**: Determine licensing and size constraints for potentially bundling prebuilt binaries in VSIX packages.

## Notes

- Extension scaffolding, build tooling, and CI are in place
- Language client boots with managed binary download, user-provided binary, or PATH fallback
- Basic commands (restart, showServerInfo) are implemented
- Managed binary download infrastructure is complete but needs:
  - Actual checksums populated in CHECKSUMS map
  - Progress UI for download operations
  - Validation of downloaded binary before use
  - Fallback to `go install` when releases unavailable
- ESLint v9 flat config migration completed
