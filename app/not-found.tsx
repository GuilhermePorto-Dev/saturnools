import Link from "next/link";
import { Orbit } from "lucide-react";
import Navbar from "../components/Navbar";
import styles from "./not-found.module.css";

export default function NotFound() {
  return (
    <main className={styles.page}>
      <Navbar />
      <section className={styles.content}>
        <Orbit size={44} aria-hidden="true" />
        <p className={styles.code}>Erro 404</p>
        <h1>Esta página saiu de órbita</h1>
        <p>O endereço não existe ou não está disponível no momento.</p>
        <Link href="/#ferramentas" className={styles.button}>Ver ferramentas</Link>
      </section>
    </main>
  );
}
