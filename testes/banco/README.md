# Testes do banco (Contas e Envelopes)

Rodam num **PostgreSQL de verdade** (não no Supabase real e sem tocar nos seus dados). Servem para provar que só o administrador lê e mexe nas contas — a regra é do banco, não só da tela.

Não fazem parte do `npm test` da pasta `testes/`, porque precisam de um PostgreSQL local.

## Como rodar

1. Tenha um PostgreSQL local (versão 14 ou mais) e crie um banco **vazio só para teste** (ex.: `createdb painel_teste`). **Nunca aponte para o banco do Supabase.**
2. `psql -d painel_teste -f setup.sql` — cria um esqueleto mínimo (igreja, usuários de teste, funções de login simuladas). Este arquivo **apaga** os schemas `public` e `auth` do banco em que rodar.
3. `psql -d painel_teste -f ../../migracao_contas.sql` e `psql -d painel_teste -f ../../migracao_envelopes.sql`
4. `npm install` e `PGHOST=... PGPORT=... PGUSER=... PGDATABASE=painel_teste npm test`

## O que verifica (27: 15 das Contas + 12 dos Envelopes)

Administrador cria, edita, paga, desfaz, exclui e importa em lote (tudo ou nada, com "Linha N"); lançador, leitura, administrador inativo e e-mail fora da lista enxergam 0 linhas e têm todas as funções recusadas; usuário não logado é barrado; nem o administrador grava direto na tabela (só pelas funções); a função interna de validação não é chamável de fora.

Envelopes: o administrador grava o mês (substituindo o mês inteiro), a sobra pode ficar vazia (zero é diferente de vazio), dados inválidos são recusados sem gravar nada, excluir o mês registra no histórico; lançador, leitura, administrador inativo e e-mail fora da lista não enxergam nada e têm as funções recusadas; ninguém grava direto na tabela.

## Limite

Simula o login (`auth.jwt()`); o Supabase Auth real não é exercitado aqui.
