import { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { createGqlResponseSchema, gqlResponseSchema } from './schemas.js';
import {
  parse,
  validate,
  execute,
  GraphQLSchema,
  GraphQLObjectType,
  GraphQLString,
  GraphQLBoolean,
  GraphQLFloat,
  GraphQLInt,
  GraphQLList,
  GraphQLNonNull,
  GraphQLScalarType,
  GraphQLEnumType,
  GraphQLInputObjectType,
  Kind,
  type GraphQLResolveInfo,
  type DocumentNode,
  type ExecutionResult,
  type GraphQLError,
} from 'graphql';
import depthLimit from 'graphql-depth-limit';
import DataLoader from 'dataloader';
import { parseResolveInfo } from 'graphql-parse-resolve-info';
import type {
  PrismaClient,
  User,
  Post,
  Profile,
  MemberType,
  SubscribersOnAuthors,
} from '@prisma/client';

type ProfileWithMember = Profile & { memberType?: MemberType | null };
type UserWithRelations = User &
  Partial<{
    profile: ProfileWithMember | null;
    userSubscribedTo: SubscribersOnAuthors[];
    subscribedToUser: SubscribersOnAuthors[];
  }>;

type Context = {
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

const UUIDScalar = new GraphQLScalarType({
  name: 'UUID',
  description: 'UUID scalar represented as String',
  serialize(value) {
    return String(value);
  },
  parseValue(value) {
    return String(value);
  },
  parseLiteral(ast) {
    if (ast.kind === Kind.STRING || ast.kind === Kind.ENUM) return ast.value;
    return null;
  },
});

const MemberTypeIdEnum = new GraphQLEnumType({
  name: 'MemberTypeId',
  values: {
    BASIC: { value: 'BASIC' },
    BUSINESS: { value: 'BUSINESS' },
  },
});

const MemberTypeType = new GraphQLObjectType({
  name: 'MemberType',
  fields: {
    id: { type: new GraphQLNonNull(MemberTypeIdEnum) },
    discount: { type: new GraphQLNonNull(GraphQLFloat) },
    postsLimitPerMonth: { type: new GraphQLNonNull(GraphQLFloat) },
  },
});

const PostType = new GraphQLObjectType({
  name: 'Post',
  fields: {
    id: { type: new GraphQLNonNull(UUIDScalar) },
    title: { type: new GraphQLNonNull(GraphQLString) },
    content: { type: new GraphQLNonNull(GraphQLString) },
  },
});

const ProfileType = new GraphQLObjectType({
  name: 'Profile',
  fields: () => ({
    id: { type: new GraphQLNonNull(UUIDScalar) },
    isMale: { type: new GraphQLNonNull(GraphQLBoolean) },
    yearOfBirth: { type: new GraphQLNonNull(GraphQLInt) },
    memberType: {
      type: new GraphQLNonNull(MemberTypeType),
      resolve: (parent: ProfileWithMember, _args: unknown, ctx: Context) =>
        ctx.loaders.memberTypesById.load(parent.memberTypeId),
    },
  }),
});

const UserType: GraphQLObjectType = new GraphQLObjectType({
  name: 'User',
  fields: () => ({
    id: { type: new GraphQLNonNull(UUIDScalar) },
    name: { type: new GraphQLNonNull(GraphQLString) },
    balance: { type: new GraphQLNonNull(GraphQLFloat) },
    profile: {
      type: ProfileType,
      resolve: (parent: User, _args: unknown, ctx: Context) =>
        ctx.loaders.profilesByUser.load(parent.id),
    },
    posts: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(PostType))),
      resolve: (parent: User, _args: unknown, ctx: Context) =>
        ctx.loaders.postsByAuthor.load(parent.id),
    },
    userSubscribedTo: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(UserType))),
      resolve: async (parent: User, _args: unknown, ctx: Context) => {
        const subs = await ctx.loaders.subscriptionsBySubscriber.load(parent.id);
        const authorIds = subs.map((s) => s.authorId);
        const users = await Promise.all(
          authorIds.map((id) => ctx.loaders.usersById.load(id)),
        );
        return users.filter((u): u is User => u !== null);
      },
    },
    subscribedToUser: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(UserType))),
      resolve: async (parent: User, _args: unknown, ctx: Context) => {
        const subs = await ctx.loaders.subscriptionsByAuthor.load(parent.id);
        const userIds = subs.map((s) => s.subscriberId);
        const users = await Promise.all(
          userIds.map((id) => ctx.loaders.usersById.load(id)),
        );
        return users.filter((u): u is User => u !== null);
      },
    },
  }),
});

