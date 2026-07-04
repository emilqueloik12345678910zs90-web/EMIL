import {
  IsEmail,
  IsNotEmpty,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const PASSWORD_RULES = /^(?=.*[a-zA-Z])(?=.*\d).+$/;
const PASSWORD_MESSAGE = 'La contraseña debe incluir al menos una letra y un número';

export class RegisterDto {
  @IsEmail({}, { message: 'Email inválido' })
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(10, { message: 'La contraseña debe tener al menos 10 caracteres' })
  @MaxLength(128)
  @Matches(PASSWORD_RULES, { message: PASSWORD_MESSAGE })
  password!: string;

  @IsString()
  @Length(2, 50)
  displayName!: string;
}

export class LoginDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password!: string;
}

export class RefreshDto {
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}

export class VerifyEmailDto {
  @IsString()
  @IsNotEmpty()
  token!: string;
}

export class ForgotPasswordDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty()
  token!: string;

  @IsString()
  @MinLength(10)
  @MaxLength(128)
  @Matches(PASSWORD_RULES, { message: PASSWORD_MESSAGE })
  password!: string;
}

export class MfaVerifyDto {
  @IsString()
  @IsNotEmpty()
  mfaToken!: string;

  @IsString()
  @Length(6, 6)
  code!: string;
}

export class MfaEnableDto {
  @IsString()
  @Length(6, 6)
  code!: string;
}

export class MfaDisableDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password!: string;

  @IsString()
  @Length(6, 6)
  code!: string;
}

export class OAuthExchangeDto {
  @IsString()
  @IsNotEmpty()
  code!: string;
}
