"""Geração dos arquivos exportados (CSV, XLSX e PDF) do relatório de volume por mês.

Os três formatos partem do mesmo dicionário produzido pelo ReportService, garantindo
que tela, API e arquivo exportado apresentem exatamente os mesmos números.
"""
import csv
import io
from datetime import datetime
from typing import Dict, Optional

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

CSV_HEADER = ["Mês", "Tipo de Ração", "Unidade", "Volume", "Distribuições"]

INSTITUTION = "Prefeitura Municipal de Pindamonhangaba — Secretaria de Tecnologia, Inovação e Projetos"
REPORT_TITLE = "Projeto Antonieta — Relatório de Volume de Ração Dispensado por Mês"


def format_datetime(value: datetime) -> str:
    return value.strftime("%d/%m/%Y %H:%M")


def format_date_iso(value: Optional[str]) -> str:
    """Converte YYYY-MM-DD para DD/MM/AAAA; mantém o valor original se inválido."""
    if not value:
        return "—"
    try:
        return datetime.strptime(value, "%Y-%m-%d").strftime("%d/%m/%Y")
    except ValueError:
        return value


def format_volume(value: float) -> str:
    return f"{value:.2f}".replace(".", ",")


def month_label(month_data: Dict) -> str:
    return f"{int(month_data['month']):02d}/{int(month_data['year'])}"


