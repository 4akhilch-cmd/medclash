import { expect, it } from 'vitest';
import { ingredientsText } from '../src/strength';

it('shows thyroid doses in micrograms and leaves other small doses as the box prints them', () => {
  expect(ingredientsText([{ name: 'Levothyroxine', mg: 0.05 }])).toBe('Levothyroxine 50 mcg');
  expect(ingredientsText([{ name: 'Alprazolam', mg: 0.5 }, { name: 'Zinc', mg: null }])).toBe('Alprazolam 0.5 mg + Zinc');
});
