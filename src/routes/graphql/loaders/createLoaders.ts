import DataLoader from 'dataloader';
import {
  PrismaClient,
  User,
  Post,
  MemberType,
  SubscribersOnAuthors,
} from '@prisma/client';
import { ProfileWithMember } from '../types/profileWithMember.js';

export function createLoaders(prisma: PrismaClient) {
  const usersById = new DataLoader<string, User | null>(async (ids) => {
    const rows = await prisma.user.findMany({ where: { id: { in: ids as string[] } } });
    const map = new Map(rows.map((r) => [r.id, r]));
    return (ids as string[]).map((id) => map.get(id) ?? null);
  });

  const postsByAuthor = new DataLoader<string, Post[]>(async (authorIds) => {
    const rows = await prisma.post.findMany({
      where: { authorId: { in: authorIds as string[] } },
    });
    const map = new Map<string, Post[]>();
    (authorIds as string[]).forEach((id) => map.set(id, []));
    rows.forEach((r) => {
      const arr = map.get(r.authorId) || [];
      arr.push(r);
      map.set(r.authorId, arr);
    });
    return (authorIds as string[]).map((id) => map.get(id) || []);
  });

  const profilesByUser = new DataLoader<string, ProfileWithMember | null>(
    async (userIds) => {
      const rows = await prisma.profile.findMany({
        where: { userId: { in: userIds as string[] } },
      });
      const map = new Map(rows.map((r) => [r.userId, r as ProfileWithMember]));
      return (userIds as string[]).map((id) => map.get(id) ?? null);
    },
  );

  const memberTypesById = new DataLoader<string, MemberType | null>(async (ids) => {
    const rows = await prisma.memberType.findMany({
      where: { id: { in: ids as string[] } },
    });
    const map = new Map(rows.map((r) => [r.id, r]));
    return (ids as string[]).map((id) => map.get(id) ?? null);
  });

  const subscriptionsBySubscriber = new DataLoader<string, SubscribersOnAuthors[]>(
    async (subscriberIds) => {
      const rows = await prisma.subscribersOnAuthors.findMany({
        where: { subscriberId: { in: subscriberIds as string[] } },
      });
      const map = new Map<string, SubscribersOnAuthors[]>();
      (subscriberIds as string[]).forEach((id) => map.set(id, []));
      rows.forEach((r) => {
        const arr = map.get(r.subscriberId) || [];
        arr.push(r);
        map.set(r.subscriberId, arr);
      });
      return (subscriberIds as string[]).map((id) => map.get(id) || []);
    },
  );

  const subscriptionsByAuthor = new DataLoader<string, SubscribersOnAuthors[]>(
    async (authorIds) => {
      const rows = await prisma.subscribersOnAuthors.findMany({
        where: { authorId: { in: authorIds as string[] } },
      });
      const map = new Map<string, SubscribersOnAuthors[]>();
      (authorIds as string[]).forEach((id) => map.set(id, []));
      rows.forEach((r) => {
        const arr = map.get(r.authorId) || [];
        arr.push(r);
        map.set(r.authorId, arr);
      });
      return (authorIds as string[]).map((id) => map.get(id) || []);
    },
  );

  return {
    usersById,
    postsByAuthor,
    profilesByUser,
    memberTypesById,
    subscriptionsBySubscriber,
    subscriptionsByAuthor,
  };
}
