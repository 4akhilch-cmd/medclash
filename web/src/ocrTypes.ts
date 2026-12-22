// Shared types for the strip scanner: word boxes, the two readings, and brand matches.
import type { BrandSummary } from './types';

export interface OcrBrandMatch {
  brand: BrandSummary;
  score: number;
  matchedText: string;
  matchKind?: 'brand' | 'ingredient';
  matchedIngredient?: string;
  alternatives?: BrandSummary[];
}

/** Pixel rectangle in the prepared photo (after rotation and scaling). */
export interface OcrBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface OcrWord {
  text: string;
  /** Tesseract word confidence, 0 to 100. */
  confidence: number;
  box: OcrBox;
  /** Index of the text line the word sits on. */
  line: number;
}

export interface OcrReading {
  text: string;
  words: OcrWord[];
}

export type Rotation = 0 | 90 | 180 | 270;

/** Two independent readings of one photo, in the same pixel space. */
export interface StripReadings {
  width: number;
  height: number;
  rotation: Rotation;
  readings: [OcrReading, OcrReading];
}
