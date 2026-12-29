const cloudinary = require('../config/cloudinary');
const config = require('../config/env');
const ApiError = require('../utils/ApiError');

/**
 * Uploads an image buffer to Cloudinary or falls back to a data URI if offline/testing.
 * @param {Buffer} buffer - File buffer from Multer
 * @param {Object} options - Upload parameters
 * @returns {Promise<{ url: string, publicId: string }>}
 */
const uploadImage = async (buffer, options = {}) => {
  if (!buffer) {
    throw new ApiError(400, 'Image file buffer is missing');
  }

  // If Cloudinary credentials configured, stream upload to Cloudinary
  if (config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret) {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: options.folder || 'janshayak/reports',
          resource_type: 'image',
          transformation: [{ quality: 'auto', fetch_format: 'auto' }]
        },
        (error, result) => {
          if (error) {
            return reject(new ApiError(500, `Cloudinary upload failed: ${error.message}`));
          }
          resolve({
            url: result.secure_url,
            publicId: result.public_id
          });
        }
      );
      uploadStream.end(buffer);
    });
  }

  // Fallback for offline testing or development mode without cloud credentials
  const base64 = buffer.toString('base64');
  const mimeType = options.mimetype || 'image/jpeg';
  return {
    url: `data:${mimeType};base64,${base64}`,
    publicId: `local-mock-${Date.now()}`
  };
};

module.exports = { uploadImage };
