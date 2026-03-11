
export enum ToolType {
  NONE = 'NONE',
  SELECT_RECT = 'SELECT_RECT',
  DRAW_LASSO = 'DRAW_LASSO',
}

export interface ElementRect {
  x: number; // Percentage 0-1
  y: number; // Percentage 0-1
  w: number; // Percentage 0-1
  h: number; // Percentage 0-1
}

export interface ExtractedElement {
  id: string;
  pageIndex: number;
  imageUrl: string;
  originalCropUrl: string; // The raw crop before AI processing
  rect: ElementRect; // Position on the page
  type: 'object' | 'text';
  description?: string;
}

export interface PDFPageData {
  pageIndex: number;
  imageUrl: string; // The rendered page as a base64 image
  cleanBackgroundUrl?: string; // The AI-processed background without text
  isGeneratingBackground?: boolean;
  width: number;
  height: number;
  textData?: ExtractedTextData;
}

export interface ExtractedTextData {
  title?: string;
  bodyPoints: string[];
}

export interface Point {
  x: number;
  y: number;
}
