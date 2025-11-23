import type { PrismaClient, User } from '@prisma/client';

export const mutationsResolvers = {
  createUser: async (
    _parent: unknown,
    args: { dto: { name: string; balance: number } },
    { prisma }: { prisma: PrismaClient },
  ) => prisma.user.create({ data: args.dto }),

  createProfile: async (
    _parent: unknown,
    args: {
      dto: {
        isMale: boolean;
        yearOfBirth: number;
        userId?: string;
        memberTypeId: string;
      };
    },
    { prisma, user }: { prisma: PrismaClient; user?: User | null },
  ) => {
    const userId = args.dto.userId ?? user?.id;
    if (!userId) throw new Error('Not authenticated');

    return prisma.profile.create({
      data: {
        isMale: args.dto.isMale,
        yearOfBirth: args.dto.yearOfBirth,
        userId,
        memberTypeId: args.dto.memberTypeId,
      },
    });
  },

  createPost: async (
    _parent: unknown,
    args: { dto: { title: string; content: string; authorId: string } },
    { prisma }: { prisma: PrismaClient },
  ) => prisma.post.create({ data: args.dto }),

  changePost: (
    _parent: unknown,
    args: { id: string; dto: { title?: string; content?: string } },
    { prisma }: { prisma: PrismaClient },
  ) => prisma.post.update({ where: { id: args.id }, data: args.dto }),

  changeProfile: (
    _parent: unknown,
    args: {
      id: string;
      dto: { isMale?: boolean; yearOfBirth?: number; memberTypeId?: string };
    },
    { prisma }: { prisma: PrismaClient },
  ) => prisma.profile.update({ where: { id: args.id }, data: args.dto }),

  changeUser: (
    _parent: unknown,
    args: { id: string; dto: { name?: string; balance?: number } },
    { prisma }: { prisma: PrismaClient },
  ) => prisma.user.update({ where: { id: args.id }, data: args.dto }),

  deleteUser: (
    _parent: unknown,
    args: { id: string },
    { prisma }: { prisma: PrismaClient },
  ) => prisma.user.delete({ where: { id: args.id } }).then(() => 'ok'),

  deletePost: (
    _parent: unknown,
    args: { id: string },
    { prisma }: { prisma: PrismaClient },
  ) => prisma.post.delete({ where: { id: args.id } }).then(() => 'ok'),

  deleteProfile: (
    _parent: unknown,
    args: { id: string },
    { prisma }: { prisma: PrismaClient },
  ) => prisma.profile.delete({ where: { id: args.id } }).then(() => 'ok'),

  subscribeTo: (
    _parent: unknown,
    args: { userId: string; authorId: string },
    { prisma }: { prisma: PrismaClient },
  ) =>
    prisma.subscribersOnAuthors
      .create({ data: { subscriberId: args.userId, authorId: args.authorId } })
      .then(() => 'ok'),

  unsubscribeFrom: (
    _parent: unknown,
    args: { userId: string; authorId: string },
    { prisma }: { prisma: PrismaClient },
  ) =>
    prisma.subscribersOnAuthors
      .deleteMany({ where: { subscriberId: args.userId, authorId: args.authorId } })
      .then(() => 'ok'),
};
