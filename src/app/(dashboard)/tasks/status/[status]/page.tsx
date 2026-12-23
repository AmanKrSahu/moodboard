import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowLeft } from 'lucide-react';
import { requireUser } from '@/lib/auth/session';
import { getUserCollections, getUserProjects, getUserTasks } from '@/lib/db/queries';
import { TASK_COLUMNS } from '@/constants/tasks.constant';
import { TasksBoard } from '@/components/tasks/tasks-board';
import { PageHeader } from '@/components/page-header';
import { PageSkeleton } from '@/components/layout/page-skeleton';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { TaskStatus } from '@/types';

const STATUS_DESCRIPTIONS: Record<TaskStatus, string> = {
  not_started:
    'Automatically managed tasks whose start date has not been reached yet. Move the start date to today or earlier to begin.',
  todo: 'Ready-to-start action items across your projects and saved links.',
  in_progress: 'Active work currently underway.',
  at_risk:
    'Automatically flagged tasks that passed their due date without completion. Extend or clear the due date to recover, or mark them done.',
  done: 'Completed action items kept for reference.',
};

export const metadata: Metadata = {
  title: 'Tasks by Status',
};

async function TaskStatusContent({
  params,
}: {
  params: PageProps<'/tasks/status/[status]'>['params'];
}) {
  const [{ status }, user] = await Promise.all([params, requireUser()]);
  const column = TASK_COLUMNS.find(col => col.id === status);
  if (!column) {
    notFound();
  }

  const [tasks, collections, projects] = await Promise.all([
    getUserTasks(user.id),
    getUserCollections(user.id),
    getUserProjects(user.id),
  ]);

  const counts = TASK_COLUMNS.reduce<Record<TaskStatus, number>>(
    (acc, col) => {
      acc[col.id] = 0;
      return acc;
    },
    { not_started: 0, todo: 0, in_progress: 0, at_risk: 0, done: 0 }
  );
  for (const task of tasks) {
    counts[task.status] = (counts[task.status] ?? 0) + 1;
  }

  const Icon = column.icon;

  return (
    <div className="space-y-6">
      <div className="space-y-5">
        <div className="space-y-3 border-b border-border pb-5">
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link href="/tasks">
              <ArrowLeft className="h-4 w-4" />
              All tasks
            </Link>
          </Button>

          <div className="flex items-center gap-3.5 sm:gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-border bg-card sm:h-16 sm:w-16">
              <Icon className={cn('h-6 w-6 sm:h-7 sm:w-7', column.accentClass)} />
            </span>
            <PageHeader
              className="min-w-0 flex-1"
              heading={
                <span className="inline-flex flex-wrap items-center gap-2">
                  <span>{column.title}</span>
                  <span className="rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                    {counts[column.id]}
                  </span>
                  {column.autoManaged && (
                    <span className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      Auto-managed
                    </span>
                  )}
                </span>
              }
              subheading={STATUS_DESCRIPTIONS[column.id]}
            />
          </div>
        </div>

        <nav aria-label="Switch task status view" className="flex flex-wrap items-center gap-1.5">
          {TASK_COLUMNS.map(col => {
            const ColIcon = col.icon;
            const active = col.id === column.id;
            return (
              <Link
                key={col.id}
                href={`/tasks/status/${col.id}`}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground'
                )}
              >
                <ColIcon className={cn('h-3.5 w-3.5 shrink-0', !active && col.accentClass)} />
                <span>{col.title}</span>
                <span
                  className={cn(
                    'tabular-nums',
                    active ? 'text-primary-foreground/85' : 'text-foreground'
                  )}
                >
                  {counts[col.id]}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      <TasksBoard
        initialTasks={tasks}
        collections={collections}
        initialProjects={projects}
        fixedStatus={column.id}
      />
    </div>
  );
}

export default function TaskStatusPage({ params }: PageProps<'/tasks/status/[status]'>) {
  return (
    <Suspense fallback={<PageSkeleton cards={3} />}>
      <TaskStatusContent params={params} />
    </Suspense>
  );
}
