from backend.app.services.transaction_parser import parse_transactions
from backend.app.services.rules_engine import analyze_transaction
from backend.app.services.compensation_calculator import calculate_compensation
from backend.app.agents.guardian import review_transaction


AS_OF_DATE = "2026-12-05"


def prepare_transaction():
    transactions = parse_transactions(
        "backend/data/sample_transactions.csv"
    )

    transaction = next(
        t for t in transactions
        if t.get("reference") == "UPI001"
    )

    analysis = analyze_transaction(transaction)

    analysis["compensation"] = calculate_compensation(
        transaction["date"],
        analysis["rule"],
        as_of_date=AS_OF_DATE
    )

    return transaction, analysis


def test_guardian_accepts_consistent_result():
    transaction, analysis = prepare_transaction()

    result = review_transaction(
        transaction,
        analysis,
        as_of_date=AS_OF_DATE
    )

    assert result["guardian_status"] == "PASSED"


def test_guardian_rejects_tampered_compensation():
    transaction, analysis = prepare_transaction()

    analysis["compensation"]["estimated_compensation"] = 9999

    result = review_transaction(
        transaction,
        analysis,
        as_of_date=AS_OF_DATE
    )

    assert result["guardian_status"] == "REJECTED"


def test_guardian_rejects_missing_compensation():
    transaction, analysis = prepare_transaction()

    analysis.pop("compensation")

    result = review_transaction(
        transaction,
        analysis,
        as_of_date=AS_OF_DATE
    )

    assert result["guardian_status"] == "REJECTED"