import mongoose from "mongoose";

import { getServerEnv } from "@/lib/env";

// Keep the connection promise scoped to this bundle so every API route connects its own Mongoose instance
let cachedPromise = null;

export async function connectDB() {
  const { readyState } = mongoose.connection;

  if (readyState === 1) {
    return mongoose;
  }

  // Clear stale promise if MongoDB disconnected so the next call reconnects cleanly
  if (readyState !== 2) {
    cachedPromise = null;
  }

  const uri = getServerEnv("MONGODB_URI");
  if (!uri) {
    throw new Error("MONGODB_URI is missing in your .env file.");
  }

  if (!cachedPromise) {
    cachedPromise = mongoose
      .connect(uri, { serverSelectionTimeoutMS: 8000 })
      .catch((error) => {
        cachedPromise = null;
        throw error;
      });
  }

  await cachedPromise;
  return mongoose;
}
