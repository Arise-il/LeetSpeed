/*
  Warnings:

  - You are about to drop the column `fortyTwoId` on the `User` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[googleId]` on the table `User` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "User_fortyTwoId_key";

-- AlterTable
ALTER TABLE "User" DROP COLUMN "fortyTwoId",
ADD COLUMN     "googleId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");
