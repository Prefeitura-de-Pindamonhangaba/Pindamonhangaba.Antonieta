from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from database import get_db
from models.ration_stock_model import RationStock
from models.user_model import User
from services.auth_service import get_current_user
from services.report_export_service import ReportExportService
from services.report_service import ReportService

router = APIRouter(prefix="/reports", tags=["reports"])

EXPORT_MEDIA_TYPES = {
    "csv": "text/csv; charset=utf-8",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "pdf": "application/pdf",
}

START_DATE_DESCRIPTION = "Data inicial no formato YYYY-MM-DD (exclusivo com year/month)"
END_DATE_DESCRIPTION = "Data final no formato YYYY-MM-DD, inclusivo (exclusivo com year/month)"


def _month_error(month: Optional[int]) -> None:
    if month is not None and (month < 1 or month > 12):
        raise HTTPException(status_code=400, detail="Mês deve estar entre 1 e 12")


def _build_volume_report(
    db: Session,
    year: Optional[int],
    month: Optional[int],
    ration_id: Optional[int],
    beneficiary_id: Optional[int],
    start_date: Optional[str],
    end_date: Optional[str],
) -> dict:
    _month_error(month)
    try:
        return ReportService(db).get_distribution_volume_by_month(
            year=year,
            month=month,
            ration_id=ration_id,
            start_date=start_date,
            end_date=end_date,
            beneficiary_id=beneficiary_id,
        )
    except HTTPException:
        raise
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception:
        raise HTTPException(status_code=500, detail="Erro interno ao gerar relatório")


@router.get("/distribution-volume-by-month")
async def get_distribution_volume_by_month(
    db: Session = Depends(get_db),
    year: Optional[int] = Query(None, description="Ano para filtrar distribuições"),
    month: Optional[int] = Query(None, description="Mês para filtrar distribuições (1-12)"),
    ration_id: Optional[int] = Query(None, description="ID do tipo de ração (categoria) para filtrar"),
    beneficiary_id: Optional[int] = Query(None, description="ID do beneficiário para filtrar"),
    start_date: Optional[str] = Query(None, description=START_DATE_DESCRIPTION, examples=["2024-01-01"]),
    end_date: Optional[str] = Query(None, description=END_DATE_DESCRIPTION, examples=["2024-12-31"]),
):
    """
    Retorna o volume de ração distribuído consolidado por mês.

    Regras dos filtros:
    - `start_date`/`end_date` e `year`/`month` são mutuamente exclusivos.
    - `end_date` é inclusiva (todo o dia final entra no relatório).
    - `start_date` não pode ser posterior a `end_date`; intervalo máximo de 10 anos.
    - `month` sem `year` assume o ano corrente.
    - Registros com `old = true` são excluídos.

    O resumo traz `totals_by_unit` (volume e distribuições por unidade de medida) para
    nunca somar unidades diferentes (ex.: kg com un).
    """
    return _build_volume_report(db, year, month, ration_id, beneficiary_id, start_date, end_date)


@router.get("/distribution-volume-by-month/export")
async def export_distribution_volume_by_month(
    export_format: str = Query("csv", alias="format", description="Formato: csv, xlsx ou pdf"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    year: Optional[int] = Query(None, description="Ano para filtrar distribuições"),
    month: Optional[int] = Query(None, description="Mês para filtrar distribuições (1-12)"),
    ration_id: Optional[int] = Query(None, description="ID do tipo de ração (categoria) para filtrar"),
    beneficiary_id: Optional[int] = Query(None, description="ID do beneficiário para filtrar"),
    start_date: Optional[str] = Query(None, description=START_DATE_DESCRIPTION, examples=["2024-01-01"]),
    end_date: Optional[str] = Query(None, description=END_DATE_DESCRIPTION, examples=["2024-12-31"]),
):
    """
    Exporta o relatório de volume de ração dispensado por mês em CSV, XLSX ou PDF.

    Usa exatamente os mesmos filtros e o mesmo cálculo do endpoint JSON.
    """
    requested_format = (export_format or "").strip().lower()
    if requested_format not in EXPORT_MEDIA_TYPES:
        raise HTTPException(status_code=400, detail="Formato inválido. Use csv, xlsx ou pdf")

    report = _build_volume_report(db, year, month, ration_id, beneficiary_id, start_date, end_date)

    ration_name = None
    if ration_id is not None:
        ration = db.get(RationStock, ration_id)
        ration_name = ration.name if ration else None

    exporter = ReportExportService()
    generated_at = datetime.now()
    user_name = getattr(current_user, "full_name", None) or getattr(current_user, "email", "usuário")

    if requested_format == "csv":
        content = exporter.to_csv(report, generated_at, user_name)
    elif requested_format == "xlsx":
        content = exporter.to_xlsx(report, generated_at, user_name, ration_name=ration_name)
    else:
        content = exporter.to_pdf(report, generated_at, user_name, ration_name=ration_name)

    filename = exporter.filename(report, requested_format)
    return Response(
        content=content,
        media_type=EXPORT_MEDIA_TYPES[requested_format],
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/distribution-summary-by-ration")
async def get_distribution_summary_by_ration(
    db: Session = Depends(get_db),
    year: Optional[int] = Query(None, description="Ano para filtrar distribuições"),
    month: Optional[int] = Query(None, description="Mês para filtrar distribuições (1-12)"),
    start_date: Optional[str] = Query(None, description=START_DATE_DESCRIPTION, examples=["2024-01-01"]),
    end_date: Optional[str] = Query(None, description=END_DATE_DESCRIPTION, examples=["2024-12-31"]),
):
    """
    Retorna um resumo de distribuição agrupado por tipo de ração.

    Mesmas regras de filtro do relatório por mês; registros antigos são excluídos.
    """
    _month_error(month)
    try:
        result = ReportService(db).get_distribution_summary_by_ration(
            year=year,
            month=month,
            start_date=start_date,
            end_date=end_date,
        )
        return result
    except HTTPException:
        raise
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception:
        raise HTTPException(status_code=500, detail="Erro interno ao gerar relatório")
