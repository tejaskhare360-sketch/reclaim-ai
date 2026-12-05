from datetime import date


def calculate_compensation(
    transaction_date,
    rule,
    resolution_date=None,
    as_of_date=None
):
    """
    Preliminary RBI compensation estimate.

    resolution_date must represent the date funds were
    received by the issuer/originator after reversal.

    If unresolved, as_of_date provides an accrued estimate
    up to that date, not a final compensation amount.
    """

    if not transaction_date or not isinstance(rule, dict):
        return {
            "calculation_status": "INSUFFICIENT_EVIDENCE",
            "estimated_compensation": None
        }

    if resolution_date and as_of_date:
        return {
            "calculation_status": "INSUFFICIENT_EVIDENCE",
            "estimated_compensation": None
        }

    try:
        transaction_day = date.fromisoformat(
            str(transaction_date)[:10]
        )

        deadline_days = int(rule["resolution_deadline_days"])
        daily_rate = int(rule["compensation_per_day"])

        if deadline_days < 0 or daily_rate < 0:
            raise ValueError("Invalid rule parameters.")

        deadline = date.fromordinal(
            transaction_day.toordinal() + deadline_days
        )

        if resolution_date:
            end_date = date.fromisoformat(
                str(resolution_date)[:10]
            )
            basis = "FUNDS_RECEIVED_DATE"

        elif as_of_date:
            end_date = date.fromisoformat(
                str(as_of_date)[:10]
            )
            basis = "AS_OF_DATE_SNAPSHOT"

        else:
            return {
                "calculation_status": "INSUFFICIENT_EVIDENCE",
                "estimated_compensation": None
            }

        if end_date < transaction_day:
            raise ValueError("End date precedes transaction date.")

        delay_days = max(
            0,
            (end_date - deadline).days
        )

        return {
            "calculation_status": "ESTIMATE_ONLY",
            "transaction_date": transaction_day.isoformat(),
            "resolution_deadline": deadline.isoformat(),
            "reference_date": end_date.isoformat(),
            "calculation_basis": basis,
            "delay_days": delay_days,
            "daily_rate": daily_rate,
            "estimated_compensation": delay_days * daily_rate,
            "currency": "INR",
            "verified": False
        }

    except (ValueError, KeyError, TypeError, OverflowError):
        return {
            "calculation_status": "INSUFFICIENT_EVIDENCE",
            "estimated_compensation": None
        }