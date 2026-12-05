import { Router } from "express";
import { createClient } from "@supabase/supabase-js";
import { config } from "../config.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";

export const privacyRouter = Router();

privacyRouter.post(
  "/privacy/export",
  requireAuth,
  async (req: AuthedRequest, res, next) => {
    try {
      const { categories, confirmed } = req.body ?? {};

      if (!Array.isArray(categories) || !categories.includes("profile")) {
        return res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            message: "Select the profile category to export.",
            details: null,
          },
        });
      }

      // This first version supports profile data only.
      if (categories.some((category: unknown) => category !== "profile")) {
        return res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            message:
              "One or more selected export categories are not available yet.",
            details: null,
          },
        });
      }

      if (!config.supabase.url || !config.supabase.anonKey) {
        return res.status(503).json({
          error: {
            code: "SERVICE_UNAVAILABLE",
            message: "The export service is not configured.",
            details: null,
          },
        });
      }

      const authorization = req.headers.authorization;

      if (!authorization || !req.user?.id) {
        return res.status(401).json({
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication is required.",
            details: null,
          },
        });
      }

      // Use the signed-in user's token so Supabase RLS applies.
      const userClient = createClient(
        config.supabase.url,
        config.supabase.anonKey,
        {
          global: {
            headers: { Authorization: authorization },
          },
          auth: {
            autoRefreshToken: false,
            persistSession: false,
          },
        },
      );

      let profileQuery = await userClient
        .from("profiles")
        .select(
          "id, alias, lang, auto_delete_hours, auto_delete_enabled, require_export_consent, created_at",
        )
        .eq("id", req.user.id)
        .maybeSingle();

      if (
        profileQuery.error &&
        /auto_delete_enabled|require_export_consent|column|schema cache/i.test(
          profileQuery.error.message,
        )
      ) {
        profileQuery = await userClient
          .from("profiles")
          .select("id, alias, lang, auto_delete_hours, created_at")
          .eq("id", req.user.id)
          .maybeSingle();
      }

      if (profileQuery.error) throw profileQuery.error;

      const profile = profileQuery.data
        ? {
            ...profileQuery.data,
            auto_delete_enabled:
              "auto_delete_enabled" in profileQuery.data
                ? Boolean(
                    (profileQuery.data as { auto_delete_enabled?: boolean })
                      .auto_delete_enabled,
                  )
                : true,
            require_export_consent:
              "require_export_consent" in profileQuery.data
                ? Boolean(
                    (profileQuery.data as { require_export_consent?: boolean })
                      .require_export_consent,
                  )
                : true,
          }
        : null;

      if (!profile) {
        return res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Your profile could not be found.",
            details: null,
          },
        });
      }

      if (profile.require_export_consent && confirmed !== true) {
        return res.status(403).json({
          error: {
            code: "CONSENT_REQUIRED",
            message: "Please confirm your consent before exporting your data.",
            details: null,
          },
        });
      }

      const exportData = {
        exportVersion: 1,
        exportedAt: new Date().toISOString(),
        categories: ["profile"],
        account: {
          id: req.user.id,
          email: req.user.email ?? null,
        },
        profile,
        unavailableCategories: ["evidence", "contacts", "chats"],
      };

      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="biruh-enat-data-export.json"',
      );

      return res.status(200).json(exportData);
    } catch (error) {
      return next(error);
    }
  },
);
