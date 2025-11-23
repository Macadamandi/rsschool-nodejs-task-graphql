import type { PrismaClient, User } from '@prisma/client';

export const userTypeResolvers = {
  profile: (parent: User, _args: unknown, { prisma }: { prisma: PrismaClient }) =>
    prisma.profile.findUnique({ where: { userId: parent.id } }) ?? null,

  posts: (parent: User, _args: unknown, { prisma }: { prisma: PrismaClient }) =>
    prisma.post.findMany({ where: { authorId: parent.id } }),

  userSubscribedTo: async (
    parent: User,
    _args: unknown,
    { prisma }: { prisma: PrismaClient },
  ) => {
    const subs = await prisma.subscribersOnAuthors.findMany({
      where: { subscriberId: parent.id },
    });
    if (!subs.length) return [];
    const authorIds = subs.map((s) => s.authorId);
    return prisma.user.findMany({ where: { id: { in: authorIds } } });
  },

  subscribedToUser: async (
    parent: User,
    _args: unknown,
    { prisma }: { prisma: PrismaClient },
  ) => {
    const subs = await prisma.subscribersOnAuthors.findMany({
      where: { authorId: parent.id },
    });
    if (!subs.length) return [];
    const userIds = subs.map((s) => s.subscriberId);
    return prisma.user.findMany({ where: { id: { in: userIds } } });
  },
};
