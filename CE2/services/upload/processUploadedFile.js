
const { validateUploadedFile } = require("./fileValidator");
const { extractText } = require("./textExtractor");

async function processUploadedFile(req, res, next) {
  try {
    // No file uploaded: preserve existing JSON text submission flow.
    if (!req.file) {
      return next();
    }

    // Verify the actual uploaded file.
    await validateUploadedFile(req.file);

    // Extract text from PDF, DOCX or TXT.
    const extractedText = await extractText(req.file);

    if (!extractedText || !extractedText.trim()) {
      return res.status(400).json({
        success: false,
        message: "No readable text found in the uploaded file."
      });
    }

    // Pass extracted content to the existing controller.
    req.body = {
      ...req.body,
      filename: req.file.originalname,
      text: extractedText
    };

    next();
  } catch (error) {
    next(error);
  }
}

module.exports = processUploadedFile;
