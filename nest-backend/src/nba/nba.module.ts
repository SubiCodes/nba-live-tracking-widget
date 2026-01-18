import { Module } from '@nestjs/common';
import { NbaSchedulerService } from './nba-scheduler.service';
import { NbaTrackerService } from './nba-tracker.service';
import { NbaEventsGateway } from './nba-events.gateway';
import { NbaApiService } from './nba-api/nba-api.service';

@Module({
  providers: [NbaSchedulerService, NbaTrackerService, NbaEventsGateway, NbaApiService]
})
export class NbaModule { }
