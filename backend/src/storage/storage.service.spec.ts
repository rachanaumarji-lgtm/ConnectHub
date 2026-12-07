import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { jest } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { StorageService } from './storage.service';
import { PrismaService } from '../prisma/prisma.service';

describe('StorageService', () => {
  let service: StorageService;

const prisma = {
  uploadedFile: {
    findFirst: jest.fn<() => Promise<unknown>>(),
    findMany: jest.fn<() => Promise<unknown[]>>(),
  },
};

  beforeEach(() => {
    jest.clearAllMocks();

    const config = new ConfigService({
      S3_ENDPOINT: 'http://localhost:9000',
      S3_REGION: 'us-east-1',
      S3_ACCESS_KEY: 'test-access',
      S3_SECRET_KEY: 'test-secret',
      S3_BUCKET: 'test-files',
    });

    service = new StorageService(
      prisma as unknown as PrismaService,
      config,
    );
  });

  it('rejects missing files', async () => {
    await expect(
      service.upload(
        'user1',
        undefined as unknown as Express.Multer.File,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects files above 10 MB', async () => {
    const file = {
      size: 11 * 1024 * 1024,
      mimetype: 'text/plain',
    } as Express.Multer.File;

    await expect(
      service.upload('user1', file),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects unsupported file types', async () => {
    const file = {
      size: 100,
      mimetype: 'application/x-msdownload',
    } as Express.Multer.File;

    await expect(
      service.upload('user1', file),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects unauthorized downloads', async () => {
    prisma.uploadedFile.findFirst
      .mockResolvedValue(null);

    await expect(
      service.download('user1', 'file1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects unauthorized deletions', async () => {
    prisma.uploadedFile.findFirst
      .mockResolvedValue(null);

    await expect(
      service.remove('user1', 'file1'),
    ).rejects.toThrow(NotFoundException);
  });
});