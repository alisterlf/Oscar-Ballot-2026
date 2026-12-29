import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LanguageService } from '../language/language-service';
import { Poster, PosterOf } from './poster';

async function show(poster: PosterOf) {
  TestBed.configureTestingModule({ providers: [{ provide: LanguageService, useValue: { current: signal('pt-BR') } }] });
  const fixture = TestBed.createComponent(Poster);
  const set = async (next: PosterOf) => {
    fixture.componentRef.setInput('poster', next);
    await fixture.whenStable();
  };
  await set(poster);
  const page: HTMLElement = fixture.nativeElement;
  return { set, settle: () => fixture.whenStable(), image: () => page.querySelector('img'), text: () => page.querySelector('svg')?.getAttribute('aria-label') };
}

const SINNERS: PosterOf = { text: 'Pecadores', colors: ['#ff8a3d', '#361300'], image: '/sinners.jpg' };

describe('a poster', () => {
  beforeEach(() => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null));

  it('is the image of TMDB, named for people who cannot see it', async () => {
    const { image, text } = await show(SINNERS);
    expect(image()!.src).toBe('https://image.tmdb.org/t/p/w342/sinners.jpg');
    expect(image()!.alt).toBe('Pecadores');
    expect(text()).toBeUndefined();
  });

  it('is a Text Poster when there is no image', async () => {
    const { image, text } = await show({ ...SINNERS, image: undefined });
    expect(image()).toBeNull();
    expect(text()).toBe('Pecadores');
  });

  it('is a Text Poster when the image does not load, and tries again for another one', async () => {
    const { image, text, settle, set } = await show(SINNERS);
    image()!.dispatchEvent(new Event('error'));
    await settle();
    expect(image()).toBeNull();
    expect(text()).toBe('Pecadores');
    await set({ ...SINNERS, image: '/other.jpg' });
    expect(image()!.src).toContain('/other.jpg');
  });
});
