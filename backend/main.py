from fastapi import FastAPI, Depends, HTTPException, status, Form, Header
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pydantic import BaseModel
from datetime import timedelta
from typing import List, Optional

from database import engine, get_db, Base, SessionLocal
from models import User, Quiz, Question, QuizSubmission, QuestionAnswer
from utils import (
    get_password_hash, verify_password, create_access_token,
    verify_token, ACCESS_TOKEN_EXPIRE_MINUTES
)

# Create tables
Base.metadata.create_all(bind=engine)

# Initialize demo data
def init_demo_data():
    """Initialize demo data (admin user, sample quiz, questions)"""
    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.username == "admin").first()
        if not admin:
            admin = User(
                username="admin",
                email="admin@quiz.com",
                hashed_password=get_password_hash("admin123"),
                full_name="Admin User",
                is_admin=True
            )
            db.add(admin)
            db.commit()
            db.refresh(admin)
        
        demo_user = db.query(User).filter(User.username == "user").first()
        if not demo_user:
            demo_user = User(
                username="user",
                email="user@quiz.com",
                hashed_password=get_password_hash("user123"),
                full_name="Demo User",
                is_admin=False
            )
            db.add(demo_user)
            db.commit()
            db.refresh(demo_user)
        
        demo_quiz = db.query(Quiz).filter(Quiz.title == "Trắc Nghiệm Công Nghệ").first()
        if not demo_quiz:
            demo_quiz = Quiz(
                title="Trắc Nghiệm Công Nghệ",
                description="Kiểm tra kiến thức về React, FastAPI, và các công nghệ khác",
                created_by=admin.id
            )
            db.add(demo_quiz)
            db.flush()
            db.refresh(demo_quiz)
            
            questions_data = [
                {"question_text": "React là thư viện của ngôn ngữ nào?", "options": ["Python", "JavaScript", "Java", "C#"], "correct_answer": "JavaScript", "question_number": 1},
                {"question_text": "Đâu là framework dùng để xây dựng API bằng Python cực kỳ nhanh?", "options": ["Django", "Flask", "FastAPI", "Spring Boot"], "correct_answer": "FastAPI", "question_number": 2},
                {"question_text": "Trong React, hook nào được dùng để quản lý state?", "options": ["useContext", "useEffect", "useReducer", "useState"], "correct_answer": "useState", "question_number": 3},
                {"question_text": "HTTP status code nào cho biết tài nguyên không được tìm thấy?", "options": ["200", "404", "500", "403"], "correct_answer": "404", "question_number": 4},
                {"question_text": "Đâu không phải là một hệ quản trị cơ sở dữ liệu quan hệ (RDBMS)?", "options": ["MySQL", "PostgreSQL", "MongoDB", "SQL Server"], "correct_answer": "MongoDB", "question_number": 5}
            ]
            for q_data in questions_data:
                question = Question(
                    quiz_id=demo_quiz.id,
                    question_text=q_data["question_text"],
                    options=q_data["options"],
                    correct_answer=q_data["correct_answer"],
                    question_number=q_data["question_number"]
                )
                db.add(question)
            db.commit()
    except Exception as e:
        print(f"Error initializing demo data: {e}")
        db.rollback()
    finally:
        db.close()

init_demo_data()

app = FastAPI(title="Quiz App API with Auth")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Models
class RegisterRequest(BaseModel):
    username: str
    email: str
    password: str
    full_name: Optional[str] = None

class LoginRequest(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: dict

class UserResponse(BaseModel):
    id: int
    username: str
    email: str
    full_name: Optional[str]
    is_admin: bool
    class Config: from_attributes = True

class QuestionCreate(BaseModel):
    question_text: str
    options: List[str]
    correct_answer: str
    question_number: int

class QuestionUpdate(BaseModel):
    question_text: Optional[str] = None
    options: Optional[List[str]] = None
    correct_answer: Optional[str] = None
    question_number: Optional[int] = None

class QuizCreate(BaseModel):
    title: str
    description: Optional[str] = None
    questions: List[QuestionCreate] = []

class QuizUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None

class AnswerItem(BaseModel):
    question_id: int
    selected_answer: str

class SubmitRequest(BaseModel):
    quiz_id: int
    answers: List[AnswerItem]

class SubmissionResponse(BaseModel):
    correct_count: int
    total_questions: int
    score: float
    details: List[dict]

from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

# Công cụ bảo mật chuẩn của FastAPI
security = HTTPBearer()

# ============================================================================
# HELPER FUNCTIONS (ĐÃ NÂNG CẤP)
# ============================================================================

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
) -> User:
    """Tự động lấy và xác thực Token chuẩn xác nhất"""
    token = credentials.credentials
    payload = verify_token(token)
    
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token"
        )
    
    user_id = payload.get("sub")
    # Ép kiểu về int vì trong CSDL ID là số nguyên
    user = db.query(User).filter(User.id == int(user_id)).first()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found"
        )
    
    return user

