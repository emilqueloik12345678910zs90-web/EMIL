'use client';

import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '@/stores/auth-store';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:4000';

let socket: Socket | null = null;
let socketToken: string | null = null;

/**
 * Socket compartido de la aplicación. Se reconecta con el token vigente
 * cuando cambia la sesión (las salas privadas requieren JWT en el handshake).
 */
export function getSocket(): Socket {
  const token = useAuthStore.getState().accessToken;
  if (socket && socketToken !== token) {
    socket.disconnect();
    socket = null;
  }
  if (!socket) {
    socketToken = token;
    socket = io(`${WS_URL}/ws`, {
      transports: ['websocket'],
      auth: token ? { token } : {},
      reconnectionDelayMax: 5_000,
    });
  }
  return socket;
}

export function disconnectSocket(): void {
  socket?.disconnect();
  socket = null;
  socketToken = null;
}
