import bcrypt from "bcryptjs";
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/library.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../errors/AppError.js";
import type { PublicUser } from "../../types/api.js";
import type { SignupInput } from "./auth.schema.js";

const SALT_ROUNDS = 12;

function toPublicUser(user: {
  id: string;
  email: string;
  createdAt: Date;
}): PublicUser {
  return {
    id: user.id,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function signupUser(input: SignupInput): Promise<PublicUser> {
  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

  try {
    const user = await prisma.user.create({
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

    return toPublicUser(user);
  } catch (error) {
    if (error instanceof PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, "CONFLICT", "Email already registered");
    }

    throw error;
  }
}
