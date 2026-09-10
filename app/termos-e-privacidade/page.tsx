import Link from "next/link";
import fs from "node:fs";
import path from "node:path";
import Navbar from "../../components/Navbar";
import styles from "./page.module.css";
import { createPublicMetadata } from "../seo";

export const metadata = createPublicMetadata({
  path: "/termos-e-privacidade",
  title: "Termos de Uso e Política de Privacidade | Saturnools",
  description: "Consulte os Termos de Uso, Política de Privacidade, regras de assinatura e formas de contato do Saturnools.",
});

const documentText = fs.readFileSync(path.join(process.cwd(), "app/termos-e-privacidade/content.md"), "utf8").trim();

function slugifyHeading(heading: string) {
  const normalized = heading.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (normalized.includes("1. termos de uso")) return "termos-de-uso";
  if (normalized.includes("2. politica de privacidade")) return "privacidade";
  if (normalized.includes("3. assinatura e cancelamento")) return "assinatura";
  if (normalized.includes("4. contato e atendimento")) return "contato";
  return undefined;
}

function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).filter(Boolean);
  return parts.map((part, index) => {
    const bold = part.match(/^\*\*(.+)\*\*$/);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) return <a key={index} href={link[2]}>{link[1]}</a>;
    return <span key={index}>{part}</span>;
  });
}

function LegalDocument() {
  const lines = documentText.split(/\r?\n/);
  const output: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = () => {
    if (listItems.length === 0) return;
    output.push(<ul key={`list-${output.length}`}>{listItems.map((item, index) => <li key={`${item}-${index}`}>{renderInline(item)}</li>)}</ul>);
    listItems = [];
  };

  lines.forEach((line, index) => {
    if (line.startsWith("* ")) {
      listItems.push(line.slice(2));
      return;
    }
    flushList();
    if (line === "---") {
      output.push(<hr key={`rule-${index}`} />);
      return;
    }
    if (!line.trim()) return;
    const heading = line.match(/^(#{1,3}) (.+)$/);
    if (heading) {
      const level = heading[1].length;
      const id = level === 1 ? slugifyHeading(heading[2]) : undefined;
      if (level === 1) output.push(<h2 key={`heading-${index}`} id={id}>{renderInline(heading[2])}</h2>);
      else if (level === 2) output.push(<h3 key={`heading-${index}`}>{renderInline(heading[2])}</h3>);
      else output.push(<h4 key={`heading-${index}`}>{renderInline(heading[2])}</h4>);
      return;
    }
    output.push(<p key={`paragraph-${index}`}>{renderInline(line)}</p>);
  });
  flushList();

  return <div className={styles.document}>{output}</div>;
}

const legalLinks = [
  { label: "Termos de Uso", href: "/termos-e-privacidade#termos-de-uso" },
  { label: "Privacidade", href: "/termos-e-privacidade#privacidade" },
  { label: "Assinatura e Cancelamento", href: "/termos-e-privacidade#assinatura" },
  { label: "Contato", href: "/termos-e-privacidade#contato" },
];

export default function TermsAndPrivacyPage() {
  return (
    <main className={styles.page}>
      <Navbar />
      <header className={styles.hero}>
        <span className={styles.eyebrow}>INFORMAÇÕES LEGAIS</span>
        <h1>Termos e Privacidade</h1>
        <p>Consulte os termos de uso, a política de privacidade e as regras da assinatura do Saturnools.</p>
      </header>

      <nav className={styles.sectionNav} aria-label="Navegação dos documentos legais">
        {legalLinks.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}
      </nav>

      <article className={styles.card}>
        <LegalDocument />
      </article>

      <footer className={styles.footer}>
        <div className={styles.footerLinks}>
          {legalLinks.map((link) => <Link key={link.href} href={link.href}>{link.label}</Link>)}
        </div>
        <p>© 2026 SATURNOOLS. Todos os direitos reservados.</p>
      </footer>
    </main>
  );
}
