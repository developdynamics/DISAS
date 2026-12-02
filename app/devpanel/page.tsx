import type { Metadata } from "next";
import { DevParticleSphere } from "@/components/dev-particle-sphere";

export const metadata: Metadata = {
  title: "Developer Panel | DISAS",
  description: "DISAS developer system surface",
};

export default function DevPanelPage() {
  return <DevParticleSphere />;
}
