const assert = require('assert');
const path = require('path');
const sharp = require(require.resolve('sharp', { paths: [path.join(__dirname, '../../server'), __dirname] }));
const { optimizeImageForStorage } = require('../../server/src/services/image.service');

async function run() {
  // 1. Create a realistic oversized camera-like 2400x1800 JPEG buffer with EXIF metadata
  const rawCameraBuffer = await sharp({
    create: {
      width: 2400,
      height: 1800,
      channels: 3,
      background: { r: 72, g: 130, b: 196 }
    }
  })
    .withMetadata({ exif: { IFD0: { Make: 'TestCam', Software: 'GPS-EXIF-Tag' } } })
    .jpeg({ quality: 95 })
    .toBuffer();

  const result = await optimizeImageForStorage(rawCameraBuffer, 'image/jpeg');
  assert.strictEqual(result.mimetype, 'image/webp', 'Optimized image must convert to crisp WebP');
  assert(result.optimizedBytes < result.originalBytes, 'Optimized WebP must reduce storage bytes');
  assert(result.savedPercent > 0, 'Must report positive storage savings');

  const meta = await sharp(result.buffer).metadata();
  assert(meta.width <= 1600 && meta.height <= 1600, 'Large photos must cap cleanly at max 1600px');
  assert(!meta.exif, 'EXIF camera/GPS metadata must be stripped for citizen privacy');

  // 2. Graceful fallback on tiny non-image buffer
  const mockBuf = Buffer.from('not-an-image');
  const fallbackRes = await optimizeImageForStorage(mockBuf, 'image/png');
  assert.strictEqual(fallbackRes.buffer, mockBuf);
  assert.strictEqual(fallbackRes.savedPercent, 0);

  console.log(`  ✔ Sharp WebP Image Compression & EXIF Stripping passed (saved ${result.savedPercent}%)`);
}

module.exports = { run };
