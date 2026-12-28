/** Where a listing's video plays from: /media/<key> (CloudFront → S3) or /api/media/<key> locally. */
export function videoSrc(video, meta) {
  if (!video || typeof video.key !== 'string' || !/^videos\/listings\/[0-9a-f-]{36}\.(mp4|webm|mov)$/.test(video.key)) return '';
  const base = (meta && meta.video && meta.video.base) || '/api/media/';
  return base + video.key;
}
