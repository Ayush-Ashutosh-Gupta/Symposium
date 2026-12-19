import fs from 'node:fs';
const src = fs.readFileSync(new URL('../../src/lib/theme/presets.ts', import.meta.url), 'utf8');
const start = src.indexOf('export const THEME_PRESETS');
const body = src.slice(start);
const re = /id: "([a-z-]+)",\s*name: "([^"]+)",\s*description: "([^"]+)",\s*mode: "(light|dark)",\s*tokens: \{([\s\S]*?)\},\s*\},/g;
const tokens = ['background','surface','surfaceRaised','glassTint','glassHighlight','border','borderStrong','text','mutedText','accent','accentSoft','accentTrack','shadow','entityObservation','entitySelfObservation','entityConnection','entitySelfString','graphEdge','graphEdgeFaint','graphNodeFill','graphNodeStroke','graphNodeDot','graphLabel','chart1','chart2','chart3','chart4','chart5'];
let out = `package com.aagstudios.symposium.ui.theme\n\n/** Generated from the website theme presets. Do not edit by hand. */\ndata class ThemeTokens(\n${tokens.map(t => `    val ${t}: String,`).join('\n')}\n)\n\ndata class ThemePreset(\n    val id: String,\n    val name: String,\n    val description: String,\n    val isDark: Boolean,\n    val tokens: ThemeTokens,\n)\n\nobject ThemePresets {\n    const val DEFAULT_THEME = "graphite-dark"\n    const val STORAGE_KEY = "symposium:theme:v1"\n\n    val all: List<ThemePreset> = listOf(\n`;
let count = 0;
for (const m of body.matchAll(re)) {
  const [, id, name, description, mode, tokBody] = m;
  const map = {};
  for (const tm of tokBody.matchAll(/(\w+):\s*"([^"]+)"/g)) map[tm[1]] = tm[2];
  for (const t of tokens) if (!map[t]) throw new Error('missing ' + t + ' in ' + id);
  out += `        ThemePreset(\n            id = "${id}",\n            name = "${name}",\n            description = "${description}",\n            isDark = ${mode === 'dark'},\n            tokens = ThemeTokens(\n${tokens.map(t => `                ${t} = "${map[t]}",`).join('\n')}\n            ),\n        ),\n`;
  count++;
}
if (count !== 12) throw new Error('expected 12 presets, got ' + count);
out += `    )\n\n    fun byId(id: String?): ThemePreset = all.firstOrNull { it.id == id } ?: all.first { it.id == DEFAULT_THEME }\n\n    fun isValid(id: String?): Boolean = all.any { it.id == id }\n}\n`;
fs.writeFileSync(new URL('../app/src/main/java/com/aagstudios/symposium/ui/theme/ThemePresets.kt', import.meta.url), out);
console.log('themes', count);
