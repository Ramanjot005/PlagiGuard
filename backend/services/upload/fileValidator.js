
const path = require("path");

async function validateUploadedFile(file) {
  if (!file || !file.buffer) {
    throw new Error("Please upload a file.");
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error("File size cannot exceed 10 MB.");
  }

  const extension = path.extname(file.originalname).toLowerCase();

  const allowedExtensions = [".pdf", ".docx", ".txt"];

  if (!allowedExtensions.includes(extension)) {
    throw new Error("Only PDF, DOCX and TXT files are supported.");
  }

  if (extension === ".txt") {
    const text = file.buffer.toString("utf8");

    if (text.includes("\u0000")) {
      throw new Error("Invalid TXT file.");
    }

    return true;
  }

  const { fileTypeFromBuffer } = await import("file-type");
  const detected = await fileTypeFromBuffer(file.buffer);

  if (extension === ".pdf") {
    if (
      !detected ||
      detected.mime !== "application/pdf" ||
      !file.buffer.subarray(0, 1024).includes(Buffer.from("%PDF-"))
    ) {
      throw new Error("Invalid PDF file.");
    }
  }

  if (extension === ".docx") {
    if (
      !detected ||
      detected.mime !== "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      file.buffer.subarray(0, 2).toString() !== "PK"
    ) {
      throw new Error("Invalid DOCX file.");
    }
  }

  return true;
}

module.exports = { validateUploadedFile };
