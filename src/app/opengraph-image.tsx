import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site-metadata";

export const alt = `${SITE_NAME} — free online notes`;
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const logoSvg = await readFile(join(process.cwd(), "src/app/icon.svg"), "utf8");
const logoSrc = `data:image/svg+xml;base64,${Buffer.from(logoSvg).toString("base64")}`;

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          background: "#f6f8fb",
          padding: "72px 80px",
        }}
      >
        <img src={logoSrc} width={220} height={220} alt="" />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginLeft: 56,
            maxWidth: 760,
          }}
        >
          <div
            style={{
              fontSize: 72,
              fontWeight: 700,
              color: "#1b2433",
              letterSpacing: -1.5,
              lineHeight: 1.1,
            }}
          >
            {SITE_NAME}
          </div>
          <div
            style={{
              marginTop: 20,
              fontSize: 32,
              color: "#3d4a5c",
              lineHeight: 1.35,
            }}
          >
            {SITE_DESCRIPTION}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
