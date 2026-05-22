import re

with open('carrusel-instagram.html', 'r', encoding='utf-8') as f:
    text = f.read()

# Multiply all px values by 2.7 to reach 1080px from 400px
def scale_px(match):
    val = float(match.group(1))
    new_val = round(val * 2.7)
    return f"{new_val}px"

new_text = re.sub(r'(\d+(?:\.\d+)?)px', scale_px, text)

# Inject background images
new_text = new_text.replace('.s1 {\n    background: #0a0a0a;', ".s1 {\n    background: url('bg_slide_1.png') center/cover no-repeat, #0a0a0a;")
# For s2 which is white, maybe overlay white? Wait, the generated image 2 is white and grey abstract
new_text = new_text.replace('.s2 {\n    background: #fff;', ".s2 {\n    background: url('bg_slide_2.png') center/cover no-repeat, #fff;")
new_text = new_text.replace('.s3 {\n    background: #0a0a0a;', ".s3 {\n    background: url('bg_slide_3.png') center/cover no-repeat, #0a0a0a;\n    background-blend-mode: overlay;")
new_text = new_text.replace('.s4 {\n    background: #e8222a;', ".s4 {\n    background: url('bg_slide_4.png') center/cover no-repeat, #e8222a;")
new_text = new_text.replace('.s5 {\n    background: #fff;', ".s5 {\n    background: url('bg_slide_5.png') center/cover no-repeat, #fff;")
new_text = new_text.replace('.s6 {\n    background: #0a0a0a;', ".s6 {\n    background: url('bg_slide_6.png') center/cover no-repeat, #0a0a0a;\n    background-blend-mode: overlay;")

# Inject html-to-image download button
head_script = '''
<script src="https://cdnjs.cloudflare.com/ajax/libs/html-to-image/1.11.11/html-to-image.min.js"></script>
<style>
  #download-btn {
    position: fixed; top: 20px; right: 20px; background: #e8222a; color: #fff; border: none; padding: 20px 30px; font-size: 24px; font-weight: bold; border-radius: 8px; cursor: pointer; z-index: 1000; box-shadow: 0 4px 15px rgba(232,34,42,0.4);
  }
  #download-btn:hover { background: #ff333b; }
</style>
'''
new_text = new_text.replace('</head>', f'{head_script}</head>')

body_script = '''
<button id="download-btn">⬇ Descargar Imágenes (1080x1080)</button>
<script>
document.getElementById('download-btn').addEventListener('click', async () => {
    const btn = document.getElementById('download-btn');
    btn.innerText = "Generando...";
    const slides = document.querySelectorAll('.slide');
    for (let i = 0; i < slides.length; i++) {
        // html-to-image handles fonts and backgrounds much better than html2canvas
        const dataUrl = await htmlToImage.toPng(slides[i], { quality: 1.0, pixelRatio: 1 });
        const link = document.createElement('a');
        link.download = `slide_inst_${i+1}.png`;
        link.href = dataUrl;
        link.click();
        // small wait
        await new Promise(r => setTimeout(r, 500));
    }
    btn.innerText = "✅ Descargas Listas";
    setTimeout(() => btn.innerText = "⬇ Descargar Imágenes (1080x1080)", 3000);
});
</script>
'''
new_text = new_text.replace('</body>', f'{body_script}\n</body>')

# In order to make the slider backgrounds visible and properly overlayed with text, some color fixes might be needed.
# Since S2 and S5 use #fff (white backgrounds text), and S5 has .vs-no and .vs-yes.
# The generated bg_slide_2 is white/grey so dark text works. bg_slide_5 is light theme, dark text works.

with open('carrusel-instagram-1080.html', 'w', encoding='utf-8') as f:
    f.write(new_text)

