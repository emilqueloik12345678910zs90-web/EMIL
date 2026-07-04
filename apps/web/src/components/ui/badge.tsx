import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-muted text-muted-foreground',
        primary: 'border-transparent bg-primary/15 text-primary',
        success: 'border-transparent bg-success/15 text-success',
        danger: 'border-transparent bg-danger/15 text-danger',
        warning: 'border-transparent bg-warning/15 text-warning',
        outline: 'border-border text-foreground',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

const STATUS_MAP: Record<string, { label: string; variant: BadgeProps['variant'] }> = {
  DRAFT: { label: 'Borrador', variant: 'outline' },
  OPEN: { label: 'Abierto', variant: 'success' },
  SUSPENDED: { label: 'Suspendido', variant: 'warning' },
  CLOSED: { label: 'Cerrado', variant: 'default' },
  RESOLVED: { label: 'Resuelto', variant: 'primary' },
  CANCELLED: { label: 'Cancelado', variant: 'danger' },
};

export function MarketStatusBadge({ status }: { status: string }) {
  const config = STATUS_MAP[status] ?? { label: status, variant: 'default' as const };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
