// 產生 assets/icons/mech-32.png、mech-180.png（從 mech.svg 用 Chromium 畫出來）。用法：node tools/mech/icon.js（要能 require('playwright')）
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const dir = path.join(__dirname, '../../assets/icons'), svg = fs.readFileSync(path.join(dir, 'mech.svg'), 'utf8');
(async () => {
    const b = await chromium.launch();
    for (const size of [32, 180]) {
        const pg = await b.newPage({ viewport: { width: size, height: size } });
        await pg.setContent(`<body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body>`);
        await pg.screenshot({ path: path.join(dir, `mech-${size}.png`), omitBackground: true });
    }
    await b.close();
})();
