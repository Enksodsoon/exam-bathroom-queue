const MAX_ENDPOINT_LENGTH = 2048;
const MAX_KEY_LENGTH = 256;
const SAFE_KEY_CHARSET = /^[A-Za-z0-9+/_=-]+$/;

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata",
  "metadata.google.internal",
  "metadata.goog",
  "instance-data",
]);

const BLOCKED_SUFFIXES = [
  ".localhost",
  ".local",
  ".localdomain",
  ".internal",
  ".home.arpa",
  ".lan",
  ".corp",
];

function isIpLiteral(hostname: string): boolean {
  const bare = hostname.replace(/^\[|\]$/g, "");
  // Any IPv6 literal contains a colon
  if (bare.includes(":")) {
    return true;
  }
  // Standard dotted IPv4 literal
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(bare)) {
    return true;
  }
  // Integer / hex / octal single-number IPv4 tricks (e.g. 2130706433, 0x7f000001)
  if (/^(?:0x[0-9a-f]+|\d+)$/i.test(bare)) {
    return true;
  }
  // Partial/dotted numeric IPv4 tricks (e.g. 127.1, 0177.0.0.1)
  if (/^[0-9a-fx.]+$/i.test(bare) && /^\d/.test(bare) && bare.includes(".")) {
    const parts = bare.split(".");
    if (parts.every((p) => /^(?:0x[0-9a-f]+|\d+)$/i.test(p))) {
      return true;
    }
  }
  return false;
}

export function isSafePushEndpointUrl(rawEndpoint: string): boolean {
  if (typeof rawEndpoint !== "string") {
    return false;
  }
  const trimmed = rawEndpoint.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_ENDPOINT_LENGTH) {
    return false;
  }
  if (/[\s\r\n\0]/.test(trimmed)) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") {
    return false;
  }
  if (parsed.username !== "" || parsed.password !== "") {
    return false;
  }
  if (parsed.port !== "" && parsed.port !== "443") {
    return false;
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!host || !host.includes(".")) {
    return false;
  }
  if (BLOCKED_HOSTNAMES.has(host)) {
    return false;
  }
  if (BLOCKED_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    return false;
  }
  if (isIpLiteral(host)) {
    return false;
  }

  return true;
}

export function isValidPushKeyMaterial(rawKey: unknown): rawKey is string {
  if (typeof rawKey !== "string") {
    return false;
  }
  const trimmed = rawKey.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_KEY_LENGTH) {
    return false;
  }
  return SAFE_KEY_CHARSET.test(trimmed);
}
