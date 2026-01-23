import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SchedulerRegistry, Cron, CronExpression } from '@nestjs/schedule';
import { NbaApiService } from './nba-api.service';
import { PrismaService } from 'src/prisma/prisma.servicet';

@Injectable()
export class NbaTrackerService implements OnModuleInit {
    private readonly logger = new Logger(NbaTrackerService.name);
    private readonly TRACKER_NAME = 'gsw_live_tracker';

    constructor(
        private readonly nbaApi: NbaApiService,
        private readonly prisma: PrismaService,
        private schedulerRegistry: SchedulerRegistry,
    ) { }

    onModuleInit() {
        this.logger.log('NBA Tracker Service Initialized');
    }

    // Runs every 1 minute to check if the latest saved game has started
    @Cron(CronExpression.EVERY_MINUTE)
    async monitorGameStatus() {
        // 1. Skip if we are already tracking a live game
        if (this.isTrackerRunning()) return;

        // 2. Fetch the latest Warriors game saved by NbaSchedulerService
        const latestGame = await this.prisma.game.findFirst({
            orderBy: { gameTimePH: 'desc' },
        });

        if (!latestGame) {
            this.logger.debug('No Warriors games found in database.');
            return;
        }

        // 3. Check live status via NBA API
        const scoreboard = await this.nbaApi.getScoreboard();
        const liveMatch = scoreboard.scoreboard?.games?.find(
            (g) => g.gameId === latestGame.gameId
        );

        // gameStatus 2 = Live / In-Progress
        if (liveMatch && liveMatch.gameStatus === 2) {
            this.logger.log(`Game ${latestGame.gameId} is LIVE. Starting 4s tracker.`);
            this.startLiveTracker(latestGame.gameId);
        }
    }

    private startLiveTracker(gameId: string) {
        const interval = setInterval(async () => {
            try {
                const scoreboard = await this.nbaApi.getScoreboard();
                const game = scoreboard.scoreboard?.games?.find((g) => g.gameId === gameId);

                if (!game) return;

                this.logger.debug(`Live Score: ${game.awayTeam.score} - ${game.homeTeam.score}`);

                // gameStatus 3 = Final
                if (game.gameStatus === 3) {
                    this.logger.log(`Game ${gameId} has ended. Stopping tracker.`);
                    this.stopLiveTracker();
                }
            } catch (error) {
                this.logger.error('Error in live tracker loop', error);
            }
        }, 4000); // 4 seconds

        this.schedulerRegistry.addInterval(this.TRACKER_NAME, interval);
    }

    private stopLiveTracker() {
        try {
            this.schedulerRegistry.deleteInterval(this.TRACKER_NAME);
        } catch (e) {
            this.logger.warn('Attempted to stop a tracker that was not running.');
        }
    }

    private isTrackerRunning(): boolean {
        try {
            this.schedulerRegistry.getInterval(this.TRACKER_NAME);
            return true;
        } catch {
            return false;
        }
    }
}