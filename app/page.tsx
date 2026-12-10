import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Orbit, Rocket } from "lucide-react";
import AccountCallToAction from "../components/AccountCallToAction";
import Navbar from "../components/Navbar";
import ToolIcon from "../components/ToolIcon";
import { TOOL_CATALOG } from "../lib/favorites/catalog";
import styles from "./page.module.css";

const navLinks = [
  { label: "Em Destaque", href: "#destaque" },
  { label: "Ferramentas", href: "#ferramentas" },
  { label: "Sobre", href: "#sobre" },
];

const featuredTools = [
  { title: "Removedor de Fundo", image: "/images/logo removedor de fundo.png", href: "/removedor-de-fundo" },
  { title: "Texto para Voz", image: "/images/logo texto para audio.png", href: "/texto-voz" },
  { title: "Gerador de QR Code", image: "/images/saturnools-qr-code.png", href: "/gerador-de-qr-code" },
];

const principles = [
  { title: "Rápido", description: "Ferramentas diretas ao ponto, sem caminhos desnecessários." },
  { title: "Útil", description: "Cada ferramenta existe para resolver um problema real." },
  { title: "Em constante evolução", description: "O SATURNOOLS está sempre ganhando novas ferramentas e ideias." },
];

export default function Home() {
  return (
    <main className={styles.main}>
      <Navbar links={navLinks} />

      <section className={styles.hero}>
        <h1 className={styles.heroTitle}>Ferramentas online para fazer mais</h1>
        <p className={styles.heroDescription}>
          Uma coleção de ferramentas simples, rápidas e inteligentes para facilitar seu dia.
        </p>
        <div className={styles.heroActions}>
          <a href="#ferramentas" className={styles.primaryButton}>Explorar ferramentas</a>
          <AccountCallToAction className={styles.secondaryButton} signUpLabel="Criar conta" />
        </div>
      </section>

      <section id="destaque" className={styles.section}>
        <h2 className={styles.sectionTitle}>Em destaque</h2>
        <div className={styles.featuredGrid}>
          {featuredTools.map((tool) => (
            <Link key={tool.href} href={tool.href} className={styles.card}>
              <span className={styles.cardMedia}>
                <Image src={tool.image} alt="" width={225} height={225} />
              </span>
              <span className={styles.cardFooter}>
                <strong>{tool.title}</strong>
                <span className={styles.cardAction}>Usar <ArrowRight size={16} aria-hidden="true" /></span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section id="ferramentas" className={styles.section}>
        <h2 className={styles.sectionTitle}>Todas as ferramentas</h2>
        <ul className={styles.toolList}>
          {Object.entries(TOOL_CATALOG).map(([id, tool]) => (
            <li key={id}>
              <Link href={tool.href} className={styles.toolRow}>
                <span className={styles.toolIcon}><ToolIcon toolId={id} /></span>
                <span className={styles.toolName}>{tool.name}</span>
                <span className={styles.toolCategory}>{tool.category}</span>
                <ArrowRight size={16} className={styles.toolArrow} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="sobre" className={styles.section}>
        <div className={styles.about}>
          <div className={styles.aboutText}>
            <h2>Pequenas ferramentas, grandes possibilidades</h2>
            <p>O <strong>SATURNOOLS</strong> nasceu de uma ideia simples: colocar ferramentas úteis em um só lugar, sem complicação.</p>
            <p>Remover o fundo de uma imagem, melhorar um texto, gerar uma paleta, formatar um JSON ou transformar texto em voz — tarefas pequenas que, muitas vezes, fazem a gente perder tempo procurando a ferramenta certa.</p>
          </div>
          <div className={styles.aboutPrinciples}>
            <h3><Orbit size={20} aria-hidden="true" /> Feito para ser simples</h3>
            <dl>
              {principles.map((item) => (
                <div key={item.title}>
                  <dt>{item.title}</dt>
                  <dd>{item.description}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className={styles.cta}>
        <Rocket size={30} aria-hidden="true" />
        <h2>Entre em órbita!</h2>
        <p>Receba novidades, novas ferramentas e atualizações do SATURNOOLS.</p>
        <AccountCallToAction className={styles.primaryButton} signUpLabel="Cadastre-se" />
      </section>

      <footer className={styles.footer}>
        <nav className={styles.footerLinks} aria-label="Links legais">
          <Link href="/termos-e-privacidade#termos-de-uso">Termos de Uso</Link>
          <Link href="/termos-e-privacidade#privacidade">Privacidade</Link>
          <Link href="/termos-e-privacidade#assinatura">Assinatura e Cancelamento</Link>
          <Link href="/termos-e-privacidade#contato">Contato</Link>
        </nav>
        <p>© 2026 SATURNOOLS. Todos os direitos reservados.</p>
      </footer>
    </main>
  );
}