const RootQueryType = new GraphQLObjectType({
  name: 'RootQueryType',
  fields: {
    memberTypes: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(MemberTypeType))),
      resolve: (_p, _a, ctx: Context) => ctx.prisma.memberType.findMany(),
    },
    memberType: {
      type: MemberTypeType,
      args: { id: { type: new GraphQLNonNull(MemberTypeIdEnum) } },
      resolve: (_p, args: { id: string }, ctx: Context) =>
        ctx.prisma.memberType.findUnique({ where: { id: args.id } }),
    },
    users: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(UserType))),
      resolve: async (_p, _a, ctx: Context, info: GraphQLResolveInfo) => {
        const parsed = parseResolveInfo(info);
        const userFields =
          typeof parsed === 'object' &&
          parsed !== null &&
          'fieldsByTypeName' in parsed &&
          parsed.fieldsByTypeName
            ? (parsed.fieldsByTypeName as Record<string, Record<string, unknown>>)['User']
            : undefined;
        const needProfile = Boolean(userFields && 'profile' in userFields);
        const needUserSubscribedTo = Boolean(
          userFields && 'userSubscribedTo' in userFields,
        );
        const needSubscribedToUser = Boolean(
          userFields && 'subscribedToUser' in userFields,
        );
        const include: {
          profile?: boolean | { include?: { memberType?: boolean } };
          userSubscribedTo?: boolean;
          subscribedToUser?: boolean;
        } = {};
        if (needProfile) include.profile = true;
        if (needUserSubscribedTo) include.userSubscribedTo = true;
        if (needSubscribedToUser) include.subscribedToUser = true;
        const users = (await ctx.prisma.user.findMany({
          include,
        })) as UserWithRelations[];
        users.forEach((u) => ctx.loaders.usersById.prime(u.id, u));
        if (needProfile) {
          users.forEach((u) =>
            ctx.loaders.profilesByUser.prime(
              u.id,
              (u.profile as ProfileWithMember) ?? null,
            ),
          );
        }
        if (needUserSubscribedTo) {
          users.forEach((u) =>
            ctx.loaders.subscriptionsBySubscriber.prime(u.id, u.userSubscribedTo ?? []),
          );
        }
        if (needSubscribedToUser) {
          users.forEach((u) =>
            ctx.loaders.subscriptionsByAuthor.prime(u.id, u.subscribedToUser ?? []),
          );
        }
        return users;
      },
    },
    user: {
      type: UserType,
      args: { id: { type: new GraphQLNonNull(UUIDScalar) } },
      resolve: (_p, args: { id: string }, ctx: Context) =>
        ctx.loaders.usersById.load(args.id),
    },
    posts: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(PostType))),
      resolve: (_p, _a, ctx: Context) => ctx.prisma.post.findMany(),
    },
    post: {
      type: PostType,
      args: { id: { type: new GraphQLNonNull(UUIDScalar) } },
      resolve: (_p, args: { id: string }, ctx: Context) =>
        ctx.prisma.post.findUnique({ where: { id: args.id } }),
    },
    profiles: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(ProfileType))),
      resolve: (_p, _a, ctx: Context) =>
        ctx.prisma.profile.findMany({
          include: {
          },
        }),
    },
    profile: {
      type: ProfileType,
      args: { id: { type: new GraphQLNonNull(UUIDScalar) } },
      resolve: (_p, args: { id: string }, ctx: Context) =>
        ctx.prisma.profile.findUnique({
          where: { id: args.id },
        }),
    },
  },
});

const CreateUserInput = new GraphQLInputObjectType({
  name: 'CreateUserInput',
  fields: {
    name: { type: new GraphQLNonNull(GraphQLString) },
    balance: { type: new GraphQLNonNull(GraphQLFloat) },
  },
});

const ChangeUserInput = new GraphQLInputObjectType({
  name: 'ChangeUserInput',
  fields: {
    name: { type: GraphQLString },
    balance: { type: GraphQLFloat },
  },
});

