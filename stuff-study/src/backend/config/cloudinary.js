// Optional Cloudinary helper stub. Configure CLOUDINARY_* env vars to enable.
// We keep this file minimal so developers can plug in cloudinary easily.

const cloudinary = require('cloudinary').v2;

if (process.env.CLOUDINARY_CLOUD_NAME) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });
}

async function uploadToCloudinary(localPath) {
  if (!process.env.CLOUDINARY_CLOUD_NAME) throw new Error('Cloudinary not configured');
  return cloudinary.uploader.upload(localPath, { use_filename: true, unique_filename: false });
}

async function destroyCloudinary(publicId) {
  if (!process.env.CLOUDINARY_CLOUD_NAME) throw new Error('Cloudinary not configured');
  return cloudinary.uploader.destroy(publicId);
}

module.exports = { uploadToCloudinary, destroyCloudinary };
