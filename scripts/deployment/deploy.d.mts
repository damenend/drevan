interface Release {
  directory: string;
  sha: string;
  version: string;
}

interface DeploymentOperations {
  log(message: string): void;
  checkReady(): void;
  requireTip(sha: string): void;
  activeRelease(): Release;
  verifyRunning(release: Release): Promise<void>;
  requireCompatible(active: string, candidate: string): void;
  previousRelease(): string | undefined;
  prepare(sha: string): Release;
  checkEnabled(): void;
  beginMaintenance(
    active: string,
    candidate: string,
    previous: string | undefined,
  ): void;
  stop(): void;
  backup(active: string): void;
  switchLink(directory: string | undefined, name: "current" | "previous"): void;
  restart(): void;
  endMaintenance(): void;
}

export function validateRequest(args: string[]): string;
export function firstIncompatibleChange(rawDiff: string): string | undefined;
export function deploy(
  args: string[],
  ops: DeploymentOperations,
): Promise<void>;

export function inspectBuild(directory: string, sha: string): Release;
export function requireUnusedCandidate(directory: string): void;
