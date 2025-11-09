import * as vscode from 'vscode';
import { LanguageClient, LanguageClientOptions, ServerOptions, Executable } from 'vscode-languageclient/node';
import { getTraceSetting } from './features/config';
import { resolveServerExecutable } from './serverDownloader';
import { Logger } from './logger';

export async function createLanguageClient(logger: Logger, context: vscode.ExtensionContext): Promise<LanguageClient> {
  const serverExecutable = await resolveServerExecutable(logger, context);

  const executable: Executable = {
    command: serverExecutable.command,
    args: serverExecutable.args ?? [],
    options: serverExecutable.options
  };

  const serverOptions: ServerOptions = {
    run: executable,
    debug: executable
  };

  const clientOptions: LanguageClientOptions = {
    documentSelector: [{ scheme: 'file', language: 'go' }],
    outputChannel: logger.asOutputChannel(),
    traceOutputChannel: logger.asOutputChannel(),
    middleware: {},
    initializationOptions: {
      trace: getTraceSetting()
    }
  };

  return new LanguageClient('goDwsLspClient', 'Go DWS Language Server', serverOptions, clientOptions);
}

export async function stopLanguageClient(client: LanguageClient | undefined): Promise<void> {
  if (!client) {
    return;
  }

  await client.stop();
}
