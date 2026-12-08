import { ImageResponse } from "next/og";
import { getSiteSettings } from "@/lib/queries";

export const runtime = "nodejs";

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const contentType = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    // Satori supports png, jpeg, gif, svg+xml (skip webp/ico safely)
    if (
      !["image/png", "image/jpeg", "image/jpg", "image/svg+xml", "image/gif"].includes(contentType)
    ) {
      return null;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    return `data:${contentType};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function GET() {
  const settings = await getSiteSettings();

  let imageDataUrl: string | null = null;
  if (settings.faviconUrl) {
    imageDataUrl = await loadImageAsDataUrl(settings.faviconUrl);
  }
  if (!imageDataUrl && settings.logoUrl) {
    imageDataUrl = await loadImageAsDataUrl(settings.logoUrl);
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #1E6CC7 0%, #154E96 100%)",
          padding: "44px",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#FFFFFF",
            borderRadius: "84px",
            padding: "48px",
            boxShadow: "0 20px 50px rgba(15, 23, 42, 0.22)",
          }}
        >
          {imageDataUrl ? (
            <img
              src={imageDataUrl}
              alt={settings.siteName}
              width={320}
              height={320}
              style={{
                width: "320px",
                height: "320px",
                objectFit: "contain",
              }}
            />
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                color: "#1E6CC7",
                fontSize: "96px",
                fontWeight: 800,
              }}
            >
              AF
            </div>
          )}
        </div>
      </div>
    ),
    {
      width: 512,
      height: 512,
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      },
    }
  );
}
