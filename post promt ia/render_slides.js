const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

let executablePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!fs.existsSync(executablePath)) {
    executablePath = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser';
}

(async () => {
    try {
        const browser = await puppeteer.launch({
            executablePath: executablePath,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        const page = await browser.newPage();
        await page.setViewport({ width: 1500, height: 1500, deviceScaleFactor: 2 });
        await page.goto('file:///Users/usuario/Documents/pagina%20guillermo/post%20promt%20ia/carrusel-instagram-1080.html', { waitUntil: 'networkidle0' });
        
        await new Promise(r => setTimeout(r, 2000));
        
        for (let i = 0; i < 6; i++) {
        	// reload to ensure fresh layout
        	await page.goto('file:///Users/usuario/Documents/pagina%20guillermo/post%20promt%20ia/carrusel-instagram-1080.html', { waitUntil: 'networkidle0' });
            await page.evaluate((index) => {
                document.body.style.margin = '0';
                document.body.style.padding = '0';
                document.querySelectorAll('.slide-label, .nav-hint, button').forEach(el => el.style.display = 'none');
                
                const slides = document.querySelectorAll('.slide');
                slides.forEach((s, idx) => {
                    if (idx !== index) {
                        s.style.display = 'none';
                    } else {
                        s.style.display = 'flex';
                        s.style.position = 'absolute';
                        s.style.top = '0';
                        s.style.left = '0';
                        // Keep border-radius 0 so it's a perfect square for Instagram
                        s.style.borderRadius = '0';
                        s.style.margin = '0';
                    }
                });
            }, i);
            
            await new Promise(r => setTimeout(r, 500));
            const slides = await page.$$('.slide');
            const currentElement = slides[i]; // Because they are all in DOM, we just screenshot the i-th one
            
            if (currentElement) {
                const docPath = path.join('/Users/usuario/Documents/pagina guillermo/post promt ia', `slide_${i+1}_perfecto.png`);
                await currentElement.screenshot({ path: docPath });
                console.log(`Saved slide_${i+1}_perfecto.png`);
            }
        }
        await browser.close();
        console.log("DONE");
    } catch(e) {
        console.error("Puppeteer Error:", e);
    }
})();
