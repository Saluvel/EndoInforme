const { chromium } = require('playwright'); const fs=require('fs');
(async()=>{const b=await chromium.launch();const svg=fs.readFileSync('dist/icon.svg','utf8');
for(const n of [192,512]){const p=await b.newPage({viewport:{width:n,height:n}});await p.setContent(`<html><body style="margin:0">${svg.replace('<svg ',`<svg width="${n}" height="${n}" `)}</body></html>`);await p.screenshot({path:`dist/icon-${n}.png`,omitBackground:true});}
await b.close();})();
