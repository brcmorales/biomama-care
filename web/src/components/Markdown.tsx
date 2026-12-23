import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';

// Tiny, safe Markdown renderer for our own legal texts (headings, paragraphs, lists, tables, bold, italic, links).
// It builds React elements (never raw HTML), and only allows /internal, https: and mailto: links.
const INLINE = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)]+)\)|\[([^\]]+)\]/;

function inline(text: string, prefix: string): ReactNode[] {
  const out: ReactNode[] = [];
  let rest = text;
  let i = 0;
  while (rest) {
    const m = INLINE.exec(rest);
    if (!m) { out.push(rest); break; }
    if (m.index > 0) out.push(rest.slice(0, m.index));
    const key = `${prefix}-${i++}`;
    if (m[1] !== undefined) out.push(<strong key={key}>{inline(m[1], key)}</strong>);
    else if (m[2] !== undefined) out.push(<em key={key}>{inline(m[2], key)}</em>);
    else if (m[3] !== undefined) {
      const href = m[4];
      if (href.startsWith('/') && !href.startsWith('//') && !href.includes('\\')) out.push(<Link key={key} href={href}>{m[3]}</Link>);
      else if (/^(https:\/\/|mailto:)/.test(href)) out.push(<a key={key} href={href} target="_blank" rel="noopener noreferrer">{m[3]}</a>);
      else out.push(m[3]);
    } else out.push(<mark key={key} className="placeholder">[{m[5]}]</mark>); // [PLACEHOLDER] still to be completed
    rest = rest.slice(m.index + m[0].length);
  }
  return out;
}

const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

export default function Markdown({ source }: { source: string }) {
  const lines = source.split('\n');
  const nodes: ReactNode[] = [];
  let i = 0;
  let k = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const key = `b${k++}`;
    if (line.startsWith('# ')) { nodes.push(<h1 key={key}>{inline(line.slice(2), key)}</h1>); i++; }
    else if (line.startsWith('## ')) { nodes.push(<h2 key={key}>{inline(line.slice(3), key)}</h2>); i++; }
    else if (line.startsWith('### ')) { nodes.push(<h3 key={key}>{inline(line.slice(4), key)}</h3>); i++; }
    else if (line.startsWith('- ')) {
      const items: string[] = [];
      while (i < lines.length && lines[i].startsWith('- ')) items.push(lines[i++].slice(2));
      nodes.push(<ul key={key}>{items.map((t, j) => <li key={j}>{inline(t, `${key}-${j}`)}</li>)}</ul>);
    } else if (line.startsWith('|')) {
      const rows: string[] = [];
      while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
      const [head, , ...body] = rows; // second row is the |---| separator
      nodes.push(
        <div className="tablewrap" key={key}>
          <table className="table">
            <thead><tr>{cells(head).map((c, j) => <th key={j}>{inline(c, `${key}h${j}`)}</th>)}</tr></thead>
            <tbody>{body.map((r, j) => <tr key={j}>{cells(r).map((c, n) => <td key={n}>{inline(c, `${key}r${j}c${n}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
    } else {
      const para: string[] = [];
      while (i < lines.length && lines[i].trim() && !/^(#|- |\|)/.test(lines[i])) para.push(lines[i++]);
      nodes.push(<p key={key}>{inline(para.join(' '), key)}</p>);
    }
  }
  return <>{nodes}</>;
}