def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Yêu cầu quyền Admin"""
    if not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required"
        )
    return current_user

# ============================================================================
# AUTHENTICATION ENDPOINTS (ĐÃ SỬA ÉP KIỂU ID SANG STRING)
# ============================================================================

@app.post("/register", response_model=TokenResponse)
def register(request: RegisterRequest, db: Session = Depends(get_db)):
    existing_user = db.query(User).filter(
        (User.username == request.username) | (User.email == request.email)
    ).first()
    if existing_user: 
        raise HTTPException(status_code=400, detail="Username or email already exists")
    
    hashed_password = get_password_hash(request.password)
    new_user = User(
        username=request.username, 
        email=request.email, 
        hashed_password=hashed_password, 
        full_name=request.full_name
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    # Ép ID sang string chuẩn JWT
    access_token = create_access_token(data={"sub": str(new_user.id), "username": new_user.username})
    return {
        "access_token": access_token, 
        "token_type": "bearer", 
        "user": {"id": new_user.id, "username": new_user.username, "email": new_user.email, "is_admin": new_user.is_admin}
    }

@app.post("/login", response_model=TokenResponse)
def login(request: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == request.username).first()
    if not user or not verify_password(request.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Ép ID sang string chuẩn JWT
    access_token = create_access_token(data={"sub": str(user.id), "username": user.username})
    return {
        "access_token": access_token, 
        "token_type": "bearer", 
        "user": {"id": user.id, "username": user.username, "email": user.email, "is_admin": user.is_admin}
    }

@app.get("/me", response_model=UserResponse)
def get_current_user_info(current_user: User = Depends(get_current_user)):
    return current_user

# (Giữ nguyên phần @app.get("/quizzes") và các API khác ở bên dưới)

@app.get("/quizzes")
def get_quizzes(db: Session = Depends(get_db)):
    quizzes = db.query(Quiz).all()
    return [{"id": q.id, "title": q.title, "description": q.description, "question_count": len(q.questions)} for q in quizzes]

@app.get("/quizzes/{quiz_id}")
def get_quiz(quiz_id: int, db: Session = Depends(get_db)):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz: raise HTTPException(status_code=404, detail="Quiz not found")
    return {"id": quiz.id, "title": quiz.title, "description": quiz.description, "questions": [{"id": q.id, "question": q.question_text, "options": q.options, "question_number": q.question_number} for q in sorted(quiz.questions, key=lambda x: x.question_number)]}

@app.post("/submit", response_model=SubmissionResponse)
def submit_quiz(data: SubmitRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    quiz = db.query(Quiz).filter(Quiz.id == data.quiz_id).first()
    if not quiz: raise HTTPException(status_code=404, detail="Quiz not found")
    correct_count, details = 0, []
    submitted_answers = {ans.question_id: ans.selected_answer for ans in data.answers}
    questions = db.query(Question).filter(Question.quiz_id == data.quiz_id).all()
    
    for q in sorted(questions, key=lambda x: x.question_number):
        selected = submitted_answers.get(q.id, "[⚠️ Chưa chọn đáp án]")
        is_correct = (selected == q.correct_answer)
        if is_correct: correct_count += 1
        details.append({"question_id": q.id, "selected_answer": selected, "correct_answer": q.correct_answer, "is_correct": is_correct})
    
    total_questions = len(questions)
    score = round((correct_count / total_questions) * 10, 2) if total_questions > 0 else 0
    
    submission = QuizSubmission(user_id=current_user.id, quiz_id=quiz.id, score=score, correct_count=correct_count, total_questions=total_questions)
    db.add(submission)
    db.flush()
    db.refresh(submission)
    
    for detail in details:
        answer = QuestionAnswer(submission_id=submission.id, question_id=detail["question_id"], selected_answer=detail["selected_answer"], is_correct=detail["is_correct"])
        db.add(answer)
    db.commit()
    return {"correct_count": correct_count, "total_questions": total_questions, "score": score, "details": details}

@app.post("/admin/quizzes", response_model=dict)
def create_quiz(quiz: QuizCreate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    # Đã sửa lỗi crash khi db.refresh gọi len(questions)
    new_quiz = Quiz(title=quiz.title, description=quiz.description, created_by=current_user.id)
    db.add(new_quiz)
    db.commit()
    db.refresh(new_quiz)
    
    for q_data in quiz.questions:
        new_question = Question(quiz_id=new_quiz.id, question_text=q_data.question_text, options=q_data.options, correct_answer=q_data.correct_answer, question_number=q_data.question_number)
        db.add(new_question)
    if quiz.questions:
        db.commit()
        
    return {"id": new_quiz.id, "title": new_quiz.title, "description": new_quiz.description, "question_count": len(quiz.questions)}

@app.put("/admin/quizzes/{quiz_id}", response_model=dict)
def update_quiz(quiz_id: int, quiz_update: QuizUpdate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz: raise HTTPException(status_code=404, detail="Quiz not found")
    if quiz_update.title: quiz.title = quiz_update.title
    if quiz_update.description: quiz.description = quiz_update.description
    db.commit()
    db.refresh(quiz)
    return {"id": quiz.id, "title": quiz.title, "description": quiz.description, "question_count": len(quiz.questions)}

@app.delete("/admin/quizzes/{quiz_id}")
def delete_quiz(quiz_id: int, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz: raise HTTPException(status_code=404, detail="Quiz not found")
    db.delete(quiz)
    db.commit()
    return {"message": "Quiz deleted successfully"}

@app.post("/admin/quizzes/{quiz_id}/questions", response_model=dict)
def add_question(quiz_id: int, question: QuestionCreate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz: raise HTTPException(status_code=404, detail="Quiz not found")
    new_question = Question(quiz_id=quiz_id, question_text=question.question_text, options=question.options, correct_answer=question.correct_answer, question_number=question.question_number)
    db.add(new_question)
    db.commit()
    db.refresh(new_question)
    return {"id": new_question.id, "question": new_question.question_text, "options": new_question.options, "correct_answer": new_question.correct_answer}

@app.put("/admin/questions/{question_id}", response_model=dict)
def update_question(question_id: int, question_update: QuestionUpdate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    question = db.query(Question).filter(Question.id == question_id).first()
    if not question: raise HTTPException(status_code=404, detail="Question not found")
    if question_update.question_text: question.question_text = question_update.question_text
    if question_update.options: question.options = question_update.options
    if question_update.correct_answer: question.correct_answer = question_update.correct_answer
    if question_update.question_number: question.question_number = question_update.question_number
    db.commit()
    db.refresh(question)
    return {"id": question.id, "question": question.question_text, "options": question.options, "correct_answer": question.correct_answer}

@app.delete("/admin/questions/{question_id}")
def delete_question(question_id: int, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    question = db.query(Question).filter(Question.id == question_id).first()
    if not question: raise HTTPException(status_code=404, detail="Question not found")
    db.delete(question)
    db.commit()
    return {"message": "Question deleted successfully"}

@app.get("/admin/submissions")
def get_all_submissions(quiz_id: Optional[int] = None, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    query = db.query(QuizSubmission)
    if quiz_id: query = query.filter(QuizSubmission.quiz_id == quiz_id)
    submissions = query.all()
    return [{"id": s.id, "user": {"id": s.user.id, "username": s.user.username, "email": s.user.email}, "quiz_title": s.quiz.title, "score": s.score, "correct_count": s.correct_count, "total_questions": s.total_questions, "submitted_at": s.submitted_at.isoformat()} for s in submissions]

@app.get("/health")
def health_check():
    return {"status": "ok"}