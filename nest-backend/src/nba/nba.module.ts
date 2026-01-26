import { Module } from '@nestjs/common';
import { NbaSchedulerService } from './nba-scheduler.service';
import { NbaTrackerService } from './nba-tracker.service';
import { NbaEventsGateway } from './nba-events.gateway';
import { NbaApiService } from './nba-api.service';
import { PrismaService } from 'src/prisma/prisma.servicet';

@Module({
  providers: [
    NbaSchedulerService,
    NbaTrackerService,
    NbaEventsGateway,
    NbaApiService,
    PrismaService,
  ],
  exports: [NbaApiService],
})
export class NbaModule {}
