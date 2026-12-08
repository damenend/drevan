import { eq } from "drizzle-orm";
import type { NextFunction, Request, Response } from "express";
import { db } from "../db";
import { users } from "../db/schema";
import { aptitudePlayerFields } from "../services/aptitudes";
import { clampCurrentHp } from "../services/character-stats";
import {
  equipmentPlayerFields,
  getEffectiveStats,
} from "../services/equipment";

export type AuthenticatedPlayer = NonNullable<ReturnType<typeof findPlayer>>;
type PlayerLocals = { user?: AuthenticatedPlayer | null };
type PlayerResponse = Response<unknown, PlayerLocals>;

/**
 * Loads the user identified by the session into `res.locals.user`.
 * Replaces an orphaned session so the guest can sign in again on this request.
 */
export function loadUser(
  req: Request,
  res: PlayerResponse,
  next: NextFunction,
) {
  const userId = req.session.userId;
  res.locals.user = userId ? (findPlayer(userId) ?? null) : null;
  if (userId && !res.locals.user) {
    return req.session.regenerate(next);
  }
  next();
}

/** Selects gameplay fields for the request and its views. */
function findPlayer(userId: number) {
  const player = db
    .select({
      ...equipmentPlayerFields,
      ...aptitudePlayerFields,
      name: users.name,
      avatarModel: users.avatarModel,
      gold: users.gold,
      hp: users.hp,
      fishingCastsUsed: users.fishing_casts_used,
      fishingCastDate: users.fishing_cast_date,
      ruinsTile: users.ruinsTile,
      ruinsRevision: users.ruinsRevision,
      ruinsDiscoveries: users.ruinsDiscoveries,
      ruinsExploredTiles: users.ruinsExploredTiles,
      ruinsStats: users.ruinsStats,
      recallDate: users.recallDate,
    })
    .from(users)
    .where(eq(users.id, userId))
    .get();
  if (!player) return undefined;
  const effectiveStats = getEffectiveStats(player);
  const { maxHp } = effectiveStats;
  return {
    ...player,
    effectiveStats,
    maxHp,
    hp: clampCurrentHp(player.hp, maxHp),
  };
}

/**
 * Reads the player after requireAuth. A missing player here indicates a route
 * was mounted without the authentication guard.
 */
export function getAuthenticatedPlayer(
  res: PlayerResponse,
): AuthenticatedPlayer {
  const { user } = res.locals;
  if (!user) throw new Error("Authenticated route is missing its player");
  return user;
}

/** Sends guests to the sign-in page before any game handler runs. */
export function requireAuth(
  _req: Request,
  res: PlayerResponse,
  next: NextFunction,
) {
  if (!res.locals.user) {
    return res.redirect("/");
  }

  next();
}
