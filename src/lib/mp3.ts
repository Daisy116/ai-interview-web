function isFrameHeader(bytes: Uint8Array, offset: number) {
  if (offset + 3 >= bytes.length || bytes[offset] !== 0xff) return false;

  const second = bytes[offset + 1];
  const third = bytes[offset + 2];
  return (
    (second & 0xe0) === 0xe0 &&
    ((second >> 3) & 0x03) !== 0x01 &&
    ((second >> 1) & 0x03) !== 0 &&
    ((third >> 4) & 0x0f) !== 0x0f &&
    ((third >> 2) & 0x03) !== 0x03
  );
}

export function hasMp3Frame(bytes: Uint8Array) {
  if (bytes.length < 4) return false;

  let start = 0;
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    if (bytes.length < 10) return false;

    const tagBytes = bytes.subarray(6, 10);
    if (tagBytes.some((byte) => (byte & 0x80) !== 0)) return false;
    const tagSize =
      (tagBytes[0] << 21) |
      (tagBytes[1] << 14) |
      (tagBytes[2] << 7) |
      tagBytes[3];
    const footerSize = (bytes[5] & 0x10) !== 0 ? 10 : 0;
    start = 10 + tagSize + footerSize;
    if (start >= bytes.length) return false;
  }

  const end = Math.min(bytes.length - 4, start + 4096);
  for (let offset = start; offset <= end; offset += 1) {
    if (isFrameHeader(bytes, offset)) return true;
  }
  return false;
}
