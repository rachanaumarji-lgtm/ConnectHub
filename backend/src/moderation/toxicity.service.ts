import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ToxicityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  analyze(text: string) {
    const enabled =
      this.config.get<string>(
        'TOXICITY_CHECK_ENABLED',
      ) === 'true';

    const phrases = [
      'toxic_test_phrase',
      'spam_test_phrase',
    ];

    const matched = phrases.find((phrase) =>
      text.toLowerCase().includes(phrase),
    );

    return {
      flagged: enabled && Boolean(matched),
      matchedPhrase: matched ?? null,
    };
  }

  async checkPost(
    postId: string,
    authorId: string,
    content: string,
  ) {
    const result = this.analyze(content);

    if (!result.flagged) return;

    await this.prisma.moderationFlag.create({
      data: {
        postId,
        reporterId: authorId,
        reason: 'INAPPROPRIATE_CONTENT',
        description: 'Automatically flagged by toxicity stub',
      },
    });
  }
}