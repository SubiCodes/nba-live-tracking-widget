import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SchedulerRegistry, Cron, CronExpression } from '@nestjs/schedule';
import { NbaApiService } from './nba-api.service';
import { PrismaService } from 'src/prisma/prisma.servicet';
import { GameStatus } from '@prisma/client';

@Injectable()
export class NbaTrackerService implements OnModuleInit {
  private readonly logger = new Logger(NbaTrackerService.name);
  private readonly TRACKER_NAME = 'gsw_live_tracker';

  constructor(
    private readonly nbaApi: NbaApiService,
    private readonly prisma: PrismaService,
    private schedulerRegistry: SchedulerRegistry,
    // private readonly eventsGateway: EventsGateway, // Inject this when ready
  ) {}

  onModuleInit() {
    this.logger.log('NBA Tracker Service Initialized');
  }

  /**
   * Monitor for upcoming or currently live games.
   * Runs every minute.
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async monitorGameStatus() {
    if (this.isTrackerRunning()) return;

    // 1. Find a game that is SCHEDULED but the start time has passed (or is now)
    const gameToStart = await this.prisma.game.findFirst({
      where: {
        status: GameStatus.SCHEDULED,
        gameTimePH: { lte: new Date() },
      },
      orderBy: { gameTimePH: 'asc' },
    });

    if (!gameToStart) return;

    // 2. Verify with Live Scoreboard API
    const scoreboard = await this.nbaApi.getScoreboard();
    const liveMatch = scoreboard.scoreboard?.games?.find(
      (g) => g.gameId === gameToStart.gameId,
    );

    // gameStatus 2 = Live / In-Progress
    if (liveMatch && liveMatch.gameStatus === 2) {
      this.logger.log(`Game ${gameToStart.gameId} is LIVE. Starting 4s tracker.`);
      this.startLiveTracker(gameToStart.gameId);
    }
  }

  /**
   * Starts a high-frequency interval to poll the boxscore.
   */
  private startLiveTracker(gameId: string) {
    const interval = setInterval(async () => {
      try {
        // 1. Fetch current data from NBA API
        const boxscoreData = await this.nbaApi.getGameBoxscore(gameId);
        const g = boxscoreData.game;
        if (!g) return;

        // 2. Fetch last saved state from DB for comparison
        const lastSaved = await this.prisma.boxScore.findUnique({
          where: { gameId },
        });

        // 3. Compare for changes: Check Scores, Period, or Game Clock
        const hasChanged = 
          !lastSaved || 
          lastSaved.homeScore !== g.homeTeam.score ||
          lastSaved.awayScore !== g.awayTeam.score ||
          lastSaved.gameClock !== g.gameClock ||
          lastSaved.period !== g.period;

        if (hasChanged) {
          const apiStatus = this.mapStatus(g.gameStatus);

          // 4. Update Database
          const updatedBoxScore = await this.prisma.boxScore.upsert({
            where: { gameId },
            update: {
              homeScore: g.homeTeam.score,
              awayScore: g.awayTeam.score,
              gameClock: g.gameClock,
              period: g.period,
              status: apiStatus,
              statusText: g.gameStatusText,
            },
            create: {
              gameId: g.gameId,
              homeTeamTricode: g.homeTeam.teamTricode,
              awayTeamTricode: g.awayTeam.teamTricode,
              homeScore: g.homeTeam.score,
              awayScore: g.awayTeam.score,
              gameClock: g.gameClock,
              period: g.period,
              status: apiStatus,
              statusText: g.gameStatusText,
            },
          });

          // Keep the parent Game status in sync
          await this.prisma.game.update({
            where: { gameId },
            data: { status: apiStatus }
          });

          // 5. Emit via WebSocket for Mobile App
          // this.eventsGateway.server.emit(`game_update_${gameId}`, updatedBoxScore);
          
          this.logger.debug(
            `Update: [${g.awayTeam.teamTricode} ${g.awayTeam.score}] @ [${g.homeTeam.teamTricode} ${g.homeTeam.score}] - ${g.gameStatusText}`
          );
        }

        // 6. Stop tracker if game status is 3 (Final)
        if (g.gameStatus === 3) {
          this.logger.log(`Game ${gameId} has ended. Stopping tracker.`);
          this.stopLiveTracker();
        }
      } catch (error) {
        this.logger.error(`Error in live tracker loop for ${gameId}`, error.stack);
      }
    }, 4000);

    this.schedulerRegistry.addInterval(this.TRACKER_NAME, interval);
  }

  /**
   * Helper to map NBA API numeric status to Prisma Enum
   */
  private mapStatus(apiStatus: number): GameStatus {
    switch (apiStatus) {
      case 2:
        return GameStatus.LIVE;
      case 3:
        return GameStatus.FINAL;
      default:
        return GameStatus.SCHEDULED;
    }
  }

  /**
   * Stops the active interval and removes it from the registry
   */
  private stopLiveTracker() {
    try {
      this.schedulerRegistry.deleteInterval(this.TRACKER_NAME);
    } catch (e) {
      this.logger.warn(`Stop failed: Tracker not running. ${e.message}`);
    }
  }

  /**
   * Utility to check if the interval is already registered
   */
  private isTrackerRunning(): boolean {
    try {
      this.schedulerRegistry.getInterval(this.TRACKER_NAME);
      return true;
    } catch {
      return false;
    }
  }
}