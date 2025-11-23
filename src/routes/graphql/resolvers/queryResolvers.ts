import type { PrismaClient } from '@prisma/client';

export const rootQueryResolvers = {
  memberTypes: (_p: unknown, _a: unknown, { prisma }: { prisma: PrismaClient }) =>
    prisma.memberType.findMany(),

  memberType: (_p: unknown, args: { id: string }, { prisma }: { prisma: PrismaClient }) =>
    prisma.memberType.findUnique({ where: { id: args.id } }) ?? null,

  users: async (_p: unknown, _a: unknown, { prisma }: { prisma: PrismaClient }) => {
    const allUsers = await prisma.user.findMany({
      include: {
        profile: true,
        posts: true,
        userSubscribedTo: true,
        subscribedToUser: true,
      },
    });
    return allUsers.map((u) => ({
      ...u,
      profile: u.profile ?? null,
      posts: u.posts ?? [],
      userSubscribedTo: u.userSubscribedTo ?? [],
      subscribedToUser: u.subscribedToUser ?? [],
    }));
  },

  user: async (
    _p: unknown,
    args: { id: string },
    { prisma }: { prisma: PrismaClient },
  ) => {
    const u = await prisma.user.findUnique({
      where: { id: args.id },
      include: {
        profile: true,
        posts: true,
        userSubscribedTo: true,
        subscribedToUser: true,
      },
    });
    if (!u) return null;
    return {
      ...u,
      profile: u.profile ?? null,
      posts: u.posts ?? [],
      userSubscribedTo: u.userSubscribedTo ?? [],
      subscribedToUser: u.subscribedToUser ?? [],
    };
  },

  posts: (_p: unknown, _a: unknown, { prisma }: { prisma: PrismaClient }) =>
    prisma.post.findMany(),

  post: (_p: unknown, args: { id: string }, { prisma }: { prisma: PrismaClient }) =>
    prisma.post.findUnique({ where: { id: args.id } }) ?? null,

  profiles: (_p: unknown, _a: unknown, { prisma }: { prisma: PrismaClient }) =>
    prisma.profile.findMany(),

  profile: (_p: unknown, args: { id: string }, { prisma }: { prisma: PrismaClient }) =>
    prisma.profile.findUnique({ where: { id: args.id } }) ?? null,
};
