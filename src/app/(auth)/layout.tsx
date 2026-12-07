import Link from 'next/link';
import { ThemeToggle } from '@/components/layout/theme-toggle';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh flex flex-col justify-between bg-background px-4 py-6 sm:px-6">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link href="/" className="font-cursive text-2xl font-bold leading-none text-foreground">
          Moodboard
        </Link>
        <ThemeToggle />
      </div>

      <main className="mx-auto my-8 w-full max-w-md">{children}</main>

      <footer className="mx-auto w-full max-w-md text-center text-xs text-muted-foreground">
        Discover → Capture → Organize → Learn → Execute
      </footer>
    </div>
  );
}
