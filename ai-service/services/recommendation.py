"""Recommendation Engine Service"""
import numpy as np
from typing import List, Dict, Any, Optional
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import json

class RecommendationService:
    def __init__(self):
        self.vectorizer = TfidfVectorizer(stop_words='english', max_features=1000)
        self.course_embeddings: Dict[str, np.ndarray] = {}
        self.user_profiles: Dict[str, Dict] = {}
    
    async def get_recommendations(
        self,
        user_id: str,
        enrolled_courses: List[str],
        interests: List[str],
        limit: int = 6
    ) -> List[Dict[str, Any]]:
        """Get personalized course recommendations"""
        
        recommendations = []
        
        # Content-based filtering
        content_recs = await self._content_based_recommendations(
            user_id, enrolled_courses, interests, limit // 2
        )
        recommendations.extend(content_recs)
        
        # Collaborative filtering (mock)
        collaborative_recs = await self._collaborative_recommendations(
            user_id, enrolled_courses, limit // 2
        )
        recommendations.extend(collaborative_recs)
        
        # Remove duplicates and enrolled courses
        seen = set(enrolled_courses)
        unique_recs = []
        for rec in recommendations:
            if rec["course_id"] not in seen:
                unique_recs.append(rec)
                seen.add(rec["course_id"])
        
        return unique_recs[:limit]
    
    async def _content_based_recommendations(
        self,
        user_id: str,
        enrolled_courses: List[str],
        interests: List[str],
        limit: int
    ) -> List[Dict[str, Any]]:
        """Content-based recommendations based on user interests"""
        
        # Mock course database - in production, fetch from main backend
        all_courses = [
            {"id": "1", "title": "Introduction to Python Programming", "category": "programming", "tags": ["python", "coding", "beginner"]},
            {"id": "2", "title": "Advanced Machine Learning", "category": "data science", "tags": ["ml", "ai", "advanced"]},
            {"id": "3", "title": "Web Development with React", "category": "web dev", "tags": ["react", "javascript", "frontend"]},
            {"id": "4", "title": "Database Design Fundamentals", "category": "database", "tags": ["sql", "data", "backend"]},
            {"id": "5", "title": "Cloud Computing with AWS", "category": "cloud", "tags": ["aws", "devops", "infrastructure"]},
            {"id": "6", "title": "Mobile App Development", "category": "mobile", "tags": ["flutter", "ios", "android"]},
            {"id": "7", "title": "Data Structures and Algorithms", "category": "computer science", "tags": ["algorithms", "coding", "interview"]},
            {"id": "8", "title": "Cybersecurity Basics", "category": "security", "tags": ["security", "networking", "hacking"]},
        ]
        
        # Calculate similarity based on interests
        user_profile = " ".join(interests).lower()
        
        recommendations = []
        for course in all_courses:
            if course["id"] in enrolled_courses:
                continue
            
            course_text = f"{course['title']} {course['category']} {' '.join(course['tags'])}".lower()
            
            # Simple keyword matching (in production use embeddings)
            score = self._calculate_similarity(user_profile, course_text)
            
            if score > 0.1:
                recommendations.append({
                    "course_id": course["id"],
                    "title": course["title"],
                    "reason": f"Matches your interest in {course['category']}",
                    "confidence_score": round(score, 2)
                })
        
        # Sort by confidence
        recommendations.sort(key=lambda x: x["confidence_score"], reverse=True)
        return recommendations[:limit]
    
    async def _collaborative_recommendations(
        self,
        user_id: str,
        enrolled_courses: List[str],
        limit: int
    ) -> List[Dict[str, Any]]:
        """Collaborative filtering based on similar users"""
        
        # Mock similar users' enrollments
        similar_users_courses = [
            "5", "7", "3"  # Courses that similar users took
        ]
        
        recommendations = []
        for course_id in similar_users_courses:
            if course_id not in enrolled_courses:
                recommendations.append({
                    "course_id": course_id,
                    "title": f"Recommended Course {course_id}",
                    "reason": "Students like you enjoyed this course",
                    "confidence_score": 0.75
                })
        
        return recommendations[:limit]
    
    async def get_similar_courses(
        self,
        course_id: str,
        limit: int = 5
    ) -> List[Dict[str, Any]]:
        """Find similar courses based on content"""
        
        # Mock implementation
        return [
            {
                "course_id": "similar_1",
                "title": "Related Course 1",
                "similarity_score": 0.85,
                "reason": "Similar topics and difficulty level"
            },
            {
                "course_id": "similar_2",
                "title": "Related Course 2",
                "similarity_score": 0.72,
                "reason": "Complementary to this course"
            }
        ][:limit]
    
    async def predict_performance(
        self,
        user_id: str,
        course_id: str
    ) -> Dict[str, Any]:
        """Predict student performance in a course"""
        
        # Mock prediction - in production would use ML model
        # based on past performance, engagement, similar students
        
        return {
            "user_id": user_id,
            "course_id": course_id,
            "predicted_score": 78.5,
            "confidence": 0.82,
            "risk_level": "low",  # low, medium, high
            "factors": {
                "past_performance": 0.4,
                "engagement": 0.3,
                "course_difficulty": 0.3
            },
            "recommendations": [
                "Complete prerequisite materials",
                "Join study groups",
                "Schedule regular review sessions"
            ]
        }
    
    async def identify_at_risk(
        self,
        course_id: str
    ) -> List[Dict[str, Any]]:
        """Identify students at risk of failing"""
        
        # Mock at-risk students
        return [
            {
                "user_id": "student_1",
                "name": "John Doe",
                "risk_score": 0.75,
                "risk_factors": ["Low quiz scores", "Missed deadlines", "Low engagement"],
                "recommendations": ["Schedule one-on-one tutoring", "Review fundamentals"]
            },
            {
                "user_id": "student_2",
                "name": "Jane Smith",
                "risk_score": 0.62,
                "risk_factors": ["Late submissions", "Incomplete assignments"],
                "recommendations": ["Time management workshop", "Study plan assistance"]
            }
        ]
    
    def _calculate_similarity(self, text1: str, text2: str) -> float:
        """Calculate similarity between two texts"""
        words1 = set(text1.split())
        words2 = set(text2.split())
        
        if not words1 or not words2:
            return 0.0
        
        intersection = words1.intersection(words2)
        union = words1.union(words2)
        
        return len(intersection) / len(union)
    
    def update_course_embeddings(self, courses: List[Dict[str, Any]]):
        """Update embeddings for all courses"""
        texts = []
        course_ids = []
        
        for course in courses:
            text = f"{course.get('title', '')} {course.get('description', '')}"
            texts.append(text)
            course_ids.append(course["id"])
        
        if texts:
            embeddings = self.vectorizer.fit_transform(texts)
            for i, cid in enumerate(course_ids):
                self.course_embeddings[cid] = embeddings[i].toarray()[0]
