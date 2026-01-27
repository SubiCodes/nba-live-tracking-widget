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
  ) { }

  onModuleInit() {
    this.logger.log('NBA Tracker Service Initialized');
  }

  /**
   * Monitor for upcoming or currently live games.
   * Runs every minute.
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async monitorGameStatus() {
    // 1. Skip if we are already actively tracking a game
    if (this.isTrackerRunning()) return;

    try {
      this.logger.debug('Checking live scoreboard for Warriors games...');

      // 2. Fetch the current league-wide scoreboard
      const scoreboard = await this.nbaApi.getScoreboard();
      const games = scoreboard.scoreboard?.games || [];

      // 3. Find if any Warriors game is currently LIVE (gameStatus 2)
      const liveGswGame = games.find(
        (g) =>
          (g.homeTeam.teamTricode === 'GSW' || g.awayTeam.teamTricode === 'GSW') &&
          g.gameStatus === 2,
      );

      if (liveGswGame) {
        this.logger.log(`Found LIVE Warriors game: ${liveGswGame.gameId}. Starting tracker.`);

        // Ensure the game exists in our DB (or update its status) before starting
        await this.syncGameStatus(liveGswGame.gameId, GameStatus.LIVE);

        this.startLiveTracker(liveGswGame.gameId);
      }
    } catch (error) {
      this.logger.error('Failed to monitor game status via scoreboard API', error.stack);
    }
  }

  /**
   * Helper to ensure our Database reflects the LIVE status found in the API
   */
  private async syncGameStatus(gameId: string, status: GameStatus) {
    await this.prisma.game.updateMany({
      where: { gameId },
      data: { status },
    });
  }


  /**
   * Starts a high-frequency interval to poll the boxscore.
   */
  private startLiveTracker(gameId: string) {
    // Use a local variable to cache the last state in memory
    let lastStateCache: any = null;

    const interval = setInterval(async () => {
      try {
        // 1. Fetch current data from NBA API (The only "slow" part remaining)
        const boxscoreData = await this.nbaApi.getGameBoxscore(gameId);
        const g = boxscoreData.game;
        if (!g) return;

        // 2. Compare against in-memory cache instead of Database
        const hasChanged =
          !lastStateCache ||
          lastStateCache.homeScore !== g.homeTeam.score ||
          lastStateCache.awayScore !== g.awayTeam.score ||
          lastStateCache.gameClock !== g.gameClock ||
          lastStateCache.period !== g.period ||
          lastStateCache.statusText !== g.gameStatusText; // Detects Timeouts/End of Quarters

        if (hasChanged) {
          const apiStatus = this.mapStatus(g.gameStatus);

          // Update the in-memory cache immediately
          lastStateCache = {
            homeScore: g.homeTeam.score,
            awayScore: g.awayTeam.score,
            gameClock: g.gameClock,
            period: g.period,
            statusText: g.gameStatusText,
          };

          // 3. Perform DB Updates in the background (don't 'await' if you want max speed)
          // We still await here for data integrity, but the check above is now instant.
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

          await this.prisma.game.update({
            where: { gameId },
            data: { status: apiStatus },
          });

          this.logger.debug(
            `Update: [${g.awayTeam.teamTricode} ${g.awayTeam.score}] @ [${g.homeTeam.teamTricode} ${g.homeTeam.score}] - ${g.gameStatusText}`
          );

          // 4. Emit via WebSocket
          // this.eventsGateway.server.emit(`game_update_${gameId}`, updatedBoxScore);
        }

        // 5. Final check
        if (g.gameStatus === 3) {
          this.logger.log(`Game ${gameId} has ended. Stopping tracker.`);
          this.stopLiveTracker();
        }
      } catch (error) {
        this.logger.error(`Error in live tracker loop for ${gameId}`, error.stack);
      }
    }, 2000); // 2s is safer for preventing API rate limits while keeping it snappy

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