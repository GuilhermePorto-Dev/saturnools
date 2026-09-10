# Guia: alterar o limite do Texto → Voz

Atualmente, a ferramenta `/texto-voz` aceita no máximo **700 caracteres no plano Free** e **1.500 caracteres no plano Plus** por áudio.

## Onde o limite está definido

O limite é definido em dois lugares para manter a experiência e a segurança alinhadas:

1. `app/texto-voz/page.jsx`
   - O limite inicial de segurança fica em `maxTextLength`, com valor padrão de `700`.
   - Usuários autenticados recebem o limite do plano através de `getPlanLimits`.
   - O valor controla o `maxLength` da área de texto e o contador exibido ao usuário.

2. `lib/plan/limits.ts`
   - Atualize `FREE_TTS_CHARACTERS_LIMIT` e `PLUS_TTS_CHARACTERS_LIMIT`.
   - Esses valores garantem que frontend e backend usem os limites corretos mesmo antes de a função SQL ser atualizada.

3. `app/api/openai/route.js`
   - A API consulta `getPlanLimits` e valida o tamanho no servidor antes de reservar uma geração e chamar a OpenAI.
   - Essa validação é necessária porque o `maxLength` do frontend pode ser contornado por uma requisição manual.

4. Supabase
   - Atualize a função `get_my_plan_limits()` usando `supabase/20260910_tts_character_limits.sql`.
   - Os valores atuais são `700` para Free e `1500` para Plus.

5. `app/planos/page.tsx`
   - Atualize os textos dos cards e da tabela de comparação para refletir os mesmos valores.

## Exemplo

Para mudar o limite para 900 no Free e 2.000 no Plus, por exemplo:

```js
// lib/plan/limits.ts
export const FREE_PLAN_LIMITS = { ... , ttsCharactersLimit: 900 };

// Supabase: get_my_plan_limits()
case when public.is_plus_subscription(...) then 2000 else 900 end
```

Depois, atualize os textos da página `/planos` e aplique a mesma alteração na migração SQL. O contador do `/texto-voz` será atualizado automaticamente a partir do limite retornado pelo plano.

## Verificação

Após alterar os dois valores:

```bash
npm run lint
npm run build
```

No navegador, confirme que:

- o contador termina no limite do plano;
- o campo não aceita caracteres adicionais;
- um texto acima do limite enviado diretamente à API é rejeitado;
- textos dentro do limite continuam gerando áudio normalmente.

Sempre mantenha os valores do frontend e do servidor iguais.
