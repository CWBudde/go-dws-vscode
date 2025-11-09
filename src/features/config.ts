import * as vscode from 'vscode';

export type TraceSetting = 'off' | 'messages' | 'verbose';

const SECTION = 'goDws';

export function getConfiguration(): vscode.WorkspaceConfiguration {
  return vscode.workspace.getConfiguration(SECTION);
}

export function getConfiguredServerPath(): string | undefined {
  const raw = getConfiguration().get<string>('server.path', '').trim();
  return raw.length > 0 ? raw : undefined;
}

export function getTraceSetting(): TraceSetting {
  return getConfiguration().get<TraceSetting>('trace.server', 'off');
}

export function onDidChangeConfiguration(listener: () => void, context: vscode.ExtensionContext): void {
  const disposable = vscode.workspace.onDidChangeConfiguration(event => {
    if (event.affectsConfiguration(SECTION)) {
      listener();
    }
  });
  context.subscriptions.push(disposable);
}
