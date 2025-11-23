import type { PrismaClient, Profile } from '@prisma/client';

export const profileTypeResolvers = {
  memberType: (parent: Profile, _args: unknown, { prisma }: { prisma: PrismaClient }) =>
    prisma.memberType.findUnique({ where: { id: parent.memberTypeId } }),
};
