
const mammoth = require("mammoth");
const path = require("path");

async function extractText(file) {
  if (!file || !file.buffer) {
    throw new Error("No file uploaded.");
  }

  const extension = path.extname(file.originalname).toLowerCase();

  if (extension === ".txt") {
    return file.buffer.toString("utf8").replace(/^\uFEFF/, "").trim();
  }

  if (extension === ".docx") {
    const result = await mammoth.extractRawText({
      buffer: file.buffer
    });

    return result.value.trim();
  }

  if (extension === ".pdf") {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");

    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(file.buffer),
      useSystemFonts: true
    });

    const pdf = await loadingTask.promise;
    const pages = [];

    try {
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();

        const pageText = content.items
          .map(item => item.str || "")
          .join(" ");

        pages.push(pageText);
      }

      return pages.join("\n").trim();
    } finally {
  await loadingTask.destroy();
}
  }

  throw new Error("Unsupported file format.");
}

module.exports = { extractText };
