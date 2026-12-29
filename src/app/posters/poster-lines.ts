import type { Language } from '../language/language';

export const POSTER = { width: 200, height: 300 };
const MARGIN = 13;
const GAP = 9;
/** The height of a capital letter, and what an accent above or a tail below adds, for each unit of letter size. */
const CAPITAL = 0.7;
const ACCENT = 0.17;
const TAIL = 0.1;
const LARGEST = 210;
/** Alone on a line, these would be the largest words of the poster. */
const SMALL_WORDS = new Set('a o os as e um uma de da do no na of the an and or in to by is i if with me mr. são é'.split(' '));

export interface PosterLine {
  text: string;
  size: number;
  /** Where the letters stand. */
  y: number;
}

/**
 * Stretches every line to the full width, as on a film poster, standing on the bottom edge. Of all the ways to break
 * the words into lines, keeps the one whose smallest line is the largest.
 */
export function posterLines(title: string, language: Language, widthOf: (text: string) => number): PosterLine[] {
  const words = title.toLocaleUpperCase(language).split(' ');
  const width = POSTER.width - 2 * MARGIN;
  const height = POSTER.height - 2 * MARGIN;
  let best = { score: -Infinity, shrink: 1, lines: [] as ReturnType<typeof measure>[] };

  function measure(line: string[]) {
    const text = line.join(' ');
    return {
      text,
      size: Math.min(LARGEST, width / widthOf(text)),
      above: /[À-ÖØ-ÝĀ-Ž]/.test(text.replaceAll('Ç', '')) ? ACCENT : 0,
      below: /[JQÇ,]/.test(text) ? TAIL : 0,
      small: line.every((word) => SMALL_WORDS.has(word.toLowerCase())),
    };
  }

  const measured = new Map<string, ReturnType<typeof measure>>();
  // Each bit says whether the line breaks after that word.
  for (let breaks = 0; breaks < 1 << (words.length - 1); breaks++) {
    const lines: ReturnType<typeof measure>[] = [];
    for (let from = 0, to = 1; to <= words.length; to++) {
      if (to < words.length && !((breaks >> (to - 1)) & 1)) continue;
      const key = `${from}-${to}`;
      if (!measured.has(key)) measured.set(key, measure(words.slice(from, to)));
      lines.push(measured.get(key)!);
      from = to;
    }
    const letters = lines.reduce((sum, { size, above, below }) => sum + size * (CAPITAL + above + below), 0);
    const shrink = Math.min(1, (height - GAP * (lines.length - 1)) / letters);
    const score = Math.min(...lines.map(({ size }) => size)) * shrink - lines.filter(({ small }) => small).length * 40;
    if (score > best.score) best = { score, shrink, lines };
  }

  const placed: PosterLine[] = [];
  let bottom = POSTER.height - MARGIN;
  for (const { text, size: full, above, below } of [...best.lines].reverse()) {
    const size = full * best.shrink;
    const y = bottom - size * below;
    placed.unshift({ text, size, y });
    bottom = y - size * (CAPITAL + above) - GAP;
  }
  return placed;
}
