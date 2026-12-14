from sqlalchemy.orm import Session
from sqlalchemy import func, extract
from datetime import datetime, timedelta
from typing import Dict, Optional

from models.distribution_model import Distribution
from models.ration_stock_model import RationStock

# Limite de período aceito pelos relatórios (10 anos).
MAX_REPORT_RANGE_DAYS = 3650


def _parse_date(value: str, field: str) -> datetime:
    try:
        return datetime.strptime(value, '%Y-%m-%d')
    except (ValueError, TypeError):
        raise ValueError(f"Formato de data inválido para {field}: {value}. Use 'YYYY-MM-DD'")


def _add_unit_total(bucket: Dict, unit: str, volume: float, distributions: int) -> None:
    entry = bucket.setdefault(unit, {"volume": 0.0, "distributions": 0})
    entry["volume"] += volume
    entry["distributions"] += distributions


class ReportService:
    def __init__(self, db: Session):
        self.db = db

    def _apply_filters(
        self,
        query,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        year: Optional[int] = None,
        month: Optional[int] = None,
        ration_id: Optional[int] = None,
        beneficiary_id: Optional[int] = None,
    ):
        """
        Aplica os filtros comuns dos relatórios. Regras:

        - start_date/end_date e year/month são mutuamente exclusivos (400 se misturados).
        - Datas no formato YYYY-MM-DD; end_date inclui todo o dia final.
        - start_date não pode ser posterior a end_date; intervalo máximo de 10 anos.
        - month sem year assume o ano corrente (mesma regra para todos os relatórios).
        """
        if (start_date is not None or end_date is not None) and (year is not None or month is not None):
            raise ValueError("Informe start_date/end_date ou year/month, não ambos")

        if start_date is not None or end_date is not None:
            start = _parse_date(start_date, 'start_date') if start_date is not None else None
            end = _parse_date(end_date, 'end_date') if end_date is not None else None
            if start is not None and end is not None:
                if start > end:
                    raise ValueError("A data inicial não pode ser posterior à data final")
                if (end - start).days > MAX_REPORT_RANGE_DAYS:
                    raise ValueError("O intervalo máximo do relatório é de 10 anos")
            if start is not None:
                query = query.filter(Distribution.date >= start)
            if end is not None:
                # Inclui todo o dia final
                query = query.filter(Distribution.date < end + timedelta(days=1))
        else:
            if month is not None and (month < 1 or month > 12):
                raise ValueError("Mês deve estar entre 1 e 12")
            if month is not None and year is None:
                year = datetime.now().year
            if year is not None:
                query = query.filter(extract('year', Distribution.date) == year)
            if month is not None:
                query = query.filter(extract('month', Distribution.date) == month)

        if ration_id is not None:
            query = query.filter(Distribution.ration_id == ration_id)
        if beneficiary_id is not None:
            query = query.filter(Distribution.beneficiary_id == beneficiary_id)

        return query, year

    def get_distribution_volume_by_month(
        self,
        year: Optional[int] = None,
        month: Optional[int] = None,
        ration_id: Optional[int] = None,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        beneficiary_id: Optional[int] = None
    ) -> Dict:
        """
        Retorna o volume de ração distribuído consolidado por mês.

        A agregação (SUM/COUNT/GROUP BY) é executada no banco; nenhuma entidade é
        carregada em memória. Registros com old=True são excluídos.
        """
        query = self.db.query(
            extract('year', Distribution.date).label('year'),
            extract('month', Distribution.date).label('month'),
            Distribution.ration_id,
            RationStock.name.label('ration_name'),
            RationStock.unit,
            func.sum(Distribution.amount).label('total_volume'),
            func.count(Distribution.id).label('distribution_count')
        ).join(
            RationStock, Distribution.ration_id == RationStock.id
        ).filter(
            Distribution.old == False
        )

        query, year = self._apply_filters(
            query,
            start_date=start_date,
            end_date=end_date,
            year=year,
            month=month,
            ration_id=ration_id,
            beneficiary_id=beneficiary_id,
        )

        query = query.group_by(
            extract('year', Distribution.date),
            extract('month', Distribution.date),
            Distribution.ration_id,
            RationStock.name,
            RationStock.unit
        ).order_by(
            extract('year', Distribution.date).desc(),
            extract('month', Distribution.date).desc(),
            RationStock.name
        )

        results = query.all()

        # Consolidar dados
        data_by_month = {}
        total_volume = 0
        total_distributions = 0
        totals_by_unit = {}

        for row in results:
            month_key = f"{int(row.year):04d}-{int(row.month):02d}"

            if month_key not in data_by_month:
                data_by_month[month_key] = {
                    "year": int(row.year),
                    "month": int(row.month),
                    "month_year": month_key,
                    "rations": [],
                    "total_volume_month": 0,
                    "total_distributions_month": 0,
                    "totals_by_unit_month": {}
                }

            volume = float(row.total_volume) if row.total_volume else 0
            ration_info = {
                "ration_id": row.ration_id,
                "ration_name": row.ration_name,
                "unit": row.unit,
                "volume": volume,
                "distribution_count": row.distribution_count
            }

            data_by_month[month_key]["rations"].append(ration_info)
            data_by_month[month_key]["total_volume_month"] += volume
            data_by_month[month_key]["total_distributions_month"] += row.distribution_count
            _add_unit_total(data_by_month[month_key]["totals_by_unit_month"], row.unit, volume, row.distribution_count)

            total_volume += volume
            total_distributions += row.distribution_count
            _add_unit_total(totals_by_unit, row.unit, volume, row.distribution_count)

        return {
            "filters_applied": {
                "year": year,
                "month": month,
                "ration_id": ration_id,
                "start_date": start_date,
                "end_date": end_date,
                "beneficiary_id": beneficiary_id
            },
            "summary": {
                "total_volume": total_volume,
                "total_distributions": total_distributions,
                "periods_count": len(data_by_month),
                "totals_by_unit": totals_by_unit
            },
            "data": list(data_by_month.values())
        }

    def get_distribution_summary_by_ration(
        self,
        year: Optional[int] = None,
        month: Optional[int] = None,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None
    ) -> Dict:
        """Retorna um resumo de distribuição agrupado por tipo de ração."""
        query = self.db.query(
            Distribution.ration_id,
            RationStock.name.label('ration_name'),
            RationStock.unit,
            func.sum(Distribution.amount).label('total_volume'),
            func.count(Distribution.id).label('distribution_count'),
            func.count(func.distinct(Distribution.beneficiary_id)).label('unique_beneficiaries')
        ).join(
            RationStock, Distribution.ration_id == RationStock.id
        ).filter(
            Distribution.old == False
        )

        query, year = self._apply_filters(
            query,
            start_date=start_date,
            end_date=end_date,
            year=year,
            month=month,
        )

        query = query.group_by(
            Distribution.ration_id,
            RationStock.name,
            RationStock.unit
        ).order_by(
            func.sum(Distribution.amount).desc()
        )

        results = query.all()

        rations = []
        total_volume = 0
        total_distributions = 0
        totals_by_unit = {}

        for row in results:
            volume = float(row.total_volume) if row.total_volume else 0
            ration_info = {
                "ration_id": row.ration_id,
                "ration_name": row.ration_name,
                "unit": row.unit,
                "total_volume": volume,
                "distribution_count": row.distribution_count,
                "unique_beneficiaries": row.unique_beneficiaries
            }
            rations.append(ration_info)
            total_volume += volume
            total_distributions += row.distribution_count
            _add_unit_total(totals_by_unit, row.unit, volume, row.distribution_count)

        return {
            "filters_applied": {
                "year": year,
                "month": month,
                "start_date": start_date,
                "end_date": end_date
            },
            "summary": {
                "total_volume": total_volume,
                "total_distributions": total_distributions,
                "unique_rations": len(rations),
                "totals_by_unit": totals_by_unit
            },
            "data": rations
        }
