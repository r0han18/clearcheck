import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";

export type RateLimitRule = {
  name: string;
  limit: number;
  windowSeconds: number;
};

export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; retryAfter: number };

function clientIdentifier(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip =
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    "local";

  const salt = process.env.RATE_LIMIT_SALT?.trim() || "clearcheck-rate-limit";

  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

function numberFromEnv(name: string, fallback: number, minimum = 1) {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value >= minimum
    ? Math.floor(value)
    : fallback;
}

export function routeRateLimits(kind: "text" | "image" | "share" | "feedback") {
  if (kind === "text") {
    return [
      {
        name: "text-minute",
        limit: numberFromEnv("RATE_LIMIT_TEXT_PER_MINUTE", 20),
        windowSeconds: 60,
      },
      {
        name: "text-day",
        limit: numberFromEnv("RATE_LIMIT_TEXT_PER_DAY", 80),
        windowSeconds: 86_400,
      },
    ];
  }

  if (kind === "image") {
    return [
      {
        name: "image-minute",
        limit: numberFromEnv("RATE_LIMIT_IMAGE_PER_MINUTE", 6),
        windowSeconds: 60,
      },
      {
        name: "image-day",
        limit: numberFromEnv("RATE_LIMIT_IMAGE_PER_DAY", 30),
        windowSeconds: 86_400,
      },
    ];
  }

  if (kind === "share") {
    return [
      {
        name: "share-minute",
        limit: numberFromEnv("RATE_LIMIT_SHARE_PER_MINUTE", 15),
        windowSeconds: 60,
      },
      {
        name: "share-day",
        limit: numberFromEnv("RATE_LIMIT_SHARE_PER_DAY", 100),
        windowSeconds: 86_400,
      },
    ];
  }

  return [
    {
      name: "feedback-minute",
      limit: numberFromEnv("RATE_LIMIT_FEEDBACK_PER_MINUTE", 20),
      windowSeconds: 60,
    },
    {
      name: "feedback-day",
      limit: numberFromEnv("RATE_LIMIT_FEEDBACK_PER_DAY", 150),
      windowSeconds: 86_400,
    },
  ];
}

async function incrementWindow(key: string, resetAt: Date) {
  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, resetAt })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`${rateLimits.count} + 1`,
      },
    })
    .returning({ count: rateLimits.count });

  return row?.count ?? 1;
}

async function cleanupExpiredWindows() {
  // Best-effort cleanup; expired rows are never used for enforcement.
  if (Math.random() > 0.08) return;

  try {
    await db.delete(rateLimits).where(sql`${rateLimits.resetAt} < now()`);
  } catch (error) {
    console.error("Rate-limit cleanup failed", error);
  }
}

export async function consumeRateLimit(
  request: Request,
  rules: RateLimitRule[],
): Promise<RateLimitResult> {
  const identifier = clientIdentifier(request);
  const now = Date.now();
  let retryAfter = 0;

  for (const rule of rules) {
    const windowStart =
      Math.floor(now / (rule.windowSeconds * 1000)) * rule.windowSeconds * 1000;
    const resetAt = new Date(windowStart + rule.windowSeconds * 1000);
    const key = `${rule.name}:${identifier}:${windowStart}`;
    const count = await incrementWindow(key, resetAt);

    if (count > rule.limit) {
      retryAfter = Math.max(
        1,
        Math.ceil((resetAt.getTime() - now) / 1000),
      );
      break;
    }
  }

  await cleanupExpiredWindows();

  return retryAfter > 0 ? { allowed: false, retryAfter } : { allowed: true };
}

export function rateLimitResponse(retryAfter: number) {
  return Response.json(
    {
      error: "Too many requests. Please wait a moment and try again.",
      retryAfter,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfter),
      },
    },
  );
}

export function isRateLimitEnabled() {
  return process.env.RATE_LIMIT_ENABLED?.trim().toLowerCase() !== "false";
}

export async function enforceRateLimit(
  request: Request,
  kind: "text" | "image" | "share" | "feedback",
) {
  if (!isRateLimitEnabled()) return null;

  const result = await consumeRateLimit(request, routeRateLimits(kind));
  return result.allowed ? null : rateLimitResponse(result.retryAfter);
}

export async function consumeGlobalAiQuota(): Promise<
  { allowed: true } | { allowed: false; message: string }
> {
  const dailyLimit = numberFromEnv("AI_GLOBAL_DAILY_LIMIT", 500);
  const now = new Date();
  const dayStart = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const resetAt = new Date(dayStart + 86_400_000);
  const key = `ai-global:${dayStart}`;
  const count = await incrementWindow(key, resetAt);

  if (count > dailyLimit) {
    return {
      allowed: false,
      message:
        "The daily AI usage limit has been reached. Please try again tomorrow.",
    };
  }

  return { allowed: true };
}

export function aiQuotaWarning(message: string) {
  return message;
}