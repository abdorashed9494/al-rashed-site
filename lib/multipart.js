'use strict';

// Minimal multipart/form-data parser (enough for admin forms with image files).
// Returns [{ name, filename, contentType, data }]
function parseMultipart(buffer, boundary) {
  const parts = [];
  if (!boundary) return parts;
  const delimiter = Buffer.from(`--${boundary}`);
  let index = buffer.indexOf(delimiter);

  while (index !== -1) {
    let cursor = index + delimiter.length;
    if (buffer[cursor] === 0x2d && buffer[cursor + 1] === 0x2d) break; // final --boundary--
    if (buffer[cursor] === 0x0d && buffer[cursor + 1] === 0x0a) cursor += 2;

    const headerEnd = buffer.indexOf('\r\n\r\n', cursor);
    if (headerEnd === -1) break;

    const rawHeaders = buffer.slice(cursor, headerEnd).toString('utf8');
    const dataStart = headerEnd + 4;
    const next = buffer.indexOf(delimiter, dataStart);
    if (next === -1) break;

    let dataEnd = next;
    if (buffer[dataEnd - 2] === 0x0d && buffer[dataEnd - 1] === 0x0a) dataEnd -= 2;
    if (dataEnd < dataStart) dataEnd = dataStart;

    const disposition = /content-disposition:([^\r\n]*)/i.exec(rawHeaders);
    const field = disposition ? disposition[1] : '';
    const nameMatch = /name="([^"]*)"/i.exec(field);
    const fileMatch = /filename="([^"]*)"/i.exec(field);
    const typeMatch = /content-type:\s*([^\r\n;]+)/i.exec(rawHeaders);

    parts.push({
      name: nameMatch ? nameMatch[1] : '',
      filename: fileMatch ? fileMatch[1] : null,
      contentType: typeMatch ? typeMatch[1].trim().toLowerCase() : null,
      data: buffer.slice(dataStart, dataEnd)
    });

    index = next;
  }

  return parts;
}

module.exports = { parseMultipart };
