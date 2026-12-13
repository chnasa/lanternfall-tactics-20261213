// Lanternfall Tactics keeps its harbour bell tolling over a flooded board,
// where every tide phase redraws which tiles are safe to stand on.
// This entrypoint only packs the finished game for delivery: it mirrors the
// playable folder and its screenshots into the output directory, then asks
// the bundled dossier builder to describe that payload in dossier.json.

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { buildDossier, DossierError } from "./vendor/makefun-game.ts";

// Size ceilings handed to the dossier builder. They bound how much text,
// how many screenshots, and how large a game tree the payload may carry.
const PAYLOAD_LIMITS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const here = dirname(fileURLToPath(import.meta.url));

// The harness points MAKEFUN_OUTPUT_DIR at its collection folder; when the
// variable is absent we fall back to the conventional /output location.
function outputDirectory(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR?.trim();
  return resolve(fromEnv ? fromEnv : "/output");
}

function ensureFolder(path: string): void {
  mkdirSync(path, { recursive: true });
}

// Mirror one sibling folder of this file into the output tree, overwriting
// stale copies so a re-run always ships the current build.
function mirrorInto(sourceName: string, destination: string): void {
  cpSync(join(here, sourceName), join(destination, sourceName), {
    recursive: true,
    force: true,
  });
}

function stagePayload(destination: string): void {
  ensureFolder(destination);
  ensureFolder(join(destination, "screenshots"));
  mirrorInto("game", destination);
  mirrorInto("screenshots", destination);
}

// The builder returns the finished dossier as raw bytes, already in its
// canonical form, so we persist them untouched.
function writeDossier(destination: string): void {
  const bytes = buildDossier(destination, PAYLOAD_LIMITS);
  writeFileSync(join(destination, "dossier.json"), bytes);
}

function main(): void {
  const destination = outputDirectory();
  stagePayload(destination);
  writeDossier(destination);
}

try {
  main();
} catch (error) {
  if (error instanceof DossierError) {
    console.error(error.message);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
