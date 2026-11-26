export function formatPrice(
  amount: number | null | undefined,
  currency = "BDT",
  symbol = "৳"
): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return `${symbol}0`;
  }
  const formatted = new Intl.NumberFormat("en-BD", {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  if (currency === "BDT") {
    return `${symbol}${formatted}`;
  }
  return `${currency} ${formatted}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function stripHtml(input: string): string {
  return input
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface EditorBlock {
  id?: string;
  type: string;
  data: {
    text?: string;
    level?: number;
    style?: string;
    items?: Array<string | { content?: string }>;
  };
}

export function parseDescriptionBlocks(raw: string): {
  isBlocks: boolean;
  blocks: EditorBlock[];
  plainHtml: string;
} {
  if (!raw) return { isBlocks: false, blocks: [], plainHtml: "" };
  const trimmed = raw.trim();
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed?.blocks)) {
        return { isBlocks: true, blocks: parsed.blocks, plainHtml: "" };
      }
    } catch {
      // Fallback to plain text/HTML
    }
  }
  return { isBlocks: false, blocks: [], plainHtml: raw };
}

export function sanitizeRichText(html: string): string {
  // Allow only benign inline formatting tags from archived product descriptions
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/on\w+="[^"]*"/gi, "")
    .replace(/on\w+='[^']*'/gi, "")
    .replace(/javascript:/gi, "");
}
