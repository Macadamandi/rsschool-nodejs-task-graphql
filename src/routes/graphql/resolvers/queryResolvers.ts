import type { PrismaClient } from '@prisma/client';

export const rootQueryResolvers = {
  memberTypes: (_parent: unknown, _args: unknown, { prisma }: { prisma: PrismaClient }) =>
    prisma.memberType.findMany(),

  memberType: (
    _parent: unknown,
    args: { id: string },
    { prisma }: { prisma: PrismaClient },
  ) => prisma.memberType.findUnique({ where: { id: args.id } }),

  users: async (_parent: unknown, _args: unknown, { prisma }: { prisma: PrismaClient }) =>
    prisma.user.findMany({
      include: {
        profile: true,
        userSubscribedTo: true,
        subscribedToUser: true,
      },
    }),

  user: (_parent: unknown, args: { id: string }, { prisma }: { prisma: PrismaClient }) =>
    prisma.user.findUnique({ where: { id: args.id }, include: { profile: true } }),

  posts: (_parent: unknown, _args: unknown, { prisma }: { prisma: PrismaClient }) =>
    prisma.post.findMany(),

  post: (_parent: unknown, args: { id: string }, { prisma }: { prisma: PrismaClient }) =>
    prisma.post.findUnique({ where: { id: args.id } }),

  profiles: (_parent: unknown, _args: unknown, { prisma }: { prisma: PrismaClient }) =>
    prisma.profile.findMany(),

  profile: (
    _parent: unknown,
    args: { id: string },
    { prisma }: { prisma: PrismaClient },
  ) => prisma.profile.findUnique({ where: { id: args.id } }),
};
