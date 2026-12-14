"use client";
import { Icon } from "@/components/ui/Icon";
import { openAssistant } from "@/lib/assistant-bus";

/** Opens Brew Buddy for general questions (no product context). */
export function OpenAssistantButton({ label = "Not sure? Ask Brew Buddy" }: { label?: string }) {
  return (
    <button type="button" className="btn btn-secondary" onClick={() => openAssistant({ productSlug: null })} aria-haspopup="dialog">
      <Icon name="chat" size={20} className="text-accent-ink" />
      {label}
    </button>
  );
}
