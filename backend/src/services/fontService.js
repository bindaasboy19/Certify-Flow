import fs from 'node:fs';
import path from 'node:path';
import { GlobalFonts } from '@napi-rs/canvas';
import { env } from '../config/env.js';

const CUSTOM_MANIFEST_PATH = path.join(env.paths.customFontsDir, 'custom-manifest.json');
const BUILTIN_MANIFEST_PATH = path.join(env.paths.fontsDir, 'manifest.json');

let fontRegistry = [];
let loadedManifestMtimeMs = 0;

function readJsonSafe(filePath, fallback = []) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function getCurrentManifestMtimeMs() {
  try {
    return fs.existsSync(BUILTIN_MANIFEST_PATH) ? fs.statSync(BUILTIN_MANIFEST_PATH).mtimeMs : 0;
  } catch {
    return 0;
  }
}

export function initFonts() {
  fs.mkdirSync(env.paths.fontsDir, { recursive: true });
  fs.mkdirSync(env.paths.customFontsDir, { recursive: true });

  const builtins = readJsonSafe(BUILTIN_MANIFEST_PATH, []).map((font) => ({
    ...font,
    isCustom: false,
    absPath: path.join(env.paths.fontsDir, font.filename),
    url: `/api/fonts/file/${encodeURIComponent(font.filename)}`,
  }));

  const customs = readJsonSafe(CUSTOM_MANIFEST_PATH, []).map((font) => ({
    ...font,
    isCustom: true,
    absPath: path.join(env.paths.customFontsDir, font.filename),
    url: `/api/fonts/file/custom/${encodeURIComponent(font.filename)}`,
  }));

  const loaded = [];
  for (const font of [...builtins, ...customs]) {
    if (!fs.existsSync(font.absPath)) continue;
    GlobalFonts.registerFromPath(font.absPath, font.family);
    loaded.push(font);
  }

  fontRegistry = loaded;
  loadedManifestMtimeMs = getCurrentManifestMtimeMs();
  return fontRegistry;
}

function ensureFontsLoaded() {
  if (fontRegistry.length === 0 || getCurrentManifestMtimeMs() !== loadedManifestMtimeMs) {
    initFonts();
  }
}

export function listFonts() {
  ensureFontsLoaded();
  return fontRegistry.map(({ absPath, ...publicMeta }) => publicMeta);
}

export function getFontById(fontId) {
  ensureFontsLoaded();
  return (
    fontRegistry.find((f) => f.id === fontId) ||
    fontRegistry.find((f) => f.id === 'playfair-display') ||
    fontRegistry[0]
  );
}

export function resolveFontFilePath(filename, isCustom = false) {
  const safeName = path.basename(filename);
  const dir = isCustom ? env.paths.customFontsDir : env.paths.fontsDir;
  const fullPath = path.join(dir, safeName);
  return fs.existsSync(fullPath) ? fullPath : null;
}

export function registerCustomFont({ originalname, buffer, label, category = 'sans' }) {
  fs.mkdirSync(env.paths.customFontsDir, { recursive: true });
  const ext = path.extname(originalname).toLowerCase();
  if (!['.ttf', '.otf', '.woff', '.woff2'].includes(ext)) {
    throw new Error('Only .ttf, .otf, .woff, or .woff2 font files are supported.');
  }

  const cleanSlug = (label || path.basename(originalname, ext))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'custom-font';
  const id = `custom-${cleanSlug}-${Date.now()}`;
  const storedFilename = `${id}${ext}`;
  const absPath = path.join(env.paths.customFontsDir, storedFilename);
  fs.writeFileSync(absPath, buffer);

  const family = `CertCustom_${id.replace(/[^a-zA-Z0-9_]/g, '_')}`;
  GlobalFonts.registerFromPath(absPath, family);

  const existingCustom = readJsonSafe(CUSTOM_MANIFEST_PATH, []);
  const newEntry = {
    id,
    label: label?.trim() || path.basename(originalname, ext),
    family,
    category: ['serif', 'script', 'sans'].includes(category) ? category : 'sans',
    filename: storedFilename,
    weight: 'normal',
    weightRange: '400',
    sampleTag: 'Custom Uploaded Font',
  };
  existingCustom.push(newEntry);
  fs.writeFileSync(CUSTOM_MANIFEST_PATH, JSON.stringify(existingCustom, null, 2));

  initFonts();
  return listFonts().find((f) => f.id === id);
}
