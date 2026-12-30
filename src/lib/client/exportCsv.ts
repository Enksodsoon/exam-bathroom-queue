import type { SessionSnapshot } from "@/lib/domain/types";
import { buildSessionCsv } from "@/lib/export/csv";
import type { Locale } from "@/lib/i18n/translations";

export { buildSessionCsv };

export function downloadSessionCsv(
  snapshot: SessionSnapshot,
  locale: Locale = "en",
): void {
  const csv = buildSessionCsv(snapshot, locale);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const stamp = new Date(snapshot.effectiveNowMs)
    .toISOString()
    .slice(0, 19)
    .replace(/[:T]/g, "-");
  const a = document.createElement("a");
  a.href = url;
  a.download = `examq-log-${snapshot.id}-${stamp}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
