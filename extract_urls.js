const fs = require('fs');
const html = fs.readFileSync('c:/Users/mert/Documents/Codex/2026-06-27/an/APE1/apechain.com/index.html', 'utf-8');
const urls = Array.from(html.matchAll(/https?:\/\/cdn\.sanity\.io\/images\/[^"'\s\\]+/g)).map(m => m[0]);
fs.writeFileSync('sanity_urls.json', JSON.stringify([...new Set(urls)], null, 2));
