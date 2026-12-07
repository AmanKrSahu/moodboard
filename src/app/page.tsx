import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { getSession } from '@/lib/auth/session';
import { WORKFLOW_STEPS } from '@/constants/landing.constant';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/layout/theme-toggle';

async function AuthRedirectCheck() {
  const session = await getSession();
  if (session) {
    redirect('/dashboard');
  }
  return null;
}

export default function HomePage() {
  return (
    <div className="min-h-dvh flex flex-col bg-background text-foreground">
      <Suspense fallback={null}>
        <AuthRedirectCheck />
      </Suspense>

      <header className="border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="font-cursive text-2xl font-bold leading-none text-foreground">
            Moodboard
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/register">Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-center">
        <section className="mx-auto w-full max-w-5xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="max-w-2xl space-y-6">
            <h1 className="text-3xl font-semibold tracking-[-0.03em] text-foreground sm:text-5xl sm:leading-[1.1]">
              Turn saved links into structured knowledge and action.
            </h1>
            <p className="text-base leading-relaxed text-muted-foreground max-w-[60ch]">
              A private workspace for saving Reels, videos, posts, and articles—writing Markdown
              notes and tracking real tasks.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button size="lg" asChild>
                <Link href="/register">
                  Create moodboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link href="/login">Sign in</Link>
              </Button>
            </div>
          </div>

          <div className="mt-16 grid border-t border-border pt-8 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map(step => (
              <div key={step.title} className="space-y-1.5">
                <h2 className="text-sm font-medium text-foreground">{step.title}</h2>
                <p className="text-xs leading-relaxed text-muted-foreground">{step.detail}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-5">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 text-xs text-muted-foreground sm:px-6">
          <span>Moodboard</span>
          <span>Discover → Capture → Organize → Learn → Execute</span>
        </div>
      </footer>
    </div>
  );
}
