const BOT_RE = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegrambot|preview|headless|lighthouse|vercel/i;

export function isBot(ua: string) {
  return !ua || BOT_RE.test(ua);
}

export function detectDevice(ua: string): string {
  if (/ipad|tablet/i.test(ua)) return "Tablet";
  if (/mobi|android|iphone/i.test(ua)) return "Mobile";
  return "Desktop";
}

const SOURCE_RULES: [RegExp, string][] = [
  [/instagram/, "Instagram"],
  [/facebook|fb\.|^fb$|messenger/, "Facebook"],
  [/whatsapp|wa\.me/, "WhatsApp"],
  [/t\.me|telegram/, "Telegram"],
  [/twitter|^x\.com|t\.co$/, "X (Twitter)"],
  [/linkedin|lnkd/, "LinkedIn"],
  [/tiktok/, "TikTok"],
  [/youtube|youtu\.be/, "YouTube"],
  [/google/, "Google"],
  [/bing/, "Bing"],
  [/yahoo/, "Yahoo"],
  [/duckduckgo/, "DuckDuckGo"],
  [/chatgpt|openai|perplexity|claude\.ai|gemini/, "AI assistants"],
  [/mail|outlook|resend/, "Email"],
];

/** Turns a referrer host / utm_source into a friendly channel name. */
export function classifySource(referrerHost: string | null, utmSource: string | null, paidClick: boolean): string {
  const raw = (utmSource || referrerHost || "").toLowerCase();
  if (!raw) return paidClick ? "Paid ads" : "Direct";
  for (const [re, name] of SOURCE_RULES) if (re.test(raw)) return name;
  if (utmSource) return utmSource;
  return referrerHost ?? "Direct";
}
