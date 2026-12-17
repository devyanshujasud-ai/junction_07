import type { Metadata } from "next";
import "@fontsource-variable/geist";
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-devanagari/devanagari-600.css";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import Shell from "@/components/Shell";
export const metadata: Metadata = {
  title: "GalliGrid · Nagpur parking",
  description:
    "Find a Galli. Free the Main Road. An interactive parking simulation for Nagpur.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
