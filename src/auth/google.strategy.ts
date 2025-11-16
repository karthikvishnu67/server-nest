import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-google-oauth20';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(private readonly prisma: PrismaService) {
    super({
      clientID: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
      callbackURL: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:4000/auth/google/callback',
      scope: ['email', 'profile'],
    });
  }

  // called after Google authenticates the user
  async validate(accessToken: string, refreshToken: string, profile: any): Promise<any> {
    const email = profile?.emails?.[0]?.value;
    const googleId = profile?.id;
    if (!email) throw new Error('No email received from Google');

    // 1) try find by googleId
    let user = await this.prisma.user.findUnique({ where: { googleId } as any });

    // 2) fallback to email
    if (!user) {
      user = await this.prisma.user.findUnique({ where: { email } });
    }

    // 3) create if missing
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email,
          name: profile.displayName || null,
          googleId,
          role: 'CUSTOMER',
          // create a random password (not used for Google login)
          password: Math.random().toString(36).slice(2),
        },
      });
    } else if (!user.googleId) {
      // attach googleId if missing
      await this.prisma.user.update({ where: { id: user.id }, data: { googleId } });
    }

    // returned value is attached to req.user by passport
    return user;
  }
}
