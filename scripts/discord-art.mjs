// SPDX-License-Identifier: MIT
import fs from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import { art, languages, languageAsset } from '../theia-extensions/discord/lib/common/activity.js';

const target = 'discord-assets/';
const browser = 'theia-extensions/discord/src/browser/';
fs.mkdirSync(target, { recursive: true });
fs.mkdirSync(browser, { recursive: true });
const icons = 'theia-extensions/product/src/browser/icons/';
const logo = fs.readFileSync(icons + 'ember.svg', 'utf8');
const studio = fs.readFileSync(icons + 'studio.svg', 'utf8');
const manifest = [];
const badges = [];
const svg = (body, w = 512, h = 512) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`;
const place = (body, x, y, scale) => `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
const render = (body, width) => new Resvg(body, { font: { loadSystemFonts: body.includes('<text') }, fitTo: { mode: 'width', value: width } }).render().asPng();
function png(key, usage, source, languageId, credit) {
    if (!/^[a-z0-9_]{2,32}$/.test(key) || manifest.some(row => row.key === key)) { throw Error(key); }
    const filename = key + '.png';
    fs.writeFileSync(target + filename, render(source, 1024));
    manifest.push({ filename, key, usage, width: 1024, height: key === art.cover ? 576 : 1024, languageId, credit });
}
png(art.app, 'Transparent Ember mascot overlay and Discord application icon', logo);
png(art.mascot, 'Alternate Chefo artwork for application branding, reserved', svg(`
    <circle cx="256" cy="256" r="256" fill="#211e26"/>
    <circle cx="256" cy="256" r="235" stroke="#ffab76" stroke-width="5" stroke-dasharray="4 16" fill="none"/>
    ${place(logo, 61, 54, 3.05)}`));
png(art.cover, 'Invite cover artwork for the application. Chefo does not send invites.', svg(`
    <defs><radialGradient id="glow" cx=".72" cy=".5" r=".68"><stop stop-color="#49302b"/><stop offset="1" stop-color="#18191e"/></radialGradient></defs>
    <rect width="1024" height="576" fill="url(#glow)"/>
    <g stroke="#ffa976" stroke-width="2" opacity=".16" fill="none">
        <circle cx="762" cy="288" r="320"/><circle cx="762" cy="288" r="300"/>
        <circle cx="762" cy="288" r="238" stroke-dasharray="3 10"/>
    </g>
    ${place(studio, 368, 102, 1.82)}
    <g font-family="Segoe UI" font-weight="700">
        <text x="79" y="220" font-size="19" letter-spacing="5" fill="#ffb07f">DESKTOP IDE</text>
        <text x="72" y="322" fill="#fff4df" font-size="107" letter-spacing="-4">Chefo</text>
        <text x="81" y="382" fill="#ffc088" font-size="28" font-weight="400">A kitchen for code.</text>
    </g>`, 1024, 576));
function badge(key, usage, fill, content, id) {
    const body = `<circle cx="256" cy="256" r="256" fill="#27212a"/>
        <circle cx="256" cy="256" r="236" fill="${fill}"/>
        <path d="M100 112 Q254 -25 412 112" stroke="white" stroke-width="13" opacity=".46" fill="none" stroke-linecap="round"/>
        ${content}
        <g stroke="#27212a" stroke-width="16" stroke-linejoin="round" stroke-linecap="round" fill="none">
            <path d="M213 398l14 12-14 12m38-1h44"/>
        </g>`;
    png(key, usage, svg(body), id);
    badges.push({ key, body });
}
const pictogram = paths => `<g stroke="#231e24" stroke-width="24" stroke-linejoin="round" stroke-linecap="round" fill="none">${paths}</g>`;
badge(art.file, 'Large file image and privacy-safe fallback when no details are shared', '#ffcf8a',
    pictogram('<path d="M166 134h123l57 59v165H166ZM283 134v66h63M207 252h95m-95 50h70"/>'));
badge(art.workspace, 'Project shared without file, language or activity state', '#ffb181',
    pictogram('<path d="M125 343V156h103l37 37h116v41M125 343l37-109h239l-35 109Z"/>'));
