// Tiny decoupled channel from the page to Brew Buddy: page components don't import the (lazy-loaded) assistant,
// they just announce "open, about this product, with this text". The assistant widget listens (step 6).
export type AssistantOpenRequest = {
  /** Product to scope the conversation to; null = general questions. Omit to keep the current page's product. */
  productSlug?: string | null;
  /** Put this text in the input box (user can edit, then send). */
  prefill?: string;
};

export const ASSISTANT_OPEN_EVENT = "brewbuddy:open";

export function openAssistant(req: AssistantOpenRequest = {}) {
  window.dispatchEvent(new CustomEvent<AssistantOpenRequest>(ASSISTANT_OPEN_EVENT, { detail: req }));
}
