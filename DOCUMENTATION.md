# 📚 Tài liệu Hệ thống Quiz App - Giải thích Chi tiết Từng Đoạn Code

## Mục lục
1. [Backend - Cơ sở dữ liệu](#backend---cơ-sở-dữ-liệu)
2. [Backend - Models (ORM)](#backend---models-orm)
3. [Backend - Authentication Utilities](#backend---authentication-utilities)
4. [Backend - API Endpoints](#backend---api-endpoints)
5. [Frontend - React Components](#frontend---react-components)
6. [Frontend - Tệp và Cấu Trúc](#frontend---tệp-và-cấu-trúc)
7. [Frontend - Configuration](#frontend---configuration)
8. [Architecture & Security](#-sơ-đồ-architecture)

---

## Backend - Cơ sở dữ liệu

### 📁 File: `backend/database.py`

```python
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

DATABASE_URL = "sqlite:///./quiz_app.db"
```

**Giải thích:**
- **`DATABASE_URL`**: Kết nối cơ sở dữ liệu SQLite với đường dẫn `./quiz_app.db`
  - SQLite là database nhẹ, lưu dữ liệu trong 1 file
  - Phù hợp cho ứng dụng nhỏ/trung bình

```python
engine = create_engine(
    DATABASE_URL, connect_args={"check_same_thread": False}
)
```

**Giải thích:**
- **`engine`**: Là object kết nối giữa Python và SQLite
- **`check_same_thread: False`**: Cho phép nhiều thread truy cập database cùng lúc
  - Cần thiết cho FastAPI xử lý multiple requests đồng thời

```python
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
```

**Giải thích:**
- **`SessionLocal`**: Factory để tạo database sessions
- **`autocommit=False`**: Phải manual `commit()` để lưu thay đổi
- **`autoflush=False`**: Không tự động flush (đồng bộ) dữ liệu trước khi query
  - Kiểm soát chặt chẽ hơn khi lưu dữ liệu

```python
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

**Giải thích:**
- **`Base`**: Lớp cơ sở cho tất cả ORM models
- **`get_db()`**: Dependency injection function cho FastAPI
  - `yield` chia sẻ session: tạo trước endpoint, đóng sau endpoint
  - **Ứng dụng**: Cho phép tất cả endpoints tự động nhận database session

---

## Backend - Models (ORM)

### 📁 File: `backend/models.py`

#### 1. User Model

```python
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    full_name = Column(String, nullable=True)
    is_admin = Column(Boolean, default=False)
    created_at = Column(DateTime, default=func.now())

    submissions = relationship("QuizSubmission", back_populates="user")
```

**Giải thích:**
- **Bảng `users`) lưu thông tin đăng nhập/tài khoản
  - `username`, `email`: Unique (không trùng lặp), có index để tìm kiếm nhanh
  - `hashed_password`: Mật khẩu đã mã hóa (không lưu plaintext)
  - `is_admin`: Phân quyền (admin có thể quản lý quizzes)
  - `created_at`: Timestamp tự động khi tạo record
  - `submissions`: Relationship -> liên kết tới bài submit của user

**Ứng dụng**: Quản lý tài khoản user, phân quyền admin

---

#### 2. Quiz Model

```python
class Quiz(Base):
    __tablename__ = "quizzes"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, index=True)
    description = Column(Text, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    questions = relationship("Question", back_populates="quiz", cascade="all, delete-orphan")
    submissions = relationship("QuizSubmission", back_populates="quiz", cascade="all, delete-orphan")
    creator = relationship("User")
```

**Giải thích:**
- **Bảng `quizzes`**: Lưu danh sách các đề thi
  - `title`: Tên đề thi (có index để tìm nhanh)
  - `description`: Mô tả đề thi
  - `created_by`: Foreign Key -> liên kết tới user tạo
  - `updated_at`: Tự động cập nhật khi sửa
  - **`cascade="all, delete-orphan"`**: Khi xóa quiz → xóa toàn bộ questions + submissions liên quan
    - `delete-orphan`: Xóa những records con không còn parent

**Ứng dụng**: Lưu metadata của các bài quiz, quản lý sở hữu

---

#### 3. Question Model

```python
class Question(Base):
    __tablename__ = "questions"

    id = Column(Integer, primary_key=True, index=True)
    quiz_id = Column(Integer, ForeignKey("quizzes.id"))
    question_text = Column(Text)
    options = Column(JSON)  # ["Option 1", "Option 2", "Option 3", "Option 4"]
    correct_answer = Column(String)
    question_number = Column(Integer)  # Thứ tự câu hỏi

    quiz = relationship("Quiz", back_populates="questions")
    answers = relationship("QuestionAnswer", back_populates="question", cascade="all, delete-orphan")
```

**Giải thích:**
- **Bảng `questions`**: Lưu câu hỏi của quiz
  - `quiz_id`: Foreign Key -> thuộc quiz nào
  - `question_text`: Nội dung câu hỏi
  - `options`: JSON array chứa các lựa chọn trả lời
  - `correct_answer`: Đáp án đúng (string)
  - `question_number`: Thứ tự hiển thị câu hỏi (1, 2, 3...)

**Ứng dụng**: Lưu nội dung câu hỏi trắc nghiệm

---

#### 4. QuizSubmission Model

```python
class QuizSubmission(Base):
    __tablename__ = "quiz_submissions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    quiz_id = Column(Integer, ForeignKey("quizzes.id"))
    score = Column(Integer)  # 0-10 scale
    correct_count = Column(Integer)
    total_questions = Column(Integer)
    submitted_at = Column(DateTime, default=func.now())

    user = relationship("User", back_populates="submissions")
    quiz = relationship("Quiz", back_populates="submissions")
    answers = relationship("QuestionAnswer", back_populates="submission", cascade="all, delete-orphan")
```

**Giải thích:**
- **Bảng `quiz_submissions`**: Lưu lịch sử submit bài quiz của mỗi user
  - `user_id`, `quiz_id`: Foreign Keys -> liên kết user và quiz
  - `score`: Điểm 0-10
  - `correct_count`: Số câu trả lời đúng
  - `total_questions`: Tổng số câu
  - `submitted_at`: Thời gian nộp bài
  - `answers`: Liên kết tới chi tiết trả lời từng câu

**Ứng dụng**: Theo dõi kết quả submit, lịch sử làm bài của user

---

#### 5. QuestionAnswer Model

```python
class QuestionAnswer(Base):
    __tablename__ = "question_answers"

    id = Column(Integer, primary_key=True, index=True)
    submission_id = Column(Integer, ForeignKey("quiz_submissions.id"))
    question_id = Column(Integer, ForeignKey("questions.id"))
    selected_answer = Column(String)
    is_correct = Column(Boolean)

    submission = relationship("QuizSubmission", back_populates="answers")
    question = relationship("Question", back_populates="answers")
```

**Giải thích:**
- **Bảng `question_answers`**: Lưu chi tiết trả lời của mỗi user cho từng câu
  - `submission_id`: Thuộc submission nào
  - `question_id`: Là câu hỏi nào
  - `selected_answer`: Câu trả lời mà user chọn
  - `is_correct`: True/False - có đúng không

**Ứng dụng**: Lưu lịch sử làm bài chi tiết, dùng để review kết quả

---

## Backend - Authentication Utilities

### 📁 File: `backend/utils.py`

#### 1. Password Hashing (Mã hóa mật khẩu)

```python
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def get_password_hash(password: str) -> str:
    """Hash a password using bcrypt"""
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain password against hashed password"""
    return pwd_context.verify(plain_password, hashed_password)
```

**Giải thích:**
- **BCrypt**: Thuật toán mã hóa mật khẩu 1 chiều (không thể giải mã>
  - **`get_password_hash()`**: Chuyển mật khẩu plaintext → hash (lưu vào DB)
  - **`verify_password()`**: So sánh mật khẩu nhập vào vs hash lưu trong DB
  - **Bảo mật**: Nếu DB bị leak, kẻ xấu không thể suy ra mật khẩu

**Ứng dụng**: Bảo mật mật khẩu user

---

#### 2. JWT Token (Xác thực người dùng)

```python
from jose import JWTError, jwt
from datetime import datetime, timedelta

SECRET_KEY = "your-secret-key-change-this-in-production"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create JWT access token"""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def verify_token(token: str) -> dict:
    """Verify JWT token and return payload"""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except JWTError:
        return None
```

**Giải thích:**
- **JWT (JSON Web Token)**: Token xác thực không cần lưu trạng thái trên server
  - `SECRET_KEY`: Mã bí mật để ký token (⚠️ THAY ĐỔI trong production!)
  - **`create_access_token()`**:
    - Nhận `data` (ví dụ: `{"sub": user_id, "username": "admin"}`)
    - Thêm `exp` (thời gian hết hạn - 30 phút từ giờ)
    - Ký token bằng SECRET_KEY
    - Return token string để gửi cho client
  - **`verify_token()`**:
    - Xác minh chữ ký token (kiểm tra có bị sửa không)
    - Kiểm tra hết hạn (`exp`)
    - Return payload hoặc None nếu invalid

**Flow**:
1. User login → server tạo JWT token
2. Client lưu token vào localStorage
3. Mỗi request → gửi token trong header `Authorization: Bearer <token>`
4. Server verify token → lấy user_id từ payload

**Ứng dụng**: Xác thực user stateless (không cần session trên server)

---

## Backend - API Endpoints

### 📁 File: `backend/main.py`

#### 1. Khởi tạo ứng dụng và demo data

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Create tables
Base.metadata.create_all(bind=engine)

def init_demo_data():
    """Initialize demo data (admin user, sample quiz, questions)"""
    db = SessionLocal()
    try:
        # Tạo admin user nếu chưa tồn tại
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
        
        # Tạo user demo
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
        
        # Tạo quiz demo với các câu hỏi
        demo_quiz = db.query(Quiz).filter(Quiz.title == "Trắc Nghiệm Công Nghệ").first()
        if not demo_quiz:
            demo_quiz = Quiz(
                title="Trắc Nghiệm Công Nghệ",
                description="Kiểm tra kiến thức về React, FastAPI",
                created_by=admin.id
            )
            db.add(demo_quiz)
            db.flush()
            
            # Thêm 5 câu hỏi mẫu
            questions_data = [
                {"question_text": "React là thư viện của ngôn ngữ nào?", 
                 "options": ["Python", "JavaScript", "Java", "C#"], 
                 "correct_answer": "JavaScript", 
                 "question_number": 1},
                # ... more questions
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
```

**Giải thích:**
- **`Base.metadata.create_all()`**: Tạo tất cả tables nếu chưa tồn tại
- **`init_demo_data()`**: Tải dữ liệu mẫu (admin, user demo, 5 câu hỏi)
  - Kiểm tra `if not exists` → tránh duplicate khi restart server
- **CORS Middleware**: Cho phép frontend (port khác) truy cập API

---

#### 2. Authentication Models (Pydantic)

```python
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
    class Config:
        from_attributes = True
```

**Giải thích:**
- **Pydantic Models**: Validate incoming request data và format response
  - `RegisterRequest`: Dữ liệu đăng ký (username, email, password)
  - `LoginRequest`: Thông tin đăng nhập
  - `TokenResponse`: Response trả về token + user info
  - `from_attributes=True`: Cho phép convert SQLAlchemy ORM model → dict

**Ứng dụng**: Validate API request/response, OpenAPI auto documentation

---

#### 3. Quiz Submission Models

```python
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
```

**Giải thích:**
- `AnswerItem`: Một câu trả lời (question_id + selected_answer)
- `SubmitRequest`: User nộp bài gồm quiz_id + list answers
- `SubmissionResponse`: Response kết quả (điểm, đáp án đúng/sai)

---

#### 4. Authentication Helper Functions

```python
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

security = HTTPBearer()

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
) -> User:
    """Tự động lấy và xác thực Token"""
    token = credentials.credentials
    payload = verify_token(token)
    
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token"
        )
    
    user_id = payload.get("sub")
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
```

**Giải thích:**
- **`HTTPBearer()`**: FastAPI security middleware để extract token từ header
- **`get_current_user`**: Dependency injection function
  - Tự động extract token từ header `Authorization: Bearer <token>`
  - Verify token → lấy user từ DB
  - Nếu invalid → return 401 Unauthorized
  - Được dùng: `@app.get("/endpoint", current_user: User = Depends(get_current_user))`
- **`require_admin`**: Kiểm tra quyền admin
  - Nếu user không phải admin → 403 Forbidden

**Ứng dụng**: Xác thực user + phân quyền

---

#### 5. Register & Login Endpoints

```python
@app.post("/register", response_model=TokenResponse)
def register(request: RegisterRequest, db: Session = Depends(get_db)):
    # Kiểm tra username/email đã tồn tại
    existing_user = db.query(User).filter(
        (User.username == request.username) | (User.email == request.email)
    ).first()
    if existing_user: 
        raise HTTPException(status_code=400, detail="Username or email already exists")
    
    # Tạo user mới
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
    
    # Tạo JWT token
    access_token = create_access_token(data={"sub": str(new_user.id), "username": new_user.username})
    return {
        "access_token": access_token, 
        "token_type": "bearer", 
        "user": {"id": new_user.id, "username": new_user.username, "email": new_user.email, "is_admin": new_user.is_admin}
    }

@app.post("/login", response_model=TokenResponse)
def login(request: LoginRequest, db: Session = Depends(get_db)):
    # Tìm user
    user = db.query(User).filter(User.username == request.username).first()
    
    # Kiểm tra mật khẩu
    if not user or not verify_password(request.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Tạo token
    access_token = create_access_token(data={"sub": str(user.id), "username": user.username})
    return {
        "access_token": access_token, 
        "token_type": "bearer", 
        "user": {"id": user.id, "username": user.username, "email": user.email, "is_admin": user.is_admin}
    }
```

**Giải thích:**
- **`POST /register`**: Đăng ký user mới
  1. Kiểm tra username/email độc nhất
  2. Hash mật khẩu
  3. Tạo user record
  4. Tạo JWT token → trả về
- **`POST /login`**: Đăng nhập
  1. Tìm user theo username
  2. Kiểm tra mật khẩu
  3. Tạo JWT token → trả về

**Flow**:
```
User nhập username/password
    ↓
POST /register hoặc /login
    ↓
Server verify → tạo JWT token
    ↓
Client nhận token + user info
    ↓
Client lưu token vào localStorage
```

---

#### 6. Quiz Endpoints

```python
@app.get("/quizzes")
def get_quizzes(db: Session = Depends(get_db)):
    """Lấy danh sách tất cả quizzes"""
    quizzes = db.query(Quiz).all()
    return [{"id": q.id, "title": q.title, "description": q.description, "question_count": len(q.questions)} for q in quizzes]

@app.get("/quizzes/{quiz_id}")
def get_quiz(quiz_id: int, db: Session = Depends(get_db)):
    """Lấy chi tiết quiz + questions"""
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz: 
        raise HTTPException(status_code=404, detail="Quiz not found")
    
    return {
        "id": quiz.id, 
        "title": quiz.title, 
        "description": quiz.description, 
        "questions": [
            {"id": q.id, "question": q.question_text, "options": q.options, "question_number": q.question_number} 
            for q in sorted(quiz.questions, key=lambda x: x.question_number)
        ]
    }
```

**Giải thích:**
- **`GET /quizzes`**: Lấy danh sách quiz (ko yêu cầu auth)
  - Return: id, title, description, question_count
- **`GET /quizzes/{quiz_id}`**: Lấy chi tiết quiz + danh sách câu hỏi
  - Sắp xếp questions theo `question_number`
  - ⚠️ Không return `correct_answer` (giấu đáp án khỏi client)

**Ứng dụng**: Hiển thị danh sách quiz, bắt đầu quiz

---

#### 7. Submit Quiz & Scoring

```python
@app.post("/submit", response_model=SubmissionResponse)
def submit_quiz(data: SubmitRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """User nộp bài quiz"""
    
    # Kiểm tra quiz tồn tại
    quiz = db.query(Quiz).filter(Quiz.id == data.quiz_id).first()
    if not quiz: 
        raise HTTPException(status_code=404, detail="Quiz not found")
    
    # Chuẩn bị để tính điểm
    correct_count, details = 0, []
    submitted_answers = {ans.question_id: ans.selected_answer for ans in data.answers}
    questions = db.query(Question).filter(Question.quiz_id == data.quiz_id).all()
    
    # Duyệt từng câu hỏi để so sánh đáp án
    for q in sorted(questions, key=lambda x: x.question_number):
        selected = submitted_answers.get(q.id, "[⚠️ Chưa chọn đáp án]")
        is_correct = (selected == q.correct_answer)
        if is_correct: 
            correct_count += 1
        
        details.append({
            "question_id": q.id, 
            "selected_answer": selected, 
            "correct_answer": q.correct_answer, 
            "is_correct": is_correct
        })
    
    # Tính điểm (0-10)
    total_questions = len(questions)
    score = round((correct_count / total_questions) * 10, 2) if total_questions > 0 else 0
    
    # Lưu submission vào DB
    submission = QuizSubmission(
        user_id=current_user.id, 
        quiz_id=quiz.id, 
        score=score, 
        correct_count=correct_count, 
        total_questions=total_questions
    )
    db.add(submission)
    db.flush()
    db.refresh(submission)
    
    # Lưu chi tiết trả lời từng câu
    for detail in details:
        answer = QuestionAnswer(
            submission_id=submission.id, 
            question_id=detail["question_id"], 
            selected_answer=detail["selected_answer"], 
            is_correct=detail["is_correct"]
        )
        db.add(answer)
    
    db.commit()
    
    return {
        "correct_count": correct_count, 
        "total_questions": total_questions, 
        "score": score, 
        "details": details
    }
```

**Giải thích:**
- **Flow**:
  1. Nhận data: `quiz_id` + danh sách `answers`
  2. Kiểm tra quiz tồn tại
  3. Với mỗi câu hỏi:
     - So sánh user's answer vs correct_answer
     - Tính is_correct
  4. Tính tổng điểm: `(correct / total) × 10`
  5. Lưu submission + chi tiết trả lời vào DB
  6. Return kết quả (điểm, chi tiết)

**Ứng dụng**: Chấm bài, lưu kết quả

---

#### 8. Admin Endpoints (Quản lý Quiz)

```python
@app.post("/admin/quizzes", response_model=dict)
def create_quiz(quiz: QuizCreate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Admin tạo quiz mới"""
    new_quiz = Quiz(
        title=quiz.title, 
        description=quiz.description, 
        created_by=current_user.id
    )
    db.add(new_quiz)
    db.commit()
    db.refresh(new_quiz)
    
    # Thêm questions (nếu có)
    for q_data in quiz.questions:
        new_question = Question(
            quiz_id=new_quiz.id, 
            question_text=q_data.question_text, 
            options=q_data.options, 
            correct_answer=q_data.correct_answer, 
            question_number=q_data.question_number
        )
        db.add(new_question)
    if quiz.questions:
        db.commit()
    
    return {"id": new_quiz.id, "title": new_quiz.title, "description": new_quiz.description}

@app.post("/admin/quizzes/{quiz_id}/questions", response_model=dict)
def add_question(quiz_id: int, question: QuestionCreate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Admin thêm câu hỏi vào quiz"""
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz: 
        raise HTTPException(status_code=404, detail="Quiz not found")
    
    new_question = Question(
        quiz_id=quiz_id, 
        question_text=question.question_text, 
        options=question.options, 
        correct_answer=question.correct_answer, 
        question_number=question.question_number
    )
    db.add(new_question)
    db.commit()
    db.refresh(new_question)
    
    return {"id": new_question.id, "question": new_question.question_text, "options": new_question.options}

@app.put("/admin/quizzes/{quiz_id}", response_model=dict)
def update_quiz(quiz_id: int, quiz_update: QuizUpdate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Admin sửa thông tin quiz"""
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz: 
        raise HTTPException(status_code=404, detail="Quiz not found")
    
    if quiz_update.title: 
        quiz.title = quiz_update.title
    if quiz_update.description: 
        quiz.description = quiz_update.description
    
    db.commit()
    db.refresh(quiz)
    
    return {"id": quiz.id, "title": quiz.title, "description": quiz.description}

@app.delete("/admin/quizzes/{quiz_id}")
def delete_quiz(quiz_id: int, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Admin xóa quiz"""
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz: 
        raise HTTPException(status_code=404, detail="Quiz not found")
    
    db.delete(quiz)
    db.commit()
    
    return {"message": "Quiz deleted successfully"}

@app.put("/admin/questions/{question_id}", response_model=dict)
def update_question(question_id: int, question_update: QuestionUpdate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Admin sửa câu hỏi"""
    question = db.query(Question).filter(Question.id == question_id).first()
    if not question: 
        raise HTTPException(status_code=404, detail="Question not found")
    
    if question_update.question_text: 
        question.question_text = question_update.question_text
    if question_update.options: 
        question.options = question_update.options
    if question_update.correct_answer: 
        question.correct_answer = question_update.correct_answer
    
    db.commit()
    db.refresh(question)
    return {"id": question.id, "question": question.question_text}

@app.delete("/admin/questions/{question_id}")
def delete_question(question_id: int, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Admin xóa câu hỏi"""
    question = db.query(Question).filter(Question.id == question_id).first()
    if not question: 
        raise HTTPException(status_code=404, detail="Question not found")
    
    db.delete(question)
    db.commit()
    return {"message": "Question deleted successfully"}

@app.get("/admin/submissions")
def get_all_submissions(quiz_id: Optional[int] = None, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Admin xem tất cả submissions"""
    query = db.query(QuizSubmission)
    if quiz_id: 
        query = query.filter(QuizSubmission.quiz_id == quiz_id)
    
    submissions = query.all()
    return [
        {
            "id": s.id, 
            "user": {"id": s.user.id, "username": s.user.username}, 
            "quiz_title": s.quiz.title, 
            "score": s.score, 
            "correct_count": s.correct_count, 
            "submitted_at": s.submitted_at.isoformat()
        } 
        for s in submissions
    ]
```

**Giải thích:**
- **CRUD Quiz**: Create (POST), Read (GET), Update (PUT), Delete (DELETE)
  - Yêu cầu auth + admin role
  - Nếu delete quiz → tự động xóa questions + submissions (cascade)

| Endpoint | Phương thức | Chức năng |
|----------|-----------|---------|
| `/admin/quizzes` | POST | Tạo quiz mới |
| `/admin/quizzes/{id}` | PUT | Sửa thông tin quiz |
| `/admin/quizzes/{id}` | DELETE | Xóa quiz |
| `/admin/quizzes/{id}/questions` | POST | Thêm câu hỏi |
| `/admin/questions/{id}` | PUT | Sửa câu hỏi |
| `/admin/questions/{id}` | DELETE | Xóa câu hỏi |
| `/admin/submissions` | GET | Xem tất cả kết quả submit |

---

## Frontend - React Components

### 📁 File: `frontend/src/App.jsx`

#### 1. State Management (Quản lý trạng thái)

```javascript
const [user, setUser] = useState(null);
const [token, setToken] = useState(localStorage.getItem("token") || null);
const [authPage, setAuthPage] = useState("login");
const [authLoading, setAuthLoading] = useState(false);
const [authError, setAuthError] = useState("");

const [questions, setQuestions] = useState([]);
const [answers, setAnswers] = useState({});
const [result, setResult] = useState(null);
const [loading, setLoading] = useState(false);
const [quizStarted, setQuizStarted] = useState(false);
const [quizzes, setQuizzes] = useState([]);
const [selectedQuizId, setSelectedQuizId] = useState(null);

const [adminTab, setAdminTab] = useState("quizzes");
const [submissions, setSubmissions] = useState([]);
const [newQuizTitle, setNewQuizTitle] = useState("");
const [newQuizDesc, setNewQuizDesc] = useState("");
const [initialized, setInitialized] = useState(false);
```

**Giải thích:**
- **Auth states**:
  - `user`: Thông tin đăng nhập user (id, username, email, is_admin)
  - `token`: JWT token từ localStorage
  - `authPage`: "login" hoặc "register"
  - `authLoading`, `authError`: Loading + error message

- **Quiz states**:
  - `quizzes`: Danh sách quiz từ server
  - `selectedQuizId`: Quiz mà user chọn
  - `quizStarted`: User đã bắt đầu làm bài?
  - `questions`: Danh sách câu hỏi của quiz hiện tại
  - `answers`: Object lưu user's answers: `{question_id: selected_answer}`
  - `result`: Kết quả sau khi nộp bài

- **Admin states**:
  - `adminTab`: Tab nào active (quizzes, submissions)
  - `submissions`: Danh sách kết quả submit
  - `newQuizTitle`, `newQuizDesc`: Dữ liệu form tạo quiz

- **Khác**:
  - `initialized`: Đã load token từ localStorage?

---

#### 2. Lifecycle Hooks

```javascript
useEffect(() => {
    const storedToken = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");
    if (storedToken && storedUser) {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
    }
    setInitialized(true);
}, []);

useEffect(() => {
    if (initialized && user && token && !user.is_admin) {
        fetchQuizzes();
    }
}, [initialized, user, token]);
```

**Giải thích:**
- **Lifecycle 1** (`[]` - run once):
  - Khi app load → kiểm tra localStorage có token?
  - Nếu có → restore user session (user không cần đăng nhập lại)
  - Set `initialized = true`

- **Lifecycle 2** (`[initialized, user, token]`):
  - Khi `initialized` hoặc `user` thay đổi
  - Nếu là regular user (not admin) → tải danh sách quiz

**Ứng dụng**: Auto-login từ localStorage, tải quiz list

---

#### 3. Login & Register

```javascript
const handleLogin = async (username, password) => {
    setAuthLoading(true); 
    setAuthError("");
    
    try {
        const response = await fetch(`${API_BASE_URL}/login`, {
            method: "POST", 
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password })
        });
        
        if (!response.ok) 
            throw new Error("Tên đăng nhập hoặc mật khẩu sai");
        
        const data = await response.json();
        setToken(data.access_token); 
        setUser(data.user);
        localStorage.setItem("token", data.access_token);
        localStorage.setItem("user", JSON.stringify(data.user));
    } catch (error) { 
        setAuthError(error.message); 
    } 
    finally { 
        setAuthLoading(false); 
    }
};

const handleRegister = async (username, email, password, confirmPassword, fullName) => {
    setAuthLoading(true); 
    setAuthError("");
    
    if (password !== confirmPassword) { 
        setAuthError("Mật khẩu không khớp"); 
        setAuthLoading(false); 
        return; 
    }
    
    if (password.length < 6) { 
        setAuthError("Mật khẩu phải có ít nhất 6 ký tự"); 
        setAuthLoading(false); 
        return; 
    }
    
    try {
        const response = await fetch(`${API_BASE_URL}/register`, {
            method: "POST", 
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, email, password, full_name: fullName })
        });
        
        if (!response.ok) 
            throw new Error("Tên đăng nhập hoặc email đã tồn tại");
        
        const data = await response.json();
        setToken(data.access_token); 
        setUser(data.user);
        localStorage.setItem("token", data.access_token);
        localStorage.setItem("user", JSON.stringify(data.user));
    } catch (error) { 
        setAuthError(error.message); 
    } 
    finally { 
        setAuthLoading(false); 
    }
};
```

**Giải thích:**
- **`handleLogin()`**:
  1. POST request tới `/login` với username/password
  2. Nếu ok → lưu token + user vào state + localStorage
  3. Nếu error → hiển thị error message
  4. Finally → set loading = false

- **`handleRegister()`**:
  1. Validate: password trùng khớp + >= 6 ký tự
  2. POST request tới `/register`
  3. Nếu ok → lưu token + user (tự động login)
  4. Nếu error → hiển thị error message

**Ứng dụng**: Xác thực user, lưu session

---

#### 4. Logout

```javascript
const handleLogout = () => {
    setUser(null); 
    setToken(null);
    localStorage.removeItem("token"); 
    localStorage.removeItem("user");
    setQuizStarted(false); 
    setResult(null); 
    setAnswers({}); 
    setAdminTab("quizzes");
};
```

**Giải thích:**
- Clear tất cả user data khỏi state + localStorage
- Reset quiz state (về login screen)

---

#### 5. Token Error Handling

```javascript
const handleTokenError = (error) => {
    if (error?.detail === "Invalid token" || error?.detail === "Not authenticated") {
        alert("❌ Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.");
        handleLogout();
        return true;
    }
    return false;
};

const getAuthHeaders = () => {
    if (!token) {
        alert("Lỗi: Không tìm thấy token. Vui lòng đăng nhập lại.");
        handleLogout();
        return null;
    }
    return { "Authorization": `Bearer ${token}` };
};
```

**Giải thích:**
- **`handleTokenError()`**: Kiểm tra response có "Invalid token"?
  - Nếu yes → auto logout + show alert
- **`getAuthHeaders()`**: Return object header chứa token
  - Format: `Authorization: Bearer <token>`
  - Nếu không có token → logout

**Ứng dụng**: Xử lý token hết hạn, tự động re-login

---

#### 6. Fetch Quizzes & Submissions

```javascript
const fetchQuizzes = async () => {
    const headers = getAuthHeaders();
    if (!headers) return;
    
    setLoading(true);
    try {
        const response = await fetch(`${API_BASE_URL}/quizzes`, { headers });
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            if (handleTokenError(errorData)) return;
            return;
        }
        setQuizzes(await response.json());
    } catch (error) { 
        console.error(error); 
    } 
    finally { 
        setLoading(false); 
    }
};

const fetchSubmissions = async () => {
    const headers = getAuthHeaders();
    if (!headers) return;
    
    setLoading(true);
    try {
        const response = await fetch(`${API_BASE_URL}/admin/submissions`, { headers });
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            if (handleTokenError(errorData)) return;
            return;
        }
        setSubmissions(await response.json());
    } catch (error) { 
        console.error(error); 
    } 
    finally { 
        setLoading(false); 
    }
};
```

**Giải thích:**
- **`fetchQuizzes()`**:
  1. GET `/quizzes` với auth headers
  2. Nếu error → kiểm tra token
  3. Nếu ok → set state quizzes

- **`fetchSubmissions()`** (admin only):
  1. GET `/admin/submissions` với auth
  2. Set state submissions

---

#### 7. Start Quiz

```javascript
const handleStartQuiz = async () => {
    const headers = getAuthHeaders();
    if (!headers) return;
    
    setLoading(true);
    try {
        const res = await fetch(`${API_BASE_URL}/quizzes/${selectedQuizId}`, { headers });
        if (!res.ok) {
            const errorData = await res.json().catch(() => ({}));
            if (handleTokenError(errorData)) return;
            alert("Không thể tải đề thi");
            return;
        }
        const data = await res.json();
        setQuestions(data.questions); 
        setQuizStarted(true);
    } catch (err) { 
        alert("Không thể kết nối đến máy chủ!"); 
    } 
    finally { 
        setLoading(false); 
    }
};
```

**Giải thích:**
- Fetch quiz details (câu hỏi) từ server
- Set `quizStarted = true` → hiển thị form trả lời

---

#### 8. Handle Answer Selection

```javascript
const handleOptionChange = (questionId, option) => 
    setAnswers({ ...answers, [questionId]: option });
```

**Giải thích:**
- User chọn option → update state `answers`
- Object format: `{question_1: "Option A", question_2: "Option B"}`

---

#### 9. Submit Quiz

```javascript
const handleSubmit = async () => {
    const headers = getAuthHeaders();
    if (!headers) return;
    
    const formattedAnswers = Object.keys(answers).map((qId) => ({ 
        question_id: parseInt(qId), 
        selected_answer: answers[qId] 
    }));
    
    if (formattedAnswers.length < questions.length && 
        !window.confirm("Bạn chưa làm hết. Vẫn nộp bài?")) 
        return;
    
    try {
        const response = await fetch(`${API_BASE_URL}/submit`, {
            method: "POST", 
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify({ 
                quiz_id: selectedQuizId, 
                answers: formattedAnswers 
            }),
        });
        
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            if (handleTokenError(errorData)) return;
            alert("Không thể nộp bài. Vui lòng thử lại.");
            return;
        }
        
        setResult(await response.json());
    } catch (error) { 
        alert("Không thể kết nối đến máy chủ!"); 
    }
};
```

**Giải thích:**
- Chuyển format answers: `{question_id: selected_answer}` array
- Kiểm tra user có làm hết bài? (confirm nếu chưa)
- POST `/submit` với quiz_id + answers
- Nếu ok → set state result (hiển thị kết quả)

---

#### 10. Admin - Create Quiz

```javascript
const handleCreateQuiz = async (e) => {
    const headers = getAuthHeaders();
    if (!headers) return;
    
    e.preventDefault();
    
    if (!newQuizTitle.trim()) {
        alert("Vui lòng nhập tên đề thi");
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE_URL}/admin/quizzes`, {
            method: "POST",
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify({
                title: newQuizTitle,
                description: newQuizDesc,
            }),
        });
        
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            if (handleTokenError(errorData)) return;
            alert("Không thể tạo đề thi");
            return;
        }
        
        alert("Đề thi đã được tạo!");
        setNewQuizTitle("");
        setNewQuizDesc("");
        // Reload quizzes list
    } catch (error) {
        alert("Lỗi khi tạo đề thi");
    }
};
```

**Giải thích:**
- Validate title không empty
- POST `/admin/quizzes` với title + description
- Nếu ok → reset form, reload quizzes

---

## Frontend - Tệp và Cấu Trúc

### 📁 File: `frontend/src/main.jsx`

```javascript
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

**Giải thích:**
- **Entry point của ứng dụng React**
- `StrictMode`: Chế độ kiểm tra lỗi (development only)
  - Giúp phát hiện các vấn đề tiềm ẩn như:
    - Component render 2 lần
    - Deprecated lifecycle methods
    - Legacy API usage
- `createRoot()`: Tạo root React element
  - Gắn App component vào DOM node `<div id="root">` (trong index.html)
- `import './index.css'`: Load global styles
- `import App from './App.jsx'`: Import component chính

**Ứng dụng**: Khởi động ứng dụng React từ DOM

---

### 📁 File: `frontend/src/index.css`

```css
:root {
  font-family: 'Inter', system-ui, Avenir, Helvetica, Arial, sans-serif;
  line-height: 1.5;
  font-weight: 400;
  color-scheme: light dark;
}

body {
  margin: 0;
  padding: 0;
  min-height: 100vh;
  background-color: #f3f4f6;
}
```

**Giải thích:**
- **Global CSS reset** - Áp dụng cho toàn bộ ứng dụng
- `:root`: Biến CSS global
  - `font-family`: Font chữ mặc định (Inter, system fonts)
  - `line-height`: Khoảng cách dòng (1.5 = 150%)
  - `color-scheme: light dark`: Hỗ trợ cả light và dark mode
- `body`: Reset margin/padding, min-height = 100vh (toàn màn hình)

**Ứng dụng**: Style toàn cục, reset browser defaults

---

### 📁 File: `frontend/src/App.css`

```css
/* ========== BIẾN MÀU SẮC (DEFAULT DARK MODE) ========== */
:root {
  --bg-color-main: #111827;
  --bg-color-app: #1f2937;
  --text-primary: #f3f4f6;
  --text-secondary: #a0aec0;
  --primary-accent: #3b82f6;
  --primary-accent-hover: #2563eb;
  --bg-card: #2d3748;
  --border-card: #4a5568;
  --bg-option: #1f2937;
  --border-option: #4a5568;
  --bg-option-hover: #374151;
  --color-correct: #10b981;
  --color-incorrect: #f43f5e;
  --color-warning: #f59e0b;
}

@media (prefers-color-scheme: light) {
  :root {
    --bg-color-main: #f3f4f6;
    --bg-color-app: #ffffff;
    --text-primary: #111827;
    --text-secondary: #4b5563;
    --bg-card: #f9fafb;
    --border-card: #e5e7eb;
    --bg-option: #ffffff;
    --border-option: #d1d5db;
    --bg-option-hover: #eff6ff;
  }
}

body {
  background-color: var(--bg-color-main);
  color: var(--text-primary);
  font-family: 'Inter', system-ui, -apple-system, sans-serif;
}

/* ========== WRAPPER & CONTAINERS ========== */
.main-wrapper {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px;
  box-sizing: border-box;
}

.center-wrapper {
  justify-content: center;
}

.app-container {
  width: 100%;
  max-width: 650px;
  padding: 30px;
  background-color: var(--bg-color-app);
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
  border-radius: 12px;
  box-sizing: border-box;
}

.admin-container {
  max-width: 1000px;
}

/* ========== HEADER NAVBAR ========== */
.top-navbar {
  width: 100%;
  max-width: 1000px;
  background: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%);
  color: white;
  padding: 15px 25px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-radius: 12px;
  margin-bottom: 25px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
  box-sizing: border-box;
}
```

**Giải thích:**

#### **CSS Variables (CSS Custom Properties)**
```css
:root {
  --bg-color-main: #111827;    /* Màu nền chính (dark) */
  --text-primary: #f3f4f6;     /* Màu chữ chính */
  --primary-accent: #3b82f6;   /* Màu nút/link chính */
  --color-correct: #10b981;    /* Màu xanh (đúng) */
  --color-incorrect: #f43f5e;  /* Màu đỏ (sai) */
  --color-warning: #f59e0b;    /* Màu vàng (cảnh báo) */
}

@media (prefers-color-scheme: light) {
  :root {
    /* Override colors cho light mode */
    --bg-color-main: #f3f4f6;
  }
}
```

**Ưu điểm**:
- Dễ dàng thay đổi màu toàn ứng dụng (1 chỗ = thay hết)
- Hỗ trợ dark mode tự động (dựa trên hệ thống)
- Sử dụng: `background-color: var(--bg-color-main);`

#### **Layout & Responsive**
```css
.main-wrapper {
  min-height: 100vh;           /* Chiều cao toàn màn hình */
  display: flex;               /* Layout flexbox */
  flex-direction: column;       /* Xếp dọc */
  align-items: center;         /* Canh giữa ngang */
  padding: 20px;              /* Khoảng cách xung quanh */
  box-sizing: border-box;     /* Tính padding vào width */
}

.app-container {
  width: 100%;                 /* Rộng 100% */
  max-width: 650px;           /* Nhưng tối đa 650px */
  padding: 30px;              /* Lề trong */
  background-color: var(--bg-color-app);
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);  /* Bóng đổ */
  border-radius: 12px;        /* Góc bo tròn */
}
```

**Ứng dụng**: 
- Style toàn ứng dụng (containers, colors, layout)
- Hỗ trợ dark mode tự động
- Responsive design

---

### 📁 File: `frontend/vite.config.js`

**Nội dung chuẩn**:
```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true
  }
})
```

**Giải thích:**
- **`defineConfig()`**: Hàm cấu hình Vite
- **`plugins:`**
  - `react()`: Plugin React JSX support
  - Tự động transform JSX thành React.createElement()
- **`server:`**
  - `port: 5173`: Chạy trên cổng 5173
  - `open: true`: Tự động mở trình duyệt khi khởi động
- **`build:`**: Cấu hình build production
  - Output folder: `dist/`
  - Minify code, split chunks

**Ứng dụng**: 
- Cấu hình dev server nhanh (Vite)
- Config React JSX
- Optimize build

---

## Frontend - Configuration

### 📁 File: `frontend/package.json`

```json
{
  "name": "frontend",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "lint": "eslint .",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@eslint/js": "^9.13.0",
    "@types/react": "^18.3.12",
    "@vitejs/plugin-react": "^4.3.3",
    "eslint": "^9.13.0",
    "vite": "^5.4.10"
  }
}
```

**Giải thích:**
| Phần | Ý nghĩa |
|------|---------|
| `"type": "module"` | Sử dụng ES6 modules (import/export) |
| `"dev"` script | `npm run dev` → chạy dev server (Vite) |
| `"build"` script | `npm run build` → build production |
| `react`, `react-dom` | Thư viện React (v18) |
| `vite` | Build tool nhanh (thay cho webpack) |
| `eslint` | Code linter (kiểm tra lỗi js) |

**Dependencies**:
- **React 18.3**: UI library
- **Vite 5.4**: Build tool + dev server (rất nhanh)
- **ESLint**: Linter kiểm tra code quality

---

### 📁 Frontend Folder Structure

```
frontend/
├── src/
│   ├── App.jsx              # Component chính (80% logic của app)
│   │                        # Chứa: State, API calls, Render UI
│   │                        # Sections: Login, Quiz, Admin Panel
│   │
│   ├── App.css              # Style cho App.jsx
│   │                        # CSS Variables, Containers, Navbar
│   │                        # Support Dark Mode
│   │
│   ├── main.jsx             # Entry Point
│   │                        # ReactDOM.createRoot()
│   │                        # Import App component
│   │
│   ├── index.css            # Global CSS Reset
│   │                        # Body, :root, font-family
│   │                        # Áp dụng cho toàn app
│   │
│   └── assets/              # Folder chứa ảnh
│       ├── logo.png (nếu có)
│       └── ...
│
├── public/                  # Static files
│   ├── index.html           # HTML chính
│   │                        # <div id="root"></div>
│   │                        # <script src="./src/main.jsx"></script>
│   └── favicon.ico
│
├── node_modules/            # Dependencies (npm install tạo)
│   ├── react/
│   ├── react-dom/
│   ├── vite/
│   └── ... (hàng trăm packages)
│
├── package.json             # Project metadata & dependencies
│
├── vite.config.js           # Vite configuration
│
├── eslint.config.js         # ESLint rules
│
└── .gitignore               # Ignore files khi push Git
```

**Mô tả từng file**:

| File | Chức năng |
|------|-----------|
| `App.jsx` | **Component chính** - Chứa toàn bộ logic app (login, quiz, admin) |
| `App.css` | Style cho App.jsx - CSS variables, layout, dark mode |
| `main.jsx` | **Entry Point** - Khởi động React app vào #root |
| `index.css` | Global CSS - Font, body reset, :root vars |
| `assets/` | Folder ảnh/icons (tuỳ chọn) |
| `public/` | HTML, favicon, static files |
| `package.json` | npm config & dependencies |
| `vite.config.js` | Vite development server config |
| `eslint.config.js` | Code quality linting rules |

---

### 🔄 Luồng React Component

```
main.jsx (Entry Point)
    ↓
index.html (#root div)
    ↓
App.jsx (Root Component)
    ├── State (useState)
    │   ├── Auth states (user, token, etc)
    │   ├── Quiz states (questions, answers, result)
    │   └── Admin states (submissions, adminTab)
    │
    ├── Effects (useEffect)
    │   ├── Auto-login from localStorage
    │   └── Fetch quizzes
    │
    ├── Functions (Handlers)
    │   ├── handleLogin()
    │   ├── handleRegister()
    │   ├── handleStartQuiz()
    │   ├── handleSubmit()
    │   └── ...
    │
    └── JSX Render
        ├── If not logged in → Login/Register form
        ├── If user → Quiz list & Quiz UI
        └── If admin → Admin Panel (tabs)

CSS (App.css)
    ├── :root variables (colors)
    ├── .app-container (layout)
    ├── .top-navbar (header)
    └── ...
```

---

### 💡 React Concepts Được Sử Dụng

| Concept | Vị trí | Ứng dụng |
|---------|--------|---------|
| **useState** | App.jsx (20+ states) | Quản lý state components |
| **useEffect** | App.jsx (2+ effects) | Side effects (fetch, localStorage) |
| **Hooks** | App.jsx | React functional components |
| **localStorage API** | handleLogin, handleLogout | Lưu token & user persistence |
| **Fetch API** | handleLogin, handleSubmit | Gọi API backend |
| **Conditional Rendering** | JSX in App.jsx | If user ? Quiz : Login |
| **Event Handlers** | onClick, onChange | Xử lý user interactions |
| **Props Drilling** | (Không dùng) | Component tree small → không cần Context |

---

### 🎨 CSS Architecture

```
index.css
├── Global reset
├── Font
└── Body background

App.css
├── :root CSS variables (colors)
│   ├── Dark mode (default)
│   ├── Light mode (@media)
│   ├── Colors (primary, correct, incorrect)
│   └── Sizes (max-width, padding)
│
├── .main-wrapper
│   ├── min-height: 100vh
│   ├── display: flex
│   └── align-items: center
│
├── .app-container
│   ├── max-width: 650px
│   ├── padding: 30px
│   ├── background: var(--bg-color-app)
│   └── box-shadow
│
├── .top-navbar
│   ├── Gradient background
│   ├── Flex layout
│   └── User info display
│
├── Form elements
│   ├── input, select, textarea
│   ├── button
│   └── ...
│
└── Quiz-specific
    ├── .quiz-container
    ├── .option-button
    ├── .result-correct (green)
    ├── .result-incorrect (red)
    └── ...
```

**CSS Variables dễ dàng thay đổi**:
```css
/* Một chỗ = thay hết ứng dụng */
:root {
  --primary-accent: #3b82f6;      /* Từ xanh */
  --primary-accent: #ff0000;      /* Sang đỏ */
}
```

---

## 📊 Sơ đồ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    QUIZ APP ARCHITECTURE                     │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  FRONTEND (React + Vite)          BACKEND (FastAPI + SQLAlchemy)
│  ┌──────────────────┐             ┌─────────────────────┐
│  │    App.jsx       │◄───API───►  │   main.py (API)     │
│  │  - Login/Register│ (REST)       │  - /login           │
│  │  - Quiz UI       │             │  - /register        │
│  │  - Admin Panel   │             │  - /quizzes         │
│  └──────────────────┘             │  - /submit          │
│         │                         │  - /admin/*         │
│         │ localStorage            └────────────┬────────┘
│         │ (token + user)                       │
│         └─────────────┬──────────────────────────┘
│                       │
│                    SQLite DB
│         ┌──────────────┼──────────────┐
│         │              │              │
│      users          quizzes       questions
│     (id, ...)    (id, title, ...)  (id, text, ...)
│         │              │              │
│         └──────────────┼──────────────┘
│                quiz_submissions
│            (user_id, quiz_id, ...)
│                question_answers
│        (submission_id, question_id, ...)
```

---

## 🔐 Security Features

| Feature | Cách thực hiện |
|---------|----------------|
| **Password Hash** | BCrypt (1-way encryption) |
| **Authentication** | JWT Token (stateless) |
| **Authorization** | Admin role check |
| **Token Expiry** | 30 phút |
| **CORS** | Allow all origins (development only) |
| **Secret Key** | ⚠️ Cần thay đổi trong production |

---

## 🚀 Deployment Checklist

- [ ] Thay đổi `SECRET_KEY` trong `utils.py`
- [ ] Chuyển database từ SQLite → PostgreSQL
- [ ] CORS: Thay `allow_origins=["*"]` → specific domain
- [ ] Sử dụng HTTPS (SSL/TLS)
- [ ] Environment variables cho database URL, secret key
- [ ] Rate limiting
- [ ] Error logging

---

## 📌 Tóm tắt Luồng Chính

### User Flow (Người dùng bình thường):
```
1. Đăng ký/Đăng nhập
   ↓
2. Nhận JWT token → lưu localStorage
   ↓
3. Xem danh sách quiz
   ↓
4. Chọn quiz → tải câu hỏi
   ↓
5. Trả lời câu hỏi
   ↓
6. Nộp bài → Server chấm điểm + lưu kết quả
   ↓
7. Xem kết quả (điểm, chi tiết)
```

### Admin Flow:
```
1. Đăng nhập với tài khoản admin
   ↓
2. Truy cập Admin Panel
   ↓
3. Tạo quiz mới / Thêm câu hỏi
   ↓
4. Sửa/Xóa quiz, câu hỏi
   ↓
5. Xem tất cả kết quả submit của users
```

---

## 📝 Ghi chú quan trọng

1. **Lưu token**: Frontend lưu JWT token trong localStorage
2. **Hết hạn**: Token hết hạn sau 30 phút → cần login lại
3. **Cascade delete**: Xóa quiz → tự động xóa questions + submissions
4. **Scoring**: Điểm = (đáp án đúng / tổng câu) × 10
5. **Demo data**: Tự động tạo khi server khởi động (user/admin/quiz mẫu)

---

**Tài liệu này giải thích toàn bộ cấu trúc và logic của Quiz App!** ✅
