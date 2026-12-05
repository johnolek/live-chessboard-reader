import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { app, type Rectangle } from "electron";

/** A part of one display, in that display's points with its top left at 0, 0 */
export interface ScreenRegion extends Rectangle {
  displayId: number;
}

interface StoredSettings {
  // Plain text. Encrypting it made macOS ask for keychain access.
  lichessApiToken?: string;
  lichessTourId?: string;
  region?: ScreenRegion;
  positionFolder?: string;
}

/** The token saved in Settings, or "" */
export function storedLichessToken(): string {
  return readSettings().lichessApiToken ?? "";
}

/** A development build falls back to LICHESS_BROADCAST_TOKEN from .env */
export function lichessToken(): string {
  return storedLichessToken() || process.env.LICHESS_BROADCAST_TOKEN || "";
}

export function saveLichessToken(token: string): void {
  const settings = readSettings();
  settings.lichessApiToken = token || undefined;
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

/** Where position.json and position.fen are written. The app's data folder unless the user chose one. */
export function positionFolder(): string {
  return readSettings().positionFolder ?? app.getPath("userData");
}

export function savePositionFolder(folder: string): void {
  const settings = readSettings();
  settings.positionFolder = folder;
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
  // The file holds the Lichess token
  writeFileSync(settingsPath(), `${JSON.stringify(settings, null, 2)}\n`, { mode: 0o600 });
}
