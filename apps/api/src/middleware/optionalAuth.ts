import type { NextFunction, Response } from "express";
import { supabase } from "../db/client.js";
import type { AuthedRequest } from "./auth.js";

/**
 * Attach req.user when a valid Bearer token is present; otherwise continue anonymous.
 */
export async function optionalAuth(
  req: AuthedRequest,
  _res: Response,
  next: NextFunction,
) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ") || !supabase) {
    return next();
  }
  const token = header.slice("Bearer ".length).trim();
  if (!token) return next();

  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (!error && data.user) {
      req.user = {
        id: data.user.id,
        email: data.user.email,
      };
    }
  } catch {
    /* ignore — treat as anonymous */
  }
  return next();
}
