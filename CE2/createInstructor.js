require("dotenv").config({
  path: require("path").join(__dirname, ".env")
});

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function extractHostsFromMongoUri(mongoUri) {
  const withoutScheme = mongoUri.slice("mongodb://".length);
  const authorityPart = withoutScheme.split("/")[0].split("?")[0];
  const hostsSection = authorityPart.includes("@")
    ? authorityPart.slice(authorityPart.lastIndexOf("@") + 1)
    : authorityPart;

  return hostsSection
    .split(",")
    .map(entry => {
      const trimmed = entry.trim();
      if (!trimmed) return "";
      if (trimmed.startsWith("[")) {
        const endBracket = trimmed.indexOf("]");
        return endBracket !== -1 ? trimmed.slice(0, endBracket + 1).toLowerCase() : "";
      }
      return trimmed.split(":")[0].toLowerCase();
    })
    .filter(Boolean);
}

function extractDbNameFromMongoUri(mongoUri) {
  const withoutScheme = mongoUri.slice("mongodb://".length);
  const slashIndex = withoutScheme.indexOf("/");
  if (slashIndex === -1) return "";
  const afterSlash = withoutScheme.slice(slashIndex + 1);
  return afterSlash.split("?")[0].trim();
}

function assertLocalDevelopmentSeedSafe(env = process.env) {
  if (String(env.NODE_ENV || "").toLowerCase() === "production") {
    throw new Error(
      "Refusing to create a local instructor account when NODE_ENV=production."
    );
  }

  if (env.RENDER || env.RAILWAY_ENVIRONMENT || env.FLY_APP_NAME) {
    throw new Error(
      "Refusing to run local instructor setup in a hosted deployment environment."
    );
  }

  const mongoUri = (env.MONGODB_URI || env.MONGO_URI || "").trim();
  if (!mongoUri) {
    throw new Error("MONGODB_URI is missing from CE2/.env or environment.");
  }

  if (mongoUri.toLowerCase().startsWith("mongodb+srv://")) {
    throw new Error(
      "Refusing to run against a remote mongodb+srv:// cluster. Configure a local mongodb:// URI."
    );
  }

  if (!mongoUri.toLowerCase().startsWith("mongodb://")) {
    throw new Error("MONGODB_URI must use the local mongodb:// scheme.");
  }

  const hosts = extractHostsFromMongoUri(mongoUri);
  if (hosts.length === 0 || hosts.some(host => !LOCAL_HOSTS.has(host))) {
    throw new Error(
      "Refusing to run against a non-local MongoDB host. Only localhost, 127.0.0.1, or ::1 are permitted."
    );
  }

  const dbName = extractDbNameFromMongoUri(mongoUri);
  if (!dbName) {
    throw new Error("MONGODB_URI must specify a local database name.");
  }

  if (/prod/i.test(dbName)) {
    throw new Error(
      `Refusing to run against database "${dbName}" because its name indicates a production database.`
    );
  }

  return { mongoUri, dbName, hosts };
}

function getInstructorSeedConfig(env = process.env) {
  const rawEmail = env.INSTRUCTOR_EMAIL;
  const rawPassword = env.INSTRUCTOR_PASSWORD || env.TEST_INSTRUCTOR_PASSWORD;
  const rawName = env.INSTRUCTOR_NAME;

  if (typeof rawEmail !== "string" || !rawEmail.trim()) {
    throw new Error(
      "INSTRUCTOR_EMAIL is missing. Set INSTRUCTOR_EMAIL in CE2/.env or environment variables."
    );
  }

  const email = rawEmail.trim().toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    throw new Error("INSTRUCTOR_EMAIL must be a valid email address.");
  }

  if (typeof rawPassword !== "string" || !rawPassword.trim()) {
    throw new Error(
      "INSTRUCTOR_PASSWORD is missing. Set INSTRUCTOR_PASSWORD in CE2/.env or environment variables."
    );
  }

  if (rawPassword.length < 8) {
    throw new Error("INSTRUCTOR_PASSWORD must be at least 8 characters long.");
  }

  const name =
    typeof rawName === "string" && rawName.trim()
      ? rawName.trim()
      : "Local Instructor";

  return { name, email, password: rawPassword };
}

async function seedLocalInstructor(env = process.env, options = {}) {
  const { mongoUri } = assertLocalDevelopmentSeedSafe(env);
  const { name, email, password } = getInstructorSeedConfig(env);

  const shouldManageConnection = mongoose.connection.readyState === 0;
  if (shouldManageConnection) {
    await mongoose.connect(mongoUri, options);
  }

  try {
    const connectedHost = String(mongoose.connection.host || "").toLowerCase();
    if (
      !LOCAL_HOSTS.has(connectedHost) ||
      connectedHost.endsWith(".mongodb.net")
    ) {
      throw new Error(
        `Refusing to write to non-local MongoDB host "${connectedHost || "unknown"}".`
      );
    }

    const existingUser = await User.findOne({ email }).lean();
    if (existingUser) {
      if (existingUser.role === "instructor") {
        return {
          created: false,
          duplicate: true,
          email,
          role: existingUser.role
        };
      }

      throw new Error(
        `An account already exists for ${email} with role "${existingUser.role}". Duplicate or role-overwriting accounts are blocked.`
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const createdUser = await User.create({
      name,
      email,
      passwordHash,
      role: "instructor"
    });

    return {
      created: true,
      duplicate: false,
      id: createdUser._id.toString(),
      email: createdUser.email,
      role: createdUser.role
    };
  } catch (error) {
    if (error && error.code === 11000) {
      throw new Error(
        `An account with email ${email} already exists. Duplicate instructor accounts are not allowed.`
      );
    }
    throw error;
  } finally {
    if (shouldManageConnection && mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

async function main() {
  try {
    const result = await seedLocalInstructor(process.env);
    if (result.duplicate) {
      console.log(
        `Instructor account already exists for ${result.email}. Skipping creation.`
      );
      return;
    }

    console.log("Local instructor account created successfully.");
    console.log(`Email: ${result.email}`);
    console.log(`Role: ${result.role}`);
  } catch (error) {
    console.error("Local instructor setup failed:", error.message);
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  assertLocalDevelopmentSeedSafe,
  getInstructorSeedConfig,
  seedLocalInstructor
};
