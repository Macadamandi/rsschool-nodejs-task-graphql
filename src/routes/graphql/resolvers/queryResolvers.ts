import type { PrismaClient } from '@prisma/client';

export const rootQueryResolvers = {
  memberTypes: (_parent: unknown, _args: unknown, { prisma }: { prisma: PrismaClient }) =>
    prisma.memberType.findMany(),

  memberType: (
    _parent: unknown,
    args: { id: string },
    { prisma }: { prisma: PrismaClient },
  ) => prisma.memberType.findUnique({ where: { id: args.id } }),

  users: async (
    _parent: unknown,
    _args: unknown,
    { prisma }: { prisma: PrismaClient },
  ) => {
    const allUsers = await prisma.user.findMany({
      include: {
        profile: true,
        posts: true,
        userSubscribedTo: true,
        subscribedToUser: true,
      },
    });
    return allUsers.map((u) => ({ ...u, profile: u.profile || null }));
  },

  user: async (
    _parent: unknown,
    args: { id: string },
    { prisma }: { prisma: PrismaClient },
  ) => {
    const user = await prisma.user.findUnique({
      where: { id: args.id },
      include: {
        profile: true,
        posts: true,
        userSubscribedTo: true,
        subscribedToUser: true,
      },
    });
    if (!user) return null;
    return { ...user, profile: user.profile || null };
  },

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
