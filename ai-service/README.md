# AI E-Learning Service

FastAPI-based AI microservice for the e-learning system.

## Setup

1. Create virtual environment:
```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

2. Install dependencies:
```bash
pip install -r requirements.txt
```

3. Create .env file:
```bash
cp .env.example .env
```

4. Run the service:
```bash
python main.py
```

Or with uvicorn directly:
```bash
uvicorn main:app --reload --port 8000
```

## API Endpoints

### AI Tutor
- `POST /tutor` - Get AI tutor response
- `POST /tutor/stream` - Stream AI tutor responses

### Proctoring
- `POST /proctor/analyze` - Analyze a frame for anomalies
- `WS /proctor/ws/{session_id}` - Real-time proctoring WebSocket

### Recommendations
- `POST /recommendations` - Get course recommendations
- `GET /recommendations/similar/{course_id}` - Get similar courses

### Analytics
- `POST /analytics/predict-performance` - Predict student performance
- `POST /analytics/at-risk-students` - Identify at-risk students

## Documentation

With the service running, visit:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc
