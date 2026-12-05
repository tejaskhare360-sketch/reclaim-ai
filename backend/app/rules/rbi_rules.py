RBI_SOURCE = {
    "circular_number": "RBI/2019-20/67",
    "reference": "DPSS.CO.PD No.629/02.01.014/2019-20",
    "title": (
        "Harmonisation of Turn Around Time (TAT) "
        "and customer compensation for failed transactions"
    ),
    "issue_date": "2019-09-20",
    "effective_date": "2019-10-15",
    "url": (
        "https://www.rbi.org.in/commonperson/English/"
        "Scripts/FAQs.aspx?Id=3074"
    ),
    "source_type": "Official RBI circular and FAQ",
}

RBI_RULES = {
    "UPI_TRANSFER": {
        "description": (
            "Account debited but beneficiary account "
            "not credited (UPI fund transfer)."
        ),
        "resolution_deadline_days": 1,
        "compensation_per_day": 100,
        "timeline": "T+1 calendar day",
        "compensation": "₹100 per day of delay beyond T+1",
        "responsible_action": (
            "Auto-reversal by the beneficiary bank."
        ),
        "source_clause": "Annex, Table 4(a)",
        "source": RBI_SOURCE,
    },

    "UPI_MERCHANT": {
        "description": (
            "Account debited but transaction confirmation "
            "not received at merchant location."
        ),
        "resolution_deadline_days": 5,
        "compensation_per_day": 100,
        "timeline": "T+5 calendar days",
        "compensation": "₹100 per day of delay beyond T+5",
        "responsible_action": "Auto-reversal.",
        "source_clause": "Annex, Table 4(b)",
        "source": RBI_SOURCE,
    },
}