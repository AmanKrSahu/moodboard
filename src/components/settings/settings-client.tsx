'use client';

import * as React from 'react';
import { useTheme } from 'next-themes';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { format } from 'date-fns';
import {
  CircleFadingPlus,
  Globe,
  Loader2,
  LogOut,
  Pencil,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { DEFAULT_AVATAR_URL } from '@/constants/navigation.constant';
import { THEME_OPTIONS } from '@/constants/theme.constant';
import { changePasswordAction, logoutAction } from '@/lib/actions/auth';
import { changePasswordSchema, type ChangePasswordInput } from '@/lib/validations/auth';
import { useSourceMutations, useSourcesQuery } from '@/hooks/api/use-vault';
import { useVaultActions } from '@/components/vault/vault-action-context';
import type { Source, User } from '@/types';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/page-header';
import { CollectionIcon } from '@/components/collections/collection-icon';

const emptySubscribe = () => () => {};

export function SettingsClient({
  user,
  sources: initialSources,
}: {
  user: User;
  sources: Source[];
}) {
  const { theme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const { openCreateSource, openEditSource } = useVaultActions();
  const { data: sourcesRes } = useSourcesQuery(initialSources);
  const { deleteSource } = useSourceMutations();
  const sources = sourcesRes?.data ?? initialSources;
  const [deletingSource, setDeletingSource] = React.useState<Source | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const handleConfirmDeleteSource = async () => {
    if (!deletingSource) return;
    setDeleting(true);
    try {
      const res = await deleteSource(deletingSource.id);
      if (!res.success) {
        toast.error(res.error ?? 'Failed to delete source.');
        return;
      }
      const unlinkedCount = res.data?.unlinkedCount ?? 0;
      toast.success(
        unlinkedCount > 0
          ? `Source deleted. ${unlinkedCount} saved ${unlinkedCount === 1 ? 'link remains' : 'links remain'} in your library.`
          : 'Source deleted.'
      );
      setDeletingSource(null);
    } finally {
      setDeleting(false);
    }
  };

  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmNewPassword: '',
    },
  });

  const onSubmit = async (values: ChangePasswordInput) => {
    const res = await changePasswordAction(values);
    if (!res.success) {
      toast.error(res.error ?? 'Failed to change password.');
      return;
    }
    toast.success('Password updated');
    form.reset();
  };

  return (
    <div className="space-y-6">
      <PageHeader heading="Settings" subheading="Manage your account, appearance, and password." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-6">
          {/* Account */}
          <Card>
            <CardHeader className="flex flex-row items-center gap-3.5 space-y-0">
              <Avatar className="h-11 w-11">
                <AvatarImage src={user.image || DEFAULT_AVATAR_URL} alt={user.name} />
                <AvatarFallback>{user.name.charAt(0).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <CardTitle>Account</CardTitle>
                <CardDescription>Your profile and active session.</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">Name</p>
                  <p className="mt-1 truncate text-sm font-medium">{user.name}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Member since</p>
                  <p className="mt-1 text-sm font-medium tabular-nums">
                    {format(new Date(user.createdAt), 'MMM d, yyyy')}
                  </p>
                </div>
                <div className="min-w-0 sm:col-span-2">
                  <p className="text-xs font-medium text-muted-foreground">Email</p>
                  <p className="mt-1 truncate text-sm font-medium">{user.email}</p>
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <form action={logoutAction}>
                  <Button
                    type="submit"
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <LogOut className="h-4 w-4 text-destructive" />
                    Logout
                  </Button>
                </form>
              </div>
            </CardContent>
          </Card>

          {/* Theme */}
          <Card>
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>Choose a theme for this device.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-2.5">
                {THEME_OPTIONS.map(item => {
                  const Icon = item.icon;
                  const active = mounted && theme === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTheme(item.id)}
                      className={cn(
                        'flex items-center justify-center gap-2 rounded-full border px-2.5 py-2.5 text-xs font-medium transition-colors cursor-pointer sm:px-4',
                        active
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Password */}
        <Card className="lg:col-span-6">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-foreground" />
              Change password
            </CardTitle>
            <CardDescription>Update your account password.</CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="current-password">Current password</Label>
                <Input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  {...form.register('currentPassword')}
                />
                {form.formState.errors.currentPassword && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {form.formState.errors.currentPassword.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="new-password">New password</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  {...form.register('newPassword')}
                />
                {form.formState.errors.newPassword && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {form.formState.errors.newPassword.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm-new-password">Confirm new password</Label>
                <Input
                  id="confirm-new-password"
                  type="password"
                  autoComplete="new-password"
                  {...form.register('confirmNewPassword')}
                />
                {form.formState.errors.confirmNewPassword && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {form.formState.errors.confirmNewPassword.message}
                  </p>
                )}
              </div>

              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  'Update password'
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-12">
          <CardHeader className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <Globe className="h-4 w-4 text-muted-foreground" />
                Sources
              </CardTitle>
              <CardDescription>
                Manage sources used to categorize saved links and auto-match pasted URLs.
              </CardDescription>
            </div>
            <Button type="button" size="sm" onClick={openCreateSource} className="shrink-0">
              <CircleFadingPlus className="h-4 w-4" />
              Add source
            </Button>
          </CardHeader>
          <CardContent className="pt-5">
            {sources.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 px-4 py-8 text-center">
                <p className="text-sm font-medium text-foreground">No sources configured yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Add sources like YouTube, Instagram, or Substack to tag your links.
                </p>
                <Button type="button" size="sm" onClick={openCreateSource} className="mt-4">
                  <CircleFadingPlus className="h-4 w-4" />
                  Create source
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {sources.map(src => {
                  const linkCount = src.linkCount ?? 0;
                  return (
                    <div
                      key={src.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-border bg-background p-3.5 transition-colors hover:border-foreground/20"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 bg-card"
                          style={{ borderColor: src.color }}
                        >
                          <CollectionIcon
                            name={src.icon}
                            className="h-4 w-4"
                            style={{ color: src.color }}
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {src.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {src.domains?.trim()
                              ? src.domains.split(',').join(', ')
                              : 'Manual selection'}
                          </p>
                          <p className="text-[11px] font-medium text-muted-foreground tabular-nums">
                            {linkCount} {linkCount === 1 ? 'link' : 'links'}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openEditSource(src)}
                          aria-label={`Edit ${src.name}`}
                          title="Edit source"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDeletingSource(src)}
                          aria-label={`Delete ${src.name}`}
                          title="Delete source"
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={Boolean(deletingSource)}
        onOpenChange={open => {
          if (!open) setDeletingSource(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="border-b border-border pb-3.5">
            <DialogTitle>Delete source</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{' '}
              <span className="font-medium text-foreground">{deletingSource?.name}</span>?
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {(deletingSource?.linkCount ?? 0) > 0
              ? `${deletingSource?.linkCount} saved ${deletingSource?.linkCount === 1 ? 'link' : 'links'} currently use this source. Those links will stay safely in your library with their source cleared.`
              : 'This source will be permanently removed from your account.'}
          </p>
          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingSource(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDeleteSource}
              disabled={deleting}
            >
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              Delete source
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
