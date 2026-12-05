import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { app, safeStorage, type Rectangle } from "electron";

/** A part of one display, in that display's points with its top left at 0, 0 */
export interface ScreenRegion extends Rectangle {
  displayId: number;
}

interface StoredSettings {
  /** safeStorage-encrypted, base64 */
  lichessToken?: string;
  lichessTourId?: string;
  region?: ScreenRegion;
}

/** The token saved in Settings, or "" */
export function storedLichessToken(): string {
  const encrypted = readSettings().lichessToken;
  if (!encrypted) return "";

  return safeStorage.decryptString(Buffer.from(encrypted, "base64"));
}

/** A development build falls back to LICHESS_BROADCAST_TOKEN from .env */
export function lichessToken(): string {
  return storedLichessToken() || process.env.LICHESS_BROADCAST_TOKEN || "";
}

export function saveLichessToken(token: string): void {
  const settings = readSettings();
  settings.lichessToken = token ? safeStorage.encryptString(token).toString("base64") : undefined;
  writeSettings(settings);
}

export function lichessTourId(): string | undefined {
  return readSettings().lichessTourId;
}

export function saveLichessTourId(tourId: string): void {
  const settings = readSettings();
  settings.lichessTourId = tourId;
  writeSettings(settings);
}

export function screenRegion(): ScreenRegion | undefined {
  return readSettings().region;
}

/** @param region undefined to read the whole screen */
export function saveScreenRegion(region: ScreenRegion | undefined): void {
  const settings = readSettings();
  settings.region = region;
  writeSettings(settings);
}

export function loadDevelopmentEnv(): void {
  const envPath = join(app.getAppPath(), ".env");
  if (app.isPackaged || !existsSync(envPath)) return;

  process.loadEnvFile(envPath);
}

function settingsPath(): string {
  return join(app.getPath("userData"), "settings.json");
}

function readSettings(): StoredSettings {
  const path = settingsPath();
  if (!existsSync(path)) return {};

  return JSON.parse(readFileSync(path, "utf8")) as StoredSettings;
}

function writeSettings(settings: StoredSettings): void {
  writeFileSync(settingsPath(), `${JSON.stringify(settings, null, 2)}\n`);
}
