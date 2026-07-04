'use client';

import { useState } from 'react';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { Tabs } from '@/components/ui/tabs';
import { AuditTab } from '@/components/admin/audit-tab';
import { CategoriesTab } from '@/components/admin/categories-tab';
import { MarketsTab } from '@/components/admin/markets-tab';
import { MetricsTab } from '@/components/admin/metrics-tab';
import { UsersTab } from '@/components/admin/users-tab';

type TabValue = 'metrics' | 'markets' | 'categories' | 'users' | 'audit';

export default function AdminPage() {
  const { ready } = useRequireAuth('ADMIN');
  const [tab, setTab] = useState<TabValue>('metrics');

  if (!ready) return null;

  return (
    <div className="container py-10">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Administración</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Operación completa de la plataforma: mercados, usuarios, métricas y auditoría.
        </p>
      </header>

      <Tabs
        tabs={[
          { value: 'metrics', label: 'Resumen' },
          { value: 'markets', label: 'Mercados' },
          { value: 'categories', label: 'Categorías' },
          { value: 'users', label: 'Usuarios' },
          { value: 'audit', label: 'Auditoría' },
        ]}
        value={tab}
        onChange={setTab}
      />

      <div className="mt-6">
        {tab === 'metrics' && <MetricsTab />}
        {tab === 'markets' && <MarketsTab />}
        {tab === 'categories' && <CategoriesTab />}
        {tab === 'users' && <UsersTab />}
        {tab === 'audit' && <AuditTab />}
      </div>
    </div>
  );
}
