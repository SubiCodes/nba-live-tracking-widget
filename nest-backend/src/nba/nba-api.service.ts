import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';

@Injectable()
export class NbaApiService {
    private readonly axiosInstance: AxiosInstance;
    private readonly logger = new Logger(NbaApiService.name);

    constructor() {
        this.axiosInstance = axios.create({
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Referer': 'https://www.nba.com/',
                'Origin': 'https://www.nba.com',
                'Accept': 'application/json',
            },
            timeout: 10000,
        });
    }

    async getScoreboard() {
        const url = 'https://cdn.nba.com/static/json/liveData/scoreboard/todaysScoreboard_00.json';
        try {
            const response = await this.axiosInstance.get(url);
            return response.data;
        } catch (error) {
            this.logger.error(`Scoreboard Fetch Failed: ${error.message}`);
            throw error;
        }
    }

    async getGameBoxscore(gameId: string) {
        // The gameId should be a 10-digit string (e.g., '0022300001')
        const url = `https://cdn.nba.com/static/json/liveData/boxscore/boxscore_${gameId}.json`;

        try {
            const response = await this.axiosInstance.get(url);
            // This returns the full boxscore including period-by-period scoring and player stats
            return response.data;
        } catch (error) {
            this.logger.error(`Boxscore Fetch Failed for Game ${gameId}: ${error.message}`);
            throw error;
        }
    }
}