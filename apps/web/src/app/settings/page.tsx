'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, MonitorSmartphone, ShieldCheck, ShieldOff } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { ApiError, del, get, patch, post } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { SessionRow, User } from '@/lib/types';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useAuthStore } from '@/stores/auth-store';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input, Label, Textarea } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';

export default function SettingsPage() {
  const { ready } = useRequireAuth();
  const queryClient = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);

  const { data: me } = useQuery({
    queryKey: ['me'],
    queryFn: () => get<User>('/users/me'),
    enabled: ready,
  });
  const { data: sessions } = useQuery({
    queryKey: ['sessions'],
    queryFn: () => get<SessionRow[]>('/auth/sessions'),
    enabled: ready,
  });

  // ── Perfil ──
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [bio, setBio] = useState<string | null>(null);
  const saveProfile = useMutation({
    mutationFn: () =>
      patch<User>('/users/me', {
        ...(displayName !== null ? { displayName } : {}),
        ...(bio !== null ? { bio } : {}),
      }),
    onSuccess: (updated) => {
      toast.success('Perfil actualizado');
      setUser(updated);
      void queryClient.invalidateQueries({ queryKey: ['me'] });
    },
    onError: (error) =>
      toast.error('No se pudo guardar', error instanceof ApiError ? error.message : undefined),
  });

  // ── Contraseña ──
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const changePassword = useMutation({
    mutationFn: () => patch('/users/me/password', { currentPassword, newPassword }),
    onSuccess: () => {
      toast.success('Contraseña actualizada');
      setCurrentPassword('');
      setNewPassword('');
    },
    onError: (error) =>
      toast.error('No se pudo cambiar', error instanceof ApiError ? error.message : undefined),
  });

  // ── MFA ──
  const [mfaDialog, setMfaDialog] = useState<'setup' | 'disable' | null>(null);
  const [otpauthUrl, setOtpauthUrl] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaPassword, setMfaPassword] = useState('');

  const startMfaSetup = useMutation({
    mutationFn: () => post<{ otpauthUrl: string }>('/auth/mfa/setup'),
    onSuccess: (data) => {
      setOtpauthUrl(data.otpauthUrl);
      setMfaDialog('setup');
    },
  });
  const enableMfa = useMutation({
    mutationFn: () => post('/auth/mfa/enable', { code: mfaCode }),
    onSuccess: () => {
      toast.success('MFA activado', 'Tu cuenta está protegida con verificación en dos pasos.');
      closeMfaDialog();
      void queryClient.invalidateQueries({ queryKey: ['me'] });
    },
    onError: () => toast.error('Código incorrecto'),
  });
  const disableMfa = useMutation({
    mutationFn: () => post('/auth/mfa/disable', { password: mfaPassword, code: mfaCode }),
    onSuccess: () => {
      toast.success('MFA desactivado');
      closeMfaDialog();
      void queryClient.invalidateQueries({ queryKey: ['me'] });
    },
    onError: (error) =>
      toast.error('No se pudo desactivar', error instanceof ApiError ? error.message : undefined),
  });
  const closeMfaDialog = () => {
    setMfaDialog(null);
    setOtpauthUrl(null);
    setMfaCode('');
    setMfaPassword('');
  };

  // ── Sesiones ──
  const revokeSession = useMutation({
    mutationFn: (id: string) => del(`/auth/sessions/${id}`),
    onSuccess: () => {
      toast.success('Sesión cerrada');
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
  });
  const revokeOthers = useMutation({
    mutationFn: () => del('/auth/sessions'),
    onSuccess: () => {
      toast.success('Sesiones cerradas', 'Todas las demás sesiones fueron revocadas.');
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
  });

  if (!ready || !me) return null;

  return (
    <div className="container max-w-3xl space-y-6 py-10">
      <h1 className="text-3xl font-bold tracking-tight">Ajustes</h1>

      {/* ── Perfil ── */}
      <Card>
        <CardHeader>
          <CardTitle>Perfil</CardTitle>
          <CardDescription>Cómo te ven otros usuarios en comentarios y actividad.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="displayName">Nombre</Label>
              <Input
                id="displayName"
                className="mt-1.5"
                value={displayName ?? me.profile?.displayName ?? ''}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="handle">Usuario</Label>
              <Input id="handle" className="mt-1.5" value={`@${me.profile?.handle ?? ''}`} disabled />
            </div>
          </div>
          <div>
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              className="mt-1.5"
              maxLength={280}
              value={bio ?? me.profile?.bio ?? ''}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Cuéntale al mundo qué mercados sigues…"
            />
          </div>
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              {me.email} ·{' '}
              {me.emailVerifiedAt ? (
                <span className="text-success">verificado</span>
              ) : (
                <span className="text-warning">sin verificar</span>
              )}
            </p>
            <Button
              size="sm"
              loading={saveProfile.isPending}
              disabled={displayName === null && bio === null}
              onClick={() => saveProfile.mutate()}
            >
              Guardar cambios
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── Seguridad: contraseña ── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary" /> Contraseña
          </CardTitle>
          <CardDescription>Mínimo 10 caracteres, con letras y números.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="current">Contraseña actual</Label>
              <Input
                id="current"
                type="password"
                autoComplete="current-password"
                className="mt-1.5"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="new">Nueva contraseña</Label>
              <Input
                id="new"
                type="password"
                autoComplete="new-password"
                className="mt-1.5"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <Button
              size="sm"
              variant="secondary"
              disabled={!currentPassword || newPassword.length < 10}
              loading={changePassword.isPending}
              onClick={() => changePassword.mutate()}
            >
              Cambiar contraseña
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── Seguridad: MFA ── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {me.mfaEnabled ? (
              <ShieldCheck className="h-4 w-4 text-success" />
            ) : (
              <ShieldOff className="h-4 w-4 text-muted-foreground" />
            )}
            Verificación en dos pasos (MFA)
          </CardTitle>
          <CardDescription>
            {me.mfaEnabled
              ? 'Activada: se pedirá un código TOTP en cada inicio de sesión.'
              : 'Añade una capa extra de seguridad con una app de autenticación (TOTP).'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {me.mfaEnabled ? (
            <Button size="sm" variant="danger" onClick={() => setMfaDialog('disable')}>
              Desactivar MFA
            </Button>
          ) : (
            <Button size="sm" loading={startMfaSetup.isPending} onClick={() => startMfaSetup.mutate()}>
              Activar MFA
            </Button>
          )}
        </CardContent>
      </Card>

      {/* ── Sesiones ── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MonitorSmartphone className="h-4 w-4 text-primary" /> Sesiones activas
          </CardTitle>
          <CardDescription>Dispositivos con acceso a tu cuenta ahora mismo.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border">
            {sessions?.map((session) => (
              <li key={session.id} className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-medium">
                    {session.deviceLabel ?? 'Dispositivo'}
                    {session.current && (
                      <span className="ml-2 rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-semibold text-success">
                        Esta sesión
                      </span>
                    )}
                  </p>
                  <p className="tabular mt-0.5 text-xs text-muted-foreground">
                    {session.ip ?? 'IP desconocida'} · activa {formatDateTime(session.lastUsedAt)}
                  </p>
                </div>
                {!session.current && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-danger hover:bg-danger/10"
                    onClick={() => revokeSession.mutate(session.id)}
                  >
                    Cerrar
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {sessions && sessions.length > 1 && (
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              loading={revokeOthers.isPending}
              onClick={() => revokeOthers.mutate()}
            >
              Cerrar todas las demás sesiones
            </Button>
          )}
        </CardContent>
      </Card>

      {/* ── Diálogos MFA ── */}
      <Dialog
        open={mfaDialog === 'setup'}
        onClose={closeMfaDialog}
        title="Configurar MFA"
        description="Escanea el código con Google Authenticator, 1Password o similar, y confirma con un código."
      >
        {otpauthUrl && (
          <div className="flex flex-col items-center gap-4">
            <div className="rounded-xl bg-white p-4">
              <QRCodeSVG value={otpauthUrl} size={180} />
            </div>
            <Input
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Código de 6 dígitos"
              inputMode="numeric"
              className="tabular max-w-[200px] text-center tracking-[0.4em]"
            />
            <Button
              className="w-full"
              disabled={mfaCode.length !== 6}
              loading={enableMfa.isPending}
              onClick={() => enableMfa.mutate()}
            >
              Confirmar y activar
            </Button>
          </div>
        )}
      </Dialog>

      <Dialog
        open={mfaDialog === 'disable'}
        onClose={closeMfaDialog}
        title="Desactivar MFA"
        description="Confirma con tu contraseña y un código vigente."
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="mfa-password">Contraseña</Label>
            <Input
              id="mfa-password"
              type="password"
              className="mt-1.5"
              value={mfaPassword}
              onChange={(e) => setMfaPassword(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="mfa-disable-code">Código TOTP</Label>
            <Input
              id="mfa-disable-code"
              inputMode="numeric"
              className="tabular mt-1.5"
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </div>
          <Button
            variant="danger"
            className="w-full"
            disabled={!mfaPassword || mfaCode.length !== 6}
            loading={disableMfa.isPending}
            onClick={() => disableMfa.mutate()}
          >
            Desactivar MFA
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
