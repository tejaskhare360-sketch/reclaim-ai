from datetime import datetime


def draft_complaint(transaction, analysis):

    # 1. Validate the analysis
    if not isinstance(analysis, dict):
        return {
            "draft_status": "REJECTED",
            "reason": "Invalid transaction analysis."
        }

    if not analysis.get("eligible_for_review"):
        return {
            "draft_status": "REJECTED",
            "reason": "No supported RBI rule match found."
        }

    # 2. Require Guardian approval
    guardian = analysis.get("guardian_review", {})

    if guardian.get("guardian_status") != "PASSED":
        return {
            "draft_status": "REVIEW_REQUIRED",
            "reason": "Guardian review has not passed."
        }

    # 3. Extract transaction information
    reference = transaction.get("reference") or "Not provided"
    amount = transaction.get("amount") or "Not provided"
    transaction_date = transaction.get("date", "")[:10]
    transaction_type = analysis.get("rule_type")

    # 4. Identify the transaction issue
    if transaction_type == "UPI_TRANSFER":
        issue = (
            "My account was debited, but the beneficiary "
            "did not receive the funds."
        )

    elif transaction_type == "UPI_MERCHANT":
        issue = (
            "My account was debited, but confirmation of the "
            "merchant payment was not received."
        )

    else:
        return {
            "draft_status": "REJECTED",
            "reason": "Unsupported transaction category."
        }

    # 5. Prepare compensation information
    compensation = analysis.get("compensation", {})

    compensation_note = ""

    if compensation.get("calculation_status") == "ESTIMATE_ONLY":
        estimated_amount = compensation.get("estimated_compensation")

        if estimated_amount is not None and estimated_amount > 0:
            compensation_note = (
                f"\n\nThe preliminary software estimate indicates "
                f"potential compensation of ₹{estimated_amount}. "
                "Please verify the applicable RBI rules and "
                "compensation before determining eligibility."
            )

    # 6. Generate complaint
    complaint = f"""
Subject: Complaint Regarding Failed UPI Transaction

Dear Sir/Madam,

I am writing to request an investigation into a UPI transaction
that appears to have encountered a failure.

Transaction Details:
- Transaction Reference: {reference}
- Transaction Date: {transaction_date}
- Transaction Amount: ₹{amount}
- Transaction Category: {transaction_type}

Issue:
{issue}

I request you to:

1. Investigate the transaction and trace its current status.
2. Confirm whether the transaction was successfully settled.
3. If the transaction remains unresolved, take appropriate
   corrective action under the applicable RBI guidelines.
4. Confirm whether any applicable compensation is payable.
5. Provide a written response and complaint reference number.

{compensation_note}

I have attached the relevant transaction information for
your examination.

Please acknowledge this complaint and provide an update
on its resolution.

Regards,
[Your Name]
[Registered Mobile Number]
[Bank Account - Last Four Digits Only]
"""

    return {
        "draft_status": "GENERATED",
        "complaint": complaint.strip(),
        "requires_human_approval": True,
        "auto_submission": False,
        "verified": False
    }