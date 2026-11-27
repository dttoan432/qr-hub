// Deterministic per-bank colour identity (violet hues excluded on purpose).
const HUES = [352, 18, 38, 152, 174, 200, 216, 332];

export function bankTone(bank: string) {
  let hash = 0;
  for (const ch of bank.toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const h = HUES[hash % HUES.length];
  return {
    chipBg: `hsl(${h} 90% 95%)`,
    chipFg: `hsl(${h} 72% 30%)`,
    dot: `hsl(${h} 74% 46%)`,
    panelBg: `hsl(${h} 70% 97.5%)`,
    panelBorder: `hsl(${h} 45% 91%)`,
  };
}
