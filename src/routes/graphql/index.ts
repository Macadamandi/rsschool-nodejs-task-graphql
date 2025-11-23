import { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { createGqlResponseSchema, gqlResponseSchema } from './schemas.js';
import {
  GraphQLSchema,
  ExecutionResult,
  DocumentNode,
  type GraphQLError,
  parse,
  validate,
  execute,
} from 'graphql';

import depthLimit from 'graphql-depth-limit';

import { createLoaders } from './loaders/createLoaders.js';
import { Context } from './types/contextType.js';

import { ProfileType } from './types/profileType.js';
import { UserType } from './types/userType.js';
import { RootQueryType } from './types/rootQueryType.js';
import { MutationsType } from './types/mutationsType.js';

import { FastifyReqWithUser } from './types/fastifyReqWithUser.js';

import { userTypeResolvers } from './resolvers/userResolvers.js';
import { profileTypeResolvers } from './resolvers/profileResolvers.js';
import { rootQueryResolvers } from './resolvers/queryResolvers.js';
import { mutationsResolvers } from './resolvers/mutationsResovlers.js';

RootQueryType.getFields().users.resolve = rootQueryResolvers.users;
RootQueryType.getFields().user.resolve = rootQueryResolvers.user;
RootQueryType.getFields().memberTypes.resolve = rootQueryResolvers.memberTypes;
RootQueryType.getFields().memberType.resolve = rootQueryResolvers.memberType;
RootQueryType.getFields().posts.resolve = rootQueryResolvers.posts;
RootQueryType.getFields().post.resolve = rootQueryResolvers.post;
RootQueryType.getFields().profiles.resolve = rootQueryResolvers.profiles;
RootQueryType.getFields().profile.resolve = rootQueryResolvers.profile;

MutationsType.getFields().createUser.resolve = mutationsResolvers.createUser;
MutationsType.getFields().createProfile.resolve = mutationsResolvers.createProfile;
MutationsType.getFields().createPost.resolve = mutationsResolvers.createPost;
MutationsType.getFields().changeUser.resolve = mutationsResolvers.changeUser;
MutationsType.getFields().changeProfile.resolve = mutationsResolvers.changeProfile;
MutationsType.getFields().changePost.resolve = mutationsResolvers.changePost;
MutationsType.getFields().deleteUser.resolve = mutationsResolvers.deleteUser;
MutationsType.getFields().deleteProfile.resolve = mutationsResolvers.deleteProfile;
MutationsType.getFields().deletePost.resolve = mutationsResolvers.deletePost;
MutationsType.getFields().subscribeTo.resolve = mutationsResolvers.subscribeTo;
MutationsType.getFields().unsubscribeFrom.resolve = mutationsResolvers.unsubscribeFrom;

UserType.getFields().profile.resolve = userTypeResolvers.profile;
UserType.getFields().posts.resolve = userTypeResolvers.posts;
UserType.getFields().userSubscribedTo.resolve = userTypeResolvers.userSubscribedTo;
UserType.getFields().subscribedToUser.resolve = userTypeResolvers.subscribedToUser;

ProfileType.getFields().memberType.resolve = profileTypeResolvers.memberType;

const schema = new GraphQLSchema({
  query: RootQueryType,
  mutation: MutationsType,
});

const plugin: FastifyPluginAsyncTypebox = async (fastify) => {
  const { prisma } = fastify;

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
      const loaders = createLoaders(prisma);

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
