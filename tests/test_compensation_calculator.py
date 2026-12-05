from backend.app.services.compensation_calculator import (
    calculate_compensation
)


TRANSFER_RULE = {
    "resolution_deadline_days": 1,
    "compensation_per_day": 100
}

MERCHANT_RULE = {
    "resolution_deadline_days": 5,
    "compensation_per_day": 100
}


def test_transfer_on_deadline():
    result = calculate_compensation(
        "2026-12-01",
        TRANSFER_RULE,
        as_of_date="2026-12-02"
    )

    assert result["delay_days"] == 0
    assert result["estimated_compensation"] == 0


def test_transfer_one_day_late():
    result = calculate_compensation(
        "2026-12-01",
        TRANSFER_RULE,
        as_of_date="2026-12-03"
    )

    assert result["delay_days"] == 1
    assert result["estimated_compensation"] == 100


def test_transfer_three_days_late():
    result = calculate_compensation(
        "2026-12-01",
        TRANSFER_RULE,
        as_of_date="2026-12-05"
    )

    assert result["delay_days"] == 3
    assert result["estimated_compensation"] == 300


def test_merchant_before_deadline():
    result = calculate_compensation(
        "2026-12-02",
        MERCHANT_RULE,
        as_of_date="2026-12-05"
    )

    assert result["delay_days"] == 0
    assert result["estimated_compensation"] == 0


def test_merchant_one_day_late():
    result = calculate_compensation(
        "2026-12-02",
        MERCHANT_RULE,
        as_of_date="2026-12-08"
    )

    assert result["delay_days"] == 1
    assert result["estimated_compensation"] == 100


def test_resolved_transaction():
    result = calculate_compensation(
        "2026-12-01",
        TRANSFER_RULE,
        resolution_date="2026-12-05"
    )

    assert result["estimated_compensation"] == 300
    assert result["calculation_basis"] == "FUNDS_RECEIVED_DATE"


def test_missing_reference_date():
    result = calculate_compensation(
        "2026-12-01",
        TRANSFER_RULE
    )

    assert result["calculation_status"] == "INSUFFICIENT_EVIDENCE"