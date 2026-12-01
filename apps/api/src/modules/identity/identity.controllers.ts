import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Client, CurrentUser, type AuthUser, type ClientInfo } from '../../common/request-context';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { AuthService } from './auth.service';
import { Can, Public } from './decorators';
import {
  CreateUserSchema,
  LoginSchema,
  RefreshSchema,
  SignupSchema,
  UpdateUserSchema,
  type CreateUserDto,
  type LoginDto,
  type RefreshDto,
  type SignupDto,
  type UpdateUserDto,
} from './dto';
import { UsersService } from './users.service';
import { defineAbilityFor } from './abilities';

@Controller('auth')
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 10, ttl: 60_000 } }) // 10 tentativas por minuto por IP
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('signup')
  signup(@Body(new ZodValidationPipe(SignupSchema)) dto: SignupDto, @Client() client: ClientInfo) {
    return this.auth.signup(dto, client);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body(new ZodValidationPipe(LoginSchema)) dto: LoginDto, @Client() client: ClientInfo) {
    return this.auth.login(dto, client);
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  refresh(@Body(new ZodValidationPipe(RefreshSchema)) dto: RefreshDto, @Client() client: ClientInfo) {
    return this.auth.refresh(dto.refreshToken, client);
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Body(new ZodValidationPipe(RefreshSchema)) dto: RefreshDto, @Client() client: ClientInfo) {
    await this.auth.logout(dto.refreshToken, client);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    // Regras do papel, para o front esconder o que o usuário não pode fazer.
    return { ...user, permissions: defineAbilityFor(user.role).rules };
  }
}

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Can('read', 'User')
  list(@CurrentUser() actor: AuthUser) {
    return this.users.list(actor);
  }

  @Post()
  @Can('create', 'User')
  create(
    @CurrentUser() actor: AuthUser,
    @Body(new ZodValidationPipe(CreateUserSchema)) dto: CreateUserDto,
    @Client() client: ClientInfo,
  ) {
    return this.users.create(actor, dto, client);
  }

  @Patch(':id')
  @Can('update', 'User')
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(UpdateUserSchema)) dto: UpdateUserDto,
    @Client() client: ClientInfo,
  ) {
    return this.users.update(actor, id, dto, client);
  }
}
