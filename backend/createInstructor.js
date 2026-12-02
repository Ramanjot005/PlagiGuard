// javascript
require("dotenv").config({
  path: require("path").join(__dirname, ".env")
});

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");

async function createInstructor() {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is missing from backend/.env");
    }

    const email = "testinstructor@plagiguard.local";
<<<<<<< HEAD
    const password = "Instructor123!";
=======
    const password = process.env.TEST_INSTRUCTOR_PASSWORD;

    if (!password || typeof password !== "string" || !password.trim()) {
      throw new Error(
        "TEST_INSTRUCTOR_PASSWORD is missing from environment or backend/.env"
      );
    }

    await mongoose.connect(process.env.MONGODB_URI);
>>>>>>> 82881dc44365e489da04127a73811fd67b81a6b3

    const passwordHash = await bcrypt.hash(password, 12);

    let user = await User.findOne({ email }).select("+passwordHash");

    if (user) {
      user.name = "Test Instructor";
      user.passwordHash = passwordHash;
      user.role = "instructor";

      await user.save();

      console.log("Test instructor updated.");
    } else {
      await User.create({
        name: "Test Instructor",
        email,
        passwordHash,
        role: "instructor"
      });

      console.log("Test instructor created.");
    }

    console.log("Email:", email);
  } catch (error) {
    console.error("Setup failed:", error.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

createInstructor();
