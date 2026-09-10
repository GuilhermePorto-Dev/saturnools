"use client";
import styles from "./page.module.css";
import Navbar from "../components/Navbar";


export default function Home() {
  return (

    <main className={styles.main}>

      <section className={styles.hero}>
        <Navbar links={[{ label: "Em Destaque", href: "#destaque" }, { label: "Ferramentas", href: "#ferramentas" }, { label: "Sobre", href: "#sobre" }, { label: "Planos", href: "/planos" }]} />

        <div className={styles.hero_content}>
          <h1 className={styles.hero_title}>Ferramentas online para fazer mais</h1>
          <p className={styles.hero_description}>
            Uma coleção de ferramentas simples, rápidas e inteligentes para facilitar<br /> seu dia.
          </p>
        </div>

        <div id="destaque" className={styles.area_cards}>
          <h2 className={styles.destaque}>Em destaque.</h2>
          <div className={styles.destaque_cards}>

            <div className={styles.cards}>
              <p className={styles.card_title}>Removedor <br />de Fundo</p>
              <img src="/images/logo removedor de fundo.png" alt="Logo" className={styles.card_image} />
              <div className={styles.card_button} onClick={() => window.location.href = "/removedor-de-fundo"}>Usar
                <i className={"fa-solid fa-arrow-right-long"}></i>
              </div>
            </div>

            <div className={styles.cards}>
              <p className={styles.card_title}> <br />Texto ➡️​ Áudio</p>
              <img src="/images/logo texto para audio.png" alt="Logo" className={styles.card_image} />
              <div className={styles.card_button} onClick={() => window.location.href = "/texto-voz"}>Usar
                <i className={"fa-solid fa-arrow-right-long"}></i>
              </div>
            </div>

            <div className={styles.cards}>
              <p className={styles.card_title}>Gerador <br /> de QR Code</p>
              <img src="/images/saturnools-qr-code.png" alt="Logo" className={styles.card_image} />
              <div className={styles.card_button} onClick={() => window.location.href = "/gerador-de-qr-code"}>Usar
                <i className={"fa-solid fa-arrow-right-long"}></i>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="ferramentas"className={styles.tools_container}>
        <h2 className={styles.title}>Todas as ferramentas.</h2>

        <div className={styles.tools_table}>


          <div className={styles.table_header}>
            <div className={styles.col_icon}></div>
            <div className={styles.col_name_title}>Ferramenta</div>
            <div className={styles.col_category_title}>Categoria</div>
          </div>

          <div className={styles.table_row} onClick={() => window.location.href = "/removedor-de-fundo"}>
            <div className={styles.col_icon}>🪄</div>
            <div className={styles.col_name}>Removedor de fundos</div>
            <div className={styles.col_category}>Imagem</div>
          </div>

          <div className={styles.table_row} onClick={() => window.location.href = "/texto-voz"}>
            <div className={styles.col_icon}>🎙️</div>
            <div className={styles.col_name}>Texto → Voz</div>
            <div className={styles.col_category}>IA / Áudio</div>
          </div>

          <div className={styles.table_row} onClick={() => window.location.href = "/gerador-de-prompts"}>
            <div className={styles.col_icon}>🤖</div>
            <div className={styles.col_name}>Gerador de prompts</div>
            <div className={styles.col_category}>IA</div>
          </div>

          <div className={styles.table_row} onClick={() => window.location.href = "/gerador-de-qr-code"}>
            <div className={styles.col_icon}>📲</div>
            <div className={styles.col_name}>Gerador de QR Code</div>
            <div className={styles.col_category}>Utilidades</div>
          </div>

          <div className={styles.table_row} onClick={() => window.location.href = "/compressor-de-imagem"}>
            <div className={styles.col_icon}>🖼️</div>
            <div className={styles.col_name}>Compressor de imagem</div>
            <div className={styles.col_category}>Imagem</div>
          </div>

          <div className={styles.table_row} onClick={() => window.location.href = "/redimensionador-de-imagem"}>
            <div className={styles.col_icon}>📐</div>
            <div className={styles.col_name}>Redimensionador de imagem</div>
            <div className={styles.col_category}>Imagem</div>
          </div>

          <div className={styles.table_row} onClick={() => window.location.href = "/gerador-de-paleta"}>
            <div className={styles.col_icon}>🎨</div>
            <div className={styles.col_name}>Gerador de paleta</div>
            <div className={styles.col_category}>Design</div>
          </div>

          <div className={styles.table_row} onClick={() => window.location.href = "/json-formatter"}>
            <div className={styles.col_icon}>💻</div>
            <div className={styles.col_name}>JSON Formatter</div>
            <div className={styles.col_category}>Desenvolvimento</div>
          </div>

          <div className={styles.table_row} onClick={() => window.location.href = "/gerador-de-nomes"}>
            <div className={styles.col_icon}>🔤</div>
            <div className={styles.col_name}>Gerador de nomes</div>
            <div className={styles.col_category}>Criatividade</div>
          </div>

          <div className={styles.table_row} onClick={() => window.location.href = "/gerador-de-legendas"}>
            <div className={styles.col_icon}>📱</div>
            <div className={styles.col_name}>Gerador de legendas</div>
            <div className={styles.col_category}>IA / Social</div>
          </div>

        </div>
      </section>

      <section id="sobre"className={styles.description}>
        <div className={styles.description_content}>
          <div className={styles.left_content}>
            <h2 className={styles.title_left}>Pequenas ferramentas <br /> Grandes possibilidades</h2>
            <p className={styles.description_left}>O <span>SATURNOOLS</span> nasceu de uma ideia simples: colocar ferramentas úteis em um só lugar, sem complicação.</p>
            <p className={styles.description_left_down}>Remover o fundo de uma imagem, melhorar um texto, gerar uma paleta, formatar um JSON ou transformar texto em voz — tarefas pequenas que, muitas vezes, fazem a gente perder tempo procurando a ferramenta certa.</p>
          </div>
          <div className={styles.right_content}>
            <h2 className={styles.title_right}>🪐 Feito para ser simples</h2>
            <p className={styles.title_description_right}><br />Rápido</p>
            <p className={styles.description_right}>Ferramentas diretas ao ponto, sem caminhos desnecessários.</p>
            <p className={styles.title_description_right}>Útil</p>
            <p className={styles.description_right}>Cada ferramenta existe para resolver um problema real.</p>
            <p className={styles.title_description_right}>Em constante evolução</p>
            <p className={styles.description_right}>O SATURNOOLS está sempre ganhando novas ferramentas e ideias.</p>
          </div>
        </div>
      </section>

      <section className={styles.chamado}>
        <h2 className={styles.title_chamado}>🚀<br />​Entre em órbita! </h2>
        <p className={styles.description_chamado}>Receba novidades, novas ferramentas <br /> e atualizações do SATURNOOLS.</p>
        <button className={styles.button_cadastre} onClick={() => window.location.href = "/cadastre-se"}>Cadastre-se!</button>
      </section>

      <section className={styles.rodape}>
        <div className={styles.footer_content}>
          <nav className={styles.footer_links} aria-label="Links legais">
            <a href="/termos-e-privacidade#termos-de-uso">Termos de Uso</a>
            <a href="/termos-e-privacidade#privacidade">Privacidade</a>
            <a href="/termos-e-privacidade#assinatura">Assinatura e Cancelamento</a>
            <a href="/termos-e-privacidade#contato">Contato</a>
          </nav>
          <p className={styles.description_rodape}>© 2026 SATURNOOLS. Todos os direitos reservados.</p>
        </div>
      </section>
    </main >


  );
}
