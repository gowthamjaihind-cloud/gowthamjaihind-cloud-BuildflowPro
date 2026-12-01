#!/usr/bin/env node
/**
 * Build "Swell" (13.5 s UI-animation spot): score -> picture -> mux, 9:16.
 *   node marketing/films/swell.mjs   # -> remotion/out/sitetru-swell.mp4
 * Music: the repo's own `launch` cue (synthesised, no licence), -14 LUFS.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { findChromium } from "./kinetic.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const REMOTION = join(ROOT, "marketing/remotion");
const OUT = join(REMOTION, "out");
mkdirSync(OUT, { recursive: true });
const SECONDS = 13.5;
const wav = join(OUT, "swell-score.wav");
execFileSync("python3", [join(ROOT, "marketing/music/score.py"), "launch", wav, String(SECONDS), "100"], { stdio: "inherit", cwd: join(ROOT, "marketing/music") });
const silent = join(OUT, "sitetru-swell-silent.mp4");
if (!process.argv.includes("--mux-only")) {
  execFileSync("npx", ["remotion", "render", "Swell", silent, `--browser-executable=${findChromium()}`,
    "--concurrency=1", "--gl=swangle", "--timeout=180000", "--crf=18", "--x264-preset=slow"], { stdio: "inherit", cwd: REMOTION });
}
execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", silent, "-i", wav, "-map", "0:v", "-map", "1:a",
  "-af", `loudnorm=I=-14:TP=-1.5:LRA=11,volume=-2.1dB,afade=t=out:st=${SECONDS - 0.8}:d=0.8`, "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
  "-shortest", "-movflags", "+faststart", join(OUT, "sitetru-swell.mp4")], { stdio: "inherit" });
console.log(join(OUT, "sitetru-swell.mp4"));
