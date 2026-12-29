import { lockOf, timeLeft } from './lock';

const lock = lockOf(new Date('2027-03-14T23:00:00Z'));
const at = (time: string) => timeLeft(lock, new Date(time));

describe('the Lock', () => {
  it('is five minutes before the Ceremony', () => expect(lock).toEqual(new Date('2027-03-14T22:55:00Z')));

  it.each([
    ['2027-03-01T22:55:00Z', { count: 13, unit: 'day' }],
    ['2027-03-13T22:55:00Z', { count: 1, unit: 'day' }],
    ['2027-03-13T22:55:01Z', { count: 23, unit: 'hour' }],
    ['2027-03-14T21:55:00Z', { count: 1, unit: 'hour' }],
    ['2027-03-14T21:55:01Z', { count: 59, unit: 'minute' }],
    ['2027-03-14T22:54:59Z', { count: 1, unit: 'minute' }],
  ])('at %s is %j away', (time, left) => expect(at(time)).toEqual(left));

  it('has passed from that very moment on', () => {
    expect(at('2027-03-14T22:55:00Z')).toBeNull();
    expect(at('2027-03-15T00:00:00Z')).toBeNull();
  });
});
