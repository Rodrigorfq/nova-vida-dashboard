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
| `test_folha_defasada.js` | Folha paga no mês seguinte; nome da aba. |
| `test_contraste_impressao.js` | Contraste de cores (WCAG AA) em todas as abas e no login; impressão do relatório (A4, sem menu, 3 cartões lado a lado, pergunta antes de imprimir com valores ocultos). |
| `smoke.js` | Abre as 7 abas e confirma que não há erro de JavaScript. |

Para testar outra cópia do painel: `HTML_PATH=/caminho/index.html npm test`.
