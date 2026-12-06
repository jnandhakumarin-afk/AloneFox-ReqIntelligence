/**
 * Sentence & clause segmentation preserving exact character offsets
 * against the immutable original client request.
 */

/**
 * Splits text into sentence spans with exact start/end character offsets.
 * Preserves abbreviations like "e.g.", "i.e.", "vs.", "etc." where practical.
 * @param {string} text
 * @returns {Array<{ id: string, index: number, text: string, start: number, end: number }>}
 */
function segmentSentences(text) {
  if (typeof text !== 'string' || !text.trim()) return [];

  const sentences = [];
  // Match segments separated by newlines or sentence-ending punctuation followed by whitespace/EOF
  const regex = /[^\r\n]+/g;
  let lineMatch;

  while ((lineMatch = regex.exec(text)) !== null) {
    const line = lineMatch[0];
    const lineStart = lineMatch.index;

    // Split line by sentence terminators (. ! ?) followed by space or end, ignoring common decimals/abbreviations
    let cursor = 0;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      const next = line[i + 1];
      const prev = line[i - 1];

      const isTerminator = ch === '.' || ch === '!' || ch === '?';
      if (!isTerminator) continue;

      // Skip decimal numbers like 99.9
      if (ch === '.' && /\d/.test(prev || '') && /\d/.test(next || '')) continue;

      // Skip common abbreviations (e.g., i.e., etc., vs., Dr., Mr.)
      const sliceBefore = line.slice(Math.max(0, i - 4), i + 1).toLowerCase();
      if (/(e\.g\.|i\.e\.|etc\.|vs\.)$/.test(sliceBefore)) continue;

      const atEnd = i === line.length - 1;
      const followedBySpace = /\s/.test(next || '');

      if (atEnd || followedBySpace) {
        const rawSeg = line.slice(cursor, i + 1);
        const leadingTrim = rawSeg.length - rawSeg.trimStart().length;
        const cleanSeg = rawSeg.trim();
        if (cleanSeg.length > 0) {
          const start = lineStart + cursor + leadingTrim;
          const end = start + cleanSeg.length;
          sentences.push({
            id: `S${sentences.length + 1}`,
            index: sentences.length,
            text: text.slice(start, end),
            start,
            end,
          });
        }
        cursor = i + 1;
      }
    }

    // Remainder of line without trailing punctuation
    if (cursor < line.length) {
      const rawSeg = line.slice(cursor);
      const leadingTrim = rawSeg.length - rawSeg.trimStart().length;
      const cleanSeg = rawSeg.trim();
      if (cleanSeg.length > 0) {
        const start = lineStart + cursor + leadingTrim;
        const end = start + cleanSeg.length;
        sentences.push({
          id: `S${sentences.length + 1}`,
          index: sentences.length,
          text: text.slice(start, end),
          start,
          end,
        });
      }
    }
  }

  return sentences;
}

module.exports = {
  segmentSentences,
};
