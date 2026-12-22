// Public entry point of the strip scanner's text and matching code.
export type { OcrBrandMatch, StripReadings } from './ocrTypes';
export { SAMPLE_STRIPS, SAMPLE_STRIPS_BY_COUNTRY, US_SAMPLE_STRIPS, type SampleStrip } from './ocrSamples';
export { normalizeOcrToken } from './ocrText';
export { matchIngredientsFromOcr } from './ocrIngredients';
export { extractBrandCandidatesFromText } from './ocrBrandMatch';
export { preprocessLocalContrast, preprocessRgbaPixels } from './ocrPixels';
