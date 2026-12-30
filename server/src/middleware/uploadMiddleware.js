const multer = require('multer');
const ApiError = require('../utils/ApiError');

// Store file in memory as Buffer for stream processing to Cloudinary / storage abstraction
const storage = multer.memoryStorage();

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif'
]);

const fileFilter = (req, file, cb) => {
  const mime = (file.mimetype || '').toLowerCase();
  if (ALLOWED_IMAGE_MIMES.has(mime)) {
    cb(null, true);
  } else {
    cb(new ApiError(400, 'Only photo files (JPG, PNG, WebP) are allowed — PDF, SVG, and video files are not supported'), false);
  }
};

const upload = multer({
  storage,
  limits: {
    fileSize: 15 * 1024 * 1024 // 15MB maximum for modern mobile camera photos
  },
  fileFilter
});

module.exports = upload;
