const MAX_PROFILE_PHOTO_BYTES = 3 * 1024 * 1024;
const MAX_BASE64_LENGTH = 4 * Math.ceil(MAX_PROFILE_PHOTO_BYTES / 3);

function isImageSignatureValid(buffer, mimeType) {
  if (mimeType === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (mimeType === 'image/png') {
    return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  }

  return mimeType === 'image/webp'
    && buffer.length >= 12
    && buffer.toString('ascii', 0, 4) === 'RIFF'
    && buffer.toString('ascii', 8, 12) === 'WEBP';
}

function parseProfilePhoto(photo) {
  if (photo === undefined || photo === null) {
    return null;
  }

  if (
    typeof photo !== 'object'
    || Array.isArray(photo)
    || typeof photo.data !== 'string'
    || typeof photo.mimeType !== 'string'
  ) {
    throw new Error('Profile photo data is invalid.');
  }

  if (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.mimeType)) {
    throw new Error('Profile photo must be a JPEG, PNG, or WebP image.');
  }

  if (
    photo.data.length === 0
    || photo.data.length > MAX_BASE64_LENGTH
    || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(photo.data)
  ) {
    throw new Error('Profile photo data is invalid or too large.');
  }

  const data = Buffer.from(photo.data, 'base64');
  if (
    data.length === 0
    || data.length > MAX_PROFILE_PHOTO_BYTES
    || data.toString('base64') !== photo.data
    || !isImageSignatureValid(data, photo.mimeType)
  ) {
    throw new Error('Profile photo data is invalid or too large.');
  }

  return { data, mimeType: photo.mimeType };
}

module.exports = { parseProfilePhoto };
