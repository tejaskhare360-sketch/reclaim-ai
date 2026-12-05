import csv
from decimal import Decimal, InvalidOperation
from datetime import datetime


STATUS_ALIASES = {
    "failed": "FAILED",
    "failure": "FAILED",
    "declined": "FAILED",
    "reversed": "REVERSED",
    "refunded": "REVERSED",
    "successful": "SUCCESS",
    "success": "SUCCESS",
    "completed": "SUCCESS",
    "pending": "PENDING",
}


def parse_date(value):
    formats = [
        "%Y-%m-%d",
        "%d-%m-%Y",
        "%d/%m/%Y",
        "%d-%m-%Y %H:%M:%S",
        "%Y-%m-%d %H:%M:%S",
    ]

    for fmt in formats:
        try:
            return datetime.strptime(value.strip(), fmt).isoformat()
        except ValueError:
            continue

    return None


def parse_bool(value):
    value = (value or "").strip().lower()

    if value == "true":
        return True
    if value == "false":
        return False

    return None


def parse_transactions(file_path):
    transactions = []

    with open(file_path, "r", encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)

        required_columns = {"date", "amount", "status"}

        if not reader.fieldnames:
            raise ValueError("CSV file is empty or has no headers.")

        headers = {
            header.strip().lower()
            for header in reader.fieldnames
            if header
        }

        missing = required_columns - headers

        if missing:
            raise ValueError(
                f"Missing required columns: {', '.join(sorted(missing))}"
            )

        for row_number, row in enumerate(reader, start=2):
            normalized = {
                (key or "").strip().lower(): (value or "").strip()
                for key, value in row.items()
            }

            try:
                amount = Decimal(normalized["amount"].replace(",", ""))

                if not amount.is_finite() or amount <= 0:
                    raise ValueError("Invalid transaction amount.")

                transaction_date = parse_date(normalized["date"])

                if not transaction_date:
                    raise ValueError("Unsupported date format.")

                status = STATUS_ALIASES.get(
                    normalized["status"].lower(), "UNKNOWN"
                )

                funds_received_date = normalized.get(
                    "funds_received_date", ""
                )

                resolution_date = None

                if funds_received_date:
                    resolution_date = parse_date(funds_received_date)

                    if not resolution_date:
                        raise ValueError("Invalid funds received date.")

                resolution_status = (
                    normalized.get("resolution_status", "").upper()
                    or "UNKNOWN"
                )

                transactions.append({
                    "date": transaction_date,
                    "description": normalized.get("description", ""),
                    "amount": str(amount),
                    "status": status,
                    "reference": normalized.get("reference", ""),
                    "potential_issue": status in {"FAILED", "REVERSED"},
                    "source": "user_uploaded_csv",
                    "verified": False,

                    "transaction_type": (
                        normalized.get("transaction_type", "").upper()
                        or "UNKNOWN"
                    ),

                    "account_debited": parse_bool(
                        normalized.get("account_debited")
                    ),

                    "beneficiary_credited": parse_bool(
                        normalized.get("beneficiary_credited")
                    ),

                    "merchant_confirmation_received": parse_bool(
                        normalized.get("merchant_confirmation_received")
                    ),

                    "resolution_status": resolution_status,
                    "resolution_date": resolution_date,

                    "domestic_transaction": parse_bool(
                        normalized.get("domestic_transaction")
                    ),

                    "failure_not_attributable_to_customer": parse_bool(
                        normalized.get(
                            "failure_not_attributable_to_customer"
                        )
                    ),
                })

            except (ValueError, InvalidOperation) as error:
                transactions.append({
                    "row": row_number,
                    "error": str(error),
                    "status": "INVALID",
                })

    return transactions