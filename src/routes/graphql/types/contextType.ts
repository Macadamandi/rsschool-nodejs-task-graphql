import DataLoader from 'dataloader';
import {
  PrismaClient,
  User,
  Post,
  MemberType,
  SubscribersOnAuthors,
} from '@prisma/client';
import { ProfileWithMember } from './profileWithMember.js';

export type Context = {
  prisma: PrismaClient;
  loaders: {
    usersById: DataLoader<string, User | null>;
    postsByAuthor: DataLoader<string, Post[]>;
    profilesByUser: DataLoader<string, ProfileWithMember | null>;
    memberTypesById: DataLoader<string, MemberType | null>;
    subscriptionsBySubscriber: DataLoader<string, SubscribersOnAuthors[]>;
    subscriptionsByAuthor: DataLoader<string, SubscribersOnAuthors[]>;
  };
  user?: User | null;
};
