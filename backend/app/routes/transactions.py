from datetime import datetime
from zoneinfo import ZoneInfo
from pathlib import Path
import tempfile

from fastapi import APIRouter, UploadFile, File, HTTPException

from backend.app.services.transaction_parser import parse_transactions
from backend.app.services.rules_engine import analyze_transaction
from backend.app.services.compensation_calculator import calculate_compensation

from backend.app.agents.guardian import review_transaction
from backend.app.agents.advocate import draft_complaint

router = APIRouter(prefix="/api/transactions", tags=["Transactions"])


@router.post("/upload")
async def upload_transactions(file: UploadFile = File(...)):

    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a CSV file."
        )

    content = await file.read()

    if not content:
        raise HTTPException(status_code=400, detail="File is empty.")

    if len(content) > 2 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File exceeds 2 MB.")

    temp_path = None

    try:
        with tempfile.NamedTemporaryFile(
            mode="wb",
            suffix=".csv",
            delete=False
        ) as temp_file:
            temp_file.write(content)
            temp_path = Path(temp_file.name)

        transactions = parse_transactions(temp_path)

        eligible_count = 0
        flagged_count = 0

        for transaction in transactions:

            if transaction.get("status") == "INVALID":
                continue

            if transaction.get("potential_issue"):
                flagged_count += 1

            analysis = analyze_transaction(transaction)

            if analysis.get("eligible_for_review"):

                eligible_count += 1

                resolution_status = analysis.get("resolution_status")
                as_of_date = None

                if resolution_status == "UNRESOLVED":

                    as_of_date = datetime.now(
                        ZoneInfo("Asia/Kolkata")
                    ).date().isoformat()

                    analysis["compensation"] = calculate_compensation(
                        transaction["date"],
                        analysis["rule"],
                        as_of_date=as_of_date
                    )

                elif resolution_status == "RESOLVED":

                    analysis["compensation"] = calculate_compensation(
                        transaction["date"],
                        analysis["rule"],
                        resolution_date=analysis.get("resolution_date")
                    )

                # Guardian independently checks the analysis
                analysis["guardian_review"] = review_transaction(
                    transaction,
                    analysis,
                    as_of_date=as_of_date
                )

                # Advocate generates a draft only after Guardian passes
                if analysis["guardian_review"].get("guardian_status") == "PASSED":

                    analysis["complaint_draft"] = draft_complaint(
                        transaction,
                        analysis
                    )

            transaction["rbi_analysis"] = analysis

        return {
            "filename": file.filename,
            "total_transactions": len(transactions),
            "flagged_transactions": flagged_count,
            "potential_issues": eligible_count,
            "transactions": transactions
        }

    except (ValueError, UnicodeDecodeError) as error:
        raise HTTPException(status_code=400, detail=str(error))

    finally:
        if temp_path and temp_path.exists():
            temp_path.unlink()

        await file.close()