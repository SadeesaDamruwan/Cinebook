const path = require("path");
const crypto = require("crypto");
const readline = require("readline");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const User = require("../models/User");

const VALID_ROLES = new Set(["admin", "moderator"]);

function createPrompt() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const ask = (question) =>
    new Promise((resolve) => rl.question(question, (answer) => resolve(answer.trim())));
  return { rl, ask };
}

async function run() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error("ERROR: MONGO_URI is not set in backend/.env");
    process.exit(1);
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  console.log("Connected to MongoDB.\n");

  const [, , argName, argEmail, argPassword, argRole] = process.argv;
  const { rl, ask } = createPrompt();

  try {
    const name = argName || (await ask("Full Name: "));
    const email = (argEmail || (await ask("Admin Email / Username: "))).toLowerCase();
    const password = argPassword || (await ask("Password (min 8 chars): "));
    const roleInput = (argRole || (await ask("Role (admin/moderator) [admin]: ")) || "admin").toLowerCase();

    if (!name || !email || password.length < 8) {
      console.error("\nError: Name, email/username, and a password of at least 8 characters are required.");
      process.exitCode = 1;
      return;
    }

    if (!VALID_ROLES.has(roleInput)) {
      console.error('\nError: Role must be "admin" or "moderator".');
      process.exitCode = 1;
      return;
    }

    if (!argPassword) {
      const confirm = await ask("Confirm Password: ");
      if (confirm !== password) {
        console.error("\nError: Passwords do not match.");
        process.exitCode = 1;
        return;
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const existing = await User.findOne({ email });

    if (existing) {
      existing.name = name;
      existing.passwordHash = passwordHash;
      existing.role = roleInput;
      existing.isActive = true;
      await existing.save();
      console.log(`\nUpdated existing ${roleInput} user in MongoDB:`);
      console.log(`  ID   : ${existing.id}`);
      console.log(`  Name : ${existing.name}`);
      console.log(`  Email: ${existing.email}`);
      console.log(`  Role : ${existing.role}`);
    } else {
      const user = await User.create({
        id: crypto.randomUUID(),
        name,
        email,
        passwordHash,
        role: roleInput,
        isActive: true,
      });
      console.log(`\nCreated new ${roleInput} user in MongoDB:`);
      console.log(`  ID   : ${user.id}`);
      console.log(`  Name : ${user.name}`);
      console.log(`  Email: ${user.email}`);
      console.log(`  Role : ${user.role}`);
    }
  } finally {
    rl.close();
    await mongoose.disconnect();
  }
}

run().catch(async (err) => {
  console.error("Failed to create admin user:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
