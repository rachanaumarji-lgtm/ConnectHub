import {
  Controller,
  Get,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { SearchService } from './search.service';

@Controller('search')
export class SearchController {
  constructor(
    private readonly searchService: SearchService,
  ) {}

  @Get('posts')
  searchPosts(@Query('q') query: string) {
    if (
      typeof query !== 'string' ||
      !query.trim() ||
      query.length > 200
    ) {
      throw new BadRequestException('Invalid search query');
    }

    return this.searchService.search(query.trim());
  }
}