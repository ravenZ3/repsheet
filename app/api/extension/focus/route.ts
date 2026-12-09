import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { getUserIdFromRequest } from "@/lib/extensionAuth";
import { corsJson, preflight } from "@/lib/extensionCors";
import { parseFocusTags, formatFocusTag, isValidFocusTag } from "@/lib/focusTags";
import { getCatalog } from "@/lib/patterns";
import { reportError } from "@/lib/apiError";

export async function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/**
 * The popup's focus picker. GET returns the user's pinned focus tags resolved
 * to display labels plus the currently active one; POST activates a tag (or
 * null to fall back to the plain due-today queue). Mirrors the settings
 * route's activeFocus handling, reachable with the extension's header auth.
 */
export async function GET(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) {
    return corsJson(req, { success: false, message: "Unauthorized" }, 401);
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { focusTags: true, activeFocus: true },
    });
    if (!user) return corsJson(req, { success: false, message: "User not found" }, 404);

    const patternNames = new Map(getCatalog().patterns.map((p) => [p.id, p.name]));
    const options = parseFocusTags(user.focusTags).map((tag) => ({
      tag: formatFocusTag(tag),
      kind: tag.kind,
      label: tag.kind === "pattern" ? (patternNames.get(tag.value) ?? tag.value) : tag.value,
    }));

    return corsJson(req, { success: true, activeFocus: user.activeFocus ?? null, options });
  } catch (error) {
    reportError("extension/focus/get", error);
    return corsJson(req, { success: false, message: "Failed to load focus options" }, 500);
  }
}

export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) {
    return corsJson(req, { success: false, message: "Unauthorized" }, 401);
  }

  try {
    const body = await req.json();
    const { activeFocus } = body ?? {};
    if (activeFocus !== null && !(typeof activeFocus === "string" && isValidFocusTag(activeFocus))) {
      return corsJson(req, { success: false, message: "Invalid focus tag" }, 400);
    }

    await prisma.user.update({
      where: { id: userId },
      data: { activeFocus },
    });

    return corsJson(req, { success: true, activeFocus });
  } catch (error) {
    reportError("extension/focus/post", error);
    return corsJson(req, { success: false, message: "Failed to set focus" }, 500);
  }
}
