// Rebuild all Windows assets from two vector masters.
const fs = require('node:fs');
const { Resvg } = require('@resvg/resvg-js');
const resources = 'applications/electron/resources/';
const icons = 'theia-extensions/product/src/browser/icons/';
const logo = fs.readFileSync(icons + 'ember.svg', 'utf8');
const studio = fs.readFileSync('brand/studio.svg', 'utf8').replace('HEAD_MARK', logo);
fs.writeFileSync(icons + 'studio.svg', studio);
const frame = (w, h, art) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <rect width="100%" height="100%" fill="#18191e"/>
  ${art}
</svg>`;
const label = (x, y, size) => `<text x="${x}" y="${y}" text-anchor="middle" fill="#fff4de" font-family="Segoe UI" font-weight="700" font-size="${size}" letter-spacing="-1">Chefo</text>`;
const place = (x, y, scale, art) => `<g transform="translate(${x} ${y}) scale(${scale})">${art}</g>`;
// Preserve the vector master and the desk line. Only the welcome view uses the ornaments.
const splash = studio.replace(/<pattern .*?<\/pattern>/, '')
    .replace(/<circle .*?fill="url\(#dots\)"\/>/, '')
    .replace(/M71 184[^"]+/, '')
    .replace(/<path (?:fill="#ff965f"|stroke="#ffac76")[^>]+\/>/g, '')
    .replace(/<path fill="#ffb66a"[^>]+\/>/, '').replace(/^[ \t]+$/gm, '');
fs.writeFileSync(resources + 'splash.svg', splash);
fs.writeFileSync(resources + 'preload.html', `<style>
body .theia-preload { position:absolute; inset:0; display:grid; place-items:center; background:transparent }
body .theia-preload::after { content:none }
@media (prefers-reduced-motion:no-preference) {
  .theia-preload svg { animation:pulse 1.5s cubic-bezier(.4,0,.6,1) alternate infinite }
}
@keyframes pulse { to { opacity:.6 } }
</style><div role="status" aria-label="Starting Chefo">${splash}</div>`);

// Windows ICO with PNG frames at the common desktop scaling factors.
const sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];
const directory = Buffer.alloc(6 + sizes.length * 16);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(sizes.length, 4);
let offset = directory.length;
const frames = sizes.map((size, i) => {
    const png = new Resvg(logo, { fitTo: { mode: 'width', value: size } }).render().asPng();
    const p = 6 + i * 16;
    directory[p] = directory[p + 1] = size % 256;
    directory.writeUInt16LE(1, p + 4);
    directory.writeUInt16LE(32, p + 6);
    directory.writeUInt32LE(png.length, p + 8);
    directory.writeUInt32LE(offset, p + 12);
    offset += png.length;
    return png;
});
fs.writeFileSync(resources + 'Chefo.ico', Buffer.concat([directory, ...frames]));

// NSIS requests an uncompressed, bottom-up 24-bit bitmap.
const sidebar = frame(164, 314, place(24, 75, .9, logo) + label(82, 226, 31));
const pixels = new Resvg(sidebar).render().pixels;
const bmp = Buffer.alloc(54 + 164 * 314 * 3);
bmp.write('BM');
for (const [pos, value] of [[2, bmp.length], [10, 54], [14, 40], [18, 164], [22, 314], [34, bmp.length - 54]]) {
    bmp.writeUInt32LE(value, pos);
}
bmp.writeUInt16LE(1, 26);
bmp.writeUInt16LE(24, 28);
for (let y = 0; y < 314; y++) {
    for (let x = 0; x < 164; x++) {
        const i = (y * 164 + x) * 4;
        const j = 54 + ((313 - y) * 164 + x) * 3;
        bmp.set([pixels[i + 2], pixels[i + 1], pixels[i]], j);
    }
}
fs.writeFileSync(resources + 'sidebar.bmp', bmp);
