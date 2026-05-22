const puppeteer = require('puppeteer');

(async () => {
    const browser = await puppeteer.launch();
    const page = await browser.newPage();

    // Configurar viewport bien grande
    await page.setViewport({ width: 2500, height: 2500, deviceScaleFactor: 1 });
    await page.goto('file:///Users/usuario/Documents/pagina%20guillermo/website/instagram_posts.html', { waitUntil: 'networkidle0' });

    // Esperar fuentes
    await new Promise(r => setTimeout(r, 1000));

    for (let i = 1; i <= 7; i++) {
        await page.evaluate((index) => {
            // Ocultar todo el sitio y resetear márgenes
            document.body.style.padding = '0';
            document.body.style.margin = '0';
            const container = document.querySelector('.container');
            if (container) {
                container.style.display = 'block';
                container.style.gap = '0';
            }

            // Ocultar todos los posts
            for (let j = 1; j <= 7; j++) {
                const w = document.querySelector(`#preview-${j}`);
                if (w) w.style.display = 'none';
            }

            // Aislar solo el post actual al tamaño original (1080x1080)
            const currentWrapper = document.querySelector(`#preview-${index}`);
            if (currentWrapper) {
                currentWrapper.style.display = 'block';
                currentWrapper.style.width = '1080px';
                currentWrapper.style.height = '1080px';
                currentWrapper.style.position = 'absolute';
                currentWrapper.style.top = '0';
                currentWrapper.style.left = '0';

                const inner = document.querySelector(`#post-${index}`);
                if (inner) {
                    inner.style.transform = 'scale(1)';
                    inner.style.width = '1080px';
                    inner.style.height = '1080px';
                }
            }
        }, i);

        // Esperar un momento a que aplique estilos
        await new Promise(r => setTimeout(r, 200));

        // Tomar screenshot SOLO del post (ahora está en 1080 puro, sin superposición)
        const element = await page.$(`#post-${i}`);
        if (element) {
            await element.screenshot({ path: `../Post_${i}_Cuadrado.png`, omitBackground: true });
            console.log(`Saved Post_${i}_Cuadrado.png`);
        }
    }

    await browser.close();
})();
