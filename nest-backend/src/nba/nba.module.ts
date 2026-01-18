import { Module } from '@nestjs/common';
import { NbaSchedulerService } from './nba-scheduler/nba-scheduler.service';
import { NbaTrackerService } from './nba-tracker/nba-tracker.service';
import { NbaEventsGateway } from './nba-events/nba-events.gateway';

@Module({
  providers: [NbaSchedulerService, NbaTrackerService, NbaEventsGateway]
})
export class NbaModule {}
