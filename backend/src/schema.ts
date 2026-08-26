import { createSchema } from 'graphql-yoga';
import { GraphQLContext } from './context';
import { hashPassword, comparePassword, generateToken } from './utils/auth';

const typeDefs = /* GraphQL */ `
  type User {
    id: ID!
    username: String!
    email: String!
    createdAt: String!
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type Game {
    id: ID!
    score: Float!
    accuracy: Float!
    createdAt: String!
    user: User!
  }

  type LeaderboardEntry {
    id: ID!
    username: String!
    bestScore: Float!
  }

  type Query {
    me: User
    leaderboard(limit: Int): [LeaderboardEntry!]!
    userBestScore: Float
  }

  type Mutation {
    signup(username: String!, email: String!, password: String!): AuthPayload!
    login(email: String!, password: String!): AuthPayload!
    saveGame(score: Float!, accuracy: Float!): Game!
  }
`;

const resolvers = {
  Query: {
    me: async (_: any, __: any, ctx: GraphQLContext) => {
      if (!ctx.userId) return null;
      return ctx.prisma.user.findUnique({ where: { id: ctx.userId } });
    },

    leaderboard: async (_: any, args: { limit?: number }, ctx: GraphQLContext) => {
  const take = args.limit || 10;
  
  // Fetch users with their top game scores
  const usersWithGames = await ctx.prisma.user.findMany({
    where: {
      games: {
        some: {},
      },
    },
    select: {
      id: true,
      username: true,
      games: {
        orderBy: {
          score: 'asc',
        },
        take: 1,
        select: {
          score: true,
        },
      },
    },
  });

  const formatted = usersWithGames.map((user) => ({
    id: user.id,
    username: user.username,
    bestScore: user.games[0]?.score || 0,
  }));

  return formatted
    .sort((a, b) => a.bestScore - b.bestScore)
    .slice(0, take);
},

    userBestScore: async (_: any, __: any, ctx: GraphQLContext) => {
      if (!ctx.userId) return null;
      const bestGame = await ctx.prisma.game.findFirst({
        where: { userId: ctx.userId },
        orderBy: { score: 'asc' },
      });
      return bestGame ? bestGame.score : null;
    },
  },

  Mutation: {
    signup: async (_: any, args: { username: string; email: string; password: string }, ctx: GraphQLContext) => {
      const { username, email, password } = args;

      if (!username || !email || !password) {
        throw new Error('All fields are required.');
      }
      if (password.length < 6) {
        throw new Error('Password must be at least 6 characters long.');
      }

      const existing = await ctx.prisma.user.findFirst({
        where: { OR: [{ email }, { username }] },
      });

      if (existing) {
        throw new Error('Username or email already in use.');
      }

      const hashedPassword = await hashPassword(password);
      const user = await ctx.prisma.user.create({
        data: { username, email, password: hashedPassword },
      });

      const token = generateToken(user.id);
      return { token, user };
    },

    login: async (_: any, args: { email: string; password: string }, ctx: GraphQLContext) => {
      const { email, password } = args;
      const user = await ctx.prisma.user.findUnique({ where: { email } });

      if (!user) {
        throw new Error('Invalid email or password.');
      }

      const valid = await comparePassword(password, user.password);
      if (!valid) {
        throw new Error('Invalid email or password.');
      }

      const token = generateToken(user.id);
      return { token, user };
    },

    saveGame: async (_: any, args: { score: number; accuracy: number }, ctx: GraphQLContext) => {
      if (!ctx.userId) {
        throw new Error('Unauthorized: Please login to save your score.');
      }

      if (args.score <= 0) {
        throw new Error('Invalid game score.');
      }

      return ctx.prisma.game.create({
        data: {
          score: args.score,
          accuracy: args.accuracy,
          userId: ctx.userId,
        },
        include: { user: true },
      });
    },
  },
};

export const schema = createSchema({
  typeDefs,
  resolvers,
});