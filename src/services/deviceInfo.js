/**
 * Device Fingerprint Utility
 * --------------------------
 * Generates a lightweight, stable identifier for the current device/browser
 * combination. This is NOT a tracking fingerprint — it simply helps users
 * recognise which device their certificates are stored on.
 *
 * The ID is derived from publicly-available browser properties and stored in
 * localStorage so it stays consistent across sessions.
 */

const DEVICE_ID_KEY = "certchain_device_id";

function generateDeviceHash() {
  const raw = [
    navigator.userAgent,
    navigator.language,
    screen.width + "x" + screen.height,
    screen.colorDepth,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    navigator.hardwareConcurrency || "?",
  ].join("|");

  // Simple 32-bit hash (FNV-1a)
  let hash = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = (hash * 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0").toUpperCase();
}

/** Get or create a stable device identifier. */
export function getDeviceId() {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = generateDeviceHash();
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

/** Human-friendly device info gathered from the browser. */
export function getDeviceInfo() {
  const ua = navigator.userAgent;

  // Detect browser
  let browser = "Unknown Browser";
  if (ua.includes("Edg/")) browser = "Microsoft Edge";
  else if (ua.includes("Chrome/") && !ua.includes("Edg/")) browser = "Google Chrome";
  else if (ua.includes("Firefox/")) browser = "Mozilla Firefox";
  else if (ua.includes("Safari/") && !ua.includes("Chrome")) browser = "Apple Safari";
  else if (ua.includes("OPR/") || ua.includes("Opera")) browser = "Opera";

  // Detect OS
  let os = "Unknown OS";
  if (ua.includes("Windows NT 10")) os = "Windows 10/11";
  else if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Mac OS X")) os = "macOS";
  else if (ua.includes("Linux")) os = "Linux";
  else if (ua.includes("Android")) os = "Android";
  else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";

  // Detect device type
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(ua);
  const deviceType = isMobile ? "Mobile Device" : "Desktop / Laptop";

  return {
    browser,
    os,
    deviceType,
    resolution: `${screen.width}×${screen.height}`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    language: navigator.language,
    cores: navigator.hardwareConcurrency || "N/A",
  };
}
