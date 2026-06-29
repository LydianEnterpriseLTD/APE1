const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();

  page.on('response', async response => {
      const url = response.url();
      if (url.includes('.png') || url.includes('.jpg') || url.includes('.webp') || url.includes('.glb') || url.includes('.bin')) {
          console.log('ASSET:', url);
      }
  });

  await page.goto('https://apechain.com/', { waitUntil: 'networkidle2' });
  
  await new Promise(r => setTimeout(r, 5000));
  
  await browser.close();
})();
