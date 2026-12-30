const sharp = require('sharp');
const cloudinary = require('../config/cloudinary');
const config = require('../config/env');
const ApiError = require('../utils/ApiError');

/**
 * Optimizes an uploaded photo buffer using Sharp before cloud storage:
 * - Auto-orients from EXIF orientation before stripping EXIF metadata (Gap 9 privacy)
 * - Caps dimensions at 1600x1600 without upscaling small images
 * - Encodes to perceptually crisp WebP (q=82) to cut Cloudinary storage by ~70-90%
 * Falls back to raw buffer if input isn't a decodable raster image (e.g. mock test bytes).
 */
const optimizeImageForStorage = async (buffer, mimetype = 'image/jpeg') => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return {
      buffer,
      mimetype,
      originalBytes: 0,
      optimizedBytes: 0,
      savedPercent: 0
    };
  }

  const originalBytes = buffer.length;
  try {
    const webpBuffer = await sharp(buffer)
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: 'inside',
        withoutEnlargement: true
      })
      .webp({ quality: 82, effort: 4 })
      .toBuffer();

    const useWebp = webpBuffer.length > 0 && webpBuffer.length < originalBytes;
    const finalBuffer = useWebp ? webpBuffer : buffer;
    const optimizedBytes = finalBuffer.length;
    const savedPercent = originalBytes > 0
      ? Math.max(0, Math.round(((originalBytes - optimizedBytes) / originalBytes) * 100))
      : 0;

    return {
      buffer: finalBuffer,
      mimetype: useWebp ? 'image/webp' : mimetype,
      originalBytes,
      optimizedBytes,
      savedPercent
    };
  } catch {
    return {
      buffer,
      mimetype,
      originalBytes,
      optimizedBytes: originalBytes,
      savedPercent: 0
    };
  }
};

/**
 * Optimizes & uploads an image buffer to Cloudinary or falls back to a data URI if offline/testing.
 * @param {Buffer} buffer - File buffer from Multer
 * @param {Object} options - Upload parameters
 * @returns {Promise<{ url: string, publicId: string, originalBytes: number, optimizedBytes: number, savedPercent: number }>}
 */
const uploadImage = async (buffer, options = {}) => {
  if (!buffer) {
    throw new ApiError(400, 'Image file buffer is missing');
  }

  const optimized = await optimizeImageForStorage(buffer, options.mimetype || 'image/jpeg');

  // If Cloudinary credentials configured, stream optimized WebP to Cloudinary
  if (config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret) {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: options.folder || 'janshayak/reports',
          resource_type: 'image',
          format: optimized.mimetype === 'image/webp' ? 'webp' : undefined,
          transformation: [
            { width: 1600, height: 1600, crop: 'limit', quality: 'auto:good' }
          ]
        },
        (error, result) => {
          if (error) {
            return reject(new ApiError(500, `Cloudinary upload failed: ${error.message}`));
          }
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            originalBytes: optimized.originalBytes,
            optimizedBytes: result.bytes || optimized.optimizedBytes,
            savedPercent: optimized.savedPercent
          });
        }
      );
      uploadStream.end(optimized.buffer);
    });
  }

  // Prevent storing raw base64 images inside MongoDB Atlas in production
  if (config.mongoUri.startsWith('mongodb+srv://') && config.env === 'production') {
    throw new ApiError(500, 'Cloudinary credentials are required when running with MongoDB Atlas in production');
  }

  // Fallback for offline testing or local development mode without cloud credentials
  const base64 = optimized.buffer.toString('base64');
  return {
    url: `data:${optimized.mimetype};base64,${base64}`,
    publicId: `local-mock-${Date.now()}`,
    originalBytes: optimized.originalBytes,
    optimizedBytes: optimized.optimizedBytes,
    savedPercent: optimized.savedPercent
  };
};

module.exports = { uploadImage, optimizeImageForStorage };
