
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from "docx";
import { PDFPageData } from "../types";

/**
 * Generates a Word document from the extracted text of PDF pages.
 */
export const generateWordDocument = async (pages: PDFPageData[], fileName: string) => {
  const doc = new Document({
    sections: [
      {
        properties: {},
        children: pages.flatMap((page, index) => {
          const paragraphs: Paragraph[] = [];

          // Add a page header/separator
          paragraphs.push(
            new Paragraph({
              text: `Page ${page.pageIndex + 1}`,
              heading: HeadingLevel.HEADING_1,
              spacing: { before: 400, after: 200 },
            })
          );

          if (page.textData) {
            if (page.textData.title) {
              paragraphs.push(
                new Paragraph({
                  children: [
                    new TextRun({
                      text: page.textData.title,
                      bold: true,
                      size: 28, // 14pt
                    }),
                  ],
                  spacing: { after: 120 },
                })
              );
            }

            if (page.textData.bodyPoints && page.textData.bodyPoints.length > 0) {
              page.textData.bodyPoints.forEach((point) => {
                paragraphs.push(
                  new Paragraph({
                    children: [new TextRun(point)],
                    spacing: { after: 120 },
                  })
                );
              });
            }
          } else {
            paragraphs.push(
              new Paragraph({
                children: [
                  new TextRun({
                    text: "(No text extracted for this page)",
                    italics: true,
                    color: "888888",
                  }),
                ],
              })
            );
          }

          // Add a page break after each page except the last one
          if (index < pages.length - 1) {
            paragraphs.push(
              new Paragraph({
                children: [new TextRun({ text: "", break: 1 })],
              })
            );
          }

          return paragraphs;
        }),
      },
    ],
  });

  // Used to export the file
  const blob = await Packer.toBlob(doc);
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  window.URL.revokeObjectURL(url);
};
