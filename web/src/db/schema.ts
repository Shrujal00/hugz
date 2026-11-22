import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { UIMessage } from "ai";

/** A Hugz: one agent with one job. The home chat ("home") is not stored here. */
export const agents = pgTable("agents", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  job: text("job").notNull(),
  color: text("color").notNull(),
  shape: text("shape").notNull(),
  /** "provider/model", e.g. "anthropic/claude-opus-5-5". Null means the app default. */
  model: text("model"),
  /** Plain-language schedule for now ("every Monday at 9:00"). The scheduler comes later. */
  schedule: text("schedule"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** One conversation per chat id: "home" or an agent id. */
export const chats = pgTable("chats", {
  id: text("id").primaryKey(),
  messages: jsonb("messages").$type<UIMessage[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Facts a Hugz chose to remember about its user and job. */
export const memories = pgTable("memories", {
  id: uuid("id").primaryKey().defaultRandom(),
  chatId: text("chat_id").notNull(),
  fact: text("fact").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Messages a Hugz was approved to send. Delivery is not connected yet, so they wait here. */
export const outbox = pgTable("outbox", {
  id: uuid("id").primaryKey().defaultRandom(),
  chatId: text("chat_id").notNull(),
  to: text("to").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  status: text("status").notNull().default("queued"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type Agent = typeof agents.$inferSelect;
