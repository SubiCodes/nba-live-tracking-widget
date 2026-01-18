import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { NbaModule } from './nba/nba.module';

@Module({
  imports: [NbaModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
