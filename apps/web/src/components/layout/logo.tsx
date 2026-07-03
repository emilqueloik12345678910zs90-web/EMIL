import { cn } from '@/lib/utils';

/** Marca original de Meridian: arco de meridiano sobre disco. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg
        viewBox="0 0 32 32"
        className="h-7 w-7"
        aria-hidden
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="16" cy="16" r="14" className="stroke-primary" strokeWidth="2.5" />
        <path
          d="M16 2c-5 4-7 9-7 14s2 10 7 14c5-4 7-9 7-14S21 6 16 2z"
          className="stroke-primary"
          strokeWidth="2"
        />
        <circle cx="16" cy="16" r="3" className="fill-primary" />
      </svg>
      <span className="text-lg font-semibold tracking-tight">Meridian</span>
    </span>
  );
}
