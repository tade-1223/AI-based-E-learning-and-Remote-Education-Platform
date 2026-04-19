from fastapi import FastAPI, HTTPException, Depends, File, UploadFile, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uvicorn
import os
from dotenv import load_dotenv

from services.tutor import TutorService
from services.proctoring import ProctoringService
from services.recommendation import RecommendationService

load_dotenv()

app = FastAPI(
    title="AI E-Learning Service",
    description="AI-powered tutoring, proctoring, and recommendations",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize services
tutor_service = TutorService()
proctoring_service = ProctoringService()
recommendation_service = RecommendationService()

# Request/Response Models
class TutorRequest(BaseModel):
    message: str
    course_id: Optional[str] = None
    user_id: str
    context: Optional[List[Dict[str, Any]]] = None

class TutorResponse(BaseModel):
    response: str
    context: List[str] = []
    confidence: float = 0.0

class ProctoringFrame(BaseModel):
    image_data: str  # base64 encoded image
    session_id: str
    user_id: str

class ProctoringResult(BaseModel):
    anomaly_detected: bool
    anomaly_type: Optional[str] = None
    confidence: float
    details: Dict[str, Any] = {}

class RecommendationRequest(BaseModel):
    user_id: str
    enrolled_courses: List[str] = []
    interests: List[str] = []
    limit: int = 6

class CourseRecommendation(BaseModel):
    course_id: str
    title: str
    reason: str
    confidence_score: float

# Health check
@app.get("/health")
async def health_check():
    return {"status": "healthy", "service": "ai-elearning"}

# AI Tutor endpoints
@app.post("/tutor", response_model=TutorResponse)
async def tutor_chat(request: TutorRequest):
    """RAG-based AI tutoring endpoint"""
    try:
        result = await tutor_service.get_response(
            message=request.message,
            user_id=request.user_id,
            course_id=request.course_id,
            context=request.context
        )
        return TutorResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/tutor/stream")
async def tutor_stream(request: TutorRequest):
    """Streaming AI tutor responses"""
    from fastapi.responses import StreamingResponse
    
    async def generate():
        async for chunk in tutor_service.stream_response(
            message=request.message,
            user_id=request.user_id,
            course_id=request.course_id
        ):
            yield f"data: {chunk}\n\n"
    
    return StreamingResponse(generate(), media_type="text/event-stream")

# Proctoring endpoints
@app.post("/proctor/analyze", response_model=ProctoringResult)
async def analyze_frame(request: ProctoringFrame):
    """Analyze a single frame for proctoring"""
    try:
        result = await proctoring_service.analyze_frame(
            image_data=request.image_data,
            session_id=request.session_id,
            user_id=request.user_id
        )
        return ProctoringResult(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.websocket("/proctor/ws/{session_id}")
async def proctoring_websocket(websocket: WebSocket, session_id: str):
    """WebSocket for real-time proctoring"""
    await websocket.accept()
    try:
        while True:
            data = await websocket.receive_json()
            result = await proctoring_service.analyze_frame(
                image_data=data.get("image"),
                session_id=session_id,
                user_id=data.get("user_id")
            )
            await websocket.send_json(result)
    except Exception as e:
        await websocket.close()

# Recommendation endpoints
@app.post("/recommendations", response_model=List[CourseRecommendation])
async def get_recommendations(request: RecommendationRequest):
    """Get personalized course recommendations"""
    try:
        recommendations = await recommendation_service.get_recommendations(
            user_id=request.user_id,
            enrolled_courses=request.enrolled_courses,
            interests=request.interests,
            limit=request.limit
        )
        return recommendations
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/recommendations/similar/{course_id}")
async def get_similar_courses(course_id: str, limit: int = 5):
    """Get similar courses based on content"""
    try:
        similar = await recommendation_service.get_similar_courses(
            course_id=course_id,
            limit=limit
        )
        return similar
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Analytics endpoints
@app.post("/analytics/predict-performance")
async def predict_performance(user_id: str, course_id: str):
    """Predict student performance in a course"""
    try:
        prediction = await recommendation_service.predict_performance(
            user_id=user_id,
            course_id=course_id
        )
        return prediction
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/analytics/at-risk-students")
async def identify_at_risk_students(course_id: str):
    """Identify students at risk of failing"""
    try:
        at_risk = await recommendation_service.identify_at_risk(course_id)
        return at_risk
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=int(os.getenv("PORT", 8000)),
        reload=os.getenv("ENVIRONMENT") == "development"
    )
