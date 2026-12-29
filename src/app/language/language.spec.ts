import { chooseLanguage } from './language';

describe('the language of a first visit', () => {
  it.each(['pt-BR', 'pt-PT', 'pt', 'PT-br'])('is Portuguese for a phone in %s', (phone) => {
    expect(chooseLanguage(null, [phone, 'en-US'])).toBe('pt-BR');
  });

  it.each(['en-GB', 'es-AR', 'fr'])('is English for a phone in %s', (phone) => {
    expect(chooseLanguage(null, [phone, 'pt-BR'])).toBe('en-US');
  });

  it('is English when the phone does not say', () => {
    expect(chooseLanguage(null, [])).toBe('en-US');
  });

  it('gives way to the language the person chose before', () => {
    expect(chooseLanguage('en-US', ['pt-BR'])).toBe('en-US');
  });

  it('ignores a saved language the app does not have', () => {
    expect(chooseLanguage('fr', ['pt-BR'])).toBe('pt-BR');
  });
});
