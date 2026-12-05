import crypto from "node:crypto";

import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";

import { getServerEnv } from "@/lib/env";

function getJwtSecret() {
  const explicit = getServerEnv("AUTH_SECRET", "JWT_SECRET");
  if (explicit) return explicit;

  const seed = getServerEnv("EMAIL_PASS", "GOOGLE_CLIENT_SECRET", "MONGODB_URI");
  if (!seed) {
    throw new Error("Missing AUTH_SECRET or .env credentials to sign tokens.");
  }
  return crypto.createHmac("sha256", "agent-app-auth-v1").update(seed).digest("hex");
}

export async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password, hashed) {
  return bcrypt.compare(password, hashed);
}

export function createSessionToken(user) {
  return jwt.sign(
    {
      userId: String(user._id),
      email: user.email,
    },
    getJwtSecret(),
    { expiresIn: "7d" },
  );
}

export function getTokenUserId(request) {
  const header = request.headers.get("authorization") || "";
  if (!header.startsWith("Bearer ")) {
    return null;
  }

  const token = header.slice(7).trim();
  if (!token) {
    return null;
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    return decoded && typeof decoded === "object" ? decoded.userId : null;
  } catch {
    return null;
  }
}

export async function sendWelcomeEmail(toEmail, username) {
  const emailUser = getServerEnv("EMAIL_USER");
  const emailPass = getServerEnv("EMAIL_PASS");

  if (!emailUser || !emailPass) {
    return;
  }

  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: emailUser,
        pass: emailPass,
      },
    });

    await transporter.sendMail({
      from: `"Agent App" <${emailUser}>`,
      to: toEmail,
      subject: "Welcome to Agent App",
      text: `Hi ${username}, welcome! Your account is ready.`,
      html: `<p>Hi <strong>${username}</strong>,</p><p>Welcome! Your account is ready.</p>`,
    });
  } catch (error) {
    // Email failure should never block signup
    console.warn("Welcome email could not be sent:", error?.message || error);
  }
}
