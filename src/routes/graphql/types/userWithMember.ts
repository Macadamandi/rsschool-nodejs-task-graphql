import { SubscribersOnAuthors, User } from "@prisma/client";
import { ProfileWithMember } from "./profileWithMember.js";

export type UserWithRelations = User &
  Partial<{
    profile: ProfileWithMember | null;
    userSubscribedTo: SubscribersOnAuthors[];
    subscribedToUser: SubscribersOnAuthors[];
  }>;
