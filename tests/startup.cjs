// Compare production bundles with the same Electron, extensions, window size and fresh profiles.
// Pass the path to a built 1.78.0 Theia IDE applications/electron directory.
const { _electron } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const executablePath = require('electron');
const chefo = path.resolve('applications/electron');
const baseline = path.resolve(process.argv[2]);
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function measure(dir) {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'chefo-startup-'));
    const config = path.join(profile, 'config');
    fs.mkdirSync(config);
    fs.writeFileSync(path.join(config, 'settings.json'), '{"updates.checkForUpdates":false}');
    const start = performance.now();
    const app = await _electron.launch({ executablePath,
        args: [dir, '--electronUserData', profile, '--plugins=local-dir:' + path.resolve('plugins')],
        env: { ...process.env, APPDATA: profile, THEIA_CONFIG_DIR: config } });
    try {
        while (!app.windows().some(w => w.url().includes('index.html'))) {
            if (performance.now() - start > 20000) { throw new Error('No editor window'); }
            await delay(40);
        }
        const page = app.windows().find(w => w.url().includes('index.html'));
        await page.locator('[id="getting.started.widget"]:visible').first().waitFor({ timeout: 15000 });
        const elapsed = Math.round(performance.now() - start);
        console.log(dir === chefo ? 'Chefo' : 'Theia IDE', elapsed, 'ms');
        return elapsed;
    } finally {
        await app.close();
    }
}
(async () => {
    const samples = new Map([[baseline, []], [chefo, []]]);
    for (let i = 0; i < 5; i++) {
        for (const dir of i % 2 ? [chefo, baseline] : [baseline, chefo]) {
            samples.get(dir).push(await measure(dir));
        }
    }
    for (const [dir, values] of samples) {
        console.log(dir === chefo ? 'Chefo' : 'Theia IDE', 'median', values.sort((a, b) => a - b)[2], 'ms');
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
