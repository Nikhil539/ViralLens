import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/library.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../errors/AppError.js";
import { env } from "../../config/env.js";
import type { PublicUser } from "../../types/api.js";
import type { SignupInput, LoginInput } from "./auth.schema.js";

const SALT_ROUNDS = 12;

function toPublicUser(user_details: {
  id: string;
  email: string;
  createdAt: Date;
}): PublicUser {
  return {
    id: user_details.id,
    email: user_details.email,
    createdAt: user_details.createdAt.toISOString(),
  };
}

function generateToken(userId: string): string {
  return jwt.sign({ userId }, env.JWT_SECRET, { expiresIn: "7d" });
}

export async function signupUser(input: SignupInput): Promise<{ user: PublicUser; token: string }> {
  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

  try {
    const user_details = await prisma.user_details.create({
      data: {
        email: input.email,
        passwordHash,
      },
      select: {
        id: true,
        email: true,
        createdAt: true,
      },
    });

    const token = generateToken(user_details.id);
    return { user: toPublicUser(user_details), token };
  } catch (error) {
    if (error instanceof PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, "CONFLICT", "Email already registered");
    }

    throw error;
  }
}

export async function loginUser(input: LoginInput): Promise<{ user: PublicUser; token: string }> {
  const user_details = await prisma.user_details.findUnique({
    where: { email: input.email },
  });

  if (!user_details) {
    throw new AppError(401, "UNAUTHORIZED", "Invalid email or password");
  }

  const isValidPassword = await bcrypt.compare(input.password, user_details.passwordHash);

  if (!isValidPassword) {
    throw new AppError(401, "UNAUTHORIZED", "Invalid email or password");
  }

  const token = generateToken(user_details.id);
  return { user: toPublicUser(user_details), token };
}
