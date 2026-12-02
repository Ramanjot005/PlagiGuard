
const multer = require("multer");

const allowedMimeTypes = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain"
];

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1
  },
  fileFilter: (req, file, cb) => {
    const allowedExtensions = [".pdf", ".docx", ".txt"];
    const extension = require("path")
      .extname(file.originalname)
      .toLowerCase();

    if (
      !allowedExtensions.includes(extension) ||
      !allowedMimeTypes.includes(file.mimetype)
    ) {
      return cb(
        new Error("Only PDF, DOCX and TXT files are allowed.")
      );
    }

    cb(null, true);
  }
});

module.exports = upload;
