import { Controller, Post, Body, BadRequestException, HttpCode, HttpStatus, UseGuards, Get, Req, Res } from '@nestjs/common';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { PrismaService } from '../prisma/prisma.service';
import { MailerService } from './mailer.service';
import { OtpService } from './otp.service';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { UserRole } from '@prisma/client';
import { AuthGuard } from '@nestjs/passport';
import { Request, Response } from 'express';

@Controller('auth')
export class AuthController {
  private otpSvc: OtpService;
  private mailer: MailerService;

  constructor(
    private authService: AuthService,
    private usersService: UsersService,
    private prisma: PrismaService,
  ) {
    this.mailer = new MailerService();
    this.otpSvc = new OtpService(this.prisma, this.mailer);
  }

  @Post('register')
  async register(@Body() dto: any) {
    const exists = await this.usersService.findByEmail(dto.email);
    if (exists) throw new BadRequestException('Email already exists');
    const user = await this.usersService.createUser(dto as any);
    return { id: user.id, email: user.email, name: user.name };
  }

  @Post('login')
  async login(@Body() body: { email: string; password: string }) {
    const user = await this.authService.validateUser(body.email, body.password);
    if (!user) throw new BadRequestException('Invalid credentials');
    return this.authService.login(user);
  }

  // --- OTP endpoints ---

  @HttpCode(HttpStatus.OK)
  @Post('request-otp')
  async requestOtp(@Body() body: RequestOtpDto) {
    if (!body?.email) throw new BadRequestException('email required');

    let user = await this.usersService.findByEmail(body.email);
    if (!user) {
      const role = (body.role as UserRole) || UserRole.CUSTOMER;
      user = await this.usersService.createUser({ email: body.email, password: Math.random().toString(36).slice(2), name: null, role });
    }

    await this.otpSvc.requestOtp(body.email);
    return { ok: true, message: 'OTP sent (check email/console)' };
  }

  @HttpCode(HttpStatus.CREATED)
  @Post('verify-otp')
  async verifyOtp(@Body() body: VerifyOtpDto) {
    if (!body?.email || !body?.code) throw new BadRequestException('email and code required');
    const res = await this.otpSvc.verifyOtp(body.email, body.code);
    if (!res.ok) throw new BadRequestException(res.reason || 'Invalid code');

    let user = await this.usersService.findByEmail(body.email);
    if (!user) {
      const role = (body.role as UserRole) || UserRole.CUSTOMER;
      user = await this.usersService.createUser({ email: body.email, password: Math.random().toString(36).slice(2), name: null, role });
    }

    return this.authService.login(user);
  }

  // --- Google OAuth endpoints ---

  @Get('google')
  @UseGuards(AuthGuard('google'))
  async googleAuth() {
    // initiates Google OAuth2 login flow
  }

  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleAuthRedirect(@Req() req: Request, @Res() res: Response) {
    try {
      const user = (req as any).user;
      if (!user) {
        return res.status(401).json({ message: 'Google authentication failed' });
      }
      // IMPORTANT: await the login result so we return the actual token object
      const token = await this.authService.login(user);
      // return JSON with the token object (e.g. { access_token: '...' })
      return res.json(token);
    } catch (err) {
      console.error('Error in googleAuthRedirect:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }
}
