// src/app.controller.ts
import { Controller, Get, Param } from '@nestjs/common';
import { NbaApiService } from './nba/nba-api.service';

@Controller('test')
export class AppController {
  constructor(private readonly nbaApi: NbaApiService) { }

  @Get('game/:id')
  async testGameData(@Param('id') id: string) {
    return await this.nbaApi.getGameBoxscore(id);
  }
}