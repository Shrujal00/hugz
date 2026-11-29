import JSZip from "jszip";

const escapeXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const unescapeXml = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, "&");

type Flavor = { para: RegExp; run: RegExp; files: RegExp };
export const WORD: Flavor = {
  para: /<w:p[ >][\s\S]*?<\/w:p>/g,
  run: /(<w:t(?:\s[^>]*)?>)([\s\S]*?)(<\/w:t>)/g,
  files: /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/,
};
export const SLIDES: Flavor = {
  para: /<a:p>[\s\S]*?<\/a:p>|<a:p [\s\S]*?<\/a:p>/g,
  run: /(<a:t(?:\s[^>]*)?>)([\s\S]*?)(<\/a:t>)/g,
  files: /^ppt\/(slides\/slide\d+|notesSlides\/notesSlide\d+)\.xml$/,
};

function paragraphText(p: string, f: Flavor) {
  return [...p.matchAll(f.run)].map((m) => unescapeXml(m[2])).join("");
}

export async function replaceInOoxml(data: Buffer, flavor: Flavor, find: string, replace: string, all: boolean) {
  const zip = await JSZip.loadAsync(data);
  let count = 0;
  const names = Object.keys(zip.files).filter((n) => flavor.files.test(n)).sort(naturalSort);
  for (const name of names) {
    if (!all && count > 0) break;
    const xml = await zip.file(name)!.async("string");
    const next = xml.replace(flavor.para, (p) => {
      if (!all && count > 0) return p;
      const text = paragraphText(p, flavor);
      if (!text.includes(find)) return p;
      let replaced: string;
      if (all) {
        count += text.split(find).length - 1;
        replaced = text.split(find).join(replace);
      } else {
        count += 1;
        replaced = text.replace(find, () => replace);
      }
      let first = true;
      return p.replace(flavor.run, (_m, open: string, _body: string, close: string) => {
        const body = first ? escapeXml(replaced) : "";
        const o = first && !/xml:space=/.test(open) ? open.replace(/>$/, ' xml:space="preserve">') : open;
        first = false;
        return `${o}${body}${close}`;
      });
    });
    if (next !== xml) zip.file(name, next);
  }
  return { data: Buffer.from(await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" })), count };
}

export async function appendToDocx(data: Buffer, text: string) {
  const zip = await JSZip.loadAsync(data);
  const xml = await zip.file("word/document.xml")!.async("string");
  const paras = text
    .split(/\n/)
    .map((line) => line.replace(/^#{1,6}\s+/, "").replace(/^\s*[-*]\s+/, "• ").replace(/\*\*(.+?)\*\*/g, "$1"))
    .map((line) => `<w:p><w:r><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`)
    .join("");
  const at = xml.lastIndexOf("<w:sectPr");
  const end = xml.lastIndexOf("</w:body>");
  const pos = at > -1 && at < end ? at : end;
  zip.file("word/document.xml", xml.slice(0, pos) + paras + xml.slice(pos));
  return Buffer.from(await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

export async function slidesText(data: Buffer) {
  const zip = await JSZip.loadAsync(data);
  const names = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort(naturalSort);
  const slides: string[][] = [];
  for (const name of names) {
    const xml = await zip.file(name)!.async("string");
    slides.push([...xml.matchAll(SLIDES.para)].map((m) => paragraphText(m[0], SLIDES)).filter((t) => t.trim()));
  }
  return slides;
}

function naturalSort(a: string, b: string) {
  return a.localeCompare(b, undefined, { numeric: true });
}
