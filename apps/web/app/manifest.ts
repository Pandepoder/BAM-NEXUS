import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BAM NEXUS",
    short_name: "BAM NEXUS",
    description: "Sistema de gestión de tickets y operaciones digitales · BAM",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF8F2",
    theme_color: "#0C3148",
    icons: [
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png"
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png"
      }
    ]
  };
}
