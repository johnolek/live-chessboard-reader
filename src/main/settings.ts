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
  positionFolder?: string;
}

/** The token saved in Settings, or "" */
export async function storedLichessToken(): Promise<string> {
  const encrypted = readSettings().lichessToken;
  if (!encrypted) return "";

  const decrypted = await safeStorage.decryptStringAsync(Buffer.from(encrypted, "base64"));
  return decrypted.result;
}

/** A development build falls back to LICHESS_BROADCAST_TOKEN from .env */
export async function lichessToken(): Promise<string> {
  const stored = await storedLichessToken();
  return stored || process.env.LICHESS_BROADCAST_TOKEN || "";
}

export async function saveLichessToken(token: string): Promise<void> {
  const encrypted = token ? await safeStorage.encryptStringAsync(token) : null;
  const settings = readSettings();
  settings.lichessToken = encrypted?.toString("base64");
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
  writeFileSync(settingsPath(), `${JSON.stringify(settings, null, 2)}\n`);
}
