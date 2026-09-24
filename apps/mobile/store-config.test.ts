import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Store-build prerequisites (M-11): icons, splash, permissions, build profiles. */
const read = (file: string) => JSON.parse(readFileSync(join(__dirname, file), "utf8"));
const app = read("app.json").expo;
const eas = read("eas.json");

function pngSize(file: string): { width: number; height: number } {
  const buf = readFileSync(join(__dirname, file));
  expect(buf.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

describe("store build configuration", () => {
  it("points at icon, adaptive icon and splash images that exist with store sizes", () => {
    expect(pngSize(app.icon)).toEqual({ width: 1024, height: 1024 });
    expect(pngSize(app.android.adaptiveIcon.foregroundImage)).toEqual({ width: 1024, height: 1024 });
    expect(existsSync(join(__dirname, app.splash.image))).toBe(true);
    expect(app.splash.dark.backgroundColor).not.toBe(app.splash.backgroundColor);
  });

  it("never ships the microphone: Android blocks RECORD_AUDIO; iOS has a purpose string for the linked recorder API", () => {
    expect(app.android.blockedPermissions).toContain("android.permission.RECORD_AUDIO");
    const av = app.plugins.find((plugin: unknown) => Array.isArray(plugin) && plugin[0] === "expo-av");
    expect(typeof av?.[1]?.microphonePermission).toBe("string");
    expect(app.ios.infoPlist.ITSAppUsesNonExemptEncryption).toBe(false);
  });

  it("has development, preview and production profiles without baked-in release URLs", () => {
    expect(Object.keys(eas.build)).toEqual(["development", "preview", "production"]);
    for (const profile of ["preview", "production"]) expect(eas.build[profile].env).toBeUndefined();
  });
});
