import type { Metadata } from "next";
import { AiChat } from "@/components/ai/ai-chat";

export const metadata: Metadata = {
  title: "AI Health Assistant",
  description:
    "Describe your symptoms and get general triage guidance, a recommended CareSync department and matching verified specialists.",
};

export default function AiAssistantPage() {
  return (
    <div className="mesh-hero min-h-[calc(100vh-68px)] border-b border-line">
      <div className="pointer-events-none absolute inset-0 grid-lines opacity-40" />
      <div className="relative">
        <AiChat />
      </div>
    </div>
  );
}
