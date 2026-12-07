import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';

import { DIGEST_QUEUE } from '../jobs/queue.constants';
import { DigestsService } from './digests.service';

@Processor(DIGEST_QUEUE)
export class DigestsProcessor extends WorkerHost {
  private readonly logger =
    new Logger(DigestsProcessor.name);

  constructor(
    private readonly digestsService: DigestsService,
  ) {
    super();
  }

  async process(job: Job) {
    this.logger.log(`Processing digest job ${job.id}`);

    const result = await this.digestsService.generate();

    this.logger.log(JSON.stringify(result));

    return result;
  }
}