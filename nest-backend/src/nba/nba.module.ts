import { Module } from '@nestjs/common';
import { NbaSchedulerService } from './nba-scheduler.service';
import { NbaTrackerService } from './nba-tracker.service';
import { NbaEventsGateway } from './nba-events.gateway';

@Module({
  providers: [NbaSchedulerService, NbaTrackerService, NbaEventsGateway]
})
export class NbaModule { }
