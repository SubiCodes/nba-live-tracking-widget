-- CreateTable
CREATE TABLE "Game" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "homeTeamName" TEXT NOT NULL,
    "homeTeamCity" TEXT NOT NULL,
    "homeTeamTricode" TEXT NOT NULL,
    "homeTeamWins" INTEGER NOT NULL,
    "homeTeamLosses" INTEGER NOT NULL,
    "awayTeamName" TEXT NOT NULL,
    "awayTeamCity" TEXT NOT NULL,
    "awayTeamTricode" TEXT NOT NULL,
    "awayTeamWins" INTEGER NOT NULL,
    "awayTeamLosses" INTEGER NOT NULL,
    "gameTimePH" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Game_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Game_gameId_key" ON "Game"("gameId");

-- CreateIndex
CREATE INDEX "Game_gameId_idx" ON "Game"("gameId");

-- CreateIndex
CREATE INDEX "Game_gameTimePH_idx" ON "Game"("gameTimePH");
