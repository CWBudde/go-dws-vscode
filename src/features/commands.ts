import * as vscode from 'vscode';

export interface CommandHandlers {
  restartServer: () => Promise<void>;
  getServerInfo: () => string;
}

export function registerExtensionCommands(
  context: vscode.ExtensionContext,
  handlers: CommandHandlers
): void {
  const restartDisposable = vscode.commands.registerCommand('goDws.restartServer', () => handlers.restartServer());
  const infoDisposable = vscode.commands.registerCommand('goDws.showServerInfo', async () => {
    const info = handlers.getServerInfo();
    await vscode.window.showInformationMessage(info);
  });

  context.subscriptions.push(restartDisposable, infoDisposable);
}
