import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
    private readonly logger = new Logger(PrismaService.name);

    constructor() {
        const url = process.env.DATABASE_URL;

        // Debugging Log
        console.log('--- Database Connection Debug ---');
        console.log('DATABASE_URL defined:', !!url);
        if (url) {
            console.log('URL Prefix:', url.substring(0, 15) + '...');
        }
        console.log('---------------------------------');

        const adapter = new PrismaNeon({
            connectionString: url as string,
        });

        super({ adapter });
    }

    async onModuleInit() {
        await this.$connect();
    }
}