// SPDX-License-Identifier: MIT
// Render each Discord key at the size used by the settings preview for side-by-side review.
import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
const dir = process.argv[2] || 'artifacts';
fs.mkdirSync(dir, { recursive: true });
const badges = JSON.parse(fs.readFileSync('discord-assets/manifest.json')).filter(x => x.languageId);
const png = file => 'data:image/png;base64,' + fs.readFileSync('discord-assets/' + file).toString('base64');
const tile = (item, i) => {
    const name = item.key.slice(5);
    const rows = name.length > 16 ? name.split(/_(?=[^_]+$)/) : [name];
    return `<g transform="translate(${22 + i % 10 * 124} ${94 + Math.floor(i/10) * 111})">
        <image x="25" y="0" width="64" height="64" clip-path="url(#round)" xlink:href="${png(item.filename)}"/>
        <use xlink:href="#ember" x="67" y="42"/>
        ${rows.map((r,j)=>'<text font-size="11" text-anchor="middle" x="57" y="'+(86+j*12)+'">'+r+'</text>').join('')}
    </g>`;
};
const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1280" height="1100" font-family="Segoe UI" fill="#f1edec">
<defs><image id="ember" width="27" height="27" xlink:href="${png('chefo_app.png')}"/>
<clipPath id="round"><rect x="25" width="64" height="64" rx="10"/></clipPath></defs>
<rect width="1280" height="1100" fill="#323339"/>
<text x="42" y="48" font-size="24" font-weight="700">Chefo · Discord artwork</text>
<text x="1240" text-anchor="end" y="48" font-size="14">Local preview   /   84 language and fallback keys   /   64 px</text>
<line x1="42" x2="1238" y1="68" y2="68" stroke="#53545a"/>
${badges.map(tile).join('')}
</svg>`;
fs.writeFileSync(path.join(dir,'Discord icon review.png'), new Resvg(svg).render().asPng());
