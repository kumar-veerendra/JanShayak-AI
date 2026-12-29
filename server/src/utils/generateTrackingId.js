const { customAlphabet } = require('nanoid');

// Alphanumeric uppercase generator without easily confused letters (I, O, 0, 1)
const nanoid = customAlphabet('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', 6);

const generateTrackingId = () => {
  const currentYear = new Date().getFullYear();
  return `JS-${currentYear}-${nanoid()}`;
};

module.exports = generateTrackingId;
