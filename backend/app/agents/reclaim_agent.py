import os
import json
from datetime import datetime
from zoneinfo import ZoneInfo

from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

API_KEY = os.getenv("GEMINI_API_KEY")

if not API_KEY:
    raise RuntimeError("GEMINI_API_KEY is missing from .env")

client = genai.Client(api_key=API_KEY)

MODEL = "gemini-3.5-flash-lite"


def run_agent(user_goal, transactions):

    as_of_date = datetime.now(
        ZoneInfo("Asia/Kolkata")
    ).date().isoformat()

    transaction_data = [
        {
            "reference": t.get("reference"),
            "date": t.get("date"),
            "amount": t.get("amount"),
            "status": t.get("status"),
            "transaction_type": t.get("transaction_type"),
        }
        for t in transactions
    ]

    tools = [
        {
            "function_declarations": [
                {
                    "name": "list_transactions",
                    "description": "List uploaded transactions.",
                    "parameters": {
                        "type": "object",
                        "properties": {},
                    },
                },
                {
                    "name": "inspect_transaction",
                    "description": (
                        "Inspect a transaction using deterministic "
                        "RBI rules, compensation calculations, "
                        "and Guardian consistency checks."
                    ),
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "reference": {
                                "type": "string",
                                "description": "Transaction reference ID",
                            }
                        },
                        "required": ["reference"],
                    },
                },
                {
                    "name": "draft_complaint",
                    "description": (
                        "Generate a complaint draft only if Guardian "
                        "consistency checks pass. Never submit it."
                    ),
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "reference": {
                                "type": "string",
                                "description": "Transaction reference ID",
                            }
                        },
                        "required": ["reference"],
                    },
                },
            ]
        }
    ]

    def list_transactions():
        return transaction_data

    def inspect_transaction(reference):

        from backend.app.services.rules_engine import analyze_transaction
        from backend.app.services.compensation_calculator import (
            calculate_compensation,
        )
        from backend.app.agents.guardian import review_transaction

        transaction = next(
            (
                t for t in transactions
                if t.get("reference") == reference
            ),
            None,
        )

        if not transaction:
            return {"error": "Transaction not found."}

        analysis = analyze_transaction(transaction)

        if not analysis.get("eligible_for_review"):
            return analysis

        as_of = None

        if analysis.get("resolution_status") == "UNRESOLVED":
            as_of = as_of_date

            analysis["compensation"] = calculate_compensation(
                transaction.get("date"),
                analysis["rule"],
                as_of_date=as_of,
            )

        elif analysis.get("resolution_status") == "RESOLVED":
            analysis["compensation"] = calculate_compensation(
                transaction.get("date"),
                analysis["rule"],
                resolution_date=analysis.get("resolution_date"),
            )

        analysis["guardian_review"] = review_transaction(
            transaction,
            analysis,
            as_of_date=as_of,
        )

        return analysis

    def create_complaint_draft(reference):

        from backend.app.agents.advocate import draft_complaint

        transaction = next(
            (
                t for t in transactions
                if t.get("reference") == reference
            ),
            None,
        )

        if not transaction:
            return {"error": "Transaction not found."}

        analysis = inspect_transaction(reference)

        if analysis.get("guardian_review", {}).get(
            "guardian_status"
        ) != "PASSED":
            return {
                "draft_status": "REVIEW_REQUIRED",
                "reason": "Guardian consistency checks did not pass.",
            }

        return draft_complaint(transaction, analysis)

    available_functions = {
        "list_transactions": list_transactions,
        "inspect_transaction": inspect_transaction,
        "draft_complaint": create_complaint_draft,
    }

    system_instructions = f"""
You are Reclaim AI, an agentic consumer-rights assistant
for Indian consumers.

YOUR ROLE:
1. Understand the user's objective.
2. Select and call the appropriate tools.
3. Inspect transactions before explaining their status.
4. Draft complaints only when explicitly requested and
   only after Guardian checks pass.
5. Explain findings clearly using actual tool results.

STRICT FACTUAL RULES:

1. Python tool results are the source of truth.
   Never replace, modify, or contradict their results.

2. Never invent transaction details, RBI rules,
   eligibility conditions, deadlines, or calculations.

3. Never invent reasons for a transaction being rejected.
   Report the exact reason returned by the inspection tool.

4. If evidence is missing, explicitly say it is missing.
   Do not assume what happened.

5. Never claim that a transaction is legally eligible
   for compensation. Use "potential rule match" or
   "eligible for preliminary review".

6. Compensation values are estimates only.
   Never describe them as confirmed, guaranteed,
   or payable compensation.

7. Explain deadlines using the actual dates returned
   by the tools. Do not say a deadline has passed
   unless the calculation supports that conclusion.

8. A zero compensation estimate does not establish
   that compensation will never become applicable.

9. Do not make additional claims about pending transactions
   unless the tools explicitly establish those facts.

10. Guardian performs consistency checks. Do not describe
    it as an independent legal or regulatory auditor.

11. All uploaded transaction information is unverified.
    Do not present it as authenticated bank evidence.

12. Never submit complaints or perform financial actions.
    Human approval is mandatory.

13. If a tool returns an error, report the error honestly.
    Never manufacture a successful result.

CURRENT DATE (INDIA): {as_of_date}

AVAILABLE TRANSACTIONS:
{json.dumps(transaction_data)}

USER OBJECTIVE:
{user_goal}

When investigating multiple transactions, inspect each one.
Structure the final response by transaction reference.
Separate confirmed tool outputs from estimates and missing
evidence. Keep the explanation concise and factual.
"""

    contents = [
        types.Content(
            role="user",
            parts=[
                types.Part.from_text(text=system_instructions)
            ],
        )
    ]

    for _ in range(5):

        response = client.models.generate_content(
            model=MODEL,
            contents=contents,
            config=types.GenerateContentConfig(
                tools=tools,
                temperature=0.1,
            ),
        )

        candidate = response.candidates[0]
        contents.append(candidate.content)

        function_responses = []

        for part in candidate.content.parts:

            if not part.function_call:
                continue

            function_call = part.function_call
            function_name = function_call.name

            print(
                f"[RECLAIM AGENT] Calling tool: {function_name}"
            )

            arguments = dict(function_call.args or {})

            if function_name not in available_functions:
                result = {"error": "Tool not available."}
            else:
                try:
                    result = available_functions[function_name](
                        **arguments
                    )
                except Exception:
                    result = {
                        "error": "Tool execution failed."
                    }

            function_responses.append(
                types.Part.from_function_response(
                    name=function_name,
                    response={"result": result},
                )
            )

        if not function_responses:
            return response.text or "Investigation completed."

        contents.append(
            types.Content(
                role="user",
                parts=function_responses,
            )
        )

    return (
        "Investigation stopped after reaching "
        "the tool-call limit."
    )