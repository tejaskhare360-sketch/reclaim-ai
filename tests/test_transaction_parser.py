from pathlib import Path
from backend.app.services.transaction_parser import parse_transactions


def test_funds_received_date_is_parsed():
    csv_content = """date,description,amount,status,reference,transaction_type,account_debited,beneficiary_credited,merchant_confirmation_received,resolution_status,funds_received_date,domestic_transaction,failure_not_attributable_to_customer
2026-12-01,UPI transfer,500,REVERSED,UPI001,UPI_TRANSFER,true,true,,RESOLVED,2026-12-05,true,true
"""

    test_file = Path("tests/temp_transactions.csv")
    test_file.write_text(csv_content, encoding="utf-8")

    try:
        transactions = parse_transactions(test_file)
        transaction = transactions[0]

        assert transaction["resolution_date"].startswith("2026-12-05")
        assert transaction["resolution_status"] == "RESOLVED"

    finally:
        test_file.unlink(missing_ok=True)