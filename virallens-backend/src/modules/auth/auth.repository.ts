// Placeholder for auth repository
// This file will contain database access methods for authentication
// Currently, these methods are in auth.service.ts but can be extracted here
// for better separation of concerns

import { prisma } from "../../lib/prisma.js";
import type { PublicUser } from "../../types/api.js";

export async function findUserByEmail(email: string) {
  return prisma.user_details.findUnique({
    where: { email },
  });
}

export async function createUser(email: string, passwordHash: string): Promise<PublicUser> {
  const user = await prisma.user_details.create({
    data: { email, passwordHash },
    select: {
      id: true,
      email: true,
      createdAt: true,
    },
  });
  return {
    id: user.id,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
  };
}