badge(art.Editing, 'Editing when a language badge is absent', '#ffb17e',
    pictogram('<path d="M148 353l15-70 153-153 54 54-153 153ZM282 164l54 54M268 352h100"/>'));
badge(art.Debugging, 'Debugging when a language badge is absent', '#b4e2ca',
    pictogram('<rect x="188" y="168" width="136" height="184" rx="68"/><path d="M212 178l-33-42m121 42 33-42M188 240h136m-68 0v108M185 218l-49-31m49 80h-57m57 42-48 32m190-123 49-31m-49 80h57m-57 42 48 32"/>'));
badge(art.Idle, 'Idle when a language badge is absent', '#c9b6ff',
    pictogram('<path d="M143 214h190v47q0 80-81 80h-28q-81 0-81-80ZM334 226h25a34 34 0 010 68h-29M206 167q-20-16 0-40m63 40q-20-16 0-40"/>'));
// Preserve original vector artboards at native export size. Fit the other themes by
// visible bounds, not SVG viewBox, to keep their padding consistent at profile size.
const sources = JSON.parse(fs.readFileSync('brand/languages/sources.json', 'utf8'));
function tile(file, credit) {
    const image = (png, size, x, y, h = size) => `<image x="${x}" y="${y}" width="${size}" height="${h}"
        xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="data:image/png;base64,${png.toString('base64')}"/>`;
    const bytes = fs.readFileSync('brand/languages/' + file);
    if (credit.board) { return image(bytes, 512, 0, 0); }
    let original = bytes.toString('utf8');
    if (credit.color) { original = original.replaceAll('currentColor', credit.color); }
    const logo = new Resvg(original, { fitTo: { mode: 'width', value: 1024 },
        font: { loadSystemFonts: false } }).render();
    const { width, height, pixels } = logo;
    let left = width, top = height, right = 0, bottom = 0, r = 0, g = 0, b = 0, count = 0;
    for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] < 128) { continue; }
        const x = i / 4 % width, y = Math.floor(i / 4 / width);
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
        r += pixels[i]; g += pixels[i + 1]; b += pixels[i + 2]; count++;
    }
    if (!count) { throw Error('Empty icon ' + file); }
    const long = Math.max(right - left + 1, bottom - top + 1);
    const scale = (count / (long * long) < 0.29 ? 308 : 282) / long;
    // The dark navy VB wordmark needs a light field to remain readable.
    const tint = credit.mark === 'file_type_vb' ? '179,208,230' : [r, g, b].map(v => 26 + Math.round(v / count * 0.045)).join(',');
    return `<rect width="512" height="512" fill="rgb(${tint})"/>` +
        image(logo.asPng(), width * scale, 256 - (left + right + 1) * scale / 2,
            256 - (top + bottom + 1) * scale / 2, height * scale);
}
for (const [id, name] of Object.entries(languages)) {
    const { file, ...credit } = sources[id];
    const key = languageAsset(id);
    const body = tile(file, credit);
    png(key, id === 'code' ? 'Large fallback image for unrecognized language IDs' : name + ' large image', svg(body), id, credit);
    badges.push({ key, body });
}
fs.writeFileSync(target + 'manifest.json', JSON.stringify(manifest, null, 2) + '\n');
// A local sprite keeps the preview offline and out of the executable's initial JS bundle.
const rows = Math.ceil(badges.length / 10);
const sheet = badges.map(({ body }, i) => place(body, i % 10 * 512, Math.floor(i / 10) * 512, 1)).join('');
fs.writeFileSync(browser + 'badges.png', render(svg(sheet, 5120, rows * 512), 640));
fs.writeFileSync(browser + 'badges.css', '/* Generated by scripts/discord-art.mjs */\n' +
    '.chef-rpc-badge { background-image: url(./badges.png); background-size: 1000% auto; }\n' +
    badges.map(({ key }, i) => `.chef-rpc-badge[data-key="${key}"] { background-position: ${(i % 10) * 100 / 9}% ${Math.floor(i / 10) * 100 / (rows - 1)}%; }`).join('\n') + '\n');
console.log(manifest.length, 'Discord assets exported');
