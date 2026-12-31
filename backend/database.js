require("dotenv").config();

process.env.FIRESTORE_EMULATOR_HOST =
  process.env.FIRESTORE_EMULATOR_HOST || "localhost:4588";

const { Firestore } = require("@google-cloud/firestore");

const db = new Firestore({
  projectId: "floci-local"
});

module.exports = db;