# Testes do banco (Contas)

Rodam num **PostgreSQL de verdade** (não no Supabase real e sem tocar nos seus dados). Servem para provar que só o administrador lê e mexe nas contas — a regra é do banco, não só da tela.

Não fazem parte do `npm test` da pasta `testes/`, porque precisam de um PostgreSQL local.

## Como rodar

1. Tenha um PostgreSQL local (versão 14 ou mais) e crie um banco **vazio só para teste** (ex.: `createdb painel_teste`). **Nunca aponte para o banco do Supabase.**
2. `psql -d painel_teste -f setup.sql` — cria um esqueleto mínimo (igreja, usuários de teste, funções de login simuladas). Este arquivo **apaga** os schemas `public` e `auth` do banco em que rodar.
3. `psql -d painel_teste -f ../../migracao_contas.sql`
4. `npm install` e `PGHOST=... PGPORT=... PGUSER=... PGDATABASE=painel_teste npm test`

## O que verifica (15)

Administrador cria, edita, paga, desfaz, exclui e importa em lote (tudo ou nada, com "Linha N"); lançador, leitura, administrador inativo e e-mail fora da lista enxergam 0 linhas e têm todas as funções recusadas; usuário não logado é barrado; nem o administrador grava direto na tabela (só pelas funções); a função interna de validação não é chamável de fora.

## Limite

Simula o login (`auth.jwt()`); o Supabase Auth real não é exercitado aqui.
