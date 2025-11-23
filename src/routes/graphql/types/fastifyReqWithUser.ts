import { User } from "@prisma/client";
import { GqlRequestBody } from "./gqlRequestBody.js";

export type FastifyReqWithUser = {
  body: GqlRequestBody;
  user?: User | null;
};
