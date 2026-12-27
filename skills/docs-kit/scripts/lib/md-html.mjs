// The Markdown that flow docs use → HTML: headings, paragraphs, lists, tables, quotes, fences, links, images, emphasis.
// Everything is escaped first; raw HTML in a doc shows as text, except <br>.
import { esc } from './mermaid-svg.mjs';

/** href: (target) => string | null; null drops the link and keeps its text. */
export function inline(text, href) {
  const keep = [];
  const hold = (html) => `\u0000${keep.push(html) - 1}\u0000`;
  let s = text.replace(/\u0000/g, '')
    .replace(/(`+)(.+?)\1(?!`)/g, (_, t, c) => hold(`<code>${esc(c.replace(/^ (.+) $/, '$1'))}</code>`))
    .replace(/\\([\\`*_{}[\]()#+\-.!|<>~])/g, (_, c) => hold(esc(c)))
    .replace(/<br\s*\/?>/gi, () => hold('<br>'))
    .replace(/&(?:[a-z]+|#\d+);/gi, (m) => hold(m));
  const link = (target, inner, title) => { const h = href(target); return h == null ? inner : `${hold(`<a href="${esc(h)}"${title ? ` title="${esc(title)}"` : ''}>`)}${inner}${hold('</a>')}`; };
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, a, t) => { const h = href(t); return h == null ? a : hold(`<img src="${esc(h)}" alt="${esc(a)}" loading="lazy">`); })
    .replace(/\[((?:[^[\]]|\[[^\]]*\])+)\]\(<?((?:[^()\s<>]|\([^()\s]*\))+)>?(?:\s+"([^"]*)")?\)/g, (_, t, u, ti) => link(u, t, ti))
    .replace(/<(https?:\/\/[^\s<>]+)>/g, (_, u) => link(u, hold(esc(u))));
  s = esc(s).replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<![\p{L}\p{N}*])\*(?=[^\s*])(.+?)(?<=[^\s*])\*(?![\p{L}\p{N}*])/gu, '<em>$1</em>')
    .replace(/(?<![\p{L}\p{N}_])_(?=[^\s_])(.+?)(?<=[^\s_])_(?![\p{L}\p{N}_])/gu, '<em>$1</em>');
  while (/\u0000\d+\u0000/.test(s)) s = s.replace(/\u0000(\d+)\u0000/g, (_, n) => keep[n]);
  return s;
}

const cells = (row) => row.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
const ITEM = /^(\s*)(?:[-*+]|(\d+)[.)])\s+(.*)$/;

/** ctx: { href, fence: async (lang, code) => html } */
export const markdown = async (text, ctx) => (await blocks(text, ctx)).join('\n');

/** The same, one string per top-level block. */
export async function blocks(text, ctx) {
  const lines = text.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '').split('\n');
  const out = [];
  const inl = (s) => inline(s, ctx.href);
  let i = 0;
  const starts = (l) => /^\s*(?:```|~~~|#{1,6}\s|>|\|)/.test(l) || ITEM.test(l) || /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(l);
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^(\s*)(`{3,}|~{3,})\s*([\w-]*)/))) {
      const code = [];
      for (i++; i < lines.length && !(lines[i].trim().startsWith(m[2]) && !lines[i].trim().replace(/[`~]/g, '')); i++) code.push(lines[i].startsWith(m[1]) ? lines[i].slice(m[1].length) : lines[i]);
      i++;
      out.push(await ctx.fence(m[3].toLowerCase(), code.join('\n')));
    } else if ((m = l.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/))) { out.push(`<h${m[1].length}>${inl(m[2])}</h${m[1].length}>`); i++; }
    else if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(l)) { out.push('<hr>'); i++; }
    else if (/^\s*>/.test(l)) {
      const q = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, ''));
      out.push(`<blockquote>${await markdown(q.join('\n'), ctx)}</blockquote>`);
    } else if (/^\s*\|/.test(l) && /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/.test(lines[i + 1] || '')) {
      const head = cells(l);
      const rows = [];
      for (i += 2; i < lines.length && /^\s*\|/.test(lines[i]); i++) rows.push(cells(lines[i]));
      // data-h lets a phone show each row as a card with its column names
      out.push(`<div class="tw"><table><thead><tr>${head.map((c) => `<th>${inl(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${head.map((h, k) => `<td data-h="${esc(h.replace(/[*`_]/g, ''))}">${inl(r[k] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    } else if ((m = l.match(ITEM))) {
      const base = m[1].length, ordered = m[2] !== undefined, items = [];
      const start = ordered && m[2] !== '1' ? ` start="${Number(m[2])}"` : '';
      while (i < lines.length) {
        const it = lines[i].match(ITEM);
        if (it && it[1].length <= base + 1) {
          if (it[1].length < base || (it[2] !== undefined) !== ordered) break;
          items.push([it[3]]);
          i++;
        } else if (lines[i].trim() && (/^\s{2,}/.test(lines[i]) || (!starts(lines[i]) && lines[i - 1].trim()))) items.at(-1).push(lines[i++].replace(new RegExp(`^\\s{0,${base + (ordered ? 3 : 2)}}`), ''));
        else if (!lines[i].trim() && (/^\s{2,}\S/.test(lines[i + 1] || '') || ITEM.test(lines[i + 1] || ''))) { items.at(-1).push(''); i++; } else break;
      }
      const html = [];
      for (const it of items) html.push(`<li>${(await markdown(it.join('\n'), ctx)).replace(/^<p>([\s\S]*?)<\/p>/, '$1')}</li>`);
      out.push(ordered ? `<ol${start}>${html.join('')}</ol>` : `<ul>${html.join('')}</ul>`);
    } else {
      const p = [l.trim()];
      for (i++; i < lines.length && lines[i].trim() && !starts(lines[i]); i++) p.push(lines[i].trim());
      out.push(`<p>${inl(p.join('\n'))}</p>`);
    }
  }
  return out;
}
