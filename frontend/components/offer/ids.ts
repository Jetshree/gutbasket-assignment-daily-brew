// Shared by the server banner (pre-paint dismiss script) and the client banner. Plain module: no "use client".
export const DISMISS_KEY = "db-offer-dismissed";
export const bannerId = (offerId: string) => `offer-banner-${offerId}`;
