import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Param,
  Request,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
} from '@nestjs/common';

import { PostsService } from './posts.service';
import { CreatePostDto } from './dto/create-post.dto';
import { ListPostsDto } from './dto/list-posts.dto';
import { VotePostDto } from './dto/vote-post.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('posts')
export class PostsController {
  constructor(
    private readonly postsService: PostsService,
  ) {}

  @Get()
  findAll(@Query() dto: ListPostsDto) {
    return this.postsService.findAll(dto);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.postsService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(
    @Body() dto: CreatePostDto,
    @Request() req: { user: { userId: string } },
  ) {
    return this.postsService.create(
      req.user.userId,
      dto,
    );
  }

  @Post(':id/vote')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  vote(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VotePostDto,
    @Request() req: { user: { userId: string } },
  ) {
    return this.postsService.vote(
      id,
      req.user.userId,
      dto,
    );
  }
}