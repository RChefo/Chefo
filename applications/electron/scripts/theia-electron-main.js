const path = require('path');
const fs = require('fs');
const os = require('os');
const { copyBundledPlugins } = require('./appimage-helpers');
const { handleVersionAndHelp } = require('./cli-usage');

// Handle --version and --help early, before loading the full electron stack.
const packageJsonPath = path.resolve(__dirname, '../', 'package.json');
handleVersionAndHelp(packageJsonPath);

// Update to override the supported VS Code API version.
// process.env.VSCODE_API_VERSION = '1.50.0'

// Detect if running as AppImage
const isAppImage = !!process.env.APPIMAGE;

// When packaged with asar, __dirname is inside app.asar (e.g., .../app.asar/scripts)
// but plugins are in extraResources at .../app/plugins (outside the asar)
const isInsideAsar = __dirname.includes('.asar');
const bundledPluginsDir = isInsideAsar
    ? path.join(process.resourcesPath, 'app', 'plugins')
    : path.resolve(__dirname, '../../../plugins');

if (isAppImage) {
    // When running as AppImage, use a user-writable directory for the built-in plugins
    // The AppImage mount point (/tmp/.mount_*) is read-only
    const configDir = process.env.THEIA_CONFIG_DIR || path.join(os.homedir(), '.chefo');
    const userPluginsDir = path.join(configDir, 'builtInPlugins');
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    const currentVersion = packageJson.version;

    // Copy bundled plugins to user directory if needed (first run or version update)
    const useUserDir = copyBundledPlugins(bundledPluginsDir, userPluginsDir, currentVersion);
    // If copying fails, fall back to the read-only bundled directory (will be improved in follow up of GH-630)
    process.env.THEIA_DEFAULT_PLUGINS = `local-dir:${useUserDir ? userPluginsDir : bundledPluginsDir}`;

} else {
    // Use a set of builtin plugins in our application.
    process.env.THEIA_DEFAULT_PLUGINS = `local-dir:${bundledPluginsDir}`;
}

// The plugin deployer initializes the original theme's writable profile directory.
const material = require('./material-theme');
process.env.CHEFO_MATERIAL_SOURCE = isInsideAsar ? path.join(process.resourcesPath, 'app', 'icon-themes')
    : path.resolve(__dirname, '../../../vendor', 'material-' + material.version);
process.env.CHEFO_PROFILE_DIR = process.env.THEIA_CONFIG_DIR || path.join(os.homedir(), '.chefo');
process.env.CHEFO_MATERIAL_PROFILE = path.join(process.env.CHEFO_PROFILE_DIR,
    'builtin-themes', 'material-' + material.version);

// Keep user toolchains first. Code services are shipped outside the read-only asar.
if (['win32','darwin'].includes(process.platform)) {
    const tools = isInsideAsar ? path.join(process.resourcesPath, 'app', 'language-tools')
        : path.resolve(__dirname, '../../../vendor/language-tools');
    const native = isInsideAsar ? path.join(process.resourcesPath, 'native')
        : path.resolve(__dirname, '../../../vendor/native');
    if (process.platform === 'darwin' && isInsideAsar) {
        process.env.PATH = [path.join(process.resourcesPath, 'git','bin'), process.env.PATH, '/opt/homebrew/bin', '/usr/local/bin'].join(':');
    }
    if (fs.existsSync(tools)) {
        process.env.CHEFO_NATIVE_DIR = native;
        const productivity = path.join(path.dirname(tools), 'productivity');
        process.env.THEIA_DEFAULT_PLUGINS += ',local-dir:' + tools;
        if (fs.existsSync(productivity)) { process.env.THEIA_DEFAULT_PLUGINS += ',local-dir:' + productivity; }
        process.env.PATH += path.delimiter + ['bin', 'go/bin', 'clangd_23.1.0/bin', 'rustfmt/bin']
            .map(dir => path.join(native, dir)).join(path.delimiter);
    }
}

// Prefer a configured Git installation, with a self-contained fallback on clean PCs.
if (process.platform === 'win32' && isInsideAsar) {
    process.env.PATH += path.delimiter + path.join(process.resourcesPath, 'git', 'cmd');
}

// Handover to the auto-generated electron application handler.
// It is bundled as an ES module, see lib/backend/package.json.
import('../lib/backend/electron-main.js').catch(error => {
    console.error('Failed to load the Electron main process.', error);
    process.exit(1);
});
