// EPUB and DOCX are ZIP containers. Index their directory, then inflate only
// the text and metadata requested by the importer. Media stays compressed.
const MAX_EXPANDED = 64 * 1024 * 1024;
const invalid = () => new Error('文件结构不完整，请确认文件能正常打开后再导入。');

export function openArchive(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const u16 = offset => view.getUint16(offset, true);
  const u32 = offset => view.getUint32(offset, true);
  const decoder = new TextDecoder();
  let end = bytes.length - 22;
  const min = Math.max(0, end - 65535);
  while (end >= min && !(u32(end) === 0x06054b50 && end + 22 + u16(end + 20) === bytes.length)) end--;
  if (end < min || u16(end + 4) || u16(end + 6)) throw invalid();
  let offset = u32(end + 16);
  const files = new Map();
  for (let i = 0; i < u16(end + 10); i++) {
    if (offset + 46 > end || u32(offset) !== 0x02014b50) throw invalid();
    const nameEnd = offset + 46 + u16(offset + 28);
    const next = nameEnd + u16(offset + 30) + u16(offset + 32);
    if (next > end) throw invalid();
    const name = decoder.decode(bytes.subarray(offset + 46, nameEnd));
    files.set(name, {flags:u16(offset+8), method:u16(offset+10), packed:u32(offset+20),
      size:u32(offset+24), local:u32(offset+42)});
    offset = next;
  }
  let expanded = 0;
  return {
    has: name => files.has(name),
    async read(name) {
      const entry = files.get(name);
      if (!entry) throw new Error('缺少书籍内容文件，请重新导出这本书。');
      if (entry.flags & 1) throw new Error('请选择未加密的文件。');
      const {local, method, packed, size} = entry;
      expanded += size;
      if (expanded > MAX_EXPANDED) throw new Error('解压后的正文过大，请分册导入。');
      if (local + 30 > end || u32(local) !== 0x04034b50) throw invalid();
      const start = local + 30 + u16(local + 26) + u16(local + 28);
      if (start + packed > end) throw invalid();
      const compressed = bytes.subarray(start, start + packed);
      if (method === 0 && size === packed) return compressed;
      if (method !== 8) throw new Error('暂不支持这种文件压缩方式，请重新导出。');
      let stream;
      try { stream = new DecompressionStream('deflate-raw'); }
      catch { throw new Error('此浏览器无法解压这本书，请使用较新版本的浏览器。'); }
      const reader = new Blob([compressed]).stream().pipeThrough(stream).getReader();
      let pos = 0;
      const result = new Uint8Array(size);
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        if (pos + value.length > size) {
          await reader.cancel();
          throw invalid();
        }
        result.set(value, pos);
        pos += value.length;
      }
      if (pos !== size) throw invalid();
      return result;
    }
  };
}

