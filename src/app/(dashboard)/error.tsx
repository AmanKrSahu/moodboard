'use client';

import * as React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error('Dashboard error:', error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card px-6 py-16 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h2 className="mt-4 text-base font-semibold">Something went wrong</h2>
      <p className="mt-1 max-w-md text-xs text-muted-foreground">
        {error.message ||
          'An unexpected error occurred while loading your vault. Please verify your Neon database connection and try again.'}
      </p>
      <Button type="button" size="sm" onClick={reset} className="mt-5">
        <RotateCcw className="h-4 w-4" />
        Try again
      </Button>
    </div>
  );
}
