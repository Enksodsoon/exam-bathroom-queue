export type ReleaseEnvironment =
  | "production"
  | "preview"
  | "development"
  | "test";

export interface ReleaseInfo {
  readonly version: string;
  readonly sha: string;
  readonly env: ReleaseEnvironment;
}

export const APP_VERSION = "0.3.2";

const SAFE_SHA_RE = /^[a-f0-9]{7,12}$/i;
const SAFE_VERSION_RE = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/;

export function sanitizeReleaseVersion(raw: string | undefined): string {
  const trimmed = raw?.trim() ?? "";
  return SAFE_VERSION_RE.test(trimmed) ? trimmed : APP_VERSION;
}

export function sanitizeReleaseSha(raw: string | undefined): string {
  const trimmed = raw?.trim().slice(0, 7).toLowerCase() ?? "";
  return SAFE_SHA_RE.test(trimmed) ? trimmed : "local";
}

export function resolveReleaseEnvironment(): ReleaseEnvironment {
  const vercelEnv = process.env.VERCEL_ENV?.trim().toLowerCase();
  if (
    vercelEnv === "production" ||
    vercelEnv === "preview" ||
    vercelEnv === "development"
  ) {
    return vercelEnv;
  }

  const nodeEnv = process.env.NODE_ENV?.trim().toLowerCase();
  if (nodeEnv === "production") {
    return "production";
  }
  if (nodeEnv === "test") {
    return "test";
  }
  return "development";
}

export function getReleaseInfo(): ReleaseInfo {
  return {
    version: sanitizeReleaseVersion(
      process.env.NEXT_PUBLIC_APP_VERSION ?? process.env.npm_package_version,
    ),
    sha: sanitizeReleaseSha(
      process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.NEXT_PUBLIC_RELEASE_SHA,
    ),
    env: resolveReleaseEnvironment(),
  };
}
