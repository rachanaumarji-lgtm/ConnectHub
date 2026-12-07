import {
  Injectable,
  OnModuleInit,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Meilisearch } from 'meilisearch';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SearchService implements OnModuleInit {
  private readonly client: Meilisearch;
  private readonly logger = new Logger(SearchService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.client = new Meilisearch({
      host:
        this.config.get<string>('MEILI_HOST') ||
        'http://localhost:7700',
      apiKey:
        this.config.getOrThrow<string>('MEILI_MASTER_KEY'),
    });
  }

  async onModuleInit() {
    await this.client.health();

    const index = this.client.index('posts');

    const task = await index.updateSettings({
      searchableAttributes: [
        'title',
        'content',
        'tags',
        'category',
        'author',
      ],
      filterableAttributes: ['categoryId'],
      sortableAttributes: ['createdAt'],
    });

    await this.client.tasks.waitForTask(task.taskUid);

    await this.reindexAll();

    this.logger.log('Meilisearch connected');
  }

  async indexPost(postId: string) {
    const post = await this.prisma.post.findFirst({
      where: {
        id: postId,
        deletedAt: null,
        status: { not: 'HIDDEN' },
      },
      include: {
        author: true,
        category: true,
        tags: {
          include: { tag: true },
        },
      },
    });

    if (!post) {
      await this.client.index('posts').deleteDocument(postId);
      return;
    }

    await this.client.index('posts').addDocuments(
      [
        {
          id: post.id,
          title: post.title,
          content: post.content,
          author: post.author.username,
          category: post.category.name,
          categoryId: post.categoryId,
          tags: post.tags.map((item) => item.tag.name),
          createdAt: post.createdAt.getTime(),
        },
      ],
      { primaryKey: 'id' },
    );
  }

  async reindexAll() {
    const posts = await this.prisma.post.findMany({
      where: {
        deletedAt: null,
        status: { not: 'HIDDEN' },
      },
      select: { id: true },
    });

    for (const post of posts) {
      await this.indexPost(post.id);
    }

    return {
      indexed: posts.length,
    };
  }

  async search(query: string) {
    const result = await this.client.index('posts').search(
      query,
      { limit: 50 },
    );

    const ids = result.hits.map((hit) => String(hit.id));

    const posts = await this.prisma.post.findMany({
      where: {
        id: { in: ids },
        deletedAt: null,
        status: { not: 'HIDDEN' },
      },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            displayName: true,
          },
        },
        category: true,
        tags: {
          include: { tag: true },
        },
      },
    });

    const byId = new Map(posts.map((post) => [post.id, post]));

    const hits = ids
      .map((id) => byId.get(id))
      .filter(Boolean);

    return {
      query,
      hits,
      total: hits.length,
    };
  }
}