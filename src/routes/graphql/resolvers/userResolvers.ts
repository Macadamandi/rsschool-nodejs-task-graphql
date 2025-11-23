import type { PrismaClient, User, SubscribersOnAuthors } from '@prisma/client';

export const userTypeResolvers = {
  profile: (parent: User, _args: unknown, { prisma }: { prisma: PrismaClient }) =>
    prisma.profile.findUnique({ where: { userId: parent.id } }),

  posts: (parent: User, _args: unknown, { prisma }: { prisma: PrismaClient }) =>
    prisma.post.findMany({ where: { authorId: parent.id } }),

  userSubscribedTo: async (
    parent: User,
    _args: unknown,
    { prisma }: { prisma: PrismaClient },
  ) => {
    const subs: SubscribersOnAuthors[] = await prisma.subscribersOnAuthors.findMany({
      where: { subscriberId: parent.id },
    });
    const authorIds = subs.map((s) => s.authorId);
    return prisma.user.findMany({ where: { id: { in: authorIds } } });
  },

  subscribedToUser: async (
    parent: User,
    _args: unknown,
    { prisma }: { prisma: PrismaClient },
  ) => {
    const subs: SubscribersOnAuthors[] = await prisma.subscribersOnAuthors.findMany({
      where: { authorId: parent.id },
    });
    const userIds = subs.map((s) => s.subscriberId);
    return prisma.user.findMany({ where: { id: { in: userIds } } });
  },
};
