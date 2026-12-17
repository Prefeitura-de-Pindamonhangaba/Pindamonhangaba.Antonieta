"""Report export coverage: CSV, XLSX and PDF fidelity and security."""
import csv
import io
from datetime import datetime

from openpyxl import load_workbook

from support import DatabaseTestCase
from models.distribution_model import Distribution

EXPORT_PATH = "/reports/distribution-volume-by-month/export"


class ReportExportTests(DatabaseTestCase):
    def setUp(self):
        super().setUp()
        self.stock_id = self.stock()
        self.person_id = self.beneficiary()
        with self.sessions() as db:
            db.add_all([
                Distribution(ration_id=self.stock_id, beneficiary_id=self.person_id,
                             amount=2.5, date=datetime(2026, 1, 15), old=False),
                Distribution(ration_id=self.stock_id, beneficiary_id=self.person_id,
                             amount=4, date=datetime(2026, 2, 28, 23, 59), old=False),
                Distribution(ration_id=self.stock_id, beneficiary_id=self.person_id,
                             amount=100, date=datetime(2026, 1, 15), old=True),
            ])
            db.commit()

    def export(self, query, expect_status=200):
        response = self.client.get(f"{EXPORT_PATH}?{query}", headers=self.user)
        self.assertEqual(response.status_code, expect_status, response.text)
        return response

    # ------------------------------------------------------------------ CSV
    def test_csv_export_matches_json_report(self):
        response = self.export("format=csv&year=2026")
        self.assertTrue(response.headers["content-type"].startswith("text/csv"))
        self.assertEqual(
            response.headers["content-disposition"],
            'attachment; filename="relatorio_volume_racao_2026.csv"',
        )
        self.assertTrue(response.content.startswith(b"\xef\xbb\xbf"))

        rows = list(csv.reader(io.StringIO(response.content.decode("utf-8-sig")), delimiter=";"))
        self.assertEqual(rows[0], ["Mês", "Tipo de Ração", "Unidade", "Volume", "Distribuições"])
        body = [";".join(row) for row in rows]
        self.assertIn("01/2026;Test ration;kg;2,50;1", body)
        self.assertIn("02/2026;Test ration;kg;4,00;1", body)
        self.assertIn(";TOTAL;kg;6,50;2", body)
        self.assertNotIn("102,50", response.content.decode("utf-8-sig"))

        report = self.request("GET", "/reports/distribution-volume-by-month?year=2026").json()
        total_line = next(row for row in rows if len(row) > 1 and row[1] == "TOTAL")
        self.assertEqual(total_line[3], f"{report['summary']['total_volume']:.2f}".replace(".", ","))
        self.assertEqual(int(total_line[4]), report["summary"]["total_distributions"])

    def test_csv_export_keeps_filters_and_metadata(self):
        response = self.export("format=csv&start_date=2026-01-01&end_date=2026-01-31")
        self.assertEqual(
            response.headers["content-disposition"],
            'attachment; filename="relatorio_volume_racao_2026-01-01_a_2026-01-31.csv"',
        )
        text = response.content.decode("utf-8-sig")
        self.assertIn("01/2026;Test ration;kg;2,50;1", text)
        self.assertNotIn("02/2026", text)
        self.assertIn("Emitido em;", text)
        self.assertIn("Usuário;User", text)

    def test_csv_export_with_unknown_ration_is_valid_and_empty(self):
        response = self.export("format=csv&year=2026&ration_id=999")
        rows = list(csv.reader(io.StringIO(response.content.decode("utf-8-sig")), delimiter=";"))
        self.assertEqual(rows[0], ["Mês", "Tipo de Ração", "Unidade", "Volume", "Distribuições"])
        self.assertFalse(any(row and row[1] == "Test ration" for row in rows))

    # ------------------------------------------------------------------ XLSX
    def test_xlsx_export_has_summary_and_filters_sheets(self):
        response = self.export("format=xlsx&year=2026&ration_id=%d" % self.stock_id)
        self.assertEqual(
            response.headers["content-type"],
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        self.assertEqual(
            response.headers["content-disposition"],
            'attachment; filename="relatorio_volume_racao_2026.xlsx"',
        )
        workbook = load_workbook(io.BytesIO(response.content))
        self.assertEqual(workbook.sheetnames, ["Resumo mensal", "Filtros"])

        sheet = workbook["Resumo mensal"]
        values = [cell.value for row in sheet.iter_rows() for cell in row if cell.value is not None]
        self.assertIn(2.5, values)
        self.assertIn(4, values)
        self.assertIn("Test ration", values)
        self.assertIn(6.5, values)

        filters = {row[0]: row[1] for row in workbook["Filtros"].iter_rows(min_row=2, values_only=True) if row[0]}
        self.assertEqual(filters["Categoria"], "Test ration")
        self.assertEqual(filters["Registros antigos"], "Excluídos do relatório")
        self.assertEqual(filters["Emitido por"], "User")
        self.assertEqual(filters["Total de distribuições"], 2)
        self.assertEqual(filters["Volume total (kg)"], 6.5)

    # ------------------------------------------------------------------- PDF
    def test_pdf_export_returns_a_valid_document(self):
        response = self.export("format=pdf&year=2026")
        self.assertEqual(response.headers["content-type"], "application/pdf")
        self.assertEqual(
            response.headers["content-disposition"],
            'attachment; filename="relatorio_volume_racao_2026.pdf"',
        )
        self.assertTrue(response.content.startswith(b"%PDF"))
        self.assertGreater(len(response.content), 1500)

    def test_pdf_export_with_empty_period_is_valid(self):
        response = self.export("format=pdf&year=2026&ration_id=999")
        self.assertTrue(response.content.startswith(b"%PDF"))
        self.assertGreater(len(response.content), 800)

    # -------------------------------------------------------- errors/security
    def test_invalid_format_returns_400(self):
        response = self.export("format=docx&year=2026", expect_status=400)
        self.assertIn("Formato inválido", response.json()["detail"])

    def test_export_requires_authentication(self):
        response = self.client.get(f"{EXPORT_PATH}?format=csv&year=2026")
        self.assertEqual(response.status_code, 401, response.text)

    def test_export_rejects_invalid_filter_range(self):
        response = self.export("format=csv&start_date=2026-02-01&end_date=2026-01-01", expect_status=400)
        self.assertIn("posterior", response.json()["detail"])
