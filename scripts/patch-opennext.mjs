#!/usr/bin/env node
// Patch @opennextjs/cloudflare to disable manifest value factoring.
// The factoring hoists a helper `e` out of its IIFE scope, causing
// "ReferenceError: e is not defined" at runtime in the worker bundle.
// Safe to run more than once.

import fs from "node:fs";
import path from "node:path";

const target = path.join(
  process.cwd(),
  "node_modules",
  "@opennextjs",
  "cloudflare",
  "dist",
  "cli",
  "build",
  "patches",
  "plugins",
  "load-manifest.js",
);

if (!fs.existsSync(target)) {
  console.log(
    "patch-opennext: target file not found (package not installed yet):",
    target,
  );
  console.log("patch-opennext: skipping.");
  process.exit(0);
}

let src = fs.readFileSync(target, "utf8");
let changed = false;

// 1. Make factorManifestValue return the manifest unchanged.
const fmvMarker = "export function factorManifestValue(";
const fmvIdx = src.indexOf(fmvMarker);
if (fmvIdx !== -1) {
  const braceIdx = src.indexOf("{", fmvIdx);
  if (braceIdx !== -1) {
    const afterBrace = src.slice(braceIdx + 1, braceIdx + 80);
    if (!afterBrace.includes("return manifest; // patched")) {
      src =
        src.slice(0, braceIdx + 1) +
        "\n    // Disabled: factoring lifts IIFE-scoped helpers into module scope.\n    return manifest; // patched\n" +
        src.slice(braceIdx + 1);
      changed = true;
      console.log("patch-opennext: patched factorManifestValue");
    }
  }
}

// 2. Make factorObjectValues return the value unchanged.
const fovMarker = "export function factorObjectValues(";
const fovIdx = src.indexOf(fovMarker);
if (fovIdx !== -1) {
  const braceIdx = src.indexOf("{", fovIdx);
  if (braceIdx !== -1) {
    const afterBrace = src.slice(braceIdx + 1, braceIdx + 80);
    if (!afterBrace.includes("return valueText; // patched")) {
      src =
        src.slice(0, braceIdx + 1) +
        "\n    // Disabled: see factorManifestValue.\n    return valueText; // patched\n" +
        src.slice(braceIdx + 1);
      changed = true;
      console.log("patch-opennext: patched factorObjectValues");
    }
  }
}

// 3. Comment out the call site (belt and suspenders).
const callPattern =
  /manifest\s*=\s*factorManifestValue\s*\(\s*manifest\s*,\s*key\s*,\s*factoredObjects\s*,\s*prefixMap\s*\)\s*;/g;
if (callPattern.test(src)) {
  src = src.replace(
    callPattern,
    "/* patched: skip factoring */ // manifest = factorManifestValue(manifest, key, factoredObjects, prefixMap);",
  );
  changed = true;
  console.log("patch-opennext: commented out factorManifestValue call site");
}

if (changed) {
  fs.writeFileSync(target, src, "utf8");
  console.log("patch-opennext: wrote", target);
} else {
  console.log("patch-opennext: already patched or nothing to do.");
}
