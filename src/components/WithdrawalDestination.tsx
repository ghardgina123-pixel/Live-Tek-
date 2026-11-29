import { maskedBankAccount } from "@/lib/withdrawal-display";

export function WithdrawalDestination({ value }: { value: unknown }) {
  const data = value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
  const holder = typeof data["holder"] === "string" ? data["holder"] : null;
  const bank = typeof data["bank"] === "string" ? data["bank"] : null;
  const legalName = typeof data["legal_name"] === "string" ? data["legal_name"] : null;
  if (!holder || !bank) return <p className="text-xs text-muted-foreground">Destino bancário não registado neste pedido.</p>;
  return (
    <dl className="grid min-w-0 gap-1 text-xs">
      <div className="flex flex-wrap gap-x-2"><dt className="text-muted-foreground">Titular</dt><dd className="break-words font-medium">{holder}</dd></div>
      {legalName && legalName !== holder && <div className="flex flex-wrap gap-x-2"><dt className="text-muted-foreground">Responsável</dt><dd className="break-words">{legalName}</dd></div>}
      <div className="flex flex-wrap gap-x-2"><dt className="text-muted-foreground">Destino registado</dt><dd className="break-words">{bank} · {maskedBankAccount(data["iban"] || data["account"])}</dd></div>
    </dl>
  );
}