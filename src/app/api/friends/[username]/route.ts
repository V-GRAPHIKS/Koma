import type { NextRequest } from 'next/server';
import { addFriend, removeFriend } from '@/lib/users/friends.service';
import {
  handleRelationshipMutation,
  type UserRouteContext,
} from '@/lib/users/relationship-route';

export async function POST(request: NextRequest, context: UserRouteContext) {
  return handleRelationshipMutation(request, context, addFriend);
}

export async function DELETE(request: NextRequest, context: UserRouteContext) {
  return handleRelationshipMutation(request, context, removeFriend);
}
