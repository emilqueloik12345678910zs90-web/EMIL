'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquare } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { get, post } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import type { CommentRow, Paginated } from '@/lib/types';
import { useAuthStore } from '@/stores/auth-store';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Textarea } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';

export function Comments({ marketId }: { marketId: string }) {
  const { user } = useAuthStore();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [body, setBody] = useState('');

  const { data } = useQuery({
    queryKey: ['market', marketId, 'comments'],
    queryFn: () => get<Paginated<CommentRow>>(`/markets/${marketId}/comments?pageSize=20`),
  });

  const addComment = useMutation({
    mutationFn: () => post<CommentRow>(`/markets/${marketId}/comments`, { body }),
    onSuccess: () => {
      setBody('');
      void queryClient.invalidateQueries({ queryKey: ['market', marketId, 'comments'] });
    },
    onError: () => toast.error('No se pudo publicar el comentario'),
  });

  return (
    <section aria-label="Comentarios">
      {user ? (
        <div className="rounded-xl border border-border bg-card p-4">
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Comparte tu análisis sobre este mercado…"
            maxLength={2000}
            aria-label="Nuevo comentario"
          />
          <div className="mt-3 flex justify-end">
            <Button
              size="sm"
              disabled={body.trim().length === 0}
              loading={addComment.isPending}
              onClick={() => addComment.mutate()}
            >
              Publicar
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
          <button className="text-primary hover:underline" onClick={() => router.push('/auth/login')}>
            Inicia sesión
          </button>{' '}
          para unirte a la conversación.
        </div>
      )}

      <div className="mt-4 space-y-3">
        {data?.data.length === 0 && (
          <EmptyState
            icon={MessageSquare}
            title="Sé el primero en comentar"
            description="Comparte tu análisis y debate la probabilidad con otros traders."
          />
        )}
        {data?.data.map((comment) => <CommentItem key={comment.id} comment={comment} />)}
      </div>
    </section>
  );
}

function CommentItem({ comment }: { comment: CommentRow }) {
  const profile = comment.user.profile;
  return (
    <article className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
          {(profile?.displayName ?? '?').slice(0, 1).toUpperCase()}
        </span>
        <div>
          <p className="text-sm font-semibold leading-none">{profile?.displayName ?? 'Usuario'}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            @{profile?.handle ?? 'usuario'} · {timeAgo(comment.createdAt)}
          </p>
        </div>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{comment.body}</p>
      {comment.replies && comment.replies.length > 0 && (
        <div className="mt-3 space-y-2 border-l-2 border-border pl-4">
          {comment.replies.map((reply) => (
            <div key={reply.id}>
              <p className="text-xs font-semibold">
                {reply.user.profile?.displayName ?? 'Usuario'}{' '}
                <span className="font-normal text-muted-foreground">
                  · {timeAgo(reply.createdAt)}
                </span>
              </p>
              <p className="mt-1 text-sm leading-relaxed">{reply.body}</p>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
