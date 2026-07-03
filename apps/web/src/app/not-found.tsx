import { Compass } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="container flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <div className="rounded-2xl bg-muted p-5">
        <Compass className="h-10 w-10 text-muted-foreground" />
      </div>
      <h1 className="mt-6 text-3xl font-bold tracking-tight">Página no encontrada</h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        Este mercado no existe o la URL cambió. La probabilidad de encontrar algo aquí cotiza a 0¢.
      </p>
      <Link href="/markets" className="mt-8">
        <Button>Explorar mercados</Button>
      </Link>
    </div>
  );
}
