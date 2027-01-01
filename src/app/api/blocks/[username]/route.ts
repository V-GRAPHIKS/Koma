import type { NextRequest } from 'next/server';
import { blockUser, unblockUser } from '@/lib/users/friends.service';
import {
  handleRelationshipMutation,
  type UserRouteContext,
} from '@/lib/users/relationship-route';

export async function POST(request: NextRequest, context: UserRouteContext) {
  return handleRelationshipMutation(request, context, blockUser);
}

export async function DELETE(request: NextRequest, context: UserRouteContext) {
  return handleRelationshipMutation(request, context, unblockUser);
}
