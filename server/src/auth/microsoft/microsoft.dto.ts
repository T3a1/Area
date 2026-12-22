import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Length, Matches } from 'class-validator';

/** Query of `GET /auth/microsoft`; same as `GET /auth/google`. */
export class MicrosoftStartDto {
  @ApiProperty({
    name: 'redirect_uri',
    description: 'Where to come back; must be in the server allow list.',
    example: 'area://auth/microsoft',
  })
  @IsString()
  @Length(1, 500)
  redirect_uri: string;

  @ApiProperty({
    description: 'Random value, returned unchanged; check it on return.',
    maxLength: 500,
  })
  @IsString()
  @Length(1, 500)
  state: string;

  @ApiProperty({
    description: 'base64url SHA-256 of the code verifier (PKCE, RFC 7636).',
  })
  @Matches(/^[A-Za-z0-9_-]{43}$/)
  code_challenge: string;

  @ApiProperty({ enum: ['S256'] })
  @IsIn(['S256'])
  code_challenge_method: string;
}

export class MicrosoftSessionDto {
  @ApiProperty({ description: 'The `code` received on the return address.' })
  @IsString()
  @Length(1, 200)
  code: string;

  @ApiProperty({
    description: 'The secret behind the `code_challenge` sent at the start.',
    minLength: 43,
    maxLength: 128,
  })
  @Matches(/^[A-Za-z0-9._~-]{43,128}$/)
  codeVerifier: string;
}