const CreateProfileInput = new GraphQLInputObjectType({
  name: 'CreateProfileInput',
  fields: {
    isMale: { type: new GraphQLNonNull(GraphQLBoolean) },
    yearOfBirth: { type: new GraphQLNonNull(GraphQLInt) },
    userId: { type: new GraphQLNonNull(UUIDScalar) },
    memberTypeId: { type: new GraphQLNonNull(MemberTypeIdEnum) },
  },
});

const ChangeProfileInput = new GraphQLInputObjectType({
  name: 'ChangeProfileInput',
  fields: {
    isMale: { type: GraphQLBoolean },
    yearOfBirth: { type: GraphQLInt },
    memberTypeId: { type: MemberTypeIdEnum },
  },
});

const CreatePostInput = new GraphQLInputObjectType({
  name: 'CreatePostInput',
  fields: {
    title: { type: new GraphQLNonNull(GraphQLString) },
    content: { type: new GraphQLNonNull(GraphQLString) },
    authorId: { type: new GraphQLNonNull(UUIDScalar) },
  },
});

const ChangePostInput = new GraphQLInputObjectType({
  name: 'ChangePostInput',
  fields: {
    title: { type: GraphQLString },
    content: { type: GraphQLString },
  },
});

const MutationsType = new GraphQLObjectType({
  name: 'Mutations',
  fields: {
    createUser: {
      type: new GraphQLNonNull(UserType),
      args: { dto: { type: new GraphQLNonNull(CreateUserInput) } },
      resolve: async (
        _p,
        args: { dto: { name: string; balance: number } },
        ctx: Context,
      ) => {
        const user = await ctx.prisma.user.create({ data: args.dto });
        ctx.loaders.usersById.prime(user.id, user);
        return user;
      },
    },
    createProfile: {
      type: new GraphQLNonNull(ProfileType),
      args: { dto: { type: new GraphQLNonNull(CreateProfileInput) } },
      resolve: async (
        _p,
        args: {
          dto: {
            isMale: boolean;
            yearOfBirth: number;
            userId?: string;
            memberTypeId: string;
          };
        },
        ctx: Context,
      ) => {
        const userId = args.dto.userId ?? ctx.user?.id;
        if (!userId) {
          throw new Error('Not authenticated');
        }

        const profile = await ctx.prisma.profile.create({
          data: {
            isMale: args.dto.isMale,
            yearOfBirth: args.dto.yearOfBirth,
            userId,
            memberTypeId: args.dto.memberTypeId,
          },
        });
        ctx.loaders.profilesByUser.prime(userId, profile as ProfileWithMember);
        return profile as ProfileWithMember;
      },
    },
    createPost: {
      type: new GraphQLNonNull(PostType),
      args: { dto: { type: new GraphQLNonNull(CreatePostInput) } },
      resolve: async (
        _p,
        args: { dto: { title: string; content: string; authorId: string } },
        ctx: Context,
      ) => {
        const post = await ctx.prisma.post.create({ data: args.dto });
        ctx.loaders.postsByAuthor.clear(args.dto.authorId);
        return post;
      },
    },
    changePost: {
      type: new GraphQLNonNull(PostType),
      args: {
        id: { type: new GraphQLNonNull(UUIDScalar) },
        dto: { type: new GraphQLNonNull(ChangePostInput) },
      },
      resolve: async (
        _p,
        args: { id: string; dto: { title?: string; content?: string } },
        ctx: Context,
      ) => ctx.prisma.post.update({ where: { id: args.id }, data: args.dto }),
    },
    changeProfile: {
      type: new GraphQLNonNull(ProfileType),
      args: {
        id: { type: new GraphQLNonNull(UUIDScalar) },
        dto: { type: new GraphQLNonNull(ChangeProfileInput) },
      },
      resolve: async (
        _p,
        args: {
          id: string;
          dto: { isMale?: boolean; yearOfBirth?: number; memberTypeId?: string };
        },
        ctx: Context,
      ) => {
        const profile = await ctx.prisma.profile.update({
          where: { id: args.id },
          data: args.dto as {
            isMale?: boolean;
            yearOfBirth?: number;
            memberTypeId?: string;
          },
        });
        ctx.loaders.profilesByUser.prime(profile.userId, profile as ProfileWithMember);
        return profile as ProfileWithMember;
      },
    },
    changeUser: {
      type: new GraphQLNonNull(UserType),
      args: {
        id: { type: new GraphQLNonNull(UUIDScalar) },
        dto: { type: new GraphQLNonNull(ChangeUserInput) },
      },
      resolve: async (
        _p,
        args: { id: string; dto: { name?: string; balance?: number } },
        ctx: Context,
      ) => {
        const user = await ctx.prisma.user.update({
          where: { id: args.id },
          data: args.dto as { name?: string; balance?: number },
        });
        ctx.loaders.usersById.clear(args.id);
        ctx.loaders.usersById.prime(args.id, user);
        return user;
      },
    },
    deleteUser: {
      type: new GraphQLNonNull(GraphQLString),
      args: { id: { type: new GraphQLNonNull(UUIDScalar) } },
      resolve: async (_p, args: { id: string }, ctx: Context) => {
        await ctx.prisma.user.delete({ where: { id: args.id } });
        ctx.loaders.usersById.clear(args.id);
        return 'ok';
      },
    },
    deletePost: {
      type: new GraphQLNonNull(GraphQLString),
      args: { id: { type: new GraphQLNonNull(UUIDScalar) } },
      resolve: async (_p, args: { id: string }, ctx: Context) => {
        await ctx.prisma.post.delete({ where: { id: args.id } });
        return 'ok';
      },
    },
    deleteProfile: {
      type: new GraphQLNonNull(GraphQLString),
      args: { id: { type: new GraphQLNonNull(UUIDScalar) } },
      resolve: async (_p, args: { id: string }, ctx: Context) => {
        await ctx.prisma.profile.delete({ where: { id: args.id } });
        return 'ok';
      },
    },
    subscribeTo: {
      type: new GraphQLNonNull(GraphQLString),
      args: {
        userId: { type: new GraphQLNonNull(UUIDScalar) },
        authorId: { type: new GraphQLNonNull(UUIDScalar) },
      },
      resolve: async (_p, args: { userId: string; authorId: string }, ctx: Context) => {
        await ctx.prisma.subscribersOnAuthors.create({
          data: { subscriberId: args.userId, authorId: args.authorId },
        });
        ctx.loaders.subscriptionsBySubscriber.clear(args.userId);
        ctx.loaders.subscriptionsByAuthor.clear(args.authorId);
        return 'ok';
      },
    },
    unsubscribeFrom: {
      type: new GraphQLNonNull(GraphQLString),
      args: {
        userId: { type: new GraphQLNonNull(UUIDScalar) },
        authorId: { type: new GraphQLNonNull(UUIDScalar) },
      },
      resolve: async (_p, args: { userId: string; authorId: string }, ctx: Context) => {
        await ctx.prisma.subscribersOnAuthors.deleteMany({
          where: { subscriberId: args.userId, authorId: args.authorId },
        });
        ctx.loaders.subscriptionsBySubscriber.clear(args.userId);
        ctx.loaders.subscriptionsByAuthor.clear(args.authorId);
        return 'ok';
      },
    },
  },
});

const schema = new GraphQLSchema({
  query: RootQueryType,
  mutation: MutationsType,
});

const plugin: FastifyPluginAsyncTypebox = async (fastify) => {
  const { prisma } = fastify as { prisma: PrismaClient };

  function createLoaders() {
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

  type GqlRequestBody = {
    query: string;
    variables?: Record<string, unknown>;
    operationName?: string;
  };

  type FastifyReqWithUser = {
    body: GqlRequestBody;
    user?: User | null;
  };

  fastify.route({
    url: '/',
    method: 'POST',
    schema: {
      ...createGqlResponseSchema,
      response: {
        200: gqlResponseSchema,
      },
    },
    async handler(req: FastifyReqWithUser) {
      const { query, variables, operationName } = req.body;
      const loaders = createLoaders();

      const currentUser = req.user ?? null;
      const context: Context = { prisma, loaders, user: currentUser };

      const document: DocumentNode = parse(query);
      const validationErrors: ReadonlyArray<GraphQLError> = validate(schema, document, [
        depthLimit(5),
      ]);
      if (validationErrors.length > 0) {
        return { errors: validationErrors } as ExecutionResult;
      }
      const result = await execute({
        schema,
        document,
        variableValues: variables,
        contextValue: context,
        operationName,
      });
      return result;
    },
  });
};

export default plugin;
