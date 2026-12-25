// The two example notes (invented family) and the answers AI gave for them, used when the live AI is not available.
import type { NoteReading } from '../api/_lib/note';
import type { CountryCode } from './types';

export const SAMPLE_NOTES: Record<CountryCode, string> = {
  us: `Mom is home from the hospital. They started warfarin 5 mg once a day for the clot in her leg and told her to stop the aspirin 81. She still takes lisinopril 20 mg every morning and simvastatin 40 mg at night. The clinic also gave her Bactrim DS twice a day for a bladder infection. Her knee hurts, so she is back on Advil 200, 2 tablets three times a day.`,
  in: `Amma is home from the hospital. They started Warf 5 once a day for the clot in her leg and told her to stop Ecosprin 75. She still takes Telma 40 every morning and Pan 40 before breakfast. The clinic also gave Flagyl 400 three times a day for her stomach. Her knee hurts, so she is back on Brufen 400 twice a day.`,
};

export const SAMPLE_RECORDED_ON = '25 Dec 2026';

export const SAMPLE_READINGS: Record<CountryCode, NoteReading> = {
  us: {
    model: 'gemini-3.5-flash-lite',
    rejected: 0,
    medicines: [
      { name: 'warfarin', strength: '5 mg', perDay: 1, status: 'take', quote: 'warfarin 5 mg once a day' },
      { name: 'aspirin', strength: '81', perDay: null, status: 'stopped', quote: 'stop the aspirin 81' },
      { name: 'lisinopril', strength: '20 mg', perDay: 1, status: 'take', quote: 'lisinopril 20 mg every morning' },
      { name: 'simvastatin', strength: '40 mg', perDay: 1, status: 'take', quote: 'simvastatin 40 mg at night' },
      { name: 'Bactrim DS', strength: '', perDay: 2, status: 'take', quote: 'Bactrim DS twice a day' },
      { name: 'Advil', strength: '200', perDay: 6, status: 'take', quote: 'Advil 200, 2 tablets three times a day' },
    ],
  },
  in: {
    model: 'gemini-3.5-flash-lite',
    rejected: 0,
    medicines: [
      { name: 'Warf', strength: '5', perDay: 1, status: 'take', quote: 'Warf 5 once a day' },
      { name: 'Ecosprin', strength: '75', perDay: null, status: 'stopped', quote: 'stop Ecosprin 75' },
      { name: 'Telma', strength: '40', perDay: 1, status: 'take', quote: 'Telma 40 every morning' },
      { name: 'Pan', strength: '40', perDay: 1, status: 'take', quote: 'Pan 40 before breakfast' },
      { name: 'Flagyl', strength: '400', perDay: 3, status: 'take', quote: 'Flagyl 400 three times a day' },
      { name: 'Brufen', strength: '400', perDay: 2, status: 'take', quote: 'Brufen 400 twice a day' },
    ],
  },
};
