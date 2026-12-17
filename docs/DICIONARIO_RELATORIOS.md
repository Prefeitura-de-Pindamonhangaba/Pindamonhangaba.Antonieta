# Dicionário de dados — Módulo de Relatórios (Projeto Antonieta)

Documento de referência do relatório **Volume de Ração Dispensado por Mês** (MVP) e
base para as próximas métricas do módulo de relatórios.

## 1. Fontes de dados

| Tabela | Colunas usadas | Papel no relatório |
|---|---|---|
| `distribution` | `id`, `ration_id`, `beneficiary_id`, `amount`, `date`, `old` | Movimento de dispensa de ração (unidade de análise) |
| `ration_stock` | `id`, `name`, `unit` | Tipo de ração (categoria do filtro) e unidade de medida |
| `beneficiary` | `id` | Dimensão opcional para recorte por beneficiário (filtro de API `beneficiary_id`; não exposto na tela do MVP) |

Observações:

- `distribution.old = true` indica registros anteriores à data de corte/migração e é
  **sempre excluído** dos relatórios.
- `ration_stock.unit` é texto livre (ex.: `kg`, `un`). O relatório nunca soma unidades
  diferentes: todo totalizador é separado por unidade.
- `distribution.amount` é `double precision`; os arquivos exportados exibem 2 casas
  decimais em formato pt-BR.

## 2. Métricas

| Métrica | Definição | Cálculo |
|---|---|---|
| Volume dispensado no mês (por ração) | Quantidade total de ração entregue no mês | `SUM(distribution.amount)` agrupado por mês, `ration_id`, `ration_stock.name`, `ration_stock.unit` |
| Distribuições no mês (por ração) | Quantidade de atendimentos/entregas no mês | `COUNT(distribution.id)` no mesmo agrupamento |
| Subtotal do mês | Volume e nº de distribuições do mês por unidade | `SUM`/`COUNT` agrupado por mês e unidade |
| Volume total do período (por unidade) | Volume do período inteiro por unidade | Soma dos meses do período, separada por `unit` |
| Nº de meses com movimento | Meses distintos com pelo menos uma distribuição no período | `COUNT(DISTINCT mês)` |
| Total de distribuições do período | Nº de distribuições no período | `COUNT(distribution.id)` |

Chaves de resposta:

- `summary.total_volume` e `summary.total_distributions`: totais gerais (mantidos por
  compatibilidade; em bases com unidades mistas, prefira `summary.totals_by_unit`).
- `summary.totals_by_unit`: `{ "<unidade>": { "volume": float, "distributions": int } }`.
- `data[].totals_by_unit_month`: mesmo formato, restrito ao mês.
- `data[].month_year`: `"AAAA-MM"`.

## 3. Filtros

| Parâmetro (API) | Tela | Regra |
|---|---|---|
| `start_date` | Período inicial | `YYYY-MM-DD`; registros com `date >= start_date` |
| `end_date` | Período final | `YYYY-MM-DD`; registros com `date < end_date + 1 dia` (inclui todo o dia final) |
| `ration_id` | Categoria (tipo de ração) | Igualdade em `distribution.ration_id`; ausente = todas as categorias |
| `beneficiary_id` | — (API) | Igualdade em `distribution.beneficiary_id` |
| `year` / `month` | — (compatibilidade API) | `EXTRACT`, usados quando não há `start_date`/`end_date`; `month` sem `year` assume o ano corrente |

Regras de validação (retornam HTTP 400 com `detail`):

- `start_date`/`end_date` não podem ser combinados com `year`/`month`.
- Datas fora do formato `YYYY-MM-DD` ou inexistentes (ex.: `2026-02-30`).
- `start_date` posterior a `end_date`.
- Intervalo superior a 10 anos (3.650 dias).
- `month` fora de 1–12.
- `format` de exportação fora de `csv`, `xlsx`, `pdf`.

Exemplo:

```sql
-- Volume por mês e tipo de ração (mesma consulta do relatório)
SELECT to_char(date_trunc('month', d.date), 'YYYY-MM') AS month_key,
       r.name AS ration_name,
       r.unit AS unit,
       SUM(d.amount) AS volume,
       COUNT(d.id) AS distribution_count
FROM distribution d
JOIN ration_stock r ON r.id = d.ration_id
WHERE d.old = false
  AND d.date >= :start_date
  AND d.date < :end_date + interval '1 day'
  AND (:ration_id IS NULL OR d.ration_id = :ration_id)
GROUP BY 1, r.name, r.unit
ORDER BY 1, r.name;
```

