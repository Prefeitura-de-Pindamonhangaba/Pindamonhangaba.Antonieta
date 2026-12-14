"""Cross-check the ORM report against raw SQL on the same data set.

This is the automated half of acceptance criterion 8 ("validar os dados gerados no
relatório comparando com a base SQL bruta"): every total, subtotal and count produced
by the API must equal the result of an independent raw SQL query.
"""
from datetime import datetime

from sqlalchemy import text

from support import DatabaseTestCase
from models.beneficiary_model import Beneficiary
from models.distribution_model import Distribution
from models.ration_stock_model import RationStock

REPORT_ROWS_SQL = text("""
    SELECT strftime('%Y-%m', d.date) AS month_key,
           r.name AS ration_name,
           r.unit AS unit,
           SUM(d.amount) AS volume,
           COUNT(d.id) AS distributions
    FROM distribution d
    JOIN ration_stock r ON r.id = d.ration_id
    WHERE d.old = 0
      AND d.date >= :start_date
      AND d.date < :end_date
      AND (:ration_id IS NULL OR d.ration_id = :ration_id)
    GROUP BY month_key, r.name, r.unit
    ORDER BY month_key, r.name
""")

REPORT_TOTALS_SQL = text("""
    SELECT r.unit AS unit,
           SUM(d.amount) AS volume,
           COUNT(d.id) AS distributions
    FROM distribution d
    JOIN ration_stock r ON r.id = d.ration_id
    WHERE d.old = 0
      AND d.date >= :start_date
      AND d.date < :end_date
      AND (:ration_id IS NULL OR d.ration_id = :ration_id)
    GROUP BY r.unit
""")


class ReportRawSqlTests(DatabaseTestCase):
    def setUp(self):
        super().setUp()
        with self.sessions() as db:
            kg = RationStock(name="Ração Cães", description="Test", unit="kg", stock=0)
            unit_item = RationStock(name="Coleira", description="Test", unit="un", stock=0)
            person = Beneficiary(name="Pessoa", document="1", contact="1",
                                 street="Rua", neighborhood="Centro")
            db.add_all([kg, unit_item, person])
            db.flush()
            db.add_all([
                Distribution(ration_id=kg.id, beneficiary_id=person.id, amount=2.5,
                             date=datetime(2026, 1, 15, 10), old=False),
                Distribution(ration_id=kg.id, beneficiary_id=person.id, amount=4,
                             date=datetime(2026, 2, 28, 23, 59), old=False),
                Distribution(ration_id=unit_item.id, beneficiary_id=person.id, amount=3,
                             date=datetime(2026, 1, 20), old=False),
                Distribution(ration_id=kg.id, beneficiary_id=person.id, amount=100,
                             date=datetime(2026, 1, 15), old=True),
            ])
            db.commit()
            self.kg_id = kg.id
            self.kg_name = kg.name

    def report(self, query):
        response = self.request("GET", "/reports/distribution-volume-by-month?" + query)
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def assert_matches_raw_sql(self, query, start, end, ration_id=None):
        report = self.report(query)
        params = {"start_date": start, "end_date": end, "ration_id": ration_id}

        with self.engine.connect() as connection:
            raw_rows = connection.execute(REPORT_ROWS_SQL, params).mappings().all()
            raw_totals = connection.execute(REPORT_TOTALS_SQL, params).mappings().all()

        api_rows = []
        for month in report["data"]:
            for ration in month["rations"]:
                api_rows.append({
                    "month_key": month["month_year"],
                    "ration_name": ration["ration_name"],
                    "unit": ration["unit"],
                    "volume": ration["volume"],
                    "distributions": ration["distribution_count"],
                })

        expected_rows = [dict(row) for row in raw_rows]
        self.assertEqual(len(api_rows), len(expected_rows))
        key = lambda row: (row["month_key"], row["ration_name"], row["unit"])
        for api_row, raw_row in zip(sorted(api_rows, key=key), sorted(expected_rows, key=key)):
            self.assertEqual(key(api_row), key(raw_row))
            self.assertAlmostEqual(api_row["volume"], float(raw_row["volume"]), places=6)
            self.assertEqual(api_row["distributions"], raw_row["distributions"])

        # Totais por unidade
        self.assertEqual(set(report["summary"]["totals_by_unit"]), {row["unit"] for row in raw_totals})
        for raw_total in raw_totals:
            api_total = report["summary"]["totals_by_unit"][raw_total["unit"]]
            self.assertAlmostEqual(api_total["volume"], float(raw_total["volume"]), places=6)
            self.assertEqual(api_total["distributions"], raw_total["distributions"])

        # Total geral da API = soma dos totais brutos
        self.assertAlmostEqual(
            report["summary"]["total_volume"],
            sum(float(row["volume"]) for row in raw_totals),
            places=6,
        )
        self.assertEqual(
            report["summary"]["total_distributions"],
            sum(row["distributions"] for row in raw_totals),
        )

    def test_full_year_matches_raw_sql(self):
        self.assert_matches_raw_sql(
            "start_date=2026-01-01&end_date=2026-12-31",
            "2026-01-01", "2026-12-31",
        )

    def test_filtered_period_matches_raw_sql(self):
        self.assert_matches_raw_sql(
            "start_date=2026-01-01&end_date=2026-01-31",
            "2026-01-01", "2026-02-01",
        )
        self.assert_matches_raw_sql(
            "start_date=2026-02-01&end_date=2026-02-28",
            "2026-02-01", "2026-03-01",
        )

    def test_category_filter_matches_raw_sql(self):
        self.assert_matches_raw_sql(
            f"start_date=2026-01-01&end_date=2026-12-31&ration_id={self.kg_id}",
            "2026-01-01", "2026-12-31", ration_id=self.kg_id,
        )

    def test_old_records_are_excluded_from_both_sides(self):
        report = self.report("start_date=2026-01-01&end_date=2026-12-31")
        self.assertAlmostEqual(report["summary"]["total_volume"], 9.5, places=6)
        self.assertEqual(report["summary"]["total_distributions"], 3)
        reported_names = {ration["ration_name"] for month in report["data"] for ration in month["rations"]}
        self.assertNotIn("old-100", reported_names)
        self.assertNotIn(100.0, [ration["volume"] for month in report["data"] for ration in month["rations"]])
