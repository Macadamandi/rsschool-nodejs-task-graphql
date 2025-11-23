import type { Profile, MemberType } from '@prisma/client';

export type ProfileWithMember = Profile & { memberType?: MemberType | null };
