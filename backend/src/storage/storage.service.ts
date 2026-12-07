import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';

import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class StorageService {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.bucket =
      config.get<string>('S3_BUCKET') ||
      'connecthub-files';

    this.client = new S3Client({
      endpoint: config.get<string>('S3_ENDPOINT'),
      region: config.get<string>('S3_REGION') ||
        'us-east-1',
      forcePathStyle: true,
      credentials: {
        accessKeyId:
          config.getOrThrow<string>('S3_ACCESS_KEY'),
        secretAccessKey:
          config.getOrThrow<string>('S3_SECRET_KEY'),
      },
    });
  }

  async upload(
    ownerId: string,
    file: Express.Multer.File,
  ) {
    if (!file || !file.size) {
      throw new BadRequestException('File is required');
    }

    if (file.size > 10 * 1024 * 1024) {
      throw new BadRequestException(
        'Maximum file size is 10 MB',
      );
    }

    const allowed = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
      'text/plain',
    ];

    if (!allowed.includes(file.mimetype)) {
      throw new BadRequestException(
        'Unsupported file type',
      );
    }

    const objectKey = `${ownerId}/${randomUUID()}`;

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
        Body: file.buffer,
        ContentType: file.mimetype,
      }),
    );

    try {
      const saved =
        await this.prisma.uploadedFile.create({
          data: {
            ownerId,
            objectKey,
            originalName: file.originalname,
            mimeType: file.mimetype,
            size: file.size,
          },
        });

      return {
        id: saved.id,
        originalName: saved.originalName,
        mimeType: saved.mimeType,
        size: saved.size,
        url: `/api/storage/${saved.id}`,
      };
    } catch (error) {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: objectKey,
        }),
      ).catch(() => undefined);

      throw error;
    }
  }

  async findAll(ownerId: string) {
    return this.prisma.uploadedFile.findMany({
      where: { ownerId },
      select: {
        id: true,
        originalName: true,
        mimeType: true,
        size: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async download(ownerId: string, id: string) {
    const file =
      await this.prisma.uploadedFile.findFirst({
        where: { id, ownerId },
      });

    if (!file) {
      throw new NotFoundException('File not found');
    }

    const object = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: file.objectKey,
      }),
    );

    if (!object.Body) {
      throw new NotFoundException(
        'Stored object not found',
      );
    }

    return {
      file,
      buffer: Buffer.from(
        await object.Body.transformToByteArray(),
      ),
    };
  }

  async remove(ownerId: string, id: string) {
    const file =
      await this.prisma.uploadedFile.findFirst({
        where: { id, ownerId },
      });

    if (!file) {
      throw new NotFoundException('File not found');
    }

    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: file.objectKey,
      }),
    );

    await this.prisma.uploadedFile.delete({
      where: { id },
    });

    return { message: 'File deleted' };
  }
}