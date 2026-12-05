from datetime import date

from backend.app.rules.rbi_rules import RBI_RULES


def reject(reason):
    return {
        "eligible_for_review": False,
        "reason": reason,
        "rule": None,
    }


def analyze_transaction(transaction):

    status = transaction.get("status")
    transaction_type = transaction.get("transaction_type")
    account_debited = transaction.get("account_debited")
    domestic = transaction.get("domestic_transaction")
    resolution_status = transaction.get("resolution_status")
    resolution_date = transaction.get("resolution_date")
    failure_not_attributable = transaction.get(
        "failure_not_attributable_to_customer"
    )

    # 1. Check transaction status
    if status not in {"FAILED", "REVERSED"}:
        return reject("Transaction is not marked as failed or reversed.")

    # 2. Confirm account debit
    if account_debited is not True:
        return reject("Evidence of account debit is missing or unconfirmed.")

    # 3. Confirm domestic transaction
    if domestic is not True:
        return reject("Domestic transaction status is missing or unconfirmed.")

    # 4. Check failure attribution evidence
    if failure_not_attributable is not True:
        return reject(
            "Evidence that the failure was not attributable to the customer is missing or unconfirmed."
        )

    # 5. Validate transaction date
    try:
        transaction_date = date.fromisoformat(
            transaction.get("date", "")[:10]
        )
    except (ValueError, TypeError):
        return reject("Transaction date is missing or invalid.")

    # 6. Validate resolution status
    if resolution_status not in {"UNRESOLVED", "RESOLVED"}:
        return reject("Resolution status is unknown.")

    # 7. Validate resolution date
    if resolution_status == "RESOLVED":
        if not resolution_date:
            return reject(
                "Transaction is marked resolved, but resolution date is missing."
            )

        try:
            resolved_date = date.fromisoformat(resolution_date[:10])
        except (ValueError, TypeError):
            return reject("Resolution date is invalid.")

        if resolved_date < transaction_date:
            return reject(
                "Resolution date cannot be earlier than transaction date."
            )

    elif resolution_status == "UNRESOLVED":
        if resolution_date:
            return reject(
                "Transaction is marked unresolved but has a resolution date."
            )

    # 8. Match supported RBI transaction categories
    if transaction_type == "UPI_TRANSFER":

        if transaction.get("beneficiary_credited") is not False:
            return reject(
                "Beneficiary credit status is not confirmed as failed."
            )

        rule_type = "UPI_TRANSFER"

    elif transaction_type == "UPI_MERCHANT":

        if transaction.get("merchant_confirmation_received") is not False:
            return reject(
                "Merchant confirmation status is not confirmed as missing."
            )

        rule_type = "UPI_MERCHANT"

    else:
        return reject(
            "Transaction type does not match a supported RBI category."
        )

    # 9. Return potential rule match
    rule = RBI_RULES[rule_type]

    return {
        "eligible_for_review": True,
        "reason": (
            "Potential RBI rule match. Further verification is required."
        ),
        "rule_type": rule_type,
        "rule": rule,
        "resolution_status": resolution_status,
        "resolution_date": resolution_date,
        "verified": False,
    }