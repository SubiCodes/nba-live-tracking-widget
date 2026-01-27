/* eslint-disable no-empty */
import { Injectable, Logger } from '@nestjs/common';
import { SchedulerRegistry, Cron, CronExpression } from '@nestjs/schedule';
import { NbaApiService } from './nba-api.service';
import { PrismaService } from 'src/prisma/prisma.servicet';
import { GameStatus } from '@prisma/client';

@Injectable()
export class NbaTrackerService {
  private readonly logger = new Logger(NbaTrackerService.name);
  private readonly TRACKER_NAME = 'gsw_live_tracker';

  // THE LIVE CACHE: This holds the source of truth during the game
  private liveBoxScoreCache: any = null;

  constructor(
    private readonly nbaApi: NbaApiService,
    private readonly prisma: PrismaService,
    private schedulerRegistry: SchedulerRegistry,
    // private readonly eventsGateway: EventsGateway, 
  ) { }

  /**
   * Providing a Getter so your Controller can return the current 
   * live score instantly if a user joins mid-game.
   */
  getLiveScore() {
    return this.liveBoxScoreCache;
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async monitorGameStatus() {
    if (this.isTrackerRunning()) return;

    const scoreboard = await this.nbaApi.getScoreboard();
    const liveGswGame = scoreboard.scoreboard?.games?.find(
      (g) =>
        (g.homeTeam.teamTricode === 'GSW' || g.awayTeam.teamTricode === 'GSW') &&
        g.gameStatus === 2,
    );

    if (liveGswGame) {
      this.logger.log(`LIVE game detected: ${liveGswGame.gameId}`);
      this.startLiveTracker(liveGswGame.gameId);
    }
  }

  private startLiveTracker(gameId: string) {
    const interval = setInterval(async () => {
      try {
        const boxscoreData = await this.nbaApi.getGameBoxscore(gameId);
        const g = boxscoreData.game;
        if (!g) return;

        // 1. Compare API data to our IN-MEMORY cache
        const hasChanged =
          !this.liveBoxScoreCache ||
          this.liveBoxScoreCache.homeScore !== g.homeTeam.score ||
          this.liveBoxScoreCache.awayScore !== g.awayTeam.score ||
          this.liveBoxScoreCache.gameClock !== g.gameClock ||
          this.liveBoxScoreCache.statusText !== g.gameStatusText;

        if (hasChanged) {
          // 2. Update the Memory Cache (This is what new users will see)
          this.liveBoxScoreCache = {
            gameId: g.gameId,
            homeScore: g.homeTeam.score,
            awayScore: g.awayTeam.score,
            gameClock: g.gameClock,
            period: g.period,
            statusText: g.gameStatusText,
            homeTeamTricode: g.homeTeam.teamTricode,
            awayTeamTricode: g.awayTeam.teamTricode,
          };

          // 3. Emit to WebSockets IMMEDIATELY
          // this.eventsGateway.server.emit(`game_update`, this.liveBoxScoreCache);

          this.logger.debug(`-------------------------------`);
          this.logger.debug(`Live Update Sent: ${g.gameStatusText}`);
          this.logger.debug(`Score: ${g.homeTeam.teamTricode} ${g.homeTeam.score} - ${g.awayTeam.score} ${g.awayTeam.teamTricode}`);
          this.logger.debug(`Time: ${g.gameClock} Q${g.period}`);
          this.logger.debug(`-------------------------------`);
        }

        // 4. If Game Ends: Save to DB ONCE and Stop
        if (g.gameStatus === 3) {
          this.logger.log(`Game ${gameId} FINISHED. Saving final result to DB.`);
          await this.saveFinalResult(g);
          this.stopLiveTracker();
        }
      } catch (error) {
        this.logger.error(`Tracker Error: ${error.message}`);
      }
    }, 2000);

    this.schedulerRegistry.addInterval(this.TRACKER_NAME, interval);
  }

  private async saveFinalResult(g: any) {
    await this.prisma.boxScore.upsert({
      where: { gameId: g.gameId },
      update: {
        homeScore: g.homeTeam.score,
        awayScore: g.awayTeam.score,
        gameClock: g.gameClock || '00:00', // Provide clock
        period: g.period,                  // Provide period
        status: GameStatus.FINAL,
        statusText: 'Final',
      },
      create: {
        gameId: g.gameId,
        homeTeamTricode: g.homeTeam.teamTricode,
        awayTeamTricode: g.awayTeam.teamTricode,
        homeScore: g.homeTeam.score,
        awayScore: g.awayTeam.score,
        gameClock: g.gameClock || '00:00', // Provide clock
        period: g.period,                  // Provide period
        status: GameStatus.FINAL,
        statusText: 'Final',
      },
    });

    // Background update for Game table
    this.prisma.game.update({
      where: { gameId: g.gameId },
      data: { status: GameStatus.FINAL },
    }).catch(e => this.logger.error(`Final Game status update failed: ${e.message}`));

    this.liveBoxScoreCache = null;
  }

  private stopLiveTracker() {
    try {
      this.schedulerRegistry.deleteInterval(this.TRACKER_NAME);
    } catch { }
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