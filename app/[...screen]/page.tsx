import { notFound } from "next/navigation";
import { LanePage, PassPage } from "@/components/Parking";
import { Finder } from "@/components/Finder";
import Board from "@/components/Board";
import Hardware from "@/components/Hardware";
import Dashboard from "@/components/Dashboard";
import GateShield from "@/components/GateShield";
import About from "@/components/About";
import Share from "@/components/Share";
import Impact from "@/components/Impact";
export default async function Screen({
  params,
}: {
  params: Promise<{ screen: string[] }>;
}) {
  const { screen } = await params;
  if (screen[0] === "lane" && screen.length === 2)
    return <LanePage id={screen[1]} />;
  switch (screen.join("/")) {
    case "pass":
      return <PassPage />;
    case "find":
      return <Finder />;
    case "share":
      return <Share />;
    case "owner":
      return <Share owner />;
    case "hardware":
      return <Board />;
    case "simulator":
      return <Hardware />;
    case "dashboard":
      return <Dashboard />;
    case "gates":
      return <GateShield />;
    case "impact":
      return <Impact />;
    case "about":
      return <About />;
    default:
      notFound();
  }
}
