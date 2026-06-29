const fs = require('fs');
const path = require('path');
const https = require('https');

const urls = JSON.parse(fs.readFileSync('sanity_urls.json', 'utf-8'));
const baseDir = 'c:/Users/mert/Documents/Codex/2026-06-27/an/APE1/apechain.com/sanity-cdn/images/qo4qejkc/production';

if (!fs.existsSync(baseDir)) {
  fs.mkdirSync(baseDir, { recursive: true });
}

async function download() {
  for (const url of urls) {
    const filename = url.split('/').pop();
    const filepath = path.join(baseDir, filename);
    if (!fs.existsSync(filepath)) {
      console.log('Downloading ' + filename);
      await new Promise((resolve, reject) => {
        https.get(url, (res) => {
          const stream = fs.createWriteStream(filepath);
          res.pipe(stream);
          stream.on('finish', () => {
            stream.close();
            resolve();
          });
        }).on('error', (err) => {
          fs.unlinkSync(filepath);
          reject(err);
        });
      });
    }
  }
  console.log('Done downloading images.');
}

download();
