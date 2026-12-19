import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { parseEpubBuffer } from '../workers/parseEpub.worker';

async function buildSampleEpub(options: {
  title?: string;
  author?: string;
  withDrm?: boolean;
  withFontObfuscation?: boolean;
  withCover?: boolean;
}): Promise<ArrayBuffer> {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip');
  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0"?>
    <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
      <rootfiles>
        <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
      </rootfiles>
    </container>`
  );

  if (options.withDrm) {
    zip.file(
      'META-INF/encryption.xml',
      `<encryption xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
        <EncryptedData xmlns="http://www.w3.org/2001/04/xmlenc#">
          <EncryptionMethod Algorithm="http://ns.adobe.com/adept/enc"/>
        </EncryptedData>
      </encryption>`
    );
  } else if (options.withFontObfuscation) {
    zip.file(
      'META-INF/encryption.xml',
      `<encryption xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
        <EncryptedData xmlns="http://www.w3.org/2001/04/xmlenc#">
          <EncryptionMethod Algorithm="http://www.idpf.org/2008/embedding"/>
        </EncryptedData>
      </encryption>`
    );
  }

  const coverManifest = options.withCover
    ? '<item id="cover-img" href="images/cover.png" media-type="image/png" properties="cover-image"/>'
    : '';
  if (options.withCover) {
    zip.file('OEBPS/images/cover.png', new Uint8Array([137, 80, 78, 71]));
  }

  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="utf-8"?>
    <package xmlns="http://www.idpf.org/2007/opf" version="3.0">
      <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
        <dc:title>${options.title ?? 'Test Book'}</dc:title>
        <dc:creator>${options.author ?? 'Jane Doe'}</dc:creator>
        <dc:language>en</dc:language>
        <dc:description>A &lt;b&gt;sample&lt;/b&gt; EPUB.</dc:description>
        <dc:identifier>urn:uuid:1234</dc:identifier>
      </metadata>
      <manifest>
        ${coverManifest}
        <item id="ch1" href="ch1.xhtml" media-type="application/xhtml+xml"/>
      </manifest>
      <spine><itemref idref="ch1"/></spine>
    </package>`
  );
  zip.file('OEBPS/ch1.xhtml', '<html><body><p>Hello world.</p></body></html>');

  return zip.generateAsync({ type: 'arraybuffer' });
}

describe('parseEpubBuffer', () => {
  it('extracts metadata, hash, and cover from a valid EPUB 3', async () => {
    const buf = await buildSampleEpub({
      title: 'The Odyssey',
      author: 'Homer',
      withCover: true,
    });
    const parsed = await parseEpubBuffer(buf, 'odyssey.epub');
    expect(parsed.title).toBe('The Odyssey');
    expect(parsed.author).toBe('Homer');
    expect(parsed.language).toBe('en');
    expect(parsed.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(parsed.coverBytes).not.toBeNull();
    expect(parsed.coverMimeType).toBe('image/png');
  });

  it('allows standard IDPF font obfuscation without flagging DRM', async () => {
    const buf = await buildSampleEpub({ withFontObfuscation: true });
    const parsed = await parseEpubBuffer(buf, 'fonts.epub');
    expect(parsed.title).toBe('Test Book');
  });

  it('rejects DRM-protected EPUBs clearly', async () => {
    const buf = await buildSampleEpub({ withDrm: true });
    await expect(parseEpubBuffer(buf, 'locked.epub')).rejects.toMatchObject({
      code: 'DRM_PROTECTED',
    });
  });

  it('rejects corrupt non-zip buffers clearly', async () => {
    const garbage = new TextEncoder().encode('not a zip file').buffer;
    await expect(parseEpubBuffer(garbage, 'broken.epub')).rejects.toMatchObject({
      code: 'CORRUPT_EPUB',
    });
  });
});

