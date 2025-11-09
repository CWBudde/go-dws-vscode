import * as vscode from 'vscode';
import type { LanguageClient } from 'vscode-languageclient/node';
import { createLanguageClient, stopLanguageClient } from './lspClient';
import { registerExtensionCommands } from './features/commands';
import { onDidChangeConfiguration } from './features/config';
import { disposeLogger, getLogger, Logger } from './logger';

let client: LanguageClient | undefined;
let startingPromise: Promise<void> | undefined;
let extensionContext: vscode.ExtensionContext | undefined;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  extensionContext = context;
  const logger = getLogger();
  logger.info('Activating Go DWS VS Code extension.');

  context.subscriptions.push({
    dispose: () => {
      startingPromise = undefined;
      client = undefined;
      extensionContext = undefined;
    }
  });

  registerExtensionCommands(context, {
    restartServer: () => restartLanguageServer(logger, context),
    getServerInfo: describeServerState
  });

  onDidChangeConfiguration(() => restartLanguageServer(logger, context), context);

  await ensureLanguageServer(logger, context);
}

export async function deactivate(): Promise<void> {
  await stopLanguageServer();
  disposeLogger();
}

async function ensureLanguageServer(logger: Logger, context: vscode.ExtensionContext): Promise<void> {
  if (startingPromise) {
    return startingPromise;
  }

  startingPromise = (async () => {
    await stopLanguageServer();

    try {
      client = await createLanguageClient(logger, context);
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

async function restartLanguageServer(logger: Logger, context: vscode.ExtensionContext): Promise<void> {
  await ensureLanguageServer(logger, context);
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
