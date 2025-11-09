import * as vscode from 'vscode';

export class Logger {
  private readonly channel = vscode.window.createOutputChannel('Go DWS Language Server');

  info(message: string): void {
    this.write('INFO', message);
  }

  warn(message: string): void {
    this.write('WARN', message);
  }

  error(message: string, err?: unknown): void {
    const suffix = err instanceof Error ? ` :: ${err.message}` : '';
    this.write('ERROR', `${message}${suffix}`);
  }

  show(): void {
    this.channel.show(true);
  }

  asOutputChannel(): vscode.OutputChannel {
    return this.channel;
  }

  dispose(): void {
    this.channel.dispose();
  }

  private write(level: string, message: string): void {
    const timestamp = new Date().toISOString();
    this.channel.appendLine(`[${timestamp}] [${level}] ${message}`);
  }
}

let singleton: Logger | undefined;

export function getLogger(): Logger {
  if (!singleton) {
    singleton = new Logger();
  }
  return singleton;
}

export function disposeLogger(): void {
  singleton?.dispose();
  singleton = undefined;
}
