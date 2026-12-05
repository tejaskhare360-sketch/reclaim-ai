# Reclaim AI

### An AI-powered assistant for understanding failed UPI transactions and potential RBI compensation.

Reclaim AI helps Indian consumers understand what may have gone wrong with a failed UPI transaction, identify potentially relevant RBI rules, estimate applicable delay compensation, and prepare structured complaint drafts.

Instead of navigating confusing banking terminology and regulatory documents, users can upload transaction data and receive a clearer explanation of their situation.

## The Problem

Failed UPI transactions can leave consumers confused about:

- Whether their money was successfully reversed.
- Which RBI turnaround-time rule applies.
- Whether a delay compensation provision may be relevant.
- What information should be included in a bank complaint.
- What steps they should consider next.

Understanding these details often requires navigating multiple sources of information.

## Our Solution

Reclaim AI combines a deterministic rules engine with an AI-powered agent to simplify this process.

Users can upload transaction records, review transaction analysis, inspect potential RBI rule matches, view preliminary compensation estimates, and generate complaint drafts.

## Key Features

- **Transaction Analysis:** Parses and analyses uploaded transaction records.
- **RBI Rules Engine:** Checks transaction evidence against relevant RBI turnaround-time provisions.
- **Compensation Estimator:** Calculates preliminary delay compensation estimates using deterministic Python logic.
- **AI Reclaim Agent:** Uses Gemini to interpret user instructions and coordinate analysis tools.
- **Guardian Validation:** Rechecks rule matching and compensation calculations for internal consistency.
- **Complaint Drafting:** Generates structured complaint drafts for human review.
- **Dashboard:** Organises transactions, potential claims, complaints, and agent interactions.

## How It Works

1. Upload transaction data using a CSV file.
2. Reclaim AI parses and analyses the transactions.
3. The rules engine checks available evidence against relevant RBI provisions.
4. The compensation calculator produces a preliminary estimate where sufficient information exists.
5. Guardian checks the consistency of the analysis.
6. The AI agent explains the findings and can prepare a complaint draft.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite |
| Styling | CSS |
| Backend | Python, FastAPI |
| AI Integration | Google Gemini API |
| Data Processing | Python |
| Testing | Pytest |
| Version Control | Git, GitHub |

## Regulatory Reference

The current implementation references:

**RBI Circular RBI/2019-20/67**

Reference: DPSS.CO.PD No.629/02.01.014/2019-20  
Date: 20 September 2019  
Effective from: 15 October 2019

The implementation includes provisions concerning:

- UPI fund transfers where the account is debited but the beneficiary is not credited: reversal within T+1.
- UPI merchant payments where the account is debited but merchant confirmation is not received: reversal within T+5.
- Compensation of ₹100 per day for applicable delays beyond the prescribed turnaround time.

Official RBI reference:  
https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=11693&Mode=0

## Project Structure

```text
reclaim-ai/
│
├── backend/
│   ├── app/
│   │   ├── agents/
│   │   ├── routes/
│   │   ├── rules/
│   │   └── services/
│   └── data/
│
├── frontend/
│   └── src/
│
├── tests/
│
├── .gitignore
└── README.md
```

## Running Locally

### Prerequisites

- Python 3.11+
- Node.js and npm
- Google Gemini API key

### 1. Clone the repository

```bash
git clone https://github.com/tejaskhare360-sketch/reclaim-ai.git
cd reclaim-ai
```

### 2. Set up the backend

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Create a `.env` file in the project root:

```env
GEMINI_API_KEY=your_gemini_api_key
```

Start the backend:

```bash
python -m uvicorn backend.app.main:app --reload
```

Backend runs at:

`http://localhost:8000`

### 3. Set up the frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at:

`http://localhost:5173`

## Testing

Run the automated tests from the project root:

```bash
pytest -v
```

The project currently includes tests covering:

- Compensation calculations.
- Transaction parsing.
- Guardian validation.
- Detection of inconsistent compensation results.

## Important Limitations

Reclaim AI is a prototype intended for demonstration and educational purposes.

- Transaction records are not independently authenticated.
- RBI rule matches indicate potential applicability, not confirmed legal eligibility.
- Compensation figures are preliminary estimates, not guaranteed payments.
- Guardian performs internal consistency checks; it is not an independent legal or regulatory audit.
- Complaint drafts require human review and submission by the user.
- Reclaim AI does not directly reverse transactions or guarantee recovery of funds.
- The current demonstration uses sample transaction data.

**Never share your UPI PIN, OTP, banking password, or other authentication credentials with this application.**

## Future Scope

- Secure integration with authorised financial data sources.
- More comprehensive transaction-status verification.
- Support for additional digital payment dispute scenarios.
- Improved complaint tracking and escalation guidance.
- Expanded regulatory coverage.

## Built With Purpose

Reclaim AI aims to make financial regulations easier to understand and help consumers take more informed steps when dealing with failed digital payments.

---

**Project:** Reclaim AI  
**Category:** FinTech / AI  
**Repository:** https://github.com/tejaskhare360-sketch/reclaim-ai
