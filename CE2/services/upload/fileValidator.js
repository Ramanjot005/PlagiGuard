
const path = require("path");

function createUploadError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.expose = true;
  return error;
}

async function validateUploadedFile(file) {
  if (!file || !file.buffer) {
    throw createUploadError("Please upload a file.");
  }

  if (file.size > 10 * 1024 * 1024) {
    throw createUploadError("File size cannot exceed 10 MB.", 413);
  }

  const extension = path.extname(file.originalname || "").toLowerCase();

  const allowedExtensions = [".pdf", ".docx", ".txt"];

  if (!allowedExtensions.includes(extension)) {
    throw createUploadError("Only PDF, DOCX and TXT files are supported.");
  }

  if (extension === ".txt") {
    const text = file.buffer.toString("utf8");

    if (text.includes("\u0000")) {
      throw createUploadError("Invalid TXT file.");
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
      throw createUploadError("Invalid PDF file.");
    }
  }

  if (extension === ".docx") {
    if (
      !detected ||
      detected.mime !== "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      file.buffer.subarray(0, 2).toString() !== "PK"
    ) {
      throw createUploadError("Invalid DOCX file.");
    }
  }

  return true;
}

module.exports = { validateUploadedFile };
