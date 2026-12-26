# RUNTAPE

Registre seus dias. Construa seu progresso. Torne-se alguém diferente.

Feito com React, TypeScript, Vite e Motion. O Supabase cuida do login e dos dados.

## Como rodar

    npm install
    npm run dev          # http://localhost:3000
    npm test             # confere os cálculos
    npm run build        # site estático em dist/, para Vercel, Netlify ou qualquer hospedagem estática
    npm run build:file   # o app inteiro em um único arquivo HTML
    npm run build:demo   # somente dados de exemplo, sem conta

O endereço e a chave publicável do Supabase estão em `src/lib/backend.ts`. Os dois são públicos por natureza: cada tabela só devolve os registros da pessoa que está conectada. Para usar outro projeto, defina `VITE_SUPABASE_URL` e `VITE_SUPABASE_KEY`.

## Como publicar na Vercel

1. Abra https://vercel.com/new e importe este repositório.
2. A Vercel reconhece o Vite sozinha. Clique em **Deploy**.
3. No Supabase, abra **Authentication** e depois **URL Configuration**. Coloque o endereço novo em **Site URL** e também em **Redirect URLs**. Os e-mails de confirmação e de troca de senha usam esse endereço.

## Onde está cada coisa

- `supabase/migrations`: tabelas do banco e regras de segurança
- `src/lib/metrics.ts`: todos os números que o app mostra, testados em `metrics.test.ts`
- `src/lib/store.tsx`: carregamento, gravação, desfazer e erros
- `src/lib/demo.ts`: dados de exemplo da prévia
- `src/ui/Progress.tsx`: a barra de progresso do dia; `src/ui/Celebration.tsx`: a celebração dos 100%; `src/ui/Backdrop.tsx`: as formas de fundo; `src/ui/Tank.tsx`: a água
- `src/lib/quotes.ts`: as citações da celebração, com a fonte de cada uma
- `src/styles.css`: cores, tipografia e layout. A paleta está no começo do arquivo
- `src/pages`: um arquivo por seção

## Bom saber

- A barra de progresso conta metas inteiras: 3 de 4 metas concluídas são 75%. A faixa clara mostra as metas em andamento. A pontuação das Análises é a média do quanto cada meta avançou.
- Metas que nunca foram definidas, metas iguais a 0 e treino em dia de descanso não entram na conta.
- A celebração abre uma vez por dia em cada aparelho. A hora em que o dia foi completado é calculada a partir dos registros.
- As metas são guardadas por data. Mudar uma meta não altera a pontuação dos dias anteriores.
- A página atual de um livro é a página inicial somada às sessões registradas.
- Os lembretes funcionam enquanto o app está aberto. Para avisar com o app fechado, seria preciso um serviço de push, que não está incluído.
