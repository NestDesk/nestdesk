import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const windows = process.platform === "win32";
const env = { ...process.env };
if (windows && env.LOCALAPPDATA) {
  const tools = join(env.LOCALAPPDATA, "NestDesk", "android-tools");
  if (!env.JAVA_HOME && existsSync(join(tools, "jdk21"))) env.JAVA_HOME = join(tools, "jdk21");
  if (!env.ANDROID_HOME && existsSync(join(tools, "sdk"))) env.ANDROID_HOME = join(tools, "sdk");
}

const signingDir = join(homedir(), ".android", "nestdesk");
for (const filename of ["release.p12", "password.txt"]) {
  if (!existsSync(join(signingDir, filename))) {
    throw new Error(`Restore the NestDesk release signing files in ${signingDir} before building updates.`);
  }
}

const args = windows ? ["/d", "/c", "gradlew.bat", ":app:assembleRelease"] : [":app:assembleRelease"];
const result = spawnSync(windows ? "cmd.exe" : "./gradlew", args, {
  cwd: "android",
  env,
  stdio: "inherit",
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

mkdirSync("build", { recursive: true });
copyFileSync("android/app/build/outputs/apk/release/app-release.apk", "build/NestDesk.apk");
console.log("Signed APK: build/NestDesk.apk");
