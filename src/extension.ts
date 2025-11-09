import * as vscode from 'vscode';
import type { LanguageClient } from 'vscode-languageclient/node';
import { createLanguageClient, stopLanguageClient } from './lspClient';
import { registerExtensionCommands } from './features/commands';
import { onDidChangeConfiguration } from './features/config';
import { disposeLogger, getLogger, Logger } from './logger';

let client: LanguageClient | undefined;
let startingPromise: Promise<void> | undefined;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const logger = getLogger();
  logger.info('Activating Go DWS VS Code extension.');

  context.subscriptions.push({
    dispose: () => {
      startingPromise = undefined;
      client = undefined;
    }
  });

  registerExtensionCommands(context, {
    restartServer: () => restartLanguageServer(logger),
    getServerInfo: describeServerState
  });

  onDidChangeConfiguration(() => restartLanguageServer(logger), context);

  await ensureLanguageServer(logger);
}

export async function deactivate(): Promise<void> {
  await stopLanguageServer();
  disposeLogger();
}

async function ensureLanguageServer(logger: Logger): Promise<void> {
  if (startingPromise) {
    return startingPromise;
  }

  startingPromise = (async () => {
    await stopLanguageServer();

    try {
      client = await createLanguageClient(logger);
      await client.start();
      logger.info('Go DWS language server started.');
    } catch (error) {
      logger.error('Failed to start go-dws-lsp language server', error);
      void vscode.window.showErrorMessage('Go DWS: Failed to start language server. See logs for details.');
      client = undefined;
    }
  })();

  await startingPromise;
  startingPromise = undefined;
}

async function restartLanguageServer(logger: Logger): Promise<void> {
  await ensureLanguageServer(logger);
}

async function stopLanguageServer(): Promise<void> {
  if (!client) {
    return;
  }

  await stopLanguageClient(client);
  client = undefined;
}

function describeServerState(): string {
  if (!client) {
    return 'Go DWS language server is stopped.';
  }

  const running = client.isRunning();
  return running ? 'Go DWS language server is running.' : 'Go DWS language server is initialising.';
}
