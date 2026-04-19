# AI-Based E-Learning and Remote Education System

A comprehensive AI-powered e-learning platform built with Next.js, Node.js, FastAPI, and PostgreSQL.

## Features

- **AI-Powered Tutoring**: RAG-based intelligent tutor providing 24/7 academic support
- **AI Proctoring**: Secure remote examinations with facial recognition and behavior monitoring
- **Smart Recommendations**: Personalized course recommendations based on learning history
- **Role-Based Access**: Support for Students, Instructors, and Administrators
- **Course Management**: Full LMS capabilities with modules, lessons, and assessments
- **Learning Analytics**: Track progress and identify at-risk students
- **Secure Authentication**: JWT-based authentication with role-based access control

## Tech Stack

### Frontend
- Next.js 16 with TypeScript
- Tailwind CSS for styling
- React Context for state management

### Backend
- Node.js with Express
- Prisma ORM for database management
- PostgreSQL database
- JWT authentication

### AI Microservice
- FastAPI (Python)
- OpenCV for computer vision (proctoring)
- scikit-learn for recommendations
- FAISS for vector search (RAG)

## Project Structure

```
learning-system/
├── frontend/          # Next.js frontend
├── backend/           # Node.js API server
├── ai-service/        # FastAPI AI microservice
└── full_document.txt  # Extracted documentation
```

## Setup Instructions

### Prerequisites
- Node.js 18+
- Python 3.10+
- PostgreSQL 14+

### 1. Database Setup

Create a PostgreSQL database:
```bash
createdb elearning
```

### 2. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Create .env file
cp .env.example .env
# Edit .env with your database credentials

# Generate Prisma client and run migrations
npx prisma generate
npx prisma migrate dev

# Start development server
npm run dev
```

Backend will run on http://localhost:3001

### 3. AI Service Setup

```bash
cd ai-service

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Create .env file
cp .env.example .env

# Start the service
python main.py
```

AI service will run on http://localhost:8000

### 4. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

Frontend will run on http://localhost:3000

## Default Ports

- Frontend: http://localhost:3000
- Backend API: http://localhost:3001
- AI Service: http://localhost:8000

## API Documentation

### Backend API (http://localhost:3001)

#### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user

#### Users
- `GET /api/users` - List users (admin only)
- `GET /api/users/:id` - Get user details
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user (admin only)

#### Courses
- `GET /api/courses` - List courses
- `POST /api/courses` - Create course (instructor)
- `GET /api/courses/:id` - Get course details
- `PUT /api/courses/:id` - Update course
- `DELETE /api/courses/:id` - Delete course

#### Enrollments
- `GET /api/enrollments/my` - My enrollments
- `POST /api/enrollments` - Enroll in course
- `POST /api/enrollments/progress` - Update lesson progress

#### Quizzes
- `GET /api/quizzes/:id` - Get quiz
- `POST /api/quizzes` - Create quiz (instructor)
- `POST /api/quizzes/:id/start` - Start quiz attempt
- `POST /api/quizzes/:id/submit` - Submit quiz answers

#### AI Integration
- `POST /api/ai/tutor` - AI tutor chat
- `GET /api/ai/recommendations` - Get recommendations
- `POST /api/ai/proctor/log` - Log proctoring event

#### Analytics
- `GET /api/analytics/dashboard` - Dashboard stats
- `GET /api/analytics/course/:id/students` - Course analytics

### AI Service API (http://localhost:8000)

#### AI Tutor
- `POST /tutor` - Get AI tutor response
- `POST /tutor/stream` - Streaming responses

#### Proctoring
- `POST /proctor/analyze` - Analyze video frame
- `WS /proctor/ws/{session_id}` - Real-time WebSocket

#### Recommendations
- `POST /recommendations` - Get course recommendations
- `GET /recommendations/similar/{course_id}` - Similar courses

## User Roles

### Student
- Browse and enroll in courses
- Access course content (videos, PDFs)
- Take quizzes and exams
- Track learning progress
- Chat with AI tutor
- View personalized recommendations

### Instructor
- Create and manage courses
- Upload learning materials
- Create quizzes and assessments
- View student progress
- Access learning analytics
- Review proctoring logs

### Administrator
- Manage all users
- Configure AI features
- Monitor system activities
- Generate reports
- View system analytics

## Key Features Implementation

### AI Tutor (RAG-Based)
- Context-aware responses using course materials
- Conversation history management
- Integration with LLM (GPT or local models)
- 24/7 availability for student support

### AI Proctoring
- Face detection and tracking
- Multiple face detection
- Looking away detection
- Anomaly logging
- Real-time WebSocket communication
- Session risk scoring

### Recommendation Engine
- Content-based filtering using course tags
- Collaborative filtering based on similar users
- Personalized learning paths
- Course similarity matching

## Security Features

- JWT-based authentication
- Role-based access control (RBAC)
- Password hashing with bcrypt
- HTTPS for data transmission
- AI proctoring for exam integrity
- Data encryption at rest

## Environment Variables

### Backend (.env)
```
PORT=3001
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/elearning?schema=public"
JWT_SECRET="your-super-secret-jwt-key"
JWT_EXPIRES_IN="7d"
AI_SERVICE_URL="http://localhost:8000"
```

### AI Service (.env)
```
PORT=8000
ENVIRONMENT=development
USE_LOCAL_LLM=true
LLM_MODEL=gpt2
```

### Frontend (.env.local)
```
NEXT_PUBLIC_API_URL=http://localhost:3001
```

## Development

### Database Migrations
```bash
cd backend
npx prisma migrate dev --name your_migration_name
npx prisma generate
```

### Database Studio
```bash
cd backend
npx prisma studio
```

## Testing

The system includes placeholder/mock implementations for AI features that can be replaced with actual implementations:

1. AI Tutor: Replace mock responses with actual LLM API calls (OpenAI, Claude, etc.)
2. Proctoring: Integrate with actual ML models for advanced behavior detection
3. Recommendations: Connect to production vector database

## License

This is an academic project developed for partial fulfillment of a Bachelor of Science Degree in Computer Science.

## Credits

Developed by:
- Tewodros Kassa
- Tesfaye Teshale
- Tadesse Belay
- Mulatie Guadie
- Mikiyas Fikre

University of Gondar, College of Informatics, Department of Computer Science
