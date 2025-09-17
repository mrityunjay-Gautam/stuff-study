const Jimp = require('jimp');
const path = require('path');
const fs = require('fs').promises;

async function ensureUploadsDir(){
  const dir = path.join(__dirname, '..', 'uploads');
  try { await fs.access(dir); } catch (e) { await fs.mkdir(dir, { recursive: true }); }
}

async function imagePreprocess(fullPath) {
  // Load image, resize if huge, add faint watermark at bottom-right
  try {
    const img = await Jimp.read(fullPath);
    if (img.bitmap.width > 2400) img.resize(2400, Jimp.AUTO);
    const font = await Jimp.loadFont(Jimp.FONT_SANS_16_BLACK);
    const text = 'StuffStudy';
    const x = img.bitmap.width - 10 - Jimp.measureText(font, text);
    const y = img.bitmap.height - 24;
    img.print(font, x, y, text);
    await img.quality(80).writeAsync(fullPath);
  } catch (err) {
    console.warn('imagePreprocess failed:', err.message);
  }
}

module.exports = { ensureUploadsDir, imagePreprocess };
