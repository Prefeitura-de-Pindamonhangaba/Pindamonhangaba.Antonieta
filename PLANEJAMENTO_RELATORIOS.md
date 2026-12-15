# Planejamento — Módulo de Relatórios (Projeto Antonieta)

**Card Trello:** [#121 [DSI/Antonieta] - Relatórios Antonieta](https://trello.com/c/6s9phcGk)
**Data:** 14/12/2026
**Sistema:** Projeto Antonieta — FastAPI + SQLAlchemy + PostgreSQL / Nuxt 3 + Naive UI
**Escopo do MVP:** relatório "Volume de Ração Dispensado por Mês"

---

## 1. Resumo executivo

O card pede um ambiente de relatórios dentro do sistema, com filtros globais (período inicial, período final, categoria), visualização tabular com totalizadores, exportação em PDF e CSV/Excel, consultas agregadas no banco via ORM, validação contra SQL bruta, homologação com gestores e dicionário de dados.

**Descoberta do baseline:** a camada de API já está parcialmente construída e funcionando:

- `GET /reports/distribution-volume-by-month` — volume por mês, com filtros `year`, `month`, `ration_id`, `beneficiary_id`, `start_date`, `end_date` (testado localmente: retorna 2026-12, 3 rações, total 100,12 kg).
- `GET /reports/distribution-summary-by-ration` — resumo por tipo de ração.
- Consultas usam `func.sum`/`func.count`/`extract` no banco (sem carregar entidades em memória) e excluem `old = True`.
- Testes existentes em `Antonieta.Backend/tests/test_reports_and_regressions.py`.

**O que falta:** interface (menu e tela), exportação (PDF/CSV/Excel), validação de filtros/inconsistências pequenas na API, totalizadores por unidade, testes de contrato no frontend, testes E2E, validação contra SQL bruta e documentação. Ou seja: ~30% pronto (backend base), ~70% a construir (frontend, exportação, qualidade e documentação).

---

## 2. Baseline técnico (verificado em 14/12/2026)

| Componente | Arquivo | Situação |
|---|---|---|
| Controller de relatórios | `Antonieta.Backend/controllers/report_controller.py` | 2 endpoints GET, valida mês 1–12, datas `YYYY-MM-DD` (400 em erro) |
| Serviço de relatórios | `Antonieta.Backend/services/report_service.py` | Agregações SQL (`SUM`, `COUNT`, `EXTRACT`) + `JOIN` em `ration_stock`; filtra `old == False` |
| Modelos | `distribution`, `ration_stock`, `beneficiary` | `amount` Float; `date` DateTime; `unit` texto livre (kg/un) |
| Roteador protegido | `main.py` | `/reports` já está atrás de `Depends(get_current_user)` |
| Testes backend | `tests/test_reports_and_regressions.py`, `tests/support.py` | SQLite em memória; 5 testes de relatório (ano, mês, intervalo, ração inexistente, data inválida) |
| Frontend | `Antonieta.Frontend` | **Não existe** página, serviço, modelo nem item de menu de relatórios |
| Exportação | `pages/beneficiary.vue` | Único precedente: exportação Excel client-side com `xlsx` (SheetJS) |
| Menu | `layouts/default.vue` | Opções fixas (Dashboard, Beneficiários, Distribuições, Entradas, Estoques, Administração) |

### Lacunas e inconsistências identificadas no backend atual

1. `year`/`month` × `start_date`/`end_date` têm prioridade documentada no docstring, mas não validados: enviar os dois ignora silenciosamente `year`/`month`.
2. `start_date > end_date` não é rejeitado (retorna relatório vazio).
3. `month` sem `year` assume o ano corrente em `volume-by-month`, mas **não** em `summary-by-ration` — comportamento divergente entre os dois endpoints.
4. Totalizadores somam `amount` de rações com unidades diferentes (`kg` + `un` viraria um número sem sentido). Hoje o seed só usa `kg`, mas a tabela permite qualquer unidade.
5. Bloco de filtro de datas duplicado nos dois métodos (risco de correções divergentes).
6. Sem exportação, sem limite de período, sem metadados de emissão (data/hora, usuário, filtros aplicados no arquivo).
7. `year`/`month` usam `EXTRACT` (não usa índice em `date`); aceitável no volume atual, mas vale medir com dados reais.

---

## 3. Premissas e decisões propostas (validar com gestores)

| # | Tema | Proposta | Por quê |
|---|---|---|---|
| D1 | "Categoria" (filtro do checklist) | **Tipo de ração** (`ration_id`), com dropdown carregado de `/ration-stock/` | É a única dimensão de categoria existente em `distribution`; ração é o recurso dispensado |
| D2 | Exportação | **Gerada no backend** (CSV, XLSX via `openpyxl`, PDF via `reportlab`), a partir do mesmo `ReportService` | Fonte única de verdade, reaproveitável por API/planilha, testável; evita divergência de cálculo entre tela e arquivo |
| D3 | Acesso ao menu | Todos os usuários autenticados (perfil comum e administrador) | Card fala em "gestores"; não há evidência de restrição por perfil. Se for restrito, um middleware/admin no frontend resolve depois |
| D4 | Registros antigos (`old = True`) | **Excluídos** dos relatórios (comportamento atual mantido) | Já é a regra do sistema e está testada; validar se a gestão precisa de um recorte "histórico" futuro (fora do MVP) |
| D5 | Período padrão ao abrir a tela | 1º de janeiro do ano corrente até hoje | Dá visão anual imediata; reduz chance de relatório vazio no primeiro acesso |
| D6 | PDF | Backend com `reportlab` (A4, cabeçalho institucional, filtros aplicados, tabela, totalizadores, emissão por usuário, paginação) | PDF oficial para prestação de contas; se a dependência travar no ambiente de produção, plano B é impressão via CSS `@media print` |
| D7 | CSV | Separador `;`, UTF-8 com BOM, decimais com vírgula | Abre direto no Excel pt-BR sem assistente de importação |

---

## 4. Requisitos

### Funcionais

- **RF-01** Menu lateral com item "Relatórios" (ícone `BarChartOutlined`/`FileTextOutlined`), rota `/reports`.
- **RF-02** Tela de relatório com filtros globais: Período Inicial, Período Final (date pickers, `DD/MM/AAAA`), Categoria (tipo de ração, com opção "Todas"), botões "Gerar relatório" e "Limpar filtros".
- **RF-03** Validação no cliente e no servidor: período inicial ≤ final; intervalo máximo de 10 anos; datas obrigatórias no MVP (o backend continua aceitando os parâmetros legados `year`/`month`).
- **RF-04** Tabela responsiva: Mês (MM/AAAA) → linhas por tipo de ração (nome, unidade, volume, nº de distribuições) e subtotal do mês; linha final de totalizadores gerais **por unidade**.
- **RF-05** Estado vazio ("Nenhum dado encontrado para o período/filtros") e estado de carregamento.
- **RF-06** Exportação nos três formatos (CSV, XLSX, PDF), refletindo exatamente os filtros aplicados; arquivo nomeado `relatorio_volume_racao_<AAAA-MM-DD>_a_<AAAA-MM-DD>.<ext>`; metadados de emissão no arquivo.
- **RF-07** Exportação disponível apenas autenticada (mesma proteção do endpoint JSON).
- **RF-08** Erros claros: 400 com mensagem para filtros inválidos; 401 para sessão expirada (tratado pelo `apiFetch` atual).

### Não funcionais

- **RNF-01** Agregação feita no banco (`SUM`/`COUNT`/`GROUP BY`); nenhuma entidade ORM carregada para cálculo; se houver linhas de detalhe, usar `joinedload`/`selectinload` (critério do checklist).
- **RNF-02** Sem N+1: o relatório resolve em **1 consulta** (ou 2 com lookup de filtros).
- **RNF-03** Resposta da tela em menos de 1 s com os dados atuais (medir com `EXPLAIN ANALYZE`).
- **RNF-04** Compatibilidade com o padrão do projeto: DTO/tipos TS, testes `unittest` no backend (SQLite), `vitest` no frontend, Playwright em `Antonieta.Tests`.
- **RNF-05** Sem exposição de dados pessoais: o relatório agrega apenas por ração/mês; o filtro por beneficiário (`beneficiary_id`) não aparece na tela do MVP e não exporta dados cadastrais.

---

## 5. Arquitetura da solução

### Backend

```
controllers/report_controller.py   (validação de entrada + endpoints JSON e export)
services/report_service.py         (refatorar filtros comuns; retornar totais por unidade; linhas achatadas para export)
services/report_export_service.py  (novo: CSV, XLSX, PDF a partir do dicionário do ReportService)
dtos/report_dto.py                 (novo, opcional: tipagem de resposta e filtros)
tests/test_reports_and_regressions.py, tests/test_report_exports.py (novos casos)
```

- Refatorar `_apply_period_filters(query, start_date, end_date)` e validar `start_date ≤ end_date` / limite de 10 anos / datas obrigatórias no MVC do controller (`Query` + validação), mantendo `year`/`month` como compatibilidade.
- `summary` ganha `totals_by_unit` (ex.: `{"kg": {"volume": 100.12, "distributions": 10}}`), sem alterar as chaves atuais (`total_volume`, `total_distributions`, `periods_count`) para não quebrar testes/contratos existentes.
- Novo endpoint:
  `GET /reports/distribution-volume-by-month/export?format=csv|xlsx|pdf&start_date=...&end_date=...&ration_id=...`
  `format` validado; retorna `Response`/`StreamingResponse` com `Content-Type` e `Content-Disposition: attachment; filename="..."`. Mesmos filtros do JSON (reutilizar função de query).
- Dependências novas em `requirements.txt`: `openpyxl` (XLSX) e `reportlab` (PDF), com versões fixadas. Risco de build no Python 3.14 do host → validar; plano B para PDF é HTML + impressão no navegador.

### Frontend

```
pages/reports.vue                   (tela: filtros, totalizadores em cards, tabela)
services/reportService.ts           (getDistributionVolumeByMonth, exportReport)
models/reportModel.ts               (tipos TS espelhando a resposta JSON)
components/reports/ReportFilters.vue (filtros reutilizáveis — template para próximos relatórios)
layouts/default.vue                 (+ item "Relatórios" no mainMenuOptions)
tests/service-contracts.test.ts     (+ contrato do reportService)
```

- Tipagem a partir da resposta atual:
  `{ filters_applied, summary: { total_volume, total_distributions, periods_count, totals_by_unit }, data: [{ year, month, month_year, rations: [{ ration_id, ration_name, unit, volume, distribution_count }], total_volume_month, total_distributions_month }] }`.
- Dropdown de categoria carrega `rationTypeService` (já existente, `/ration-stock/`).
- Exportação: botão chama `reportService.exportReport(format, filtros)` → recebe `Blob` via `apiFetch` autenticado → dispara download (`URL.createObjectURL`). Não usar `window.open` sem token.
- Componente de filtros e estrutura da página pensados como **template**: cada novo relatório futuro só troca o corpo da tabela e os parâmetros.

### Formato dos arquivos exportados

- **CSV**: cabeçalho `Mês;Tipo de Ração;Unidade;Volume;Distribuições`, linhas por mês/ração, linha de `TOTAL` por unidade; `;` + BOM UTF-8 + decimal com vírgula.
- **XLSX**: 1 aba "Resumo mensal" (tabela + totalizadores) e 1 aba "Filtros" (período, categoria, data/hora de emissão, usuário); cabeçalhos em negrito, coluna de volume com formato numérico.
- **PDF**: A4 retrato, cabeçalho "Prefeitura Municipal de Pindamonhangaba — Projeto Antonieta", título, período e filtros aplicados, tabela, totalizadores por unidade, rodapé com emissão (data/hora, usuário) e paginação.

---

## 6. Plano de execução (fases, tarefas, esforço)

Esforço em horas de desenvolvimento já incluindo teste da tarefa. Ordem sugerida = ordem da tabela.

### Fase 0 — Alinhamento e preparação (2 h)

| ID | Tarefa | Entregável / Critério de aceite | Est. |
|---|---|---|---|
| T-01 | Validar decisões D1–D7 com os gestores (seção 3) e confirmar o recorte de registros antigos | Decisões registradas neste documento | 1 h |
| T-02 | Criar branch e checklist de acompanhamento vinculado ao card | Branch `feature/relatorios-mvp` a partir de `main` | 1 h |

### Fase 1 — Backend: robustez e exportação (14–18 h)

| ID | Tarefa | Arquivos | Critério de aceite | Est. |
|---|---|---|---|---|
| T-10 | Refatorar filtros de período em helper único; rejeitar `start_date > end_date`, intervalo > 10 anos e datas inválidas com 400; documentar interseção de `year/month` com `start_date/end_date` (ou combinar); corrigir divergência de `month` sem `year` em `summary-by-ration` | `report_service.py`, `report_controller.py` | Testes existentes passam + novos casos (intervalo invertido, mês/ano divergente, limite de período) | 3 h |
| T-11 | Adicionar `totals_by_unit` e subtotais por unidade no `summary` sem quebrar chaves atuais | `report_service.py` | Teste com duas rações de unidades diferentes (`kg` e `un`) confere totalizadores separados; testes atuais continuam verdes | 2 h |
| T-12 | Endpoint de exportação CSV | controller + `report_export_service.py` | `GET .../export?format=csv` retorna 200, `text/csv`, BOM, `;`, mesmos totais do JSON; 400 para formato inválido | 2 h |
| T-13 | Exportação XLSX (`openpyxl`) com abas "Resumo mensal" e "Filtros" | idem | Arquivo abre no Excel/LibreOffice; valores numéricos conferem com o JSON; depender de `openpyxl` fixado | 3 h |
| T-14 | Exportação PDF (`reportlab`) com cabeçalho institucional, filtros, tabela, totalizadores e emissão | idem | PDF legível em 1+ páginas, texto extraível, dados conferem; testar com 0 linhas (mensagem "sem dados") | 4 h |
| T-15 | Testes de exportação no backend (unittest + SQLite), incluindo 401 sem token, formato inválido e fidelidade dos valores | `tests/test_report_exports.py` | `python -m unittest discover -s tests -v` verde, sem falhas esperadas ou testes ignorados | 3 h |

### Fase 2 — Frontend: tela, filtros, tabela e download (14–18 h)

| ID | Tarefa | Arquivos | Critério de aceite | Est. |
|---|---|---|---|---|
| T-20 | Modelos TS do relatório e `reportService` (GET JSON + download autenticado por `apiFetch`) | `models/reportModel.ts`, `services/reportService.ts` | Teste de contrato em `tests/service-contracts.test.ts` cobre URLs, parâmetros e tratamento de erro | 3 h |
| T-21 | Item "Relatórios" no menu lateral + rota `/reports` + título/breadcrumb seguindo o padrão das demais páginas | `layouts/default.vue`, `pages/reports.vue` | Menu aparece para usuário comum e admin; rota protegida pelo middleware de sessão | 2 h |
| T-22 | Componente de filtros globais (período inicial/final, categoria/tipo de ração, Gerar, Limpar) com defaults e validação no cliente | `components/reports/ReportFilters.vue` | Datas inválidas/intervalo invertido bloqueiam envio com mensagem; "Limpar" restaura padrão | 4 h |
| T-23 | Cards de totalizadores (volume e nº de distribuições por unidade, nº de meses) e tabela responsiva mês → ração com subtotais e total geral | `pages/reports.vue` | Tabela legível em desktop e mobile; estado vazio e loading; números formatados pt-BR | 5 h |
| T-24 | Botões de exportação CSV / Excel / PDF ligados ao endpoint, com loading e nome de arquivo correto | `pages/reports.vue`, `reportService.ts` | Download funciona autenticado; arquivo baixado corresponde aos filtros da tela; erro de rede mostra mensagem | 3 h |

### Fase 3 — Validação, testes e documentação (12–14 h)

| ID | Tarefa | Arquivos | Critério de aceite | Est. |
|---|---|---|---|---|
| T-30 | Teste que compara o resultado do `ReportService` com SQL bruta (`text()`/sqlite) no mesmo conjunto de dados (totais, contagem, subtotais, exclusão de `old`) | `tests/test_reports_raw_sql.py` | Totais idênticos em casos com filtro de período, categoria e registros antigos | 3 h |
| T-31 | Roteiro de conferência manual no PostgreSQL local: rodar as queries SQL de referência no banco seedado e anexar evidências (saída comparada) | `docs/validacao_relatorio_sql.md` ou anexo no card | Valores da API = valores da SQL para 3 recortes (ano, mês, categoria) | 2 h |
| T-32 | Teste E2E Playwright: abrir Relatórios, filtrar, conferir totalizadores e baixar CSV/XLSX/PDF | `Antonieta.Tests/tests/reports.spec.ts`, `Antonieta.Tests/pages/ReportsPage.ts` | `npx playwright test` verde com backend/frontend ativos | 4 h |
| T-33 | Rodar suítes completas: backend `unittest`, frontend `npm test` e `npm run build`, Playwright | — | Tudo verde; sem regressões; build de produção OK | 2 h |
| T-34 | Dicionário de dados dos relatórios (seção 9 como base) | `docs/DICIONARIO_RELATORIOS.md` | Documento com tabelas-fonte, campos, fórmulas, filtros, exclusões, unidades e exemplo de retorno; link no README | 3 h |

### Fase 4 — Homologação com gestores (3 h de apoio + agenda)

| ID | Tarefa | Critério de aceite | Est. |
|---|---|---|---|
| T-40 | Preparar roteiro de homologação (casos e números esperados) com dados de homologação | Roteiro aprovado e enviado aos gestores | 1 h |
| T-41 | Sessão de homologação: mostrar relatório, filtros e exportações; coletar ajustes em planilha de feedback | Ata com aprovado/ajustes | 1 h |
| T-42 | Aplicar ajustes aprovados e revalidar; obter aceite formal no card | Card com checklist marcado e aceite registrado | 1 h |

**Esforço total estimado:** 45–55 h (≈ 6 a 7 dias úteis de um desenvolvedor), sem contar espera de agenda dos gestores. Caminho crítico: T-01 → T-10..T-14 → T-20..T-24 → T-30..T-32 → T-40..T-42. Itens T-12..T-14 e T-20..T-24 podem ser paralelizados entre backend e frontend após a definição do contrato de exportação.

---

## 7. Mapa checklist Trello → tarefas e evidências

| # | Critério de aceitação (card) | Tarefas | Evidência de conclusão |
|---|---|---|---|
| 1 | Definir a arquitetura da interface (menu "Relatórios" e telas de filtros) | T-01, T-21, T-22 | Seção 5 deste plano + item de menu e componente de filtros mergeados |
| 2 | Consultas via ORM com Eager Loading, sem N+1 | T-10, RNF-01/02 | Revisão do `ReportService` (apenas agregações, 1 query) + teste de contagem de queries (`before_cursor_execute`) garantindo 1 consulta por chamada |
| 3 | Agregações (`SUM`, `COUNT`) no banco via ORM, sem carregar objetos em memória | T-11, T-30 | `func.sum`/`func.count`/`group_by` no serviço; teste comparativo com SQL bruta |
| 4 | Layout de visualização (tabela responsiva com totalizadores) | T-23 | Tela `/reports` com cards de totalizadores e tabela mês → ração, validada em desktop e mobile |
| 5 | Relatório "Volume de Ração Dispensado por Mês" (MVP) | T-10..T-25 | Tela e endpoint completos, com testes backend/frontend/E2E verdes |
| 6 | Exportação em PDF e CSV/Excel | T-12, T-13, T-14, T-24 | Três arquivos gerados a partir dos mesmos filtros, com testes de fidelidade numérica |
| 7 | Filtros globais (Período Inicial, Período Final, Categoria) | T-10, T-22 | Filtros na tela e na API, com validação cruzada |
| 8 | Validação dos dados contra a base SQL bruta | T-30, T-31 | Testes comparativos + evidência em PostgreSQL com o banco seedado |
| 9 | Homologar com os usuários gestores | T-40..T-42 | Roteiro executado + aceite registrado no card |
| 10 | Documentar dicionário de dados dos relatórios | T-34 | `docs/DICIONARIO_RELATORIOS.md` publicado e linkado no README |

---

## 8. Estratégia de testes

| Camada | Ferramenta | Comando | O que cobre |
|---|---|---|---|
| Backend (regras e API) | `unittest` + `TestClient` + SQLite em memória (`tests/support.py`) | `Antonieta.Backend`: `.venv/Scripts/python.exe -m unittest discover -s tests -v` | Filtros, validações, agregações, exclusão de `old`, contrato JSON, segurança (401), exportação (CSV/XLSX/PDF) e comparação com SQL bruta |
| Concorrência PostgreSQL | `tests/postgres_concurrency.py` | ver `tests/README.md` | Não alterado por este módulo; rodar para confirmar que nada regrediu |
| Frontend | `vitest` | `Antonieta.Frontend`: `npm test` | `reportService` (contrato de URLs/parâmetros/erros), middleware de sessão inalterado |
| Build | Nuxt | `npm run build` | Sem erros de tipo/build |
| E2E | Playwright (`Antonieta.Tests`) | `npx playwright test --config playwright.security.config.ts` e suíte completa | Fluxo de relatório e download; sessão/segurança |
| Conferência manual | PostgreSQL local (cluster do projeto em `127.0.0.1:5433`) | queries SQL de referência em `docs/validacao_relatorio_sql.md` | Totais da API = totais da base bruta |

**Dados de conferência (exemplo, com o seed atual de 14/12/2026):** em 12/2026, o volume total é 100,12 kg em 10 distribuições, sendo 3 de "Ração para Cães Adultos" (33,47 kg), 6 de "Ração para Filhotes" (57,02 kg) e 1 de "Ração para Gatos Adultos" (9,62 kg); registros `old = True` (20 distribuições antigas) não entram.

---

## 9. Dicionário de dados (base para T-34)

### Fontes

| Tabela | Campos usados | Papel |
|---|---|---|
| `distribution` | `id`, `ration_id`, `beneficiary_id`, `amount`, `date`, `old` | Movimento de dispensa (unidade de análise) |
| `ration_stock` | `id`, `name`, `unit` | Tipo de ração ("categoria") e unidade de medida |
| `beneficiary` | `id` | Dimensão opcional para recorte por beneficiário (filtro de API; não exposto na tela do MVP) |

### Definições

- **Volume dispensado no mês (por ração):** `SUM(distribution.amount)` onde `date` cai no mês, agrupado por `ration_id`, `ration_stock.name`, `ration_stock.unit`.
- **Distribuições no mês (por ração):** `COUNT(distribution.id)` no mesmo agrupamento.
- **Volume total do mês:** soma dos volumes das rações do mês, **separada por `ration_stock.unit`** (nunca somar `kg` com `un`).
- **Totalizadores do relatório:** soma ponderada dos meses do período, por unidade; nº de meses com movimento (`periods_count`).
- **Período:** `start_date <= date < end_date + 1 dia` (inclui todo o dia final, como já testado); datas no formato `YYYY-MM-DD` na API e `DD/MM/AAAA` na tela.
- **Registros antigos:** `distribution.old = true` são excluídos de todos os relatórios do MVP.
- **Compatibilidade:** parâmetros `year`/`month` continuam aceitos; `start_date`/`end_date` têm prioridade quando enviados (regra a documentar explicitamente na API).

### Envelope de resposta (contrato atual, preservado)

```json
{
  "filters_applied": { "year": null, "month": null, "ration_id": null, "start_date": "2026-01-01", "end_date": "2026-12-31", "beneficiary_id": null },
  "summary": { "total_volume": 100.12, "total_distributions": 10, "periods_count": 1,
               "totals_by_unit": { "kg": { "volume": 100.12, "distributions": 10 } } },
  "data": [{ "year": 2026, "month": 12, "month_year": "2026-12",
             "rations": [{ "ration_id": 1, "ration_name": "Ração para Cães Adultos", "unit": "kg", "volume": 33.47, "distribution_count": 3 }],
             "total_volume_month": 100.12, "total_distributions_month": 10 }]
}
```

### Extensibilidade (template para novas métricas)

Novo relatório = novo método em `ReportService` (agregação no banco, filtros via helper comum) + endpoint + método no `reportService.ts` + nova aba/seção em `pages/reports.vue` reaproveitando `ReportFilters.vue` e o layout de tabela/totalizadores. Candidatos futuros (fora do MVP): volume por bairro, distribuições por beneficiário, entradas × saídas por mês, estoque por tipo de ração.

---

## 10. Riscos e mitigação

| Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|
| Definição de "Categoria" diferente de tipo de ração (ex.: CadÚnico/renda) | Média | Médio | Validar D1 na T-01 antes de implementar; trocar o filtro é barato se o helper de filtros for isolado |
| Soma de unidades incompatíveis nos totalizadores | Alta (hoje) | Médio | T-11: totalizadores e subtotais por unidade; teste com `kg` e `un` |
| Dependências novas (`openpyxl`, `reportlab`) no ambiente de produção/CI | Média | Médio | Fixar versões, instalar e testar no `venv`; plano B para PDF: HTML + `@media print` |
| Divergência entre números da tela, do JSON e do arquivo exportado | Média | Alto | Exportação gerada pelo mesmo `ReportService`; testes de fidelidade (T-15) e E2E (T-32) |
| Divergência do backend atual (`month` sem `year`) | Certa | Baixo | Corrigida na T-10 com teste de regressão |
| Desktop do gestor sem Excel/leitor de PDF | Baixa | Baixo | Oferecer os 3 formatos e CSV compatível com Excel pt-BR |
| Performance com muitos anos de dados | Baixa | Médio | `EXPLAIN ANALYZE` com volume real de produção; se necessário, índice em `distribution(date)` (migração Alembic dedicada) |
| Homologação atrasar a entrega | Média | Médio | Entregar MVP técnico pronto antes da agenda; homologação como fase separada e rastreável |

---

## 11. Roteiro de homologação (T-40)

1. Acesso com perfil comum e administrador: menu "Relatórios" visível e rota carregando.
2. Período padrão (ano corrente) e totalizadores conferem com os números do relatório de distribuições do sistema.
3. Filtro por período específico (um mês) e por Categoria (uma ração): totais mudam de acordo; estado vazio com período sem movimento.
4. Intervalo invertido / data inválida: mensagem clara, sem erro técnico.
5. Download CSV, XLSX e PDF: abrir cada arquivo e conferir valores, cabeçalho institucional, período e emissão.
6. Registro de feedback (planilha/ata) e aceite formal no card.

---

## 12. Definição de pronto (DoD)

- Todos os itens do checklist do card marcados, com evidência (link de teste, print ou arquivo anexado).
- Testes backend, frontend, E2E e build executados e verdes (`REVISAO_MELHORIAS.md` como referência de validação).
- `requirements.txt` atualizado com versões fixadas das novas dependências.
- `docs/DICIONARIO_RELATORIOS.md` escrito e linkado no `readme.md`.
- Homologação registrada com aceite dos gestores.
- Revisão de código aprovada e merge na `main` conforme fluxo do repositório.

---

## 13. Perguntas abertas (para T-01)

1. **Categoria** no filtro = tipo de ração? Ou deve existir uma classificação nova (ex.: porte do animal, faixa de renda do beneficiário)?
2. O relatório deve ser acessível a **todos os usuários autenticados** ou restrito ao perfil administrador/gestor?
3. O MVP deve considerar somente as distribuições atuais (excluindo `old = True`), ou também é necessário um recorte de histórico/migração?
4. Quem são os gestores homologadores e qual a janela de agenda para a sessão de homologação?
5. Há preferência entre PDF gerado pelo sistema (layout institucional fixo) e PDF pela impressão do navegador?

---

## 14. Status da implementação (14/12/2026)

| # | Critério de aceitação | Status | Evidência |
|---|---|---|---|
| 1 | Arquitetura da interface (menu "Relatórios" e tela de filtros) | Concluído | Item "Relatórios" em `layouts/default.vue`, `pages/reports.vue`, `components/reports/ReportFilters.vue` |
| 2 | ORM com Eager Loading, sem N+1 | Concluído | `ReportService` só faz agregação; teste `test_report_uses_a_single_aggregate_query` garante 1 SELECT |
| 3 | Agregações (SUM/COUNT) no banco via ORM | Concluído | `func.sum`/`func.count`/`group_by` em `report_service.py` |
| 4 | Layout de visualização (tabela responsiva com totalizadores) | Concluído | Tabela mês → ração com subtotais e total por unidade; cards de totalizadores; gráficos Chart.js (barras por mês e rosca por tipo de ração) |
| 5 | Relatório "Volume de Ração Dispensado por Mês" (MVP) | Concluído | Tela `/reports` + endpoint `/reports/distribution-volume-by-month` |
| 6 | Exportação em PDF e CSV/Excel | Concluído | `GET /reports/distribution-volume-by-month/export?format=csv|xlsx|pdf` + botões de download autenticados |
| 7 | Filtros globais (Período Inicial, Período Final, Categoria) | Concluído | Validação no cliente (`utils/reportFilters.ts`) e no servidor (400 com mensagens) |
| 8 | Validação dos dados contra a base SQL bruta | Concluído | `tests/test_reports_raw_sql.py` + `docs/validacao_relatorio_sql.md` (conferência no PostgreSQL local) |
| 9 | Homologar com os usuários gestores | **Pendente** | Depende de agenda e aceite dos gestores (roteiro na seção 11) |
| 10 | Documentar o dicionário de dados | Concluído | `docs/DICIONARIO_RELATORIOS.md` + link no `readme.md` |

**Acréscimo em relação ao plano original:** gráficos com **Chart.js** (voluntário no pedido de implementação): `components/reports/ReportMonthlyChart.vue` (barras, volume por mês e unidade) e `components/reports/ReportRationChart.vue` (rosca, participação por tipo de ração).

**Testes executados:** backend `unittest` 87 testes OK; frontend `vitest` 29 testes OK; `npm run build` OK; E2E Playwright (`reports.spec.ts`) 5 testes OK (execução local com Microsoft Edge via configuração temporária, pois o download do Chromium do Playwright travou neste host).
