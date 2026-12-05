from backend.app.services.rules_engine import analyze_transaction
from backend.app.services.compensation_calculator import calculate_compensation


def review_transaction(transaction, analysis, as_of_date=None):

    # 1. Reject incomplete analysis
    if not isinstance(analysis, dict):
        return {
            "guardian_status": "REJECTED",
            "reason": "Invalid analysis format."
        }

    # 2. Recheck Rules Engine consistency
    expected_analysis = analyze_transaction(transaction)

    if analysis.get("eligible_for_review") != expected_analysis.get(
        "eligible_for_review"
    ):
        return {
            "guardian_status": "REJECTED",
            "reason": "Eligibility result does not match consistency checks."
        }

    if not expected_analysis.get("eligible_for_review"):
        return {
            "guardian_status": "REJECTED",
            "reason": "Transaction does not satisfy the supported evidence checks."
        }

    # 3. Verify the matched RBI rule
    if analysis.get("rule_type") != expected_analysis.get("rule_type"):
        return {
            "guardian_status": "REJECTED",
            "reason": "RBI rule category mismatch."
        }

    if analysis.get("rule") != expected_analysis.get("rule"):
        return {
            "guardian_status": "REJECTED",
            "reason": "RBI rule details do not match approved rule data."
        }

    # 4. Recalculate compensation for consistency
    resolution_status = expected_analysis.get("resolution_status")

    if resolution_status == "UNRESOLVED":

        if not as_of_date:
            return {
                "guardian_status": "REVIEW_REQUIRED",
                "reason": "Current date is required for compensation checks."
            }

        expected_compensation = calculate_compensation(
            transaction.get("date"),
            expected_analysis["rule"],
            as_of_date=as_of_date
        )

    elif resolution_status == "RESOLVED":

        expected_compensation = calculate_compensation(
            transaction.get("date"),
            expected_analysis["rule"],
            resolution_date=expected_analysis.get("resolution_date")
        )

    else:
        return {
            "guardian_status": "REJECTED",
            "reason": "Resolution status could not be verified."
        }

    # 5. Compare compensation calculations
    supplied_compensation = analysis.get("compensation")

    if not isinstance(supplied_compensation, dict):
        return {
            "guardian_status": "REJECTED",
            "reason": "Compensation calculation is missing."
        }

    if supplied_compensation != expected_compensation:
        return {
            "guardian_status": "REJECTED",
            "reason": "Compensation calculation failed consistency checks.",
            "expected_compensation": expected_compensation
        }

    # 6. Final review result
    return {
        "guardian_status": "PASSED",
        "reason": (
            "Evidence, RBI rule match, and compensation calculation "
            "passed internal consistency checks."
        ),
        "verified": False,
        "human_review_required": True
    }