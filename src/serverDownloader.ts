import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as fsSync from 'fs';
import * as path from 'path';
import * as https from 'https';
import * as crypto from 'crypto';
import { exec } from 'child_process';
import { promisify } from 'util';
import type { ExecutableOptions } from 'vscode-languageclient/node';
import { getConfiguredServerPath } from './features/config';
import { Logger } from './logger';

const execAsync = promisify(exec);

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

async function downloadFile(
  url: string,
  destPath: string,
  logger: Logger,
  progressCallback?: (downloaded: number, total: number | undefined) => void
): Promise<void> {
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
        downloadFile(redirectUrl, destPath, logger, progressCallback).then(resolve).catch(reject);
        return;
      }

      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download: HTTP ${response.statusCode}`));
        return;
      }

      const contentLength = response.headers['content-length']
        ? parseInt(response.headers['content-length'], 10)
        : undefined;

      const file = fsSync.createWriteStream(destPath);
      let downloaded = 0;

      response.on('data', (chunk: Buffer) => {
        downloaded += chunk.length;
        if (progressCallback) {
          progressCallback(downloaded, contentLength);
        }
      });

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

interface GoAvailabilityResult {
  available: boolean;
  version?: string;
  meetsMinimumVersion?: boolean;
  errorMessage?: string;
}

const MINIMUM_GO_VERSION = { major: 1, minor: 21 };

function parseGoVersion(versionString: string): { major: number; minor: number } | null {
  // Example: "go version go1.21.0 darwin/arm64"
  const match = versionString.match(/go(\d+)\.(\d+)/);
  if (!match) {
    return null;
  }
  return {
    major: parseInt(match[1], 10),
    minor: parseInt(match[2], 10)
  };
}

function compareGoVersion(version: { major: number; minor: number }, minimum: { major: number; minor: number }): boolean {
  if (version.major > minimum.major) {
    return true;
  }
  if (version.major === minimum.major && version.minor >= minimum.minor) {
    return true;
  }
  return false;
}

async function checkGoAvailability(logger: Logger): Promise<GoAvailabilityResult> {
  try {
    const { stdout } = await execAsync('go version');
    const versionString = stdout.trim();
    logger.info(`Go toolchain found: ${versionString}`);

    // Parse and check version
    const parsedVersion = parseGoVersion(versionString);
    if (!parsedVersion) {
      logger.warn(`Could not parse Go version from: ${versionString}`);
      return {
        available: true,
        version: versionString,
        meetsMinimumVersion: undefined
      };
    }

    const meetsMinimum = compareGoVersion(parsedVersion, MINIMUM_GO_VERSION);
    if (!meetsMinimum) {
      logger.warn(`Go version ${parsedVersion.major}.${parsedVersion.minor} is below minimum required version ${MINIMUM_GO_VERSION.major}.${MINIMUM_GO_VERSION.minor}`);
      return {
        available: true,
        version: versionString,
        meetsMinimumVersion: false,
        errorMessage: `Go version ${parsedVersion.major}.${parsedVersion.minor} is installed, but version ${MINIMUM_GO_VERSION.major}.${MINIMUM_GO_VERSION.minor} or higher is required`
      };
    }

    return {
      available: true,
      version: versionString,
      meetsMinimumVersion: true
    };
  } catch {
    logger.warn('Go toolchain not found in PATH');
    return {
      available: false,
      errorMessage: 'Go toolchain is not installed or not found in PATH'
    };
  }
}

async function buildFromSource(
  logger: Logger,
  progress?: vscode.Progress<{ message?: string; increment?: number }>
): Promise<string> {
  const platform = getPlatformInfo();

  // Check if Go is available and meets minimum version requirements
  progress?.report({ message: 'Checking Go toolchain...', increment: 10 });
  const goCheck = await checkGoAvailability(logger);

  if (!goCheck.available) {
    const installUrl = platform.os === 'windows'
      ? 'https://go.dev/doc/install'
      : platform.os === 'darwin'
      ? 'https://go.dev/doc/install'
      : 'https://go.dev/doc/install';

    throw new Error(
      `Go toolchain is required to build go-dws-lsp from source but was not found.\n\n` +
      `Please install Go ${MINIMUM_GO_VERSION.major}.${MINIMUM_GO_VERSION.minor} or higher:\n` +
      `- Download from: ${installUrl}\n` +
      `- Or install via package manager (brew, apt, choco, etc.)\n\n` +
      `After installation, ensure 'go' is in your PATH and restart VS Code.`
    );
  }

  if (goCheck.meetsMinimumVersion === false) {
    throw new Error(
      `${goCheck.errorMessage}\n\n` +
      `Please update Go to version ${MINIMUM_GO_VERSION.major}.${MINIMUM_GO_VERSION.minor} or higher:\n` +
      `- Download from: https://go.dev/doc/install\n` +
      `- Current version: ${goCheck.version}\n\n` +
      `After updating, restart VS Code.`
    );
  }

  // Use extension global storage for the binary
  const globalWithContext = global as typeof global & { __vscodeExtensionContext?: vscode.ExtensionContext };
  const context = globalWithContext.__vscodeExtensionContext;
  if (!context) {
    throw new Error('Extension context not available');
  }

  const storageUri = context.globalStorageUri;
  await fs.mkdir(storageUri.fsPath, { recursive: true });

  const binaryName = `go-dws-lsp${platform.extension}`;
  const binaryPath = path.join(storageUri.fsPath, binaryName);

  // Set GOBIN to our storage directory
  const env = {
    ...process.env,
    GOBIN: storageUri.fsPath
  };

  logger.info(`Building go-dws-lsp ${LSP_VERSION} from source using go install`);
  logger.info(`Go version: ${goCheck.version}`);

  progress?.report({ message: `Building go-dws-lsp ${LSP_VERSION} from source...`, increment: 20 });

  try {
    const installCmd = `go install github.com/CWBudde/go-dws-lsp/cmd/go-dws-lsp@${LSP_VERSION}`;
    logger.info(`Running: ${installCmd}`);

    progress?.report({ message: 'Fetching dependencies and compiling...', increment: 30 });

    const { stdout, stderr } = await execAsync(installCmd, { env });

    if (stdout) {
      logger.info(`go install stdout: ${stdout}`);
    }
    if (stderr) {
      logger.info(`go install stderr: ${stderr}`);
    }

    // Verify the binary was created
    progress?.report({ message: 'Verifying binary...', increment: 30 });
    try {
      await fs.access(binaryPath);
      logger.info(`Successfully built go-dws-lsp at ${binaryPath}`);
      return binaryPath;
    } catch {
      throw new Error(
        `Binary not found at expected path: ${binaryPath}\n\n` +
        `The 'go install' command completed but the binary was not created.\n` +
        `This may indicate a build failure. Check the logs above for details.`
      );
    }
  } catch (error) {
    logger.error('Failed to build go-dws-lsp from source', error);
    const errorMessage = error instanceof Error ? error.message : String(error);

    // Provide actionable error message based on common failure scenarios
    let actionableMessage = `Failed to build go-dws-lsp from source: ${errorMessage}\n\n`;

    if (errorMessage.includes('connection') || errorMessage.includes('network')) {
      actionableMessage +=
        `This appears to be a network issue. Please check:\n` +
        `- Your internet connection\n` +
        `- Proxy settings if behind a corporate firewall\n` +
        `- Firewall/antivirus blocking Go module downloads`;
    } else if (errorMessage.includes('permission')) {
      actionableMessage +=
        `This appears to be a permissions issue. Please check:\n` +
        `- Write permissions for: ${storageUri.fsPath}\n` +
        `- Try running VS Code with appropriate permissions`;
    } else {
      actionableMessage +=
        `Possible solutions:\n` +
        `- Check the Output panel (View > Output > "Go DWS Language Server") for detailed logs\n` +
        `- Ensure Go modules can be downloaded (check GOPROXY settings)\n` +
        `- Try manually running: go install github.com/CWBudde/go-dws-lsp/cmd/go-dws-lsp@${LSP_VERSION}\n` +
        `- Alternatively, configure a custom binary path via the "goDws.server.path" setting`;
    }

    throw new Error(actionableMessage);
  }
}

async function ensureManagedServer(
  logger: Logger,
  progress?: vscode.Progress<{ message?: string; increment?: number }>
): Promise<string> {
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

  progress?.report({ message: `Downloading go-dws-lsp ${LSP_VERSION}...`, increment: 10 });

  try {
    await downloadFile(downloadUrl, binaryPath, logger, (downloaded, total) => {
      if (total && progress) {
        const downloadedMB = (downloaded / 1024 / 1024).toFixed(2);
        const totalMB = (total / 1024 / 1024).toFixed(2);
        progress.report({
          message: `Downloading go-dws-lsp (${downloadedMB}MB / ${totalMB}MB)...`
        });
      }
    });
  } catch (error) {
    logger.error('Failed to download go-dws-lsp', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to download go-dws-lsp from ${downloadUrl}: ${errorMessage}`);
  }

  // Verify checksum
  progress?.report({ message: 'Verifying checksum...', increment: 10 });
  const checksumValid = await verifyChecksum(binaryPath, assetName, logger);
  if (!checksumValid) {
    await fs.unlink(binaryPath);
    throw new Error('Checksum verification failed');
  }

  // Make executable on Unix-like systems
  if (platform.os !== 'windows') {
    progress?.report({ message: 'Configuring binary permissions...', increment: 10 });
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

  // Second priority: managed download from GitHub releases
  try {
    const managedPath = await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: 'Go DWS Language Server',
        cancellable: false
      },
      async (progress) => {
        progress.report({ message: 'Preparing to download...', increment: 0 });
        return await ensureManagedServer(logger, progress);
      }
    );
    return { command: managedPath };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logger.warn(`Failed to download managed binary: ${errorMessage}`);
  }

  // Third priority: build from source using go install
  try {
    const builtPath = await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: 'Go DWS Language Server',
        cancellable: false
      },
      async (progress) => {
        progress.report({ message: 'Preparing to build from source...', increment: 0 });
        return await buildFromSource(logger, progress);
      }
    );
    return { command: builtPath };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logger.warn(`Failed to build from source: ${errorMessage}`);
  }

  // Final fallback: PATH
  logger.warn('Falling back to `go-dws-lsp` from PATH');
  return { command: 'go-dws-lsp' };
}
