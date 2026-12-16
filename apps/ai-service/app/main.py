from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(title="CampusCare AI", version="0.1.0")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


class AnalysisRequest(BaseModel):
    description: str = Field(min_length=20, max_length=12000)


@app.post("/analyze")
def analyze(request: AnalysisRequest) -> dict[str, object]:
    """Private, deterministic demo advisory: no external AI service is contacted."""
    text = request.description.lower()
    categories = {"ragging": ("ragging", "senior"), "harassment": ("harass", "unwanted"), "bullying": ("bully", "mock"), "teasing": ("teas", "ridicule"), "threats": ("threat", "blackmail")}
    category = next((name for name, terms in categories.items() if any(term in text for term in terms)), "other_misconduct")
    critical = ("weapon", "suicide", "self harm", "immediate danger", "kill")
    high = ("assault", "violence", "injury", "threat", "blackmail")
    severity = "critical" if any(term in text for term in critical) else "high" if any(term in text for term in high) else "medium"
    return {"suggested_category": category, "suggested_severity": severity, "summary": "Private advisory only. A human official must review this report.", "similar_complaint_references": []}
