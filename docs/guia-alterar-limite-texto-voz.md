# Guia: alterar o limite do Texto → Voz

Atualmente, a ferramenta `/texto-voz` aceita no máximo **2.000 caracteres por áudio**.

## Onde o limite está definido

O limite é definido em dois lugares para manter a experiência e a segurança alinhadas:

1. `app/texto-voz/page.jsx`
   - Altere a constante `MAX_TEXT_LENGTH`.
   - Ela controla o `maxLength` da área de texto e o contador exibido ao usuário.
   - Também atualize o texto auxiliar se quiser deixar o valor explícito na interface.

2. `app/api/openai/route.js`
   - Altere a constante `MAX_SPEECH_CHARACTERS`.
   - Ela valida o tamanho no servidor antes de reservar uma geração e chamar a OpenAI.
   - Essa validação é necessária porque o `maxLength` do frontend pode ser contornado por uma requisição manual.

## Exemplo

Para mudar o limite para 3.000 caracteres:

```js
// app/texto-voz/page.jsx
const MAX_TEXT_LENGTH = 3000;

// app/api/openai/route.js
const MAX_SPEECH_CHARACTERS = 3000;
```

Depois, atualize `Textos de até 2.000 caracteres.` para `Textos de até 3.000 caracteres.` caso o novo valor não seja exibido dinamicamente.

## Verificação

Após alterar os dois valores:

```bash
npm run lint
npm run build
```

No navegador, confirme que:

- o contador termina no novo limite;
- o campo não aceita caracteres adicionais;
- um texto acima do limite enviado diretamente à API é rejeitado;
- textos dentro do limite continuam gerando áudio normalmente.

Sempre mantenha os valores do frontend e do servidor iguais.
