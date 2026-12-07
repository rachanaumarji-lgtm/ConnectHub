import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Request,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  StreamableFile,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { StorageService } from './storage.service';

@Controller('storage')
@UseGuards(JwtAuthGuard)
export class StorageController {
  constructor(
    private readonly storageService: StorageService,
  ) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 10 * 1024 * 1024,
      },
    }),
  )
  upload(
    @Request() req: { user: { userId: string } },
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.storageService.upload(
      req.user.userId,
      file,
    );
  }

  @Get()
  findAll(
    @Request() req: { user: { userId: string } },
  ) {
    return this.storageService.findAll(
      req.user.userId,
    );
  }

  @Get(':id')
  async download(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
  ) {
    const result =
      await this.storageService.download(
        req.user.userId,
        id,
      );

    const filename =
      result.file.originalName.replace(
        /[^a-zA-Z0-9._-]/g,
        '_',
      );

    return new StreamableFile(result.buffer, {
      type: 'application/octet-stream',
      disposition:
        `attachment; filename="${filename}"`,
    });
  }

  @Delete(':id')
  remove(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
  ) {
    return this.storageService.remove(
      req.user.userId,
      id,
    );
  }
}