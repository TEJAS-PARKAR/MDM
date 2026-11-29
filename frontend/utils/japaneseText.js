import React from 'react';

// Matches kanji sequence followed by hiragana reading in parentheses: e.g. 猿(さる) or 猿（さる）
const FURIGANA_REGEX = /([一-龯々ヶヵ]+)[(（]([ぁ-んー]+)[)）]/g;

/**
 * Renders Japanese text with inline furigana like `大(おお)きな川(かわ)` as
 * proper HTML `<ruby>` tags for beginner-friendly reading.
 */
export function FuriganaText({ text, className = '' }) {
  if (!text) return null;

  const parts = [];
  let lastIndex = 0;
  let match;
  const regex = new RegExp(FURIGANA_REGEX.source, 'g');

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const kanji = match[1];
    const reading = match[2];
    parts.push(
      <ruby key={`${match.index}-${kanji}`} className="ruby-align">
        {kanji}
        <rp>(</rp>
        <rt className="text-[0.58em] font-normal text-amber-300/90 select-none leading-none">
          {reading}
        </rt>
        <rp>)</rp>
      </ruby>
    );
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return <span className={className}>{parts}</span>;
}
