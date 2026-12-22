'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getAuth } from '@/lib/auth/auth';
import { requireActionUser } from '@/lib/auth/session';
import { changePasswordSchema } from '@/lib/validations/auth';

export interface ActionResult<T = undefined> {
  success: boolean;
  error?: string;
  code?: string;
  existingLinkId?: string;
  data?: T;
}

export async function logoutAction(): Promise<void> {
  await getAuth().api.signOut({
    headers: await headers(),
  });
  redirect('/login');
}

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}): Promise<ActionResult> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid password details.',
    };
  }

  try {
    await requireActionUser();
    await getAuth().api.changePassword({
      body: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        revokeOtherSessions: true,
      },
      headers: await headers(),
    });

    return { success: true };
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : 'Failed to update password. Please verify your current password.';
    return {
      success: false,
      error: message,
    };
  }
}
