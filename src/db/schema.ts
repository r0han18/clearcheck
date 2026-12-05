import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { ReasoningStep, Verdict } from "../lib/fact-check/types";

export const factChecks = pgTable(
  "fact_checks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    claim: text("claim").notNull(),
    normalizedClaim: text("normalized_claim").notNull(),
    verdict: text("verdict").$type<Verdict>().notNull(),
    summary: text("summary").notNull(),
    reasoning: jsonb("reasoning")
      .$type<ReasoningStep[]>()
      .notNull()
      .default([]),
    aiUsed: boolean("ai_used").notNull().default(false),
    model: text("model"),
    pipelineVersion: integer("pipeline_version").notNull().default(1),
    sourceHash: text("source_hash"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("fact_checks_created_at_idx").on(table.createdAt),
    index("fact_checks_source_hash_idx").on(table.sourceHash),
    uniqueIndex("fact_checks_normalized_claim_unique").on(
      table.normalizedClaim,
    ),
  ],
);

export const evidenceSources = pgTable(
  "evidence_sources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    checkId: uuid("check_id")
      .notNull()
      .references(() => factChecks.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    url: text("url").notNull(),
    extract: text("extract").notNull(),
    position: integer("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("evidence_sources_check_id_idx").on(table.checkId),
    index("evidence_sources_check_position_idx").on(
      table.checkId,
      table.position,
    ),
  ],
);

export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull().default(0),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("rate_limits_reset_at_idx").on(table.resetAt)],
);

export const sharedImports = pgTable(
  "shared_imports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    kind: text("kind").$type<"image" | "text">().notNull(),
    mimeType: text("mime_type"),
    data: text("data"),
    text: text("text"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("shared_imports_created_at_idx").on(table.createdAt)],
);

export const feedback = pgTable(
  "feedback",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    checkId: uuid("check_id")
      .notNull()
      .references(() => factChecks.id, { onDelete: "cascade" }),
    rating: text("rating").$type<"helpful" | "not_helpful">().notNull(),
    comment: text("comment"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("feedback_check_id_idx").on(table.checkId)],
);

export const factChecksRelations = relations(factChecks, ({ many }) => ({
  sources: many(evidenceSources),
  feedback: many(feedback),
}));

export const evidenceSourcesRelations = relations(
  evidenceSources,
  ({ one }) => ({
    check: one(factChecks, {
      fields: [evidenceSources.checkId],
      references: [factChecks.id],
    }),
  }),
);

export const feedbackRelations = relations(feedback, ({ one }) => ({
  check: one(factChecks, {
    fields: [feedback.checkId],
    references: [factChecks.id],
  }),
}));