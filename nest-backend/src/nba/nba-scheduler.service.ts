import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { NbaApiService } from './nba-api.service';

@Injectable()
export class NbaSchedulerService implements OnApplicationBootstrap {
    private readonly logger = new Logger(NbaSchedulerService.name);

    constructor(private readonly nbaApi: NbaApiService) { }

    // Run on startup so you don't have to wait until midnight to test
    async onApplicationBootstrap() {
        this.logger.log('App started: Running initial schedule fetch...');
        await this.handleDailyFetch();
    }

    // Cron for 12:15:00 AM Philippines Time
    @Cron('0 0 0 * * *', {
        name: 'NBA_DAILY_SCHEDULE',
        timeZone: 'Asia/Manila',
    })
    async handleDailyFetch() {
        this.logger.log('Fetching today’s NBA schedule...');
        const data = await this.nbaApi.getScoreboard();

        const games = data.scoreboard?.games || [];
        this.logger.log(`Found ${games.length} games for today.`);
        this.logger.log("Fetched games: ", games);

        // We will later map these games to our dynamic tracker
        return games;
    }
}