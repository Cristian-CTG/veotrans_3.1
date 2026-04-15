#!/usr/bin/env node

/**
 * Script de sincronización de versiones
 * Lee la versión de package.json y actualiza:
 * - android/app/build.gradle (versionName y versionCode)
 * - src/constants/version.js
 */

const fs = require('fs');
const path = require('path');

// Colores para consola
const colors = {
    reset: '\x1b[0m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[36m',
};

function log(message, color = colors.reset) {
    console.log(`${color}${message}${colors.reset}`);
}

// 1. Leer versión de package.json
const packageJsonPath = path.join(__dirname, '..', 'package.json');
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
const version = packageJson.version;

// Validar formato semántico
const semverRegex = /^(\d+)\.(\d+)\.(\d+)$/;
const match = version.match(semverRegex);

if (!match) {
    log(`❌ Error: La versión "${version}" no sigue el formato semántico MAJOR.MINOR.PATCH`, colors.yellow);
    process.exit(1);
}

const [, major, minor, patch] = match;
const versionCode = parseInt(major) * 10000 + parseInt(minor) * 100 + parseInt(patch);

log(`\n📦 Sincronizando versión: ${version}`, colors.blue);
log(`   versionCode: ${versionCode}`, colors.blue);

// 2. Actualizar android/app/build.gradle
const buildGradlePath = path.join(__dirname, '..', 'android', 'app', 'build.gradle');
let buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');

// Reemplazar versionCode y versionName
buildGradleContent = buildGradleContent.replace(
    /versionCode\s+\d+/,
    `versionCode ${versionCode}`
);
buildGradleContent = buildGradleContent.replace(
    /versionName\s+"[^"]+"/,
    `versionName "${version}"`
);

fs.writeFileSync(buildGradlePath, buildGradleContent, 'utf8');
log(`✅ Actualizado: android/app/build.gradle`, colors.green);

// 3. Crear/actualizar src/constants/version.js
const versionConstantsPath = path.join(__dirname, '..', 'src', 'constants', 'version.js');
const versionConstantsContent = `/**
 * Versión de la aplicación
 * Auto-generado por scripts/version-sync.js
 * NO EDITAR MANUALMENTE - Usar npm run version:patch/minor/major
 */

export const APP_VERSION = '${version}';
export const VERSION_CODE = ${versionCode};
export const VERSION_MAJOR = ${major};
export const VERSION_MINOR = ${minor};
export const VERSION_PATCH = ${patch};

export default {
  APP_VERSION,
  VERSION_CODE,
  VERSION_MAJOR,
  VERSION_MINOR,
  VERSION_PATCH,
};
`;

// Crear directorio si no existe
const constantsDir = path.dirname(versionConstantsPath);
if (!fs.existsSync(constantsDir)) {
    fs.mkdirSync(constantsDir, { recursive: true });
}

fs.writeFileSync(versionConstantsPath, versionConstantsContent, 'utf8');
log(`✅ Actualizado: src/constants/version.js`, colors.green);

log(`\n🎉 Sincronización completada exitosamente!\n`, colors.green);
