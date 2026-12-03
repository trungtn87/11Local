export const PHOTO_MAX_EDGE = 2048;
export const PHOTO_MAX_BYTES = 20 * 1024 * 1024;

function fourCC(bytes: Uint8Array, offset: number) {
  return String.fromCharCode(...bytes.subarray(offset, offset + 4));
}

// Accept the still-image WebP forms produced by browsers. The RIFF envelope
// and the frame header must agree. Metadata and animation chunks are rejected.
export function webpDimensions(bytes: Uint8Array) {
  if (bytes.length < 26 || fourCC(bytes, 0) !== "RIFF" || fourCC(bytes, 8) !== "WEBP") return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(4, true) !== bytes.length - 8) return null;

  let canvas: { width: number; height: number } | undefined;
  let frame: typeof canvas;
  let alpha = false;
  let wantsAlpha = false;
  for (let offset = 12; offset < bytes.length;) {
    if (offset + 8 > bytes.length || frame) return null;
    const kind = fourCC(bytes, offset);
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    const end = start + size + (size % 2);
    if (end > bytes.length || (size % 2 && bytes[end - 1] !== 0)) return null;

    if (kind === "VP8X" && offset === 12 && size === 10) {
      const flags = bytes[start];
      if ((flags & ~0x10) || bytes[start + 1] || bytes[start + 2] || bytes[start + 3]) return null;
      wantsAlpha = (flags & 0x10) !== 0;
      canvas = {
        width: 1 + (view.getUint32(start + 4, true) & 0xffffff),
        height: 1 + (view.getUint32(start + 6, true) >>> 8),
      };
    } else if (kind === "ALPH" && canvas && wantsAlpha && !alpha && size > 1) {
      alpha = true;
    } else if (kind === "VP8 " && size > 10 && (bytes[start] & 1) === 0 &&
      bytes[start + 3] === 0x9d && bytes[start + 4] === 0x01 && bytes[start + 5] === 0x2a) {
      if (alpha !== wantsAlpha) return null;
      frame = { width: view.getUint16(start + 6, true) & 0x3fff, height: view.getUint16(start + 8, true) & 0x3fff };
    } else if (kind === "VP8L" && !alpha && size > 5 && bytes[start] === 0x2f) {
      const dimensions = view.getUint32(start + 1, true);
      if (dimensions >>> 29) return null;
      if (canvas && wantsAlpha !== Boolean(dimensions & (1 << 28))) return null;
      frame = { width: (dimensions & 0x3fff) + 1, height: ((dimensions >>> 14) & 0x3fff) + 1 };
    } else {
      return null;
    }
    offset = end;
  }
  if (!frame || !frame.width || !frame.height || Math.max(frame.width, frame.height) > PHOTO_MAX_EDGE) return null;
  if (canvas && (canvas.width !== frame.width || canvas.height !== frame.height)) return null;
  return frame;
}
