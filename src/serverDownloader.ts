import type { ExecutableOptions } from 'vscode-languageclient/node';
import { getConfiguredServerPath } from './features/config';
import { Logger } from './logger';

export interface ServerLaunchConfiguration {
  command: string;
  args?: string[];
  options?: ExecutableOptions;
}

export async function resolveServerExecutable(logger: Logger): Promise<ServerLaunchConfiguration> {
  const configuredPath = getConfiguredServerPath();
  if (configuredPath) {
    logger.info(`Using configured go-dws-lsp binary at ${configuredPath}`);
    return { command: configuredPath };
  }

  logger.warn('Falling back to `go-dws-lsp` from PATH (managed download not implemented yet).');
  return { command: 'go-dws-lsp' };
}
