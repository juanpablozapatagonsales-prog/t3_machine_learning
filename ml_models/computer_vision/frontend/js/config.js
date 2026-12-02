export const API_BASE_URL = import.meta.env.VITE_API_URL || "";
export const API_TIMEOUT_MS = 60_000;
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
export const LIVE_FRAME_MAX_WIDTH = 640;
export const LIVE_FRAME_JPEG_QUALITY = 0.78;
export const LIVE_DEFAULT_FPS = 5;
export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
export const ALLOWED_IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
]);
