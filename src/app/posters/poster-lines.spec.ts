import edition from '../../../editions/2026.json';
import { POSTER, posterLines } from './poster-lines';

/** Every letter as wide as a third of its height, which is close to the condensed font. */
const widthOf = (text: string) => text.length / 3;
const linesOf = (title: string) => posterLines(title, 'pt-BR', widthOf).map(({ text }) => text);

describe('the lines of a Text Poster', () => {
  it('have every word, in order and in capitals', () => expect(linesOf('O Agente Secreto').join(' ')).toBe('O AGENTE SECRETO'));
  it('are only one for a single word', () => expect(linesOf('Pecadores')).toEqual(['PECADORES']));
  it('do not leave a small word alone', () => expect(linesOf('O Agente Secreto')[0]).toBe('O AGENTE'));

  const titles = edition.films.flatMap(({ title }) => Object.values(title));
  it.each(titles)('fit in the poster: %s', (title) => {
    const lines = posterLines(title, 'en-US', widthOf);
    expect(lines[0].y - lines[0].size * 0.7).toBeGreaterThanOrEqual(12);
    expect(lines.at(-1)!.y).toBeLessThanOrEqual(POSTER.height - 12);
    for (const { text, size } of lines) expect(widthOf(text) * size).toBeLessThanOrEqual(POSTER.width - 25);
    lines.slice(1).forEach((line, index) => expect(line.y - line.size * 0.7).toBeGreaterThan(lines[index].y));
  });
});
