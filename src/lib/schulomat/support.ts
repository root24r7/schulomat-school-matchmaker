/**
 * Freiwillige Unterstützung des Schul-O-Mat.
 * Der PDF-/Ausdruck-Export bleibt kostenlos – hier geht es nur um den Hinweis darauf.
 */
export const SUPPORT_AMOUNT_EUR = 5;
export const PAYPAL_BASE = "https://www.paypal.com/paypalme/Root24r7";
export const PAYPAL_URL = `${PAYPAL_BASE}/${SUPPORT_AMOUNT_EUR}`;
export const PAYPAL_TEXT = `paypal.me/Root24r7/${SUPPORT_AMOUNT_EUR}`;

/** PayPal-Me-Link mit beliebigem Betrag, z. B. für die Bundesland-Freischaltung. */
export function paypalUrl(amount: number) {
  return `${PAYPAL_BASE}/${amount}`;
}

export const SUPPORT_MESSAGE = "Der Schul-O-Mat spart dir im Schnitt drei Stunden Recherche und zwei Besichtigungen. Unterstütz mich gern mit 5 Euro.";
