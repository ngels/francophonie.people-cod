import { NextRequest, NextResponse } from "next/server";
import { getMongoDb } from "@/lib/mongodb";

type ParsedSize = {
  width: number | null;
  height: number | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseSize(value: unknown): ParsedSize | null {
  if (!isRecord(value)) {
    return null;
  }

  const width = typeof value.width === "number" ? value.width : null;
  const height = typeof value.height === "number" ? value.height : null;

  if (width === null && height === null) {
    return null;
  }

  return { width, height };
}

function readString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalizedValue = value.trim();

  return normalizedValue.length > 0 ? normalizedValue : null;
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .slice(0, 10);
}

function detectDeviceType(userAgent: string) {
  const normalizedUserAgent = userAgent.toLowerCase();

  if (/bot|crawler|spider|crawling/.test(normalizedUserAgent)) {
    return "bot";
  }

  if (/ipad|tablet|playbook|silk/.test(normalizedUserAgent)) {
    return "tablet";
  }

  if (
    /mobile|iphone|ipod|android|blackberry|iemobile|opera mini/.test(
      normalizedUserAgent,
    )
  ) {
    return "mobile";
  }

  return "desktop";
}

function detectBrowser(userAgent: string) {
  const normalizedUserAgent = userAgent.toLowerCase();

  if (normalizedUserAgent.includes("edg/")) {
    return "Edge";
  }

  if (
    normalizedUserAgent.includes("chrome/") &&
    !normalizedUserAgent.includes("edg/") &&
    !normalizedUserAgent.includes("opr/")
  ) {
    return "Chrome";
  }

  if (normalizedUserAgent.includes("firefox/")) {
    return "Firefox";
  }

  if (
    normalizedUserAgent.includes("safari/") &&
    !normalizedUserAgent.includes("chrome/")
  ) {
    return "Safari";
  }

  if (normalizedUserAgent.includes("opr/") || normalizedUserAgent.includes("opera")) {
    return "Opera";
  }

  return "Unknown";
}

function detectOs(userAgent: string) {
  const normalizedUserAgent = userAgent.toLowerCase();

  if (normalizedUserAgent.includes("windows")) {
    return "Windows";
  }

  if (normalizedUserAgent.includes("mac os") || normalizedUserAgent.includes("macintosh")) {
    return "macOS";
  }

  if (normalizedUserAgent.includes("android")) {
    return "Android";
  }

  if (normalizedUserAgent.includes("iphone") || normalizedUserAgent.includes("ipad")) {
    return "iOS";
  }

  if (normalizedUserAgent.includes("linux")) {
    return "Linux";
  }

  return "Unknown";
}

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const payload = isRecord(body) ? body : {};

    const requestUserAgent = request.headers.get("user-agent");
    const payloadUserAgent = readString(payload.userAgent);
    const userAgent = requestUserAgent ?? payloadUserAgent ?? "";

    const forwardedForHeader = request.headers.get("x-forwarded-for");
    const forwardedIp = forwardedForHeader?.split(",")[0]?.trim() ?? null;
    const realIp = request.headers.get("x-real-ip");
    const ipAddress = forwardedIp || realIp || null;

    const visitorId = readString(payload.visitorId);
    const randomName = readString(payload.randomName);

    if (!visitorId || !randomName) {
      return NextResponse.json(
        {
          ok: false,
          error: "Missing visitorId or randomName.",
        },
        { status: 400 },
      );
    }

    const visitorData = {
      visitorId,
      randomName,
      sessionId: readString(payload.sessionId),
      path: readString(payload.path),
      href: readString(payload.href),
      referrer: readString(payload.referrer),
      browserLanguage: readString(payload.browserLanguage),
      languages: readStringArray(payload.languages),
      platform: readString(payload.platform),
      timezone: readString(payload.timezone),
      viewport: parseSize(payload.viewport),
      screen: parseSize(payload.screen),
      deviceMemory:
        typeof payload.deviceMemory === "number" ? payload.deviceMemory : null,
      hardwareConcurrency:
        typeof payload.hardwareConcurrency === "number"
          ? payload.hardwareConcurrency
          : null,
      userAgent,
      browser: detectBrowser(userAgent),
      deviceType: detectDeviceType(userAgent),
      operatingSystem: detectOs(userAgent),
      ipAddress,
      lastSeenAt: new Date(),
    };

    const db = await getMongoDb();
    const visitorCollection = db.collection("visitors");
    const upsertResult = await visitorCollection.updateOne(
      {
        visitorId,
        randomName,
      },
      {
        $set: visitorData,
        $setOnInsert: {
          createdAt: new Date(),
        },
      },
      {
        upsert: true,
      },
    );

    return NextResponse.json({
      ok: true,
      action: upsertResult.upsertedCount > 0 ? "created" : "updated",
      visitorId,
      randomName,
    });
  } catch (error) {
    console.error("Failed to store visitor data", error);

    return NextResponse.json(
      {
        ok: false,
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const payload = isRecord(body) ? body : {};

    const visitorId = readString(payload.visitorId);
    const randomName = readString(payload.randomName);

    if (!visitorId || !randomName) {
      return NextResponse.json(
        {
          ok: false,
          error: "Missing visitorId or randomName.",
        },
        { status: 400 },
      );
    }

    const db = await getMongoDb();
    const visitorCollection = db.collection("visitors");
    const updateResult = await visitorCollection.updateOne(
      {
        visitorId,
        randomName,
      },
      {
        $set: {
          pdf: 1,
          lastSeenAt: new Date(),
          pdfDownloadedAt: new Date(),
        },
        $setOnInsert: {
          visitorId,
          randomName,
          createdAt: new Date(),
        },
      },
      {
        upsert: true,
      },
    );

    return NextResponse.json({
      ok: true,
      action: updateResult.upsertedCount > 0 ? "created" : "updated",
      visitorId,
      randomName,
      pdf: 1,
    });
  } catch (error) {
    console.error("Failed to update visitor PDF flag", error);

    return NextResponse.json(
      {
        ok: false,
      },
      { status: 500 },
    );
  }
}
