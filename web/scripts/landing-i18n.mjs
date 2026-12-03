export const LANGS = [
  ["hi", "हिन्दी"], ["bn", "বাংলা"], ["ta", "தமிழ்"], ["te", "తెలుగు"], ["mr", "मराठी"], ["gu", "ગુજરાતી"], ["kn", "ಕನ್ನಡ"],
  ["ml", "മലയാളം"], ["pa", "ਪੰਜਾਬੀ"], ["ur", "اردو", "rtl"], ["es", "Español"], ["fr", "Français"], ["de", "Deutsch"], ["pt", "Português"],
  ["it", "Italiano"], ["nl", "Nederlands"], ["pl", "Polski"], ["tr", "Türkçe"], ["ru", "Русский"], ["uk", "Українська"], ["ar", "العربية", "rtl"],
  ["he", "עברית", "rtl"], ["fa", "فارسی", "rtl"], ["zh", "简体中文"], ["zh-tw", "繁體中文"], ["ja", "日本語"], ["ko", "한국어"], ["vi", "Tiếng Việt"],
  ["th", "ไทย"], ["id", "Bahasa Indonesia"], ["ms", "Bahasa Melayu"], ["fil", "Filipino"], ["sv", "Svenska"], ["no", "Norsk"], ["da", "Dansk"],
  ["fi", "Suomi"], ["cs", "Čeština"], ["ro", "Română"], ["hu", "Magyar"], ["el", "Ελληνικά"], ["bg", "Български"], ["hr", "Hrvatski"],
  ["sk", "Slovenčina"], ["sw", "Kiswahili"], ["ne", "नेपाली"], ["si", "සිංහල"],
];

const ATTRS = /(\s(?:alt|aria-label|placeholder|title|content)=")([^"]*)(")/g;
const worth = (s) => /\p{L}{2,}/u.test(s) && !/\{\{/.test(s) && !/^[\w.-]+\.(svg|png|js|css)$/.test(s.trim()) && !/^https?:/.test(s.trim());

function walk(html, onText, onAttr) {
  let out = "";
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf("<", i);
    const end = lt < 0 ? html.length : lt;
    if (end > i) out += onText(html.slice(i, end));
    if (lt < 0) break;
    const raw = /^<(script|style)\b/i.exec(html.slice(lt, lt + 8));
    if (raw) {
      const close = html.indexOf(`</${raw[1]}`, lt);
      const stop = close < 0 ? html.length : html.indexOf(">", close) + 1;
      out += html.slice(lt, stop);
      i = stop;
      continue;
    }
    if (html.startsWith("<!--", lt)) {
      const stop = html.indexOf("-->", lt) + 3;
      out += html.slice(lt, stop);
      i = stop;
      continue;
    }
    const gt = html.indexOf(">", lt) + 1;
    let tag = html.slice(lt, gt);
    if (/^<meta\b/i.test(tag) && !/name="description"/.test(tag)) out += tag;
    else out += tag.replace(ATTRS, (m, a, v, b) => (worth(v) ? a + onAttr(v) + b : m));
    i = gt;
  }
  return out;
}

export function segments(html) {
  const seen = new Set();
  const list = [];
  const add = (s) => {
    const t = s.trim();
    if (worth(t) && !seen.has(t)) {
      seen.add(t);
      list.push(t);
    }
    return s;
  };
  walk(html, add, add);
  return list;
}

export function translateHtml(html, map) {
  const swap = (s) => {
    const t = s.trim();
    const to = map[t];
    if (!to) return s;
    const lead = s.slice(0, s.indexOf(t));
    const tail = s.slice(s.indexOf(t) + t.length);
    return lead + to + tail;
  };
  return walk(html, swap, (v) => (map[v.trim()] ? v.replace(v.trim(), map[v.trim()].replace(/"/g, "&quot;")) : v));
}
