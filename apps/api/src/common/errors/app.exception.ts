import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Excepción de dominio con código estable legible por máquinas.
 * Los clientes deben ramificar por `code`, nunca por `message`.
 */
export class AppException extends HttpException {
  constructor(
    status: number,
    public readonly code: string,
    message: string,
  ) {
    super({ code, message }, status);
  }
}

export const DomainErrors = {
  invalidCredentials: () =>
    new AppException(HttpStatus.UNAUTHORIZED, 'INVALID_CREDENTIALS', 'Credenciales inválidas'),
  emailTaken: () =>
    new AppException(HttpStatus.CONFLICT, 'EMAIL_TAKEN', 'El email ya está registrado'),
  handleTaken: () =>
    new AppException(HttpStatus.CONFLICT, 'HANDLE_TAKEN', 'El nombre de usuario no está disponible'),
  mfaRequired: () =>
    new AppException(HttpStatus.UNAUTHORIZED, 'MFA_REQUIRED', 'Se requiere el código de verificación'),
  mfaInvalid: () =>
    new AppException(HttpStatus.UNAUTHORIZED, 'MFA_INVALID', 'Código de verificación incorrecto'),
  tokenInvalid: () =>
    new AppException(HttpStatus.UNAUTHORIZED, 'TOKEN_INVALID', 'Token inválido o expirado'),
  tokenReused: () =>
    new AppException(
      HttpStatus.UNAUTHORIZED,
      'TOKEN_REUSED',
      'Token reutilizado: la sesión fue revocada por seguridad',
    ),
  accountSuspended: () =>
    new AppException(HttpStatus.FORBIDDEN, 'ACCOUNT_SUSPENDED', 'La cuenta está suspendida'),
  forbidden: () =>
    new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN', 'No tienes permiso para esta acción'),
  notFound: (what = 'Recurso') =>
    new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', `${what} no encontrado`),
  insufficientFunds: () =>
    new AppException(HttpStatus.UNPROCESSABLE_ENTITY, 'INSUFFICIENT_FUNDS', 'Fondos insuficientes'),
  insufficientShares: () =>
    new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'INSUFFICIENT_SHARES',
      'No tienes suficientes shares disponibles',
    ),
  marketNotOpen: () =>
    new AppException(HttpStatus.UNPROCESSABLE_ENTITY, 'MARKET_NOT_OPEN', 'El mercado no acepta órdenes'),
  marketNotClosed: () =>
    new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'MARKET_NOT_CLOSED',
      'El mercado debe estar cerrado antes de resolverse',
    ),
  invalidTransition: (from: string, to: string) =>
    new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'INVALID_STATUS_TRANSITION',
      `Transición de estado inválida: ${from} → ${to}`,
    ),
  orderNotOpen: () =>
    new AppException(HttpStatus.UNPROCESSABLE_ENTITY, 'ORDER_NOT_OPEN', 'La orden ya no está abierta'),
  invalidOrder: (reason: string) =>
    new AppException(HttpStatus.UNPROCESSABLE_ENTITY, 'INVALID_ORDER', reason),
  featureDisabled: (what: string) =>
    new AppException(HttpStatus.SERVICE_UNAVAILABLE, 'FEATURE_DISABLED', `${what} no está habilitado`),
};
