
import PptxGenJS from 'pptxgenjs';
import { PDFPageData, ExtractedElement } from '../types';

export const generatePresentation = async (
  pages: PDFPageData[],
  extractedElements: ExtractedElement[],
  fileName: string = 'Presentation.pptx'
) => {
  const pptx = new PptxGenJS();
  
  // Set basic presentation properties
  pptx.layout = 'LAYOUT_16x9'; // 10 x 5.625 inches
  pptx.author = 'AI PDF Assistant';
  pptx.title = 'Converted Presentation';

  const SLIDE_WIDTH = 10;
  const SLIDE_HEIGHT = 5.625;

  // Sort pages by index
  const sortedPages = [...pages].sort((a, b) => a.pageIndex - b.pageIndex);

  for (const page of sortedPages) {
    // 1. Feature: Convert PDF background to Slide Background
    const slide = pptx.addSlide();
    
    if (page.cleanBackgroundUrl) {
       slide.background = { data: page.cleanBackgroundUrl };
    } else {
       slide.background = { data: page.imageUrl };
    }

    // 2. Feature: Add Extracted Text
    if (page.textData) {
      if (page.textData.title) {
        slide.addText(page.textData.title, {
          x: 0.5, y: 0.3, w: '90%', h: 0.8,
          fontSize: 24,
          bold: true,
          color: '363636'
        });
      }

      if (page.textData.bodyPoints && page.textData.bodyPoints.length > 0) {
        slide.addText(page.textData.bodyPoints.map(p => ({ text: p, options: { breakLine: true } })), {
          x: 0.5, y: 1.2, w: '90%', h: 4,
          fontSize: 16,
          color: '666666',
          bullet: true
        });
      }
    }

    // 3. Feature: Place Extracted Elements in their Original Positions
    // Filter elements belonging to this page
    const pageElements = extractedElements.filter(el => el.pageIndex === page.pageIndex);

    pageElements.forEach(el => {
      slide.addImage({
        data: el.imageUrl,
        x: el.rect.x * SLIDE_WIDTH,
        y: el.rect.y * SLIDE_HEIGHT,
        w: el.rect.w * SLIDE_WIDTH,
        h: el.rect.h * SLIDE_HEIGHT,
      });
    });
  }

  await pptx.writeFile({ fileName: fileName });
};
