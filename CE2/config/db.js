
const mongoose = require("mongoose");

const connectDB = async (options = {}) => {
  try {
    const mongoURI = process.env.MONGODB_URI || process.env.MONGO_URI;

    if (!mongoURI) {
      throw new Error("MONGODB_URI or MONGO_URI is missing from the .env file");
    }

    const connectionOptions = { ...options };

    if (process.env.NODE_ENV === "test") {
      connectionOptions.dbName =
        options.dbName || process.env.TEST_DB_NAME || "PlagiGuard_test";

      if (String(connectionOptions.dbName).toLowerCase() === "plagiguard") {
        throw new Error(
          "Refusing to connect to production database 'PlagiGuard' when NODE_ENV=test"
        );
      }
    }

    await mongoose.connect(mongoURI, connectionOptions);

    console.log("MongoDB connected successfully");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    throw error;
  }
};

module.exports = connectDB;