class ReportExportService:
    """Converte o relatório JSON em CSV, XLSX ou PDF."""

    def period_label(self, report: Dict) -> str:
        filters = report.get("filters_applied") or {}
        start = format_date_iso(filters.get("start_date")) if filters.get("start_date") else None
        end = format_date_iso(filters.get("end_date")) if filters.get("end_date") else None
        if start or end:
            return f"{start or 'início'} a {end or 'hoje'}"
        if filters.get("year") and filters.get("month"):
            return f"{int(filters['month']):02d}/{int(filters['year'])}"
        if filters.get("year"):
            return str(filters["year"])
        if filters.get("month"):
            return f"{int(filters['month']):02d}/{datetime.now().year}"
        return "Período completo"

    def filename(self, report: Dict, extension: str) -> str:
        filters = report.get("filters_applied") or {}
        if filters.get("start_date") or filters.get("end_date"):
            start = filters.get("start_date") or "inicio"
            end = filters.get("end_date") or "hoje"
            suffix = f"{start}_a_{end}"
        elif filters.get("year") and filters.get("month"):
            suffix = f"{int(filters['year'])}-{int(filters['month']):02d}"
        elif filters.get("year"):
            suffix = str(filters["year"])
        elif filters.get("month"):
            suffix = f"{datetime.now().year}-{int(filters['month']):02d}"
        else:
            suffix = "completo"
        return f"relatorio_volume_racao_{suffix}.{extension}"

    def _filter_summary(self, report: Dict, ration_name: Optional[str]) -> Dict:
        filters = report.get("filters_applied") or {}
        if filters.get("start_date") or filters.get("end_date"):
            period = self.period_label(report)
        elif filters.get("year") or filters.get("month"):
            period = self.period_label(report)
        else:
            period = "Período completo"
        return {
            "period": period,
            "category": ration_name or (
                f"ID {filters['ration_id']}" if filters.get("ration_id") is not None else "Todas"
            ),
            "beneficiary": (
                f"ID {filters['beneficiary_id']}"
                if filters.get("beneficiary_id") is not None
                else "Todos"
            ),
        }

    # ------------------------------------------------------------------ CSV
    def to_csv(self, report: Dict, generated_at: datetime, user_name: str) -> bytes:
        buffer = io.StringIO()
        writer = csv.writer(buffer, delimiter=";", lineterminator="\r\n")
        writer.writerow(CSV_HEADER)

        for month in report.get("data", []):
            label = month_label(month)
            for ration in month.get("rations", []):
                writer.writerow([
                    label,
                    ration["ration_name"],
                    ration["unit"],
                    format_volume(ration["volume"]),
                    ration["distribution_count"],
                ])
            for unit, totals in (month.get("totals_by_unit_month") or {}).items():
                writer.writerow([
                    label,
                    "Subtotal do mês",
                    unit,
                    format_volume(totals["volume"]),
                    totals["distributions"],
                ])

        summary = report.get("summary") or {}
        totals_by_unit = summary.get("totals_by_unit") or {}
        if totals_by_unit:
            writer.writerow([])
            for unit, totals in totals_by_unit.items():
                writer.writerow([
                    "",
                    "TOTAL",
                    unit,
                    format_volume(totals["volume"]),
                    totals["distributions"],
                ])

        writer.writerow([])
        writer.writerow(["Emitido em", format_datetime(generated_at)])
        writer.writerow(["Usuário", user_name])
        writer.writerow(["Registros antigos", "Excluídos do relatório"])

        return b"\xef\xbb\xbf" + buffer.getvalue().encode("utf-8")

    # ------------------------------------------------------------------ XLSX
    def to_xlsx(
        self,
        report: Dict,
        generated_at: datetime,
        user_name: str,
        ration_name: Optional[str] = None,
    ) -> bytes:
        workbook = Workbook()
        sheet = workbook.active or workbook.create_sheet("Resumo mensal")
        sheet.title = "Resumo mensal"

        title_font = Font(bold=True, size=14)
        header_font = Font(bold=True, color="FFFFFF")
        header_fill = PatternFill("solid", fgColor="F77800")
        bold = Font(bold=True)
        thin = Side(style="thin", color="D9D9D9")
        border = Border(left=thin, right=thin, top=thin, bottom=thin)

        sheet.merge_cells("A1:E1")
        sheet["A1"] = "Relatório de Volume de Ração Dispensado por Mês"
        sheet["A1"].font = title_font

        filters_info = self._filter_summary(report, ration_name)
        sheet.merge_cells("A2:E2")
        sheet["A2"] = f"Período: {filters_info['period']}  |  Categoria: {filters_info['category']}"

        header_row = 4
        for index, title in enumerate(CSV_HEADER, start=1):
            cell = sheet.cell(row=header_row, column=index, value=title)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = Alignment(horizontal="center", vertical="center")
            cell.border = border

        row_index = header_row + 1
        data = report.get("data", [])
        if not data:
            sheet.merge_cells(start_row=row_index, start_column=1, end_row=row_index, end_column=5)
            sheet.cell(row=row_index, column=1, value="Nenhum dado encontrado para os filtros informados.")
            row_index += 1
        else:
            for month in data:
                label = month_label(month)
                month_number_format_applied = False
                for ration in month.get("rations", []):
                    sheet.cell(row=row_index, column=1, value=label)
                    sheet.cell(row=row_index, column=2, value=ration["ration_name"])
                    sheet.cell(row=row_index, column=3, value=ration["unit"])
                    volume_cell = sheet.cell(row=row_index, column=4, value=ration["volume"])
                    volume_cell.number_format = "#,##0.00"
                    sheet.cell(row=row_index, column=5, value=ration["distribution_count"])
                    for column in range(1, 6):
                        sheet.cell(row=row_index, column=column).border = border
                    month_number_format_applied = True
                    row_index += 1
                for unit, totals in (month.get("totals_by_unit_month") or {}).items():
                    sheet.cell(row=row_index, column=1, value=label if not month_number_format_applied else "")
                    sheet.cell(row=row_index, column=2, value="Subtotal do mês")
                    sheet.cell(row=row_index, column=3, value=unit)
                    volume_cell = sheet.cell(row=row_index, column=4, value=totals["volume"])
                    volume_cell.number_format = "#,##0.00"
                    sheet.cell(row=row_index, column=5, value=totals["distributions"])
                    for column in range(1, 6):
                        cell = sheet.cell(row=row_index, column=column)
                        cell.font = bold
                        cell.border = border
                    month_number_format_applied = True
                    row_index += 1

            row_index += 1
            for unit, totals in (report.get("summary", {}).get("totals_by_unit") or {}).items():
                sheet.cell(row=row_index, column=2, value=f"TOTAL ({unit})")
                sheet.cell(row=row_index, column=3, value=unit)
                volume_cell = sheet.cell(row=row_index, column=4, value=totals["volume"])
                volume_cell.number_format = "#,##0.00"
                sheet.cell(row=row_index, column=5, value=totals["distributions"])
                for column in range(1, 6):
                    cell = sheet.cell(row=row_index, column=column)
                    cell.font = bold
                    cell.border = border
                row_index += 1

        widths = [14, 38, 10, 14, 16]
        for index, width in enumerate(widths, start=1):
            sheet.column_dimensions[get_column_letter(index)].width = width
        sheet.freeze_panes = "A5"

        filters_sheet = workbook.create_sheet("Filtros")
        filters_sheet.append(["Filtro", "Valor"])
        for cell in filters_sheet[1]:
            cell.font = header_font
            cell.fill = header_fill
        summary = report.get("summary") or {}
        filter_rows = [
            ("Período", filters_info["period"]),
            ("Categoria", filters_info["category"]),
            ("Beneficiário", filters_info["beneficiary"]),
            ("Registros antigos", "Excluídos do relatório"),
            ("Meses no período", summary.get("periods_count", 0)),
            ("Total de distribuições", summary.get("total_distributions", 0)),
        ]
        for unit, totals in (summary.get("totals_by_unit") or {}).items():
            filter_rows.append((f"Volume total ({unit})", totals["volume"]))
        filter_rows.extend([
            ("Emitido em", format_datetime(generated_at)),
            ("Emitido por", user_name),
        ])
        for row in filter_rows:
            filters_sheet.append(list(row))
        filters_sheet.column_dimensions["A"].width = 24
        filters_sheet.column_dimensions["B"].width = 44
        for row_cells in filters_sheet.iter_rows(min_row=2, max_row=filters_sheet.max_row):
            if isinstance(row_cells[1].value, float):
                row_cells[1].number_format = "#,##0.00"

        output = io.BytesIO()
        workbook.save(output)
        return output.getvalue()

    # ------------------------------------------------------------------ PDF
    def to_pdf(
        self,
        report: Dict,
        generated_at: datetime,
        user_name: str,
        ration_name: Optional[str] = None,
    ) -> bytes:
        output = io.BytesIO()
        document = SimpleDocTemplate(
            output,
            pagesize=A4,
            leftMargin=15 * mm,
            rightMargin=15 * mm,
            topMargin=15 * mm,
            bottomMargin=20 * mm,
            title="Relatório de Volume de Ração Dispensado por Mês",
            author="Projeto Antonieta",
        )

        styles = getSampleStyleSheet()
        institution_style = ParagraphStyle(
            "Institution", parent=styles["Normal"], fontName="Helvetica", fontSize=8,
            textColor=colors.HexColor("#555555"), spaceAfter=2,
        )
        title_style = ParagraphStyle(
            "ReportTitle", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=14,
            leading=18, alignment=0, textColor=colors.HexColor("#263238"), spaceBefore=4, spaceAfter=6,
        )
        meta_style = ParagraphStyle(
            "Meta", parent=styles["Normal"], fontName="Helvetica", fontSize=9,
            textColor=colors.HexColor("#333333"), spaceAfter=2,
        )
        small_style = ParagraphStyle(
            "Small", parent=styles["Normal"], fontName="Helvetica", fontSize=7.5,
            textColor=colors.HexColor("#666666"),
        )
        cell_style = ParagraphStyle(
            "Cell", parent=styles["Normal"], fontName="Helvetica", fontSize=8.5, leading=10.5,
        )

        filters_info = self._filter_summary(report, ration_name)
        summary = report.get("summary") or {}
        data = report.get("data", [])

        story = [
            Paragraph(INSTITUTION, institution_style),
            Paragraph(REPORT_TITLE, title_style),
            Paragraph(f"<b>Período:</b> {filters_info['period']} &nbsp;&nbsp; "
                      f"<b>Categoria:</b> {filters_info['category']} &nbsp;&nbsp; "
                      f"<b>Beneficiário:</b> {filters_info['beneficiary']}", meta_style),
            Paragraph("Registros antigos (migrados) não são considerados neste relatório.", meta_style),
            Spacer(1, 8),
        ]

        if not data:
            story.append(Paragraph("Nenhum dado encontrado para os filtros informados.", cell_style))
        else:
            table_rows = [["Mês", "Tipo de Ração", "Unidade", "Volume", "Distribuições"]]
            style_commands = [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F77800")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 8.5),
                ("ALIGN", (3, 0), (-1, -1), "RIGHT"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#D9D9D9")),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ]

            for month in data:
                label = month_label(month)
                for ration in month.get("rations", []):
                    table_rows.append([
                        label,
                        Paragraph(ration["ration_name"], cell_style),
                        ration["unit"],
                        format_volume(ration["volume"]),
                        str(ration["distribution_count"]),
                    ])
                for unit, totals in (month.get("totals_by_unit_month") or {}).items():
                    table_rows.append(["", "Subtotal do mês", unit, format_volume(totals["volume"]),
                                       str(totals["distributions"])])
                    row_position = len(table_rows) - 1
                    style_commands.extend([
                        ("BACKGROUND", (0, row_position), (-1, row_position), colors.HexColor("#F5F5F5")),
                        ("FONTNAME", (0, row_position), (-1, row_position), "Helvetica-Bold"),
                    ])

            for unit, totals in (summary.get("totals_by_unit") or {}).items():
                table_rows.append(["", f"TOTAL ({unit})", unit, format_volume(totals["volume"]),
                                   str(totals["distributions"])])
                row_position = len(table_rows) - 1
                style_commands.extend([
                    ("BACKGROUND", (0, row_position), (-1, row_position), colors.HexColor("#FFF1DC")),
                    ("FONTNAME", (0, row_position), (-1, row_position), "Helvetica-Bold"),
                    ("LINEABOVE", (0, row_position), (-1, row_position), 0.8, colors.HexColor("#F77800")),
                ])

            table = Table(table_rows, colWidths=[22 * mm, 78 * mm, 18 * mm, 26 * mm, 36 * mm], repeatRows=1)
            table.setStyle(TableStyle(style_commands))
            story.append(table)
            story.append(Spacer(1, 8))
            story.append(Paragraph(
                f"Resumo: {summary.get('periods_count', 0)} mês(es) com movimento, "
                f"{summary.get('total_distributions', 0)} distribuição(ões) no período.",
                meta_style,
            ))

        story.append(Spacer(1, 10))
        story.append(Paragraph(
            f"Emitido em {format_datetime(generated_at)} por {user_name}. "
            "Fonte: sistema Antonieta — módulo de relatórios.", small_style,
        ))

        def draw_footer(canvas, doc):
            canvas.saveState()
            canvas.setFont("Helvetica", 7.5)
            canvas.setFillColor(colors.HexColor("#666666"))
            canvas.drawString(15 * mm, 10 * mm, "Projeto Antonieta — Relatório de Volume de Ração Dispensado por Mês")
            canvas.drawRightString(A4[0] - 15 * mm, 10 * mm, f"Página {doc.page}")
            canvas.restoreState()

        document.build(story, onFirstPage=draw_footer, onLaterPages=draw_footer)
        return output.getvalue()
