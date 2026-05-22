const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

// Encontrar el ejecutable de Chrome en Mac
let executablePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!fs.existsSync(executablePath)) {
    executablePath = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser';
}

(async () => {
    try {
        const browser = await puppeteer.launch({
            executablePath: executablePath,
            userDataDir: './tmp_profile',
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        const page = await browser.newPage();
        await page.setViewport({ width: 1080, height: 1080, deviceScaleFactor: 2 });
        await page.goto('file:///Users/usuario/Documents/pagina%20guillermo/website/instagram_posts.html', { waitUntil: 'networkidle0' });
        
        await new Promise(r => setTimeout(r, 2000));
        
        for (let i = 1; i <= 7; i++) {
            await page.evaluate((index) => {
                const wrappers = document.querySelectorAll('.post-wrapper');
                wrappers.forEach(w => w.style.display = 'none');
                
                const currentWrapper = document.getElementById(`preview-${index}`);
                if (currentWrapper) {
                    currentWrapper.parentElement.style.display = 'block';
                    
                    const inner = document.getElementById(`post-${index}`);
                    inner.style.transform = 'scale(1)';
                    inner.style.width = '1080px';
                    inner.style.height = '1080px';
                    
                    // Asegurarnos de que no hay padding ni márgenes que muevan el contenido
                    document.body.style.margin = '0';
                    document.body.style.padding = '0';
                    document.body.style.display = 'block';
                    
                    currentWrapper.style.margin = '0';
                    currentWrapper.style.padding = '0';
                    currentWrapper.style.width = '1080px';
                    currentWrapper.style.height = '1080px';
                    currentWrapper.style.boxShadow = 'none';
                    currentWrapper.style.position = 'absolute';
                    currentWrapper.style.top = '0';
                    currentWrapper.style.left = '0';
                }
            }, i);
            
            await new Promise(r => setTimeout(r, 500));
            const el = await page.$(`#post-${i}`);
            if (el) {
                const outPath = path.join(__dirname, `Slide_${i}_perfecto.png`);
                await el.screenshot({ path: outPath, omitBackground: true });
                console.log(`Saved Slide_${i}_perfecto.png`);
            }
        }
        await browser.close();
        console.log("DONE");
    } catch(e) {
        console.error("Puppeteer Error:", e);
    }
})();
