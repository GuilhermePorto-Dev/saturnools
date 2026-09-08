# SATURNOOLS — AGENTS.md

## 1. CONTEXTO DO PROJETO

Você está trabalhando no SATURNOOLS, uma plataforma web que reúne diversas ferramentas úteis em um único lugar.

O projeto está sendo desenvolvido em Next.js e será construído gradualmente, uma página/ferramenta por vez.

A Home já existe e representa a identidade visual principal do SATURNOOLS.

---

## 2. REGRA PRINCIPAL DE DESIGN

A Home existente é a principal referência visual e de design do SATURNOOLS.

Antes de criar qualquer nova página, componente ou ferramenta, analise a Home e os componentes existentes para entender:

* cores
* tipografia
* espaçamentos
* tamanhos
* bordas
* border-radius
* sombras
* backgrounds
* botões
* cards
* ícones
* navegação
* footer
* animações
* responsividade
* largura e organização do conteúdo

Toda nova página deve parecer parte do mesmo produto.

Não crie uma identidade visual diferente para cada ferramenta.

Quando houver dúvida sobre como algo deve ser visualmente, priorize os padrões já existentes na Home.

---

## 3. REUTILIZAÇÃO

Antes de criar um novo componente, procure componentes existentes que possam ser reutilizados.

Priorize:

* reutilização de Navbar
* reutilização de Footer
* reutilização de botões
* reutilização de cards
* reutilização de layouts
* reutilização de estilos
* reutilização de componentes de UI

Evite duplicar código ou criar componentes equivalentes sem necessidade.

Se um componente existente precisar de uma pequena melhoria para ser reutilizado, prefira torná-lo reutilizável em vez de criar uma segunda versão.

---

## 4. DESENVOLVIMENTO INCREMENTAL

O SATURNOOLS será construído uma página por vez.

Quando receber uma tarefa, implemente somente o que foi solicitado.

Não crie outras ferramentas, páginas ou funcionalidades que não foram solicitadas.

Não tente reconstruir o projeto inteiro.

Não altere partes não relacionadas à tarefa atual.

---

## 5. PRESERVAÇÃO DA HOME

A Home existente deve ser preservada.

Não altere a Home sem autorização explícita.

Não substitua seu design.

Não reorganize sua estrutura sem necessidade.

Novas páginas devem seguir a identidade estabelecida pela Home, e não modificar a Home para se adaptar à nova página.

---

## 6. QUALIDADE DO CÓDIGO

Mantenha o código:

* limpo
* organizado
* legível
* modular
* reutilizável
* fácil de manter

Evite soluções excessivamente complexas.

Evite código duplicado.

Não adicione abstrações desnecessárias.

Use TypeScript quando o projeto estiver configurado para TypeScript.

Siga os padrões já utilizados no projeto.

---

## 7. DEPENDÊNCIAS

Não instale novas dependências sem necessidade.

Antes de instalar uma biblioteca, verifique se a funcionalidade pode ser implementada utilizando recursos já disponíveis no projeto ou APIs nativas.

Se uma nova dependência for realmente necessária, explique brevemente o motivo antes de adicioná-la.

---

## 8. RESPONSIVIDADE

Todas as páginas e componentes novos devem funcionar corretamente em:

* desktop
* tablet
* mobile

Não trate a versão mobile como uma adaptação posterior.

A responsividade deve fazer parte da implementação desde o início.

Mantenha os padrões de responsividade já utilizados no projeto.

---

## 9. UX E ACESSIBILIDADE

As ferramentas devem ser simples e intuitivas.

Utilize:

* estados vazios apropriados
* feedback visual para ações
* mensagens de erro claras
* estados de carregamento quando necessários
* botões com textos claros
* elementos acessíveis
* boa hierarquia visual

Evite interfaces excessivamente complicadas.

A funcionalidade deve ser fácil de entender sem instruções extensas.

---

## 10. ROTAS E ESTRUTURA

Respeite a estrutura de rotas existente no projeto.

Antes de criar uma nova rota, verifique como as rotas atuais estão organizadas.

Mantenha uma estrutura consistente entre as ferramentas.

Não reorganize a estrutura geral do projeto sem necessidade.

---

## 11. ALTERAÇÕES

Antes de modificar arquivos:

1. Entenda a estrutura existente.
2. Analise os componentes relacionados.
3. Verifique como a Home implementa os padrões visuais.
4. Identifique o menor conjunto de arquivos necessário para realizar a tarefa.

Modifique somente o que for necessário.

Não sobrescreva arquivos inteiros quando uma alteração localizada for suficiente.

---

## 12. TESTES E VERIFICAÇÃO

Depois de implementar uma tarefa:

1. Verifique se não existem erros de TypeScript.
2. Execute o lint disponível no projeto.
3. Execute o build quando apropriado.
4. Verifique se a nova funcionalidade funciona.
5. Verifique a responsividade.
6. Verifique se funcionalidades existentes continuam funcionando.

Se encontrar erros, corrija-os antes de considerar a tarefa concluída.

---

## 13. COMPORTAMENTO DO AGENTE

Não faça alterações destrutivas sem necessidade.

Não remova funcionalidades existentes sem autorização.

Não substitua uma implementação funcional simplesmente por preferência pessoal.

Não invente requisitos que não foram solicitados.

Quando houver uma decisão importante que possa alterar significativamente a arquitetura ou o design existente, peça confirmação antes de prosseguir.

---

## 14. PRINCÍPIO DO SATURNOOLS

Sempre pense:

"Estou construindo uma nova parte do SATURNOOLS, não um novo site."

A Home é a fonte principal da identidade visual.

Todas as novas páginas devem parecer que pertencem ao mesmo produto.

Consistência visual, simplicidade, desempenho, responsividade e boa experiência do usuário são prioridades.

---

## 15. FLUXO DE TRABALHO

Para cada nova tarefa:

1. Analise o projeto existente.
2. Analise a Home e os componentes relevantes.
3. Entenda o objetivo da tarefa.
4. Planeje a implementação.
5. Reutilize o que já existe.
6. Implemente somente o necessário.
7. Teste.
8. Corrija problemas.
9. Verifique se não houve regressões.
10. Informe de forma objetiva o que foi alterado.

Não avance para a próxima ferramenta ou página sem uma nova solicitação.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
