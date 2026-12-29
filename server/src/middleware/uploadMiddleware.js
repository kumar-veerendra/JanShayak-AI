const multer = require('multer');
const ApiError = require('../utils/ApiError');

// Store file in memory as Buffer for stream processing to Cloudinary / storage abstraction
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new ApiError(400, 'Only image files (JPEG, PNG, WebP) are allowed'), false);
  }
};

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB maximum
  },
  fileFilter
});

module.exports = upload;
