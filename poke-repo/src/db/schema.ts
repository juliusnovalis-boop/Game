import { integer, jsonb, pgTable, serial, text, timestamp, uuid } from "drizzle-orm/pg-core";

// One save slot per browser (clientId is generated client side and stored in localStorage).
export const trainers = pgTable("trainers", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: text("client_id").notNull().unique(),
  name: text("name").notNull(),
  badges: integer("badges").notNull().default(0),
  caught: integer("caught").notNull().default(0),
  playSeconds: integer("play_seconds").notNull().default(0),
  state: jsonb("state").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Champions who defeated the rival in the stadium.
export const hallOfFame = pgTable("hall_of_fame", {
  id: serial("id").primaryKey(),
  trainerName: text("trainer_name").notNull(),
  team: jsonb("team").notNull(),
  playSeconds: integer("play_seconds").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
