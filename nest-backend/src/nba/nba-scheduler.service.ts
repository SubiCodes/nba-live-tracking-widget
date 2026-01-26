import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { NbaApiService } from './nba-api.service';
import { PrismaService } from 'src/prisma/prisma.servicet';
import { GameStatus } from '@prisma/client';

@Injectable()
export class NbaSchedulerService implements OnApplicationBootstrap {
  private readonly logger = new Logger(NbaSchedulerService.name);

  constructor(
    private readonly nbaApi: NbaApiService,
    private readonly prisma: PrismaService,
  ) { }

  // Run on startup so you don't have to wait until midnight to test
  async onApplicationBootstrap() {
    this.logger.log('App started: Running initial schedule fetch...');
    await this.handleDailyFetch();
  }

  @Cron('1 0 * * *', {
    // ✅ 5 fields (standard cron)
    name: 'NBA_DAILY_SCHEDULE',
    timeZone: 'Asia/Manila',
  })
  async handleDailyFetch() {
    this.logger.log('Fetching todays NBA schedule...');
    const data = await this.nbaApi.getScoreboard();

    const games = data.scoreboard?.games || [];
    this.logger.log(`Found ${games.length} games for today.`);

    // Filter for Golden State Warriors games only
    const gswGames = games.filter(
      (game) =>
        game.homeTeam.teamTricode === 'GSW' ||
        game.awayTeam.teamTricode === 'GSW',
    );

    this.logger.log(`Found ${gswGames.length} Warriors games.`);

    if (gswGames.length > 0) {
      // Check if latest game already exists in DB
      const latestGame = await this.prisma.game.findFirst({
        orderBy: { createdAt: 'desc' },
      });

      const currentGameId = gswGames[0].gameId;

      if (latestGame && latestGame.gameId === currentGameId) {
        this.logger.log(`Game ${currentGameId} already exists. Skipping save.`);
        return gswGames;
      }

      // Transform and save to database
      const gamesToSave = gswGames.map((game) => {
        const gameTimeUTC = new Date(game.gameTimeUTC);
        const gameTimePH = new Date(gameTimeUTC.getTime() + 8 * 60 * 60 * 1000);

        return {
          gameId: game.gameId,
          homeTeamName: game.homeTeam.teamName,
          homeTeamCity: game.homeTeam.teamCity,
          homeTeamTricode: game.homeTeam.teamTricode,
          homeTeamWins: game.homeTeam.wins,
          homeTeamLosses: game.homeTeam.losses,
          awayTeamName: game.awayTeam.teamName,
          awayTeamCity: game.awayTeam.teamCity,
          awayTeamTricode: game.awayTeam.teamTricode,
          awayTeamWins: game.awayTeam.wins,
          awayTeamLosses: game.awayTeam.losses,
          gameTimePH,
          status: this.mapApiStatusToEnum(game.gameStatus),
        };
      });

      await Promise.all(
        gamesToSave.map((game) =>
          this.prisma.game.upsert({
            where: { gameId: game.gameId },
            update: {
              // We update wins/losses in case they changed from yesterday,
              // but we DON'T update status to SCHEDULED if it's already LIVE or FINAL
              homeTeamWins: game.homeTeamWins,
              homeTeamLosses: game.homeTeamLosses,
              awayTeamWins: game.awayTeamWins,
              awayTeamLosses: game.awayTeamLosses,
            },
            create: game,
          }),
        ),
      );

      this.logger.log(`Saved ${gswGames.length} Warriors games to database.`);
    }

    return gswGames;
  }

  private mapApiStatusToEnum(apiStatus: number): GameStatus {
    switch (apiStatus) {
      case 2:
        return 'LIVE';
      case 3:
        return 'FINAL';
      case 1:
      default:
        return 'SCHEDULED';
    }
  }
}
