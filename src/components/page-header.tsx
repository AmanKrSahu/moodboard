import * as React from 'react';
import { cn } from '@/lib/utils';

interface PageHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  heading?: React.ReactNode;
  title?: React.ReactNode;
  subheading?: React.ReactNode;
  subHeading?: React.ReactNode;
  description?: React.ReactNode;
  headingClassName?: string;
  subheadingClassName?: string;
  actionsClassName?: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}

export function PageHeader({
  heading,
  title,
  subheading,
  subHeading,
  description,
  className,
  headingClassName,
  subheadingClassName,
  actionsClassName,
  actions,
  children,
  ...props
}: PageHeaderProps) {
  const mainHeading = heading ?? title;
  const subText = subheading ?? subHeading ?? description;

  return (
    <div
      className={cn(
        'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4',
        className
      )}
      {...props}
    >
      <div className="space-y-1">
        {mainHeading && (
          <h1
            className={cn(
              'text-2xl font-bold tracking-tight text-foreground sm:text-3xl',
              headingClassName
            )}
          >
            {mainHeading}
          </h1>
        )}
        {subText && (
          <p className={cn('text-sm text-muted-foreground sm:text-base', subheadingClassName)}>
            {subText}
          </p>
        )}
      </div>
      {(actions || children) && (
        <div className={cn('flex flex-wrap items-center gap-2 sm:shrink-0', actionsClassName)}>
          {actions}
          {children}
        </div>
      )}
    </div>
  );
}
