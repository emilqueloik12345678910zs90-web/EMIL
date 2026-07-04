import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Ip,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ConfigService } from '@nestjs/config';
import { Request, Response } from 'express';
import { AuthUser, CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Public } from '../../../common/decorators/public.decorator';
import { AuthService, GoogleProfile } from './auth.service';
import {
  ForgotPasswordDto,
  LoginDto,
  MfaDisableDto,
  MfaEnableDto,
  MfaVerifyDto,
  OAuthExchangeDto,
  RefreshDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './dto/auth.dto';
import { GoogleOauthGuard } from './strategies/google-oauth.guard';

const STRICT = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Throttle(STRICT)
  @Post('register')
  @ApiOperation({ summary: 'Crear cuenta con email y contraseña' })
  register(@Body() dto: RegisterDto, @Req() req: Request, @Ip() ip: string) {
    return this.auth.register(dto, { userAgent: req.headers['user-agent'], ip });
  }

  @Public()
  @Throttle(STRICT)
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Iniciar sesión (puede requerir MFA)' })
  login(@Body() dto: LoginDto, @Req() req: Request, @Ip() ip: string) {
    return this.auth.login(dto, { userAgent: req.headers['user-agent'], ip });
  }

  @Public()
  @Throttle(STRICT)
  @Post('mfa/verify')
  @HttpCode(200)
  @ApiOperation({ summary: 'Completar login con código TOTP' })
  verifyMfa(@Body() dto: MfaVerifyDto, @Req() req: Request, @Ip() ip: string) {
    return this.auth.verifyMfaLogin(dto.mfaToken, dto.code, {
      userAgent: req.headers['user-agent'],
      ip,
    });
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Rotar refresh token' })
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(200)
  logout(@CurrentUser() user: AuthUser) {
    return this.auth.logout(user.sessionId);
  }

  @Public()
  @Throttle(STRICT)
  @Post('verify-email')
  @HttpCode(200)
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.auth.verifyEmail(dto.token);
  }

  @Public()
  @Throttle(STRICT)
  @Post('forgot-password')
  @HttpCode(202)
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.auth.forgotPassword(dto.email);
  }

  @Public()
  @Throttle(STRICT)
  @Post('reset-password')
  @HttpCode(200)
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto.token, dto.password);
  }

  // ─────────────────────────────── MFA ──────────────────────────────────

  @ApiBearerAuth()
  @Post('mfa/setup')
  @ApiOperation({ summary: 'Generar secreto TOTP (devuelve otpauth:// para el QR)' })
  mfaSetup(@CurrentUser() user: AuthUser) {
    return this.auth.mfaSetup(user.id);
  }

  @ApiBearerAuth()
  @Post('mfa/enable')
  mfaEnable(@CurrentUser() user: AuthUser, @Body() dto: MfaEnableDto) {
    return this.auth.mfaEnable(user.id, dto.code);
  }

  @ApiBearerAuth()
  @Post('mfa/disable')
  mfaDisable(@CurrentUser() user: AuthUser, @Body() dto: MfaDisableDto) {
    return this.auth.mfaDisable(user.id, dto.password, dto.code);
  }

  // ─────────────────────────── OAuth Google ─────────────────────────────

  @Public()
  @Get('google')
  @UseGuards(GoogleOauthGuard)
  @ApiOperation({ summary: 'Redirige a Google para autenticación' })
  googleAuth() {
    // Passport redirige; este cuerpo nunca se ejecuta.
  }

  @Public()
  @Get('google/callback')
  @UseGuards(GoogleOauthGuard)
  async googleCallback(@Req() req: Request, @Res() res: Response, @Ip() ip: string) {
    const code = await this.auth.handleGoogleCallback(req.user as GoogleProfile, {
      userAgent: req.headers['user-agent'],
      ip,
    });
    const webUrl = this.config.get<string>('webUrl')!;
    res.redirect(`${webUrl}/auth/callback?code=${code}`);
  }

  @Public()
  @Throttle(STRICT)
  @Post('oauth/exchange')
  @HttpCode(200)
  @ApiOperation({ summary: 'Canjear código de un solo uso por tokens' })
  exchange(@Body() dto: OAuthExchangeDto) {
    return this.auth.exchangeOAuthCode(dto.code);
  }

  // ────────────────────────────── Sesiones ──────────────────────────────

  @ApiBearerAuth()
  @Get('sessions')
  @ApiOperation({ summary: 'Sesiones activas del usuario' })
  sessions(@CurrentUser() user: AuthUser) {
    return this.auth.listSessions(user.id, user.sessionId);
  }

  @ApiBearerAuth()
  @Delete('sessions/:id')
  revokeSession(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.auth.revokeUserSession(user.id, id);
  }

  @ApiBearerAuth()
  @Delete('sessions')
  @ApiOperation({ summary: 'Cerrar todas las sesiones excepto la actual' })
  revokeOthers(@CurrentUser() user: AuthUser) {
    return this.auth.revokeOtherSessions(user.id, user.sessionId);
  }
}
