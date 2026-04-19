"""AI Proctoring Service using Computer Vision"""
import base64
import numpy as np
from typing import Dict, Any, Optional
import cv2
from datetime import datetime

class ProctoringService:
    def __init__(self):
        self.face_cascade = None
        self.sessions: Dict[str, Dict] = {}
        
        # Initialize OpenCV face detection
        try:
            self.face_cascade = cv2.CascadeClassifier(
                cv2.data.haarcascades + 'haarcascade_frontalface_default.xml'
            )
        except:
            pass
    
    async def analyze_frame(
        self,
        image_data: str,
        session_id: str,
        user_id: str
    ) -> Dict[str, Any]:
        """Analyze a video frame for proctoring"""
        
        # Initialize session if needed
        if session_id not in self.sessions:
            self.sessions[session_id] = {
                "user_id": user_id,
                "start_time": datetime.now(),
                "violations": [],
                "frame_count": 0
            }
        
        self.sessions[session_id]["frame_count"] += 1
        
        try:
            # Decode base64 image
            img_bytes = base64.b64decode(image_data.split(',')[1] if ',' in image_data else image_data)
            nparr = np.frombuffer(img_bytes, np.uint8)
            frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            
            if frame is None:
                return {
                    "anomaly_detected": True,
                    "anomaly_type": "no_frame",
                    "confidence": 1.0,
                    "details": {"error": "Could not decode frame"}
                }
            
            # Analyze frame
            result = self._detect_anomalies(frame, session_id)
            
            # Log if anomaly detected
            if result["anomaly_detected"]:
                self.sessions[session_id]["violations"].append({
                    "timestamp": datetime.now().isoformat(),
                    "type": result["anomaly_type"],
                    "confidence": result["confidence"]
                })
            
            return result
            
        except Exception as e:
            return {
                "anomaly_detected": False,
                "anomaly_type": None,
                "confidence": 0.0,
                "details": {"error": str(e)}
            }
    
    def _detect_anomalies(self, frame: np.ndarray, session_id: str) -> Dict[str, Any]:
        """Detect anomalies in a frame"""
        
        details = {}
        
        # Face detection
        if self.face_cascade is not None:
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            faces = self.face_cascade.detectMultiScale(
                gray,
                scaleFactor=1.1,
                minNeighbors=5,
                minSize=(100, 100)
            )
            
            face_count = len(faces)
            details["face_count"] = face_count
            
            # Check for no face
            if face_count == 0:
                return {
                    "anomaly_detected": True,
                    "anomaly_type": "face_not_detected",
                    "confidence": 0.9,
                    "details": {**details, "message": "No face detected in frame"}
                }
            
            # Check for multiple faces
            if face_count > 1:
                return {
                    "anomaly_detected": True,
                    "anomaly_type": "multiple_faces",
                    "confidence": min(0.95, 0.7 + (face_count - 1) * 0.1),
                    "details": {**details, "message": f"{face_count} faces detected"}
                }
            
            # Analyze face position (looking away detection)
            (x, y, w, h) = faces[0]
            frame_height, frame_width = frame.shape[:2]
            face_center_x = x + w / 2
            face_center_y = y + h / 2
            
            # Check if face is centered
            x_ratio = face_center_x / frame_width
            y_ratio = face_center_y / frame_height
            
            details["face_position"] = {"x": x_ratio, "y": y_ratio}
            
            if x_ratio < 0.2 or x_ratio > 0.8:
                return {
                    "anomaly_detected": True,
                    "anomaly_type": "looking_away",
                    "confidence": 0.6,
                    "details": {**details, "message": "Face not centered - possible looking away"}
                }
        
        # Check for object detection (phone detection placeholder)
        # In production, would use YOLO or similar for phone/object detection
        
        return {
            "anomaly_detected": False,
            "anomaly_type": None,
            "confidence": 0.95,
            "details": details
        }
    
    def get_session_summary(self, session_id: str) -> Dict[str, Any]:
        """Get summary of a proctoring session"""
        if session_id not in self.sessions:
            return {"error": "Session not found"}
        
        session = self.sessions[session_id]
        violations = session["violations"]
        
        return {
            "session_id": session_id,
            "duration": str(datetime.now() - session["start_time"]),
            "total_frames": session["frame_count"],
            "total_violations": len(violations),
            "violation_breakdown": self._summarize_violations(violations),
            "risk_score": self._calculate_risk_score(violations),
            "violations": violations
        }
    
    def _summarize_violations(self, violations: list) -> Dict[str, int]:
        """Summarize violations by type"""
        summary = {}
        for v in violations:
            vtype = v["type"]
            summary[vtype] = summary.get(vtype, 0) + 1
        return summary
    
    def _calculate_risk_score(self, violations: list) -> float:
        """Calculate risk score based on violations"""
        if not violations:
            return 0.0
        
        # Weight different violation types
        weights = {
            "multiple_faces": 1.0,
            "face_not_detected": 0.5,
            "looking_away": 0.3,
            "phone_detected": 0.8
        }
        
        total_weight = sum(
            weights.get(v["type"], 0.5) * v["confidence"]
            for v in violations
        )
        
        # Normalize to 0-100
        score = min(100, total_weight * 10)
        return round(score, 2)
