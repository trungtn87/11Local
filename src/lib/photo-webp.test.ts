import assert from "node:assert/strict";
import { test } from "node:test";
import { webpDimensions } from "./photo-webp.ts";

const still = Buffer.from("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA", "base64");

test("reads dimensions from an actual still WebP frame", () => {
  assert.deepEqual(webpDimensions(still), { width: 1, height: 1 });
});

test("rejects invalid size, non-WebP bytes, forbidden metadata and oversized dimensions", () => {
  assert.equal(webpDimensions(still.subarray(0, still.length - 1)), null);
  const wrongCodec = Buffer.from(still);
  wrongCodec.write("EXIF", 12);
  assert.equal(webpDimensions(wrongCodec), null);
  const tooWide = Buffer.from(still);
  tooWide.writeUInt16LE(2049, 26);
  assert.equal(webpDimensions(tooWide), null);
  assert.equal(webpDimensions(Buffer.from("not an image")), null);
});