## 4. Envelope de resposta (contrato da API)

```json
{
  "filters_applied": {
    "year": null, "month": null, "ration_id": null,
    "start_date": "2026-01-01", "end_date": "2026-12-31", "beneficiary_id": null
  },
  "summary": {
    "total_volume": 100.12020319284207,
    "total_distributions": 10,
    "periods_count": 1,
    "totals_by_unit": { "kg": { "volume": 100.12020319284207, "distributions": 10 } }
  },
  "data": [
    {
      "year": 2026, "month": 12, "month_year": "2026-12",
      "rations": [
        { "ration_id": 1, "ration_name": "Ração para Cães Adultos", "unit": "kg",
          "volume": 33.474901118142235, "distribution_count": 3 }
      ],
      "total_volume_month": 100.12020319284207,
      "total_distributions_month": 10,
      "totals_by_unit_month": { "kg": { "volume": 100.12020319284207, "distributions": 10 } }
    }
  ]
}
```

Endpoints:

- `GET /reports/distribution-volume-by-month` — JSON (relatório da tela).
- `GET /reports/distribution-volume-by-month/export?format=csv|xlsx|pdf` — arquivo.
- `GET /reports/distribution-summary-by-ration` — resumo por ração (mesmas regras de filtro).

## 5. Arquivos exportados

| Formato | Conteúdo | Observações |
|---|---|---|
| CSV | Cabeçalho `Mês;Tipo de Ração;Unidade;Volume;Distribuições`, linhas por mês/ração, `Subtotal do mês`, `TOTAL` por unidade, emissão e usuário | Separador `;`, UTF-8 com BOM, decimais com vírgula |
| XLSX | Aba `Resumo mensal` (tabela + subtotais + totais) e aba `Filtros` (período, categoria, beneficiário, emissão, totais) | Coluna de volume com formato numérico `#,##0.00` |
| PDF | Cabeçalho institucional, período/filtros, tabela, subtotais, totalizadores, emissão e paginação | A4 retrato; período sem movimento gera documento com a mensagem "Nenhum dado encontrado" |

Os três formatos são gerados pelo mesmo `ReportService`, portanto os números do
arquivo, da tela e do JSON são idênticos.

## 6. Regras de segurança

- Todos os endpoints de relatório exigem JWT (`Authorization: Bearer <token>`).
- A exportação lê o nome do arquivo do cabeçalho `Content-Disposition`, exposto ao
  frontend via CORS (`expose_headers`).
- Nenhum dado pessoal de beneficiário é devolvido pelo relatório do MVP.

## 7. Extensibilidade (template para novas métricas)

Para um novo relatório:

1. Novo método em `services/report_service.py` usando `_apply_filters` (filtros comuns) e
   agregação no banco (`func.sum`/`func.count`), sem carregar entidades.
2. Endpoint em `controllers/report_controller.py` (reaproveitando `_build_volume_report`
   ou criando um builder equivalente).
3. Se houver exportação, novo método em `services/report_export_service.py` reaproveitando
   o dicionário do serviço.
4. No frontend: método em `services/reportService.ts`, tipos em `models/reportModel.ts`,
   uso de `components/reports/ReportFilters.vue` e um gráfico Chart.js próprio (padrão de
   `ReportMonthlyChart.vue` / `ReportRationChart.vue`).

Candidatos futuros: volume por bairro, distribuições por beneficiário, entradas × saídas
por mês, estoque por tipo de ração.

## 8. Testes que protegem este contrato

- `tests/test_reports_and_regressions.py` — filtros, validações, totais por unidade,
  consulta única de agregação e regressões de estoque.
- `tests/test_report_exports.py` — conteúdo e cabeçalhos de CSV/XLSX/PDF, fidelidade dos
  números, formato inválido (400) e autenticação (401).
- `tests/test_reports_raw_sql.py` — comparação do relatório com SQL bruta.
- `Antonieta.Frontend/tests/reportService.test.ts` e `reportFilters.test.ts` — contrato
  HTTP, montagem de filtros e validação de datas.
- `Antonieta.Tests/tests/reports.spec.ts` — fluxo E2E (menu, gráficos, filtros, vazio e
  downloads).
