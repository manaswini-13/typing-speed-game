import { createSchema } from 'graphql-yoga';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey';

export interface GraphQLContext {
  prisma: PrismaClient;
  userId: string | null;
}

export const typeDefs = /* GraphQL */ `
  type User {
    id: ID!
    username: String!
    email: String!
  }

  type Game {
    id: ID!
    score: Float!
    accuracy: Float!
    wrongAttempts: Int!
    penaltyTime: Float!
    createdAt: String!
  }

  type LeaderboardEntry {
    id: ID!
    username: String!
    bestScore: Float!
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type Query {
    me: User
    leaderboard(limit: Int): [LeaderboardEntry!]!
    userBestScore: Float
    userGames: [Game!]!
  }

  type Mutation {
    signup(username: String!, email: String!, password: String!): AuthPayload!
    login(email: String!, password: String!): AuthPayload!
    saveGame(score: Float!, accuracy: Float!, wrongAttempts: Int!, penaltyTime: Float!): Game!
  }
`;

export const resolvers = {
  Query: {
    me: async (_: any, __: any, ctx: GraphQLContext) => {
      if (!ctx.userId) return null;
      return ctx.prisma.user.findUnique({ where: { id: ctx.userId } });
    },
    leaderboard: async (_: any, args: { limit?: number }, ctx: GraphQLContext) => {
      const limit = args.limit || 5;
      const users = await ctx.prisma.user.findMany({
        include: {
          games: {
            orderBy: { score: 'asc' },
            take: 1,
          },
        },
      });

      return users
        .filter((user) => user.games.length > 0)
        .map((user) => ({
          id: user.id,
          username: user.username,
          bestScore: user.games[0].score,
        }))
        .sort((a, b) => a.bestScore - b.bestScore)
        .slice(0, limit);
    },

    userBestScore: async (_: any, __: any, ctx: GraphQLContext) => {
      if (!ctx.userId) return null;

      const bestGame = await ctx.prisma.game.findFirst({
        where: { userId: ctx.userId },
        orderBy: { score: 'asc' },
      });

      return bestGame ? bestGame.score : null;
    },

    userGames: async (_: any, __: any, ctx: GraphQLContext) => {
      if (!ctx.userId) {
        throw new Error('Unauthorized');
      }

      const games = await ctx.prisma.game.findMany({
        where: { userId: ctx.userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
      });

      return games.map((g) => ({
        ...g,
        createdAt: g.createdAt.toISOString(),
      }));
    },
  },

  Mutation: {
    signup: async (_: any, args: { username: string; email: string; password: string }, ctx: GraphQLContext) => {
      const existingUser = await ctx.prisma.user.findUnique({ where: { email: args.email } });
      if (existingUser) {
        throw new Error('Email already registered');
      }

      const hashedPassword = await bcrypt.hash(args.password, 10);
      const user = await ctx.prisma.user.create({
        data: {
          username: args.username,
          email: args.email,
          password: hashedPassword,
        },
      });

      const token = jwt.sign({ userId: user.id }, JWT_SECRET);
      return { token, user };
    },

    login: async (_: any, args: { email: string; password: string }, ctx: GraphQLContext) => {
      const user = await ctx.prisma.user.findUnique({ where: { email: args.email } });
      if (!user) {
        throw new Error('Invalid email or password');
      }

      const valid = await bcrypt.compare(args.password, user.password);
      if (!valid) {
        throw new Error('Invalid email or password');
      }

      const token = jwt.sign({ userId: user.id }, JWT_SECRET);
      return { token, user };
    },

    saveGame: async (
  _: any,
  args: { score: number; accuracy: number; wrongAttempts: number; penaltyTime: number },
  ctx: GraphQLContext
) => {
  if (!ctx.userId) {
    throw new Error('Unauthorized');
  }

  const game = await ctx.prisma.game.create({
    data: {
      userId: ctx.userId,
      score: args.score,
      accuracy: args.accuracy,
      wrongAttempts: args.wrongAttempts,
      penaltyTime: args.penaltyTime,
    },
  });

  return {
    ...game,
    createdAt: game.createdAt.toISOString(),
  };
},
  },
};

// Export the executable schema instance expected by index.ts
export const schema = createSchema({
  typeDefs,
  resolvers,
});