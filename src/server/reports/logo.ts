import sharp from 'sharp';

// Never hand a remote URL, filesystem path, or user-supplied SVG to the PDF renderer.
export async function encodeLogo(file: File) {
  if (file.size > 512 * 1024) throw new Error('Logo too large');
  const bytes = Buffer.from(await file.arrayBuffer());
  if (
    !bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) &&
    !bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))
  )
    throw new Error('Invalid image');
  const image = await sharp(bytes, { limitInputPixels: 4000000, failOn: 'warning' })
    .rotate()
    .resize(360, 140, { fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 88 })
    .toBuffer();
  return 'data:image/jpeg;base64,' + image.toString('base64');
}

export function embeddedLogo(value: unknown): string | null {
  if (
    typeof value !== 'string' ||
    value.length > 150000 ||
    !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(value)
  )
    return null;
  return value;
}
