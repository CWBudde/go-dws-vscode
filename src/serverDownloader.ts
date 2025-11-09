import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as fsSync from 'fs';
import * as path from 'path';
import * as https from 'https';
import * as crypto from 'crypto';
import type { ExecutableOptions } from 'vscode-languageclient/node';
import { getConfiguredServerPath } from './features/config';
import { Logger } from './logger';

export interface ServerLaunchConfiguration {
  command: string;
  args?: string[];
  options?: ExecutableOptions;
}

interface PlatformInfo {
  os: string;
  arch: string;
  extension: string;
}

// Target version of go-dws-lsp to download
const LSP_VERSION = 'v0.1.0';

// Expected checksums for each platform (SHA256)
// These should be updated when LSP_VERSION changes
const CHECKSUMS: Record<string, string> = {
  'go-dws-lsp_linux_x64': '',
  'go-dws-lsp_linux_arm64': '',
  'go-dws-lsp_darwin_x64': '',
  'go-dws-lsp_darwin_arm64': '',
  'go-dws-lsp_windows_x64.exe': '',
  'go-dws-lsp_windows_arm64.exe': ''
};

function getPlatformInfo(): PlatformInfo {
  const platform = process.platform;
  const arch = process.arch;

  let os: string;
  let normalizedArch: string;
  let extension = '';

  // Map platform
  switch (platform) {
    case 'win32':
      os = 'windows';
      extension = '.exe';
      break;
    case 'darwin':
      os = 'darwin';
      break;
    case 'linux':
      os = 'linux';
      break;
    default:
      throw new Error(`Unsupported platform: ${platform}`);
  }

  // Map architecture
  switch (arch) {
    case 'x64':
      normalizedArch = 'x64';
      break;
    case 'arm64':
      normalizedArch = 'arm64';
      break;
    default:
      throw new Error(`Unsupported architecture: ${arch}`);
  }

  return { os, arch: normalizedArch, extension };
}

function getAssetName(platform: PlatformInfo): string {
  return `go-dws-lsp_${platform.os}_${platform.arch}${platform.extension}`;
}

function getDownloadUrl(assetName: string): string {
  return `https://github.com/CWBudde/go-dws-lsp/releases/download/${LSP_VERSION}/${assetName}`;
}

async function downloadFile(url: string, destPath: string, logger: Logger): Promise<void> {
  logger.info(`Downloading ${url} to ${destPath}`);

  return new Promise((resolve, reject) => {
    https.get(url, (response) => {
      if (response.statusCode === 302 || response.statusCode === 301) {
        // Follow redirect
        const redirectUrl = response.headers.location;
        if (!redirectUrl) {
          reject(new Error('Redirect without location header'));
          return;
        }
        downloadFile(redirectUrl, destPath, logger).then(resolve).catch(reject);
        return;
      }

      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download: HTTP ${response.statusCode}`));
        return;
      }

      const file = fsSync.createWriteStream(destPath);
      response.pipe(file);

      file.on('finish', () => {
        file.close();
        resolve();
      });

      file.on('error', (err: Error) => {
        fsSync.unlink(destPath, () => {
          // Ignore unlink errors
        });
        reject(err);
      });
    }).on('error', reject);
  });
}

async function calculateChecksum(filePath: string): Promise<string> {
  const fileBuffer = await fs.readFile(filePath);
  const hashSum = crypto.createHash('sha256');
  hashSum.update(fileBuffer);
  return hashSum.digest('hex');
}

async function verifyChecksum(filePath: string, assetName: string, logger: Logger): Promise<boolean> {
  const expectedChecksum = CHECKSUMS[assetName];

  // If no checksum is configured, skip verification but warn
  if (!expectedChecksum || expectedChecksum === '') {
    logger.warn(`No checksum configured for ${assetName}, skipping verification`);
    return true;
  }

  const actualChecksum = await calculateChecksum(filePath);

  if (actualChecksum !== expectedChecksum) {
    logger.error(`Checksum mismatch for ${assetName}. Expected: ${expectedChecksum}, Got: ${actualChecksum}`);
    return false;
  }

  logger.info(`Checksum verified for ${assetName}`);
  return true;
}

async function ensureManagedServer(logger: Logger): Promise<string> {
  const platform = getPlatformInfo();
  const assetName = getAssetName(platform);

  // Use extension global storage for the binary
  const globalWithContext = global as typeof global & { __vscodeExtensionContext?: vscode.ExtensionContext };
  const context = globalWithContext.__vscodeExtensionContext;
  if (!context) {
    throw new Error('Extension context not available');
  }

  const storageUri = context.globalStorageUri;
  await fs.mkdir(storageUri.fsPath, { recursive: true });

  const binaryPath = path.join(storageUri.fsPath, assetName);

  // Check if binary already exists
  try {
    await fs.access(binaryPath);
    logger.info(`Using existing managed binary at ${binaryPath}`);
    return binaryPath;
  } catch {
    // Binary doesn't exist, need to download
  }

  // Download the binary
  const downloadUrl = getDownloadUrl(assetName);
  logger.info(`Downloading go-dws-lsp ${LSP_VERSION} for ${platform.os}/${platform.arch}`);

  try {
    await downloadFile(downloadUrl, binaryPath, logger);
  } catch (error) {
    logger.error('Failed to download go-dws-lsp', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to download go-dws-lsp from ${downloadUrl}: ${errorMessage}`);
  }

  // Verify checksum
  const checksumValid = await verifyChecksum(binaryPath, assetName, logger);
  if (!checksumValid) {
    await fs.unlink(binaryPath);
    throw new Error('Checksum verification failed');
  }

  // Make executable on Unix-like systems
  if (platform.os !== 'windows') {
    await fs.chmod(binaryPath, 0o755);
  }

  logger.info(`Successfully downloaded and configured go-dws-lsp at ${binaryPath}`);
  return binaryPath;
}

export async function resolveServerExecutable(logger: Logger, context?: vscode.ExtensionContext): Promise<ServerLaunchConfiguration> {
  // Store context globally for access in ensureManagedServer
  if (context) {
    const globalWithContext = global as typeof global & { __vscodeExtensionContext?: vscode.ExtensionContext };
    globalWithContext.__vscodeExtensionContext = context;
  }

  // First priority: user-configured path
  const configuredPath = getConfiguredServerPath();
  if (configuredPath) {
    logger.info(`Using configured go-dws-lsp binary at ${configuredPath}`);
    return { command: configuredPath };
  }

  // Second priority: managed download
  try {
    const managedPath = await ensureManagedServer(logger);
    return { command: managedPath };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logger.warn(`Failed to use managed binary: ${errorMessage}`);
  }

  // Final fallback: PATH
  logger.warn('Falling back to `go-dws-lsp` from PATH');
  return { command: 'go-dws-lsp' };
}
