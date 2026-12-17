# Validação do relatório contra a base SQL bruta

Conferência manual (critério de aceitação 8 do card) executada em 14/12/2026 no
PostgreSQL local do projeto (cluster em `.local/pgdata`, porta 5433, base `antonieta_db`)
com os dados do `seed_database.py` (2 usuários, 3 tipos de ração, 25 beneficiários, 30
distribuições, entradas de estoque e 10 distribuições ativas em 12/2026).

Além desta conferência manual, a comparação é automatizada em
`Antonieta.Backend/tests/test_reports_raw_sql.py`.

## Recorte 1 — Ano de 2026, todas as categorias

### SQL de referência

```sql
SELECT to_char(date_trunc('month', d.date), 'YYYY-MM') AS month_key,
       r.id, r.name, r.unit,
       ROUND(SUM(d.amount)::numeric, 2) AS volume,
       COUNT(d.id) AS distributions
FROM distribution d
JOIN ration_stock r ON r.id = d.ration_id
WHERE d.old = false
  AND d.date >= '2026-01-01'
  AND d.date < '2027-01-01'
GROUP BY 1, r.id, r.name, r.unit
ORDER BY 1, r.name;
```

### Saída do `psql`

```
2026-12 | 1 | Ração para Cães Adultos  | kg | 33.47 | 3
2026-12 | 3 | Ração para Filhotes      | kg | 57.02 | 6
2026-12 | 2 | Ração para Gatos Adultos | kg |  9.62 | 1
```

### Resposta da API

`GET /reports/distribution-volume-by-month?start_date=2026-01-01&end_date=2026-12-31`

```
summary: {'total_volume': 100.12020319284207, 'total_distributions': 10,
          'periods_count': 1,
          'totals_by_unit': {'kg': {'volume': 100.12020319284207, 'distributions': 10}}}
2026-12 | 1 | Ração para Cães Adultos  | kg | 33.47 | 3
2026-12 | 3 | Ração para Filhotes      | kg | 57.02 | 6
2026-12 | 2 | Ração para Gatos Adultos | kg |  9.62 | 1
subtotais mês: [('2026-12', {'kg': {'volume': 100.12020319284207, 'distributions': 10}})]
```

**Resultado: idêntico** (a API devolve o float completo; arredondado a 2 casas = 33,47 /
57,02 / 9,62 e total 100,12 kg em 10 distribuições).

## Recorte 2 — Totais por unidade

### SQL de referência

```sql
SELECT r.unit, ROUND(SUM(d.amount)::numeric, 2) AS volume, COUNT(d.id) AS distributions
FROM distribution d
JOIN ration_stock r ON r.id = d.ration_id
WHERE d.old = false
  AND d.date >= '2026-01-01'
  AND d.date < '2027-01-01'
GROUP BY r.unit;
```

### Saída do `psql`

```
kg | 100.12 | 10
```

**API:** `summary.totals_by_unit = {'kg': {'volume': 100.12020319284207, 'distributions': 10}}`
— **idêntico**.

## Recorte 3 — Filtro por categoria (Ração para Filhotes, id 3)

### SQL de referência

```sql
SELECT r.id, r.name, r.unit, ROUND(SUM(d.amount)::numeric, 2) AS volume, COUNT(d.id) AS distributions
FROM distribution d
JOIN ration_stock r ON r.id = d.ration_id
WHERE d.old = false
  AND d.date >= '2026-01-01'
  AND d.date < '2027-01-01'
  AND r.id = 3
GROUP BY r.id, r.name, r.unit;
```

### Saída do `psql`

```
3 | Ração para Filhotes | kg | 57.02 | 6
```

### Resposta da API

`GET /reports/distribution-volume-by-month?start_date=2026-01-01&end_date=2026-12-31&ration_id=3`

```
summary: {'total_volume': 57.02130332106913, 'total_distributions': 6,
          'periods_count': 1,
          'totals_by_unit': {'kg': {'volume': 57.02130332106913, 'distributions': 6}}}
rows: [('2026-12', 'Ração para Filhotes', 57.02, 6)]
```

**Resultado: idêntico.**

## Recorte 4 — Exclusão de registros antigos (`old = true`)

### SQL de referência

```sql
SELECT old, COUNT(*), ROUND(SUM(amount)::numeric, 2) FROM distribution GROUP BY old ORDER BY old;
```

### Saída do `psql`

```
f | 10 | 100.12
t | 20 | 230.06
```

**API (recorte 1):** total 100,12 kg / 10 distribuições — as 20 distribuições antigas
(230,06 kg) **não** entram no relatório, conforme regra documentada no dicionário de dados.

## Exportações conferidas no mesmo recorte

`GET /reports/distribution-volume-by-month/export?format=...&start_date=2026-01-01&end_date=2026-12-31`

| Formato | Tamanho | Cabeçalho | Conteúdo conferido |
|---|---|---|---|
| CSV | 360 bytes | `text/csv; charset=utf-8`, `attachment; filename="relatorio_volume_racao_2026-01-01_a_2026-12-31.csv"` | `12/2026;Ração para Cães Adultos;kg;33,47;3`, `...;Subtotal do mês;kg;100,12;10`, `;TOTAL;kg;100,12;10` |
| XLSX | 6.406 bytes | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` | Abas `Resumo mensal` e `Filtros`; valores 33,47 / 57,02 / 9,62 / total 100,12 |
| PDF | 2.852 bytes | `application/pdf` (arquivo inicia com `%PDF-1.4`) | Documento válido com cabeçalho institucional, tabela e totalizadores |

Erros esperados verificados: `format=docx` → HTTP 400; sem token → HTTP 401; período
invertido → HTTP 400 com `"A data inicial não pode ser posterior à data final"`.

## Conclusão

Os valores do relatório (JSON, tela e arquivos exportados) coincidem com a base SQL
bruta nos três recortes testados e respeitam a exclusão de registros antigos.
