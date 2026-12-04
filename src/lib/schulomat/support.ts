/**
 * Freiwillige Unterstützung des Schul-O-Mat.
 * Der PDF-/Ausdruck-Export bleibt kostenlos – hier geht es nur um den Hinweis darauf.
 */
export const MINIMUM_SUPPORT_EUR = 5;
export const PAYPAL_BASE = "https://www.paypal.com/paypalme/Root24r7";
export const PAYPAL_URL = `${PAYPAL_BASE}/${MINIMUM_SUPPORT_EUR}`;
export const PAYPAL_TEXT = `paypal.me/Root24r7/${MINIMUM_SUPPORT_EUR}`;

/** PayPal-Me-Link mit beliebigem Betrag, z. B. für die Bundesland-Freischaltung. */
export function paypalUrl(amount: number) {
  return `${PAYPAL_BASE}/${amount}`;
}
