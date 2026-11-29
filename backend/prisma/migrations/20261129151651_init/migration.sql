-- CreateTable
CREATE TABLE "airports" (
    "id" SERIAL NOT NULL,
    "code" VARCHAR(3) NOT NULL,
    "city" VARCHAR(100) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "timezone" VARCHAR(50) NOT NULL,

    CONSTRAINT "airports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "airports_code_key" ON "airports"("code");
