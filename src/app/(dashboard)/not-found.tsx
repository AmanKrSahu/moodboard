import Link from 'next/link';
import { ArrowLeft, SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function DashboardNotFound() {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card px-6 py-16 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        <SearchX className="h-5 w-5" />
      </div>
      <h2 className="mt-4 text-base font-semibold">Item not found</h2>
      <p className="mt-1 max-w-sm text-xs text-muted-foreground">
        This collection or saved link could not be found in your vault.
      </p>
      <Button variant="outline" size="sm" asChild className="mt-5">
        <Link href="/dashboard">
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </Button>
    </div>
  );
}
