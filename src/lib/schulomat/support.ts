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

export const TIME_SAVING_TEXT = "Der Schul-O-Mat spart dir im Schnitt rund 4,5 Stunden Recherche und 2 bis 3 unnötige Besichtigungen.";
export const COFFEE_TEXT = "Hey, wenn dir das geholfen hat, unterstütz mich gern mit 5 € für die Kaffeekasse.";
