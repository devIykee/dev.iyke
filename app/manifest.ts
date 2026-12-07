import type { MetadataRoute } from "next";
import { getAllPersonaSettings } from "@/lib/data";
import { siteTitleFrom } from "@/lib/personas";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const title = siteTitleFrom(await getAllPersonaSettings());
  return {
    name: title.replace(/^Iyke: /, "Iyke — "),
    short_name: "Iyke.dev",
    description:
      "The multi-disciplinary portfolio of Iyke: software engineering, motion design, and writing.",
    start_url: "/",
    display: "standalone",
    background_color: "#0d0d0d",
    theme_color: "#0d0d0d",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
