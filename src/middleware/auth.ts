import { calculateEquipmentLoadout } from "../services/inventory/equipment-stats";
import { readExpedition, expeditionFields } from "../services/ruins/state";
import { eq } from "drizzle-orm";
import type { NextFunction, Request, Response } from "express";
import { db } from "../db";
import { users } from "../db/schema";
import { aptitudePlayerFields } from "../services/character/aptitudes";
import { clampCurrentHp } from "../services/character/stats";
import {
  equipmentPlayerFields,
  getEquippedItems,
} from "../services/inventory/equipment";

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
export function findPlayer(userId: number) {
  const player = db
    .select({
      ...equipmentPlayerFields,
      ...aptitudePlayerFields,
      name: users.name,
      avatarModel: users.avatarModel,
      gold: users.gold,
      hp: users.hp,
      ...expeditionFields,
      recallDate: users.recallDate,
    })
    .from(users)
    .where(eq(users.id, userId))
    .get();
  if (!player) return undefined;
  const equippedPieces = getEquippedItems(player, db);
  const {
    stats: effectiveStats,
    aptitudeGear,
    passive,
  } = calculateEquipmentLoadout(
    player.exp,
    equippedPieces,
    player.characterClass,
  );
  const { maxHp } = effectiveStats;
  const expedition = readExpedition(player);
  return {
    ...player,
    ruinsStats: expedition.kind === "active" ? expedition.ruinsStats : null,
    ruinsState: expedition.kind === "active" ? expedition.ruinsState : null,
    expeditionUnsupported: expedition.kind === "unsupported",
    equippedPieces,
    effectiveStats,
    aptitudeGear,
    passive,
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
