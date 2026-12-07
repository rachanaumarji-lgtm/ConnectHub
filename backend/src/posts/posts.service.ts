import { WebhooksService } from '../webhooks/webhooks.service';
import { ToxicityService } from '../moderation/toxicity.service';
import { SearchService } from '../search/search.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';

import {
  Prisma,
  PostStatus,
  VoteType,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { CreatePostDto } from './dto/create-post.dto';
import { ListPostsDto } from './dto/list-posts.dto';
import { VotePostDto } from './dto/vote-post.dto';

const authorSelect = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
} satisfies Prisma.UserSelect;

const postInclude = {
  author: {
    select: authorSelect,
  },
  category: true,
  tags: {
    include: {
      tag: true,
    },
  },
  _count: {
    select: {
      comments: {
        where: { deletedAt: null },
      },
      votes: true,
    },
  },
} satisfies Prisma.PostInclude;

@Injectable()
export class PostsService {
  constructor(
  private readonly prisma: PrismaService,
  private readonly search: SearchService,
  private readonly notifications: NotificationsService,
  private readonly toxicityService: ToxicityService,
  private readonly webhooksService: WebhooksService,
) {}

  async create(userId: string, dto: CreatePostDto) {
    const category = await this.prisma.category.findUnique({
      where: { id: dto.categoryId },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    const title = dto.title.trim();
    const content = dto.content.trim();

    if (title.length < 3 || !content) {
      throw new BadRequestException(
        'Valid title and content are required',
      );
    }

    const tags = [
      ...new Set(
        (dto.tags || []).map((tag) =>
          tag.trim().toLowerCase(),
        ),
      ),
    ].sort();

    const post = await this.prisma.$transaction(async (tx) => {
      const tagIds: string[] = [];

      for (const name of tags) {
        const tag = await tx.tag.upsert({
          where: { slug: name },
          update: {},
          create: {
            name,
            slug: name,
          },
          
        });

        tagIds.push(tag.id);
      }

      return tx.post.create({
        data: {
          title,
          content,
          authorId: userId,
          categoryId: dto.categoryId,
          tags: {
            create: tagIds.map((tagId) => ({
              tagId,
            })),
          },
        },
        include: postInclude,
      });
      
    });
    await this.search.indexPost(post.id).catch((error) => {
  console.error('Post indexing failed:', error);
});

await this.notifications
  .notifyMentions(
    `${post.title}\n${post.content}`,
    userId,
    `/posts/${post.id}`,
  )
  .catch((error) => {
    console.error('Mention notification failed:', error);
  });
await this.toxicityService
  .checkPost(
    post.id,
    post.authorId,
    `${post.title} ${post.content}`,
  )
  .catch((error) =>
    console.error('Toxicity check failed', error),
  );
  await this.webhooksService.publish(
  'POST_CREATED',
  post.id,
  post.authorId,
  {
    id: post.id,
    title: post.title,
    content: post.content,
    authorId: post.authorId,
    categoryId: post.categoryId,
    createdAt: post.createdAt.toISOString(),
  },
).catch((error) => {
  console.error('Post webhook failed', error);
});
return post;
  }

  async findAll(dto: ListPostsDto) {
    const page = dto.page || 1;
    const limit = dto.limit || 10;

    const where: Prisma.PostWhereInput = {
      deletedAt: null,
      status: {
        not: PostStatus.HIDDEN,
      },
    };

    if (dto.categoryId) {
      where.categoryId = dto.categoryId;
    }

    if (dto.tag) {
      where.tags = {
        some: {
          tag: {
            slug: dto.tag.toLowerCase(),
          },
        },
      };
    }

    const [posts, total] =
      await this.prisma.$transaction([
        this.prisma.post.findMany({
          where,
          include: postInclude,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: [
            { isPinned: 'desc' },
            {
              createdAt:
                dto.sort === 'oldest' ? 'asc' : 'desc',
            },
            { id: 'asc' },
          ],
        }),

        this.prisma.post.count({ where }),
      ]);

    const votes = await this.prisma.postVote.groupBy({
      by: ['postId', 'type'],
      where: {
        postId: {
          in: posts.map((post) => post.id),
        },
      },
      _count: {
        _all: true,
      },
    });

    const data = posts.map((post) => {
      const upvotes =
        votes.find(
          (vote) =>
            vote.postId === post.id &&
            vote.type === VoteType.UPVOTE,
        )?._count._all || 0;

      const downvotes =
        votes.find(
          (vote) =>
            vote.postId === post.id &&
            vote.type === VoteType.DOWNVOTE,
        )?._count._all || 0;

      return {
        ...post,
        upvotes,
        downvotes,
        score: upvotes - downvotes,
      };
    });

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const post = await this.prisma.post.findFirst({
      where: {
        id,
        deletedAt: null,
        status: {
          not: PostStatus.HIDDEN,
        },
      },
      include: {
        ...postInclude,
        comments: {
          where: {
            deletedAt: null,
          },
          orderBy: {
            createdAt: 'asc',
          },
          include: {
            author: {
              select: authorSelect,
            },
          },
        },
      },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const [upvotes, downvotes] =
      await this.prisma.$transaction([
        this.prisma.postVote.count({
          where: {
            postId: id,
            type: VoteType.UPVOTE,
          },
        }),

        this.prisma.postVote.count({
          where: {
            postId: id,
            type: VoteType.DOWNVOTE,
          },
        }),
      ]);

    return {
      ...post,
      upvotes,
      downvotes,
      score: upvotes - downvotes,
    };
  }

  async vote(
    postId: string,
    userId: string,
    dto: VotePostDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const post = await tx.post.findFirst({
        where: {
          id: postId,
          deletedAt: null,
          status: {
            not: PostStatus.HIDDEN,
          },
        },
      });

      if (!post) {
        throw new NotFoundException('Post not found');
      }

      if (post.status === PostStatus.LOCKED) {
        throw new ForbiddenException('Post is locked');
      }

      await tx.postVote.upsert({
        where: {
          userId_postId: {
            userId,
            postId,
          },
        },
        update: {
          type: dto.type,
        },
        create: {
          userId,
          postId,
          type: dto.type,
        },
      });

      const upvotes = await tx.postVote.count({
        where: {
          postId,
          type: VoteType.UPVOTE,
        },
      });

      const downvotes = await tx.postVote.count({
        where: {
          postId,
          type: VoteType.DOWNVOTE,
        },
      });

      return {
        postId,
        userVote: dto.type,
        upvotes,
        downvotes,
        score: upvotes - downvotes,
      };
    });
  }
}