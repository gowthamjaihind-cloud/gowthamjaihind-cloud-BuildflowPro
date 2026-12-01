#!/usr/bin/env node
/**
 * Build "Three problems": score -> picture -> mux (9:16).
 *
 *   node marketing/films/problems/record.mjs   # film the app first (demo build on :4173)
 *   node marketing/films/problems.mjs          # -> remotion/out/sitetru-problems.mp4
 *
 * The score is the repo's own `pulse` cue, given this film's cuts and hits from
 * remotion/src/problems/problems.json, so its kicks, whooshes and impacts land
 * on the picture by construction. Delivered at -14 LUFS like the other films.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { findChromium } from "./kinetic.mjs";
import { readPulse } from "./pulse.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const REMOTION = join(ROOT, "marketing/remotion");
const OUT = join(REMOTION, "out");
mkdirSync(OUT, { recursive: true });

const p = readPulse(readFileSync(join(REMOTION, "src/problems/problems.json"), "utf8"));
const wav = join(OUT, "problems-score.wav");
execFileSync("python3", [join(ROOT, "marketing/music/score.py"), "pulse", wav, String(p.seconds), String(p.bpm),
  "--marks", p.cuts.join(","), "--hits", p.hits.filter((t) => t >= 1).join(",")], { stdio: "inherit", cwd: join(ROOT, "marketing/music") });

// Re-time each phone recording to its shot's exact length, at 30 fps, so the
// renderer reads one recorded frame per film frame. Playing the raw clip at a
// fractional playbackRate made the renderer drop single frames (a tiled,
// phone-less frame now and then); pre-timed clips have nothing to skip.
const rec = JSON.parse(readFileSync(join(REMOTION, "src/problems/events.json"), "utf8"));
for (const s of p.shots.filter((s) => s.kind === "phone")) {
  const sc = rec.scenes.find((x) => x.id === s.clip);
  const seconds = (s.beats * p.beat) / p.fps;
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", join(REMOTION, "public/problems", `${s.clip}.mp4`),
    "-vf", `setpts=PTS*${(seconds / sc.seconds).toFixed(6)},fps=${p.fps}`, "-t", seconds.toFixed(3), "-an",
    "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-g", "1",
    join(REMOTION, "public/problems", `${s.clip}-timed.mp4`)], { stdio: "inherit" });
}

const silent = join(OUT, "sitetru-problems-silent.mp4");
if (!process.argv.includes("--mux-only")) {
  execFileSync("npx", ["remotion", "render", "Problems", silent, `--browser-executable=${findChromium()}`,
    "--concurrency=1", "--gl=swangle", "--timeout=180000", "--crf=20", "--x264-preset=slow"], { stdio: "inherit", cwd: REMOTION });
}
execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", silent, "-i", wav,
  "-map", "0:v", "-map", "1:a", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest",
  "-movflags", "+faststart", join(OUT, "sitetru-problems.mp4")], { stdio: "inherit" });
console.log(join(OUT, "sitetru-problems.mp4"), `${p.seconds}s`);
