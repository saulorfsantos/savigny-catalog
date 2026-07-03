export const CENTRAL_WHATSAPP = "5581991985656";

export const SELLER_OPTIONS = [
  { id: "jefferson", label: "Jefferson", greeting: "Olá, Jefferson! 👋" },
  { id: "jecksa", label: "Jecksa", greeting: "Olá, Jecksa! 👋" },
  { id: "karla", label: "Karla", greeting: "Olá, Karla! 👋" },
  { id: "sem-vendedor", label: "Sem Vendedor", greeting: "Olá! 👋" },
  { id: "outro", label: "Outro", greeting: "Olá! 👋" },
] as const;

export type SellerId = (typeof SELLER_OPTIONS)[number]["id"];

export function getSellerGreeting(sellerId: string): string {
  return SELLER_OPTIONS.find((s) => s.id === sellerId)?.greeting ?? "Olá! 👋";
}
