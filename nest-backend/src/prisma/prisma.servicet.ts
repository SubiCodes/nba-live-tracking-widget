// src/prisma/prisma.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaClient } from '@prisma/client'; // adjust path to your generated client
import { PrismaNeon } from '@prisma/adapter-neon';

@Injectable()
export class PrismaService extends PrismaClient {
    constructor() {
        const adapter = new PrismaNeon({
            connectionString: process.env.DATABASE_URL as string,
        });

        super({ adapter });
    }
}