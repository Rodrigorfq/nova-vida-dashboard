# Testes de interface

Testes automáticos do painel com um **Supabase simulado** (`mock.js`): nada toca em dados reais.

```
cd testes
npm install
npx playwright install chromium
npm test
```

| Arquivo | O que confere |
|---|---|
| `test_olho.js` | Mostrar/ocultar valores é lembrado; volta oculto ao sair/expirar. |
| `test_enxuto.js` | Telas enxutas (Visão Geral, Entradas, Saídas). |
| `test_composicao.js` | Composição das entradas: cultos × PIX. |
| `test_repasse.js` | Devido × pago (Catedral e Folha). |
| `test_folha_defasada.js` | Folha paga no mês seguinte (inclui janeiro com a folha de dezembro do ano anterior); nomes das abas e do menu "Acessos"; rótulo "Comprovante" em uma linha. |
| `test_contraste_impressao.js` | Contraste de cores (WCAG AA) em todas as abas e no login; impressão do relatório (A4, sem menu, 3 cartões lado a lado, pergunta antes de imprimir com valores ocultos). |
| `test_icones.js` | Nenhum emoji de enfeite nem código de ícone aparecendo como texto, em todas as telas, detalhes e janelas. |
| `test_lancamentos.js` | Administrador, lançador e leitura: lançar/editar/excluir despesa, validações, mês fechado, entradas da semana, Equipe, fechamento do mês, texto malicioso. |
| `test_exportacao.js` | Excel do ano e da folha: arquivo, planilhas, somas conferem com o painel, texto com "=" fica como texto. |
| `test_folha_gravacao.js` | Gravação da folha (21): só admin grava; valores por dia; lançar/editar/excluir a folha do mês; contas (salário + benefícios − vales); dias úteis; validações; saldo negativo; nova pessoa, "almoço no local", "saiu da folha", "tirar do mês"; nome com HTML; erro do banco. |
| `test_contas.js` | Contas (22): só admin vê (menu, card, tela, banco); card do início (vencidas, hoje, 7 dias); lista do mês, situação, totais, anteriores vencidas, filtros e navegação entre meses; cadastrar/editar/pagar/desfazer/excluir; importar a planilha (.xlsx) com prévia, grupo sugerido, duplicadas e erros; texto com HTML; valores ocultos. Usa relógio fixo (10/12/2026) e confere que a tela aparece também com as animações ligadas. |
| `test_envelopes.js` | Envelopes (14): só admin vê (menu, card, tela, banco); card do início (mês atual, sobra do mês anterior, vazio, sem migração); tabela do ano com mês atual e total de escritos; anotar com referência do mês anterior, validações, sobra vazia; editar preservando valores fora do padrão; limpar o mês; animações ligadas. Relógio fixo (10/12/2026). |
| `banco/` | Regras do banco das Contas e dos Envelopes num PostgreSQL de verdade (27). Não entra no `npm test`; veja `banco/README.md`. |
| `smoke.js` | Abre as 7 abas e confirma que não há erro de JavaScript. |

Para testar outra cópia do painel: `HTML_PATH=/caminho/index.html npm test`.
