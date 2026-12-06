/**
 * Evidence Renderer & Phrase Highlighter.
 * Preserves the original request text verbatim and highlights exact character spans
 * or sentences when a finding card is selected.
 */

function renderOriginalRequestWithHighlight(container, originalText, sentences, highlightSpecs = []) {
  if (!container) return;
  const escape = window.AloneFoxUI.escapeHtml;

  if (!originalText) {
    container.innerHTML = '<em>No original request text available.</em>';
    return;
  }

  // Filter valid character ranges
  const validRanges = (highlightSpecs || [])
    .filter((h) => Number.isInteger(h.start) && Number.isInteger(h.end) && h.end > h.start && h.start >= 0 && h.end <= originalText.length)
    .sort((a, b) => a.start - b.start);

  if (validRanges.length === 0) {
    // Render sentence-indexed paragraphs cleanly
    if (Array.isArray(sentences) && sentences.length > 0) {
      let cursor = 0;
      let html = '';
      for (const s of sentences) {
        if (s.start > cursor) {
          html += escape(originalText.slice(cursor, s.start)).replace(/\n/g, '<br/>');
        }
        html += `<span class="sentence-span" data-sentence-id="${escape(s.id)}" title="Sentence ${escape(s.id)}">${escape(originalText.slice(s.start, s.end))}</span>`;
        cursor = s.end;
      }
      if (cursor < originalText.length) {
        html += escape(originalText.slice(cursor)).replace(/\n/g, '<br/>');
      }
      container.innerHTML = html;
      return;
    }

    container.innerHTML = escape(originalText).replace(/\n/g, '<br/>');
    return;
  }

  // Render exact merged highlight marks in the verbatim request
  const merged = [];
  for (const r of validRanges) {
    const prev = merged[merged.length - 1];
    if (prev && r.start <= prev.end) {
      prev.end = Math.max(prev.end, r.end);
    } else {
      merged.push({ start: r.start, end: r.end });
    }
  }

  let cursor = 0;
  let html = '';
  for (let i = 0; i < merged.length; i++) {
    const r = merged[i];
    if (r.start > cursor) {
      html += escape(originalText.slice(cursor, r.start)).replace(/\n/g, '<br/>');
    }
    html += `<mark class="phrase-mark" id="evidence-mark-${i}">${escape(originalText.slice(r.start, r.end)).replace(/\n/g, '<br/>')}</mark>`;
    cursor = r.end;
  }
  if (cursor < originalText.length) {
    html += escape(originalText.slice(cursor)).replace(/\n/g, '<br/>');
  }

  container.innerHTML = html;

  const firstMark = document.getElementById('evidence-mark-0');
  if (firstMark) {
    firstMark.scrollIntoView({ behavior: document.body.classList.contains('reduced-motion') ? 'auto' : 'smooth', block: 'center' });
  }
}

window.AloneFoxEvidence = {
  renderOriginalRequestWithHighlight,
};
