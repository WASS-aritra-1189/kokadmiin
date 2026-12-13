export const MAX_BANNER_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 24_000_000;
const MAX_IMAGE_SIDE = 10_000;

function normalizedUrl(value: string): string | null {
  const url = value.trim();
  if (
    Array.from(url).some(
      (character) =>
        character.charCodeAt(0) <= 32 || character.charCodeAt(0) === 127 || character === "\\",
    )
  )
    return null;
  try {
    const decoded = decodeURIComponent(url);
    if (
      decoded.startsWith("//") ||
      decoded.includes("\\") ||
      Array.from(decoded).some(
        (character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
      )
    )
      return null;
  } catch {
    return null;
  }
  return url;
}

export function isSafeBannerLink(value: string): boolean {
  if (!value.trim()) return true;
  const url = normalizedUrl(value);
  if (!url) return false;
  if (url.startsWith("/") && !url.startsWith("//")) return true;
  try {
    const parsed = new URL(url);
    return ["https:", "http:"].includes(parsed.protocol) && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function safeBannerImageUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const clean = normalizedUrl(value);
  if (!clean) return null;
  try {
    const origin =
      typeof window === "undefined" ? "https://apiserver.kokbooks.in" : window.location.origin;
    const parsed = new URL(clean, origin);
    if (parsed.username || parsed.password) return null;
    const localHttp =
      typeof window !== "undefined" &&
      parsed.protocol === "http:" &&
      parsed.origin === window.location.origin;
    if (parsed.protocol !== "https:" && !localHttp) return null;
    if (/\.svg(?:z)?$/i.test(parsed.pathname)) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function validateBannerFields(title: string | undefined, linkUrl: string | undefined): void {
  if (title !== undefined && (!title.trim() || title.trim().length > 180))
    throw new Error("Enter a banner title between 1 and 180 characters.");
  if (linkUrl && (linkUrl.length > 2048 || !isSafeBannerLink(linkUrl)))
    throw new Error(
      "Use an http:// or https:// destination, or a local path such as /browse. Script and data links are not allowed.",
    );
}

function imageDimensions(
  bytes: Uint8Array,
  mime: string,
): { width: number; height: number } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (mime === "image/png" && bytes.length >= 24)
    return { width: view.getUint32(16), height: view.getUint32(20) };
  if (mime === "image/jpeg") {
    let offset = 2;
    while (offset + 8 < bytes.length) {
      if (bytes[offset] !== 0xff) return null;
      const marker = bytes[offset + 1];
      if (marker === 0xff) {
        offset++;
        continue;
      }
      if (marker === 0xda || marker === 0xd9) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }
      const size = view.getUint16(offset + 2);
      if (size < 2 || offset + 2 + size > bytes.length) return null;
      if (
        [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(
          marker,
        )
      )
        return { width: view.getUint16(offset + 7), height: view.getUint16(offset + 5) };
      offset += size + 2;
    }
  }
  if (mime === "image/webp" && bytes.length >= 30) {
    const chunk = String.fromCharCode(...bytes.slice(12, 16));
    if (chunk === "VP8X")
      return {
        width: 1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16),
        height: 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16),
      };
    if (chunk === "VP8 " && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a)
      return {
        width: view.getUint16(26, true) & 0x3fff,
        height: view.getUint16(28, true) & 0x3fff,
      };
    if (chunk === "VP8L" && bytes[20] === 0x2f) {
      const bits = view.getUint32(21, true);
      return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >>> 14) & 0x3fff) };
    }
  }
  return null;
}

export async function validateBannerFile(file: File): Promise<void> {
  if (
    new TextEncoder().encode(file.name).byteLength > 255 ||
    Array.from(file.name).some(
      (character) =>
        character === "/" ||
        character === "\\" ||
        character.charCodeAt(0) < 32 ||
        character.charCodeAt(0) === 127,
    )
  ) {
    throw new Error("Use a simple image filename without path characters, up to 255 bytes.");
  }
  if (!file.size || file.size > MAX_BANNER_BYTES)
    throw new Error("Choose a non-empty image up to 5 MB.");
  const mime = file.type.toLowerCase();
  const extension = file.name.split(".").pop()?.toLowerCase();
  const allowed: Record<string, string[]> = {
    "image/jpeg": ["jpg", "jpeg"],
    "image/png": ["png"],
    "image/webp": ["webp"],
  };
  if (!allowed[mime]?.includes(extension || ""))
    throw new Error(
      "Only JPG, PNG and WebP images are allowed. SVG and other file types are not supported.",
    );
  const bytes = new Uint8Array(await file.arrayBuffer());
  const signatureMatches =
    mime === "image/jpeg"
      ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
      : mime === "image/png"
        ? [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)
        : String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
          String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  if (!signatureMatches)
    throw new Error(
      "The image contents do not match its file type. Choose a valid JPG, PNG or WebP file.",
    );
  const dimensions = imageDimensions(bytes, mime);
  if (!dimensions || dimensions.width < 1 || dimensions.height < 1)
    throw new Error("This image is invalid or damaged. Choose another image.");
  if (
    dimensions.width > MAX_IMAGE_SIDE ||
    dimensions.height > MAX_IMAGE_SIDE ||
    dimensions.width * dimensions.height > MAX_IMAGE_PIXELS
  )
    throw new Error(
      "Image dimensions are too large. Use an image under 24 megapixels with each side at most 10,000 pixels.",
    );
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error("This image could not be decoded. Choose another JPG, PNG or WebP file.");
  }
  const tooLarge =
    image.width > MAX_IMAGE_SIDE ||
    image.height > MAX_IMAGE_SIDE ||
    image.width * image.height > MAX_IMAGE_PIXELS;
  image.close();
  if (tooLarge) throw new Error("Decoded image dimensions are too large. Choose a smaller image.");
}
