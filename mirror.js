const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const BASE_URL = 'https://apechain.com';
const SITE_DIR = path.join(__dirname, 'site');

// Ensure directory exists
function ensureDir(dir) {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
}

// Download a single file
function downloadFile(url, dest) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(dest);
        const protocol = url.startsWith('https') ? https : http;
        const request = protocol.get(url, (response) => {
            if (response.statusCode === 200) {
                response.pipe(file);
                file.on('finish', () => {
                    file.close();
                    resolve();
                });
            } else if (response.statusCode === 301 || response.statusCode === 302) {
                // follow redirect
                downloadFile(response.headers.location, dest).then(resolve).catch(reject);
            } else {
                file.close();
                fs.unlink(dest, () => reject(new Error(`Failed to get ${url} (${response.statusCode})`)));
            }
        }).on('error', (err) => {
            fs.unlink(dest, () => reject(err));
        });
    });
}

// Extract URLs from text
function extractUrls(text) {
    const urls = new Set();
    
    // Find all src="..." and href="..."
    const regex = /(?:src|href)=["'](\/[^"']+)["']/g;
    let match;
    while ((match = regex.exec(text)) !== null) {
        urls.add(match[1]);
    }

    // Find all url(...) in CSS
    const cssRegex = /url\(['"]?(\/[^'"\)]+)['"]?\)/g;
    while ((match = cssRegex.exec(text)) !== null) {
        urls.add(match[1]);
    }
    
    return Array.from(urls);
}

// Find buildId from next.js scripts to download dynamic chunks
function findNextBuildId(html) {
    const match = html.match(/"buildId":"([^"]+)"/);
    return match ? match[1] : null;
}

async function main() {
    console.log("Starting mirror...");
    ensureDir(SITE_DIR);

    // 1. Download index.html
    console.log("Downloading index.html");
    const indexDest = path.join(SITE_DIR, 'index.html');
    await downloadFile(BASE_URL + '/', indexDest);
    
    const html = fs.readFileSync(indexDest, 'utf8');
    const urlsToDownload = extractUrls(html);
    
    console.log(`Found ${urlsToDownload.length} assets in index.html`);
    
    let downloadedFiles = new Set();
    
    async function processUrl(urlPath) {
        if (downloadedFiles.has(urlPath)) return;
        downloadedFiles.add(urlPath);
        
        // Remove query strings
        const cleanPath = urlPath.split('?')[0];
        if (!cleanPath.startsWith('/')) return;
        
        const fullDest = path.join(SITE_DIR, cleanPath);
        ensureDir(path.dirname(fullDest));
        
        console.log(`Downloading: ${cleanPath}`);
        try {
            await downloadFile(BASE_URL + urlPath, fullDest);
            
            // If it's a CSS file, parse it for more assets (fonts, images)
            if (cleanPath.endsWith('.css')) {
                const css = fs.readFileSync(fullDest, 'utf8');
                const cssUrls = extractUrls(css);
                for (const cssUrl of cssUrls) {
                    await processUrl(cssUrl);
                }
            }
            
            // If it's a JS file, parse it for more chunks (crude, but helps)
            if (cleanPath.endsWith('.js')) {
                const js = fs.readFileSync(fullDest, 'utf8');
                // Next.js chunks often load like /_next/static/chunks/ + id + .js
                // It's hard to statically analyze perfectly, but let's grab what we can if explicitly defined
                const jsUrls = extractUrls(js);
                for (const jsUrl of jsUrls) {
                    await processUrl(jsUrl);
                }
            }
            
        } catch (e) {
            console.error(`Error downloading ${urlPath}:`, e.message);
        }
    }
    
    // Process all initial URLs
    // Using a concurrency limit would be better, but doing it sequentially or batched is fine for a single site
    for (const url of urlsToDownload) {
        await processUrl(url);
    }
    
    console.log("Adding _next/data fallback");
    const buildId = findNextBuildId(html);
    if (buildId) {
        console.log("Found buildId:", buildId);
        // Sometimes Next.js fetches /_next/data/<buildId>/index.json on client-side routing
        const dataUrl = `/_next/data/${buildId}/index.json`;
        await processUrl(dataUrl);
    }
    
    console.log("Mirror complete!");
}

main().catch(console.error);
