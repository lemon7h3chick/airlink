import { ageAtBooking, manilaDateKey } from './booking-age';

describe('booking age rules', () => {
  const now = new Date('2026-12-13T16:30:00.000Z'); // Dec 14 in Manila

  it('uses the Manila calendar date', () => {
    expect(manilaDateKey(now)).toBe('2026-12-14');
  });

  it.each([
    ['2024-12-14', 2],
    ['2014-12-14', 12],
    ['2008-12-14', 18],
    ['2008-12-15', 17],
  ])('calculates age at the booking date for %s', (date, age) => {
    expect(ageAtBooking(new Date(`${date}T00:00:00.000Z`), now)).toBe(age);
  });
});
