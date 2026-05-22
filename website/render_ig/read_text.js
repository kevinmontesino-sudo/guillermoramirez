const Tesseract = require('tesseract.js');
const fs = require('fs');
const path = require('path');

const dirPath = '/Users/usuario/Documents/pagina guillermo/post';

fs.readdir(dirPath, async (err, files) => {
    if (err) return console.error(err);
    const images = files.filter(f => f.endsWith('.jpeg') || f.endsWith('.png') || f.endsWith('.jpg'));

    for (let img of images) {
        console.log(`\n--- File: ${img} ---`);
        try {
            const { data: { text } } = await Tesseract.recognize(
                path.join(dirPath, img),
                'spa', // spanish language
                { logger: m => { } }
            );
            console.log(text.trim());
        } catch (e) {
            console.error(`Error processing ${img}`, e);
        }
    }
});
