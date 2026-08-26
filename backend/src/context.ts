import { PrismaClient } from '@prisma/client';
import { verifyToken } from './utils/auth';

export const prisma = new PrismaClient();

export interface GraphQLContext {
  prisma: PrismaClient;
  userId: string | null;
}

export async function createContext(request: Request): Promise<GraphQLContext> {
  const authHeader = request.headers.get('authorization');
  let userId: string | null = null;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const payload = verifyToken(token);
    if (payload) {
      userId = payload.userId;
    }
  }

  return { prisma, userId };
}