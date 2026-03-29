# 📋 Hướng Dẫn Chỉnh Sửa & Thêm Tính Năng Quiz App

## Mục lục
1. [Yêu cầu Database](#yêu-cầu-database)
2. [Yêu cầu Backend](#yêu-cầu-backend)
3. [Yêu cầu Frontend](#yêu-cầu-frontend)
4. [Yêu cầu Report & Analytics](#yêu-cầu-report--analytics)
5. [Yêu cầu Bảo mật & Performance](#yêu-cầu-bảo-mật--performance)

---

## Yêu cầu Database

### 1. Thêm trường Category cho Quiz

**Yêu cầu**: Mỗi quiz phải thuộc một danh mục (ví dụ: React, Python, MySQL)

**Hướng dẫn thực hiện**:

#### Bước 1: Sửa Model (backend/models.py)

```python
# Thêm import
from sqlalchemy import Enum
import enum

# Tạo Enum class cho category
class QuizCategory(str, enum.Enum):
    REACT = "React"
    PYTHON = "Python"
    JAVASCRIPT = "JavaScript"
    MYSQL = "MySQL"
    FASTAPI = "FastAPI"
    OTHER = "Other"

# Sửa lớp Quiz
class Quiz(Base):
    __tablename__ = "quizzes"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, index=True)
    description = Column(Text, nullable=True)
    category = Column(Enum(QuizCategory), default=QuizCategory.OTHER)  # ✅ Thêm dòng này
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    questions = relationship("Question", back_populates="quiz", cascade="all, delete-orphan")
    submissions = relationship("QuizSubmission", back_populates="quiz", cascade="all, delete-orphan")
    creator = relationship("User")
```

#### Bước 2: Sửa Pydantic Model (backend/main.py)

```python
# Thêm enum import
from enum import Enum

# Tạo Enum cho Pydantic
class QuizCategoryEnum(str, Enum):
    REACT = "React"
    PYTHON = "Python"
    JAVASCRIPT = "JavaScript"
    MYSQL = "MySQL"
    FASTAPI = "FastAPI"
    OTHER = "Other"

# Sửa QuizCreate
class QuizCreate(BaseModel):
    title: str
    description: Optional[str] = None
    category: QuizCategoryEnum = QuizCategoryEnum.OTHER  # ✅ Thêm
    questions: List[QuestionCreate] = []

# Sửa QuizUpdate
class QuizUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[QuizCategoryEnum] = None  # ✅ Thêm
```

#### Bước 3: Sửa API Response (backend/main.py)

```python
# Sửa GET /quizzes
@app.get("/quizzes")
def get_quizzes(db: Session = Depends(get_db)):
    """Lấy danh sách tất cả quizzes"""
    quizzes = db.query(Quiz).all()
    return [
        {
            "id": q.id, 
            "title": q.title, 
            "description": q.description, 
            "category": q.category.value,  # ✅ Thêm
            "question_count": len(q.questions)
        } 
        for q in quizzes
    ]

# Sửa POST /admin/quizzes
@app.post("/admin/quizzes", response_model=dict)
def create_quiz(quiz: QuizCreate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    new_quiz = Quiz(
        title=quiz.title, 
        description=quiz.description, 
        category=quiz.category,  # ✅ Thêm
        created_by=current_user.id
    )
    db.add(new_quiz)
    db.commit()
    db.refresh(new_quiz)
    
    for q_data in quiz.questions:
        new_question = Question(...)
        db.add(new_question)
    if quiz.questions:
        db.commit()
    
    return {
        "id": new_quiz.id, 
        "title": new_quiz.title, 
        "description": new_quiz.description, 
        "category": new_quiz.category.value  # ✅ Thêm
    }
```

#### Bước 4: Frontend - Filter by Category (frontend/src/App.jsx)

```javascript
// Thêm state
const [selectedCategory, setSelectedCategory] = useState("All");
const [categories] = useState(["All", "React", "Python", "JavaScript", "MySQL", "FastAPI", "Other"]);

// Sửa fetchQuizzes để filter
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
        
        let allQuizzes = await response.json();
        
        // Filter by category
        if (selectedCategory !== "All") {
            allQuizzes = allQuizzes.filter(q => q.category === selectedCategory);
        }
        
        setQuizzes(allQuizzes);
    } catch (error) { 
        console.error(error); 
    } 
    finally { 
        setLoading(false); 
    }
};

// Render select dropdown trong UI
<select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
    {categories.map(cat => (
        <option key={cat} value={cat}>{cat}</option>
    ))}
</select>
```

---

### 2. Thêm Difficulty Level (Mức độ khó)

**Yêu cầu**: Mỗi question có mức độ khó (Easy, Medium, Hard)

**Hướng dẫn thực hiện**:

#### Bước 1: Sửa Question Model (backend/models.py)

```python
from enum import Enum

class DifficultyLevel(str, Enum):
    EASY = "Easy"
    MEDIUM = "Medium"
    HARD = "Hard"

class Question(Base):
    __tablename__ = "questions"

    id = Column(Integer, primary_key=True, index=True)
    quiz_id = Column(Integer, ForeignKey("quizzes.id"))
    question_text = Column(Text)
    options = Column(JSON)
    correct_answer = Column(String)
    question_number = Column(Integer)
    difficulty = Column(Enum(DifficultyLevel), default=DifficultyLevel.MEDIUM)  # ✅ Thêm

    quiz = relationship("Quiz", back_populates="questions")
    answers = relationship("QuestionAnswer", back_populates="question", cascade="all, delete-orphan")
```

#### Bước 2: Sửa Pydantic Model (backend/main.py)

```python
class DifficultyEnum(str, Enum):
    EASY = "Easy"
    MEDIUM = "Medium"
    HARD = "Hard"

class QuestionCreate(BaseModel):
    question_text: str
    options: List[str]
    correct_answer: str
    question_number: int
    difficulty: DifficultyEnum = DifficultyEnum.MEDIUM  # ✅ Thêm

class QuestionUpdate(BaseModel):
    question_text: Optional[str] = None
    options: Optional[List[str]] = None
    correct_answer: Optional[str] = None
    question_number: Optional[int] = None
    difficulty: Optional[DifficultyEnum] = None  # ✅ Thêm
```

#### Bước 3: Sửa API (backend/main.py)

```python
@app.get("/quizzes/{quiz_id}")
def get_quiz(quiz_id: int, db: Session = Depends(get_db)):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz: 
        raise HTTPException(status_code=404, detail="Quiz not found")
    
    return {
        "id": quiz.id, 
        "title": quiz.title, 
        "description": quiz.description, 
        "questions": [
            {
                "id": q.id, 
                "question": q.question_text, 
                "options": q.options, 
                "question_number": q.question_number,
                "difficulty": q.difficulty.value  # ✅ Thêm
            } 
            for q in sorted(quiz.questions, key=lambda x: x.question_number)
        ]
    }
```

---

## Yêu cầu Backend

### 1. Thêm Time Limit cho Quiz

**Yêu cầu**: Admin có thể đặt thời gian làm bài (phút). Nếu hết giờ → tự động nộp bài

**Hướng dẫn thực hiện**:

#### Bước 1: Sửa Quiz Model (backend/models.py)

```python
class Quiz(Base):
    __tablename__ = "quizzes"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, index=True)
    description = Column(Text, nullable=True)
    category = Column(Enum(QuizCategory), default=QuizCategory.OTHER)
    time_limit_minutes = Column(Integer, default=30)  # ✅ Thêm (phút)
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    questions = relationship("Question", back_populates="quiz", cascade="all, delete-orphan")
    submissions = relationship("QuizSubmission", back_populates="quiz", cascade="all, delete-orphan")
    creator = relationship("User")
```

#### Bước 2: Sửa Pydantic Models (backend/main.py)

```python
class QuizCreate(BaseModel):
    title: str
    description: Optional[str] = None
    category: QuizCategoryEnum = QuizCategoryEnum.OTHER
    time_limit_minutes: int = 30  # ✅ Thêm
    questions: List[QuestionCreate] = []

class QuizUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[QuizCategoryEnum] = None
    time_limit_minutes: Optional[int] = None  # ✅ Thêm
```

#### Bước 3: Sửa API (backend/main.py)

```python
@app.get("/quizzes/{quiz_id}")
def get_quiz(quiz_id: int, db: Session = Depends(get_db)):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz: 
        raise HTTPException(status_code=404, detail="Quiz not found")
    
    return {
        "id": quiz.id, 
        "title": quiz.title, 
        "description": quiz.description, 
        "time_limit_minutes": quiz.time_limit_minutes,  # ✅ Thêm
        "questions": [
            {
                "id": q.id, 
                "question": q.question_text, 
                "options": q.options, 
                "question_number": q.question_number,
                "difficulty": q.difficulty.value
            } 
            for q in sorted(quiz.questions, key=lambda x: x.question_number)
        ]
    }

# Sửa POST /admin/quizzes
@app.post("/admin/quizzes", response_model=dict)
def create_quiz(quiz: QuizCreate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    new_quiz = Quiz(
        title=quiz.title, 
        description=quiz.description, 
        category=quiz.category,
        time_limit_minutes=quiz.time_limit_minutes,  # ✅ Thêm
        created_by=current_user.id
    )
    db.add(new_quiz)
    db.commit()
    db.refresh(new_quiz)
    
    # ... thêm questions ...
    
    return {
        "id": new_quiz.id, 
        "title": new_quiz.title,
        "time_limit_minutes": new_quiz.time_limit_minutes  # ✅ Thêm
    }
```

#### Bước 4: Frontend - Countdown Timer (frontend/src/App.jsx)

```javascript
// Thêm state cho timer
const [timeRemaining, setTimeRemaining] = useState(null);

// Khi bắt đầu quiz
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
        
        // ✅ Thêm: Bắt đầu countdown
        const timeInSeconds = (data.time_limit_minutes || 30) * 60;
        setTimeRemaining(timeInSeconds);
        setQuizStarted(true);
    } catch (err) { 
        alert("Không thể kết nối đến máy chủ!"); 
    } 
    finally { 
        setLoading(false); 
    }
};

// ✅ Thêm: Effect cho timer
useEffect(() => {
    if (!quizStarted || !timeRemaining || timeRemaining <= 0) return;
    
    const interval = setInterval(() => {
        setTimeRemaining(prev => {
            if (prev <= 1) {
                // Hết giờ → tự động nộp bài
                handleSubmit();
                return 0;
            }
            return prev - 1;
        });
    }, 1000);
    
    return () => clearInterval(interval);
}, [quizStarted, timeRemaining]);

// ✅ Thêm: Hàm format thời gian
const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

// ✅ Thêm vào JSX: Hiển thị timer
{quizStarted && timeRemaining !== null && (
    <div style={{ fontSize: '20px', fontWeight: 'bold', color: timeRemaining < 300 ? 'red' : 'black' }}>
        ⏱️ Thời gian còn lại: {formatTime(timeRemaining)}
    </div>
)}
```

---

### 2. Thêm API Endpoint: Search Quiz

**Yêu cầu**: Người dùng có thể tìm kiếm quiz theo tên

**Hướng dẫn thực hiện**:

```python
@app.get("/quizzes/search/{keyword}")  # ✅ Thêm endpoint mới
def search_quizzes(keyword: str, db: Session = Depends(get_db)):
    """Tìm kiếm quiz theo từ khóa"""
    quizzes = db.query(Quiz).filter(
        Quiz.title.ilike(f"%{keyword}%") |  # Like trong SQL (case-insensitive)
        Quiz.description.ilike(f"%{keyword}%")
    ).all()
    
    return [
        {
            "id": q.id, 
            "title": q.title, 
            "description": q.description, 
            "category": q.category.value,
            "question_count": len(q.questions)
        } 
        for q in quizzes
    ]
```

**Frontend**:

```javascript
const [searchKeyword, setSearchKeyword] = useState("");

const handleSearch = async () => {
    if (!searchKeyword.trim()) {
        fetchQuizzes();
        return;
    }
    
    const headers = getAuthHeaders();
    if (!headers) return;
    
    setLoading(true);
    try {
        const response = await fetch(
            `${API_BASE_URL}/quizzes/search/${searchKeyword}`, 
            { headers }
        );
        if (!response.ok) return;
        
        setQuizzes(await response.json());
    } catch (error) { 
        console.error(error); 
    } 
    finally { 
        setLoading(false); 
    }
};

// Thêm vào JSX
<input 
    type="text" 
    placeholder="Tìm kiếm quiz..." 
    value={searchKeyword}
    onChange={(e) => setSearchKeyword(e.target.value)}
    onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
/>
<button onClick={handleSearch}>🔍 Tìm</button>
```

---

### 3. Thêm API: Shuffle Questions & Options

**Yêu cầu**: Xáo trộn thứ tự câu hỏi và các lựa chọn để tránh gian lận

**Hướng dẫn thực hiện**:

```python
import random

@app.get("/quizzes/{quiz_id}/shuffled")  # ✅ Thêm endpoint
def get_quiz_shuffled(quiz_id: int, db: Session = Depends(get_db)):
    """Lấy quiz với câu hỏi và options được xáo trộn"""
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz: 
        raise HTTPException(status_code=404, detail="Quiz not found")
    
    # Xáo trộn questions
    questions = quiz.questions[:]
    random.shuffle(questions)
    
    # Xáo trộn options của mỗi question
    return {
        "id": quiz.id, 
        "title": quiz.title, 
        "description": quiz.description, 
        "time_limit_minutes": quiz.time_limit_minutes,
        "questions": [
            {
                "id": q.id, 
                "question": q.question_text, 
                "options": random.sample(q.options, len(q.options)),  # ✅ Xáo trộn options
                "question_number": q.question_number,
                "difficulty": q.difficulty.value
            } 
            for q in questions
        ]
    }
```

---

## Yêu cầu Frontend

### 1. Thêm Dark Mode

**Yêu cầu**: Cho phép user chuyển đổi giữa Light/Dark theme

**Hướng dẫn thực hiện**:

#### Bước 1: Thêm state và localStorage

```javascript
const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem("darkMode");
    return saved ? JSON.parse(saved) : false;
});

// Lưu preference vào localStorage
useEffect(() => {
    localStorage.setItem("darkMode", JSON.stringify(isDarkMode));
    
    // ✅ Thêm/xóa dark mode class từ document
    if (isDarkMode) {
        document.body.classList.add("dark-mode");
    } else {
        document.body.classList.remove("dark-mode");
    }
}, [isDarkMode]);
```

#### Bước 2: Thêm CSS (frontend/src/App.css)

```css
/* ✅ Thêm vào App.css */
body.dark-mode {
    background-color: #1a1a1a;
    color: #ffffff;
}

body.dark-mode input,
body.dark-mode select,
body.dark-mode textarea {
    background-color: #2a2a2a;
    color: #ffffff;
    border: 1px solid #444;
}

body.dark-mode button {
    background-color: #333;
    color: #fff;
    border: 1px solid #555;
}

body.dark-mode button:hover {
    background-color: #444;
}

body.dark-mode .quiz-container {
    background-color: #2a2a2a;
    border: 1px solid #444;
}
```

#### Bước 3: Thêm Toggle Button

```javascript
// Thêm vào JSX (header)
<button onClick={() => setIsDarkMode(!isDarkMode)} style={{ float: 'right' }}>
    {isDarkMode ? '☀️' : '🌙'}
</button>
```

---

### 2. Thêm Progress Bar

**Yêu cầu**: Hiển thị tiến độ làm bài (câu 1/5, câu 2/5, ...)

**Hướng dẫn thực hiện**:

```javascript
// Thêm state
const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

// Hàm điều hướng câu hỏi
const goToQuestion = (index) => {
    if (index >= 0 && index < questions.length) {
        setCurrentQuestionIndex(index);
    }
};

// JSX: Progress Bar
{quizStarted && questions.length > 0 && (
    <>
        {/* Progress bar */}
        <div style={{
            width: '100%',
            height: '10px',
            backgroundColor: '#ddd',
            borderRadius: '5px',
            marginBottom: '20px',
            overflow: 'hidden'
        }}>
            <div style={{
                width: `${((currentQuestionIndex + 1) / questions.length) * 100}%`,
                height: '100%',
                backgroundColor: '#4caf50',
                transition: 'width 0.3s'
            }}></div>
        </div>
        
        {/* Hiển thị câu hiện tại */}
        <p>Câu {currentQuestionIndex + 1}/{questions.length}</p>
        
        {/* Navigation buttons */}
        <button 
            onClick={() => goToQuestion(currentQuestionIndex - 1)}
            disabled={currentQuestionIndex === 0}
        >
            ⬅️ Câu trước
        </button>
        
        <button 
            onClick={() => goToQuestion(currentQuestionIndex + 1)}
            disabled={currentQuestionIndex === questions.length - 1}
        >
            Câu tiếp ➡️
        </button>
    </>
)}
```

---

### 3. Thêm Xem trước đáp án trước khi nộp

**Yêu cầu**: Trước khi nộp, user có thể xem tóm tắt câu trả lời

**Hướng dẫn thực hiện**:

```javascript
// Thêm state
const [showReview, setShowReview] = useState(false);

// JSX: Review modal
{showReview && quizStarted && (
    <div style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        backgroundColor: '#fff',
        padding: '20px',
        border: '2px solid #333',
        borderRadius: '8px',
        maxHeight: '80vh',
        overflowY: 'auto',
        zIndex: 1000
    }}>
        <h3>📋 Xem trước câu trả lời</h3>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
                <tr style={{ borderBottom: '2px solid #ddd' }}>
                    <th style={{ textAlign: 'left', padding: '10px' }}>Câu</th>
                    <th style={{ textAlign: 'left', padding: '10px' }}>Trả lời của bạn</th>
                    <th style={{ textAlign: 'left', padding: '10px' }}>Trạng thái</th>
                </tr>
            </thead>
            <tbody>
                {questions.map((q, idx) => (
                    <tr key={q.id} style={{ borderBottom: '1px solid #ddd' }}>
                        <td style={{ padding: '10px' }}>Câu {idx + 1}</td>
                        <td style={{ padding: '10px' }}>
                            {answers[q.id] ? answers[q.id] : '❌ Chưa chọn'}
                        </td>
                        <td style={{ padding: '10px' }}>
                            {answers[q.id] ? '✅ Đã chọn' : '⚠️ Bỏ trống'}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
        
        <button onClick={() => setShowReview(false)}>Quay lại</button>
    </div>
)}

// Button để mở review
<button onClick={() => setShowReview(true)}>👁️ Xem trước</button>
<button onClick={handleSubmit}>✅ Nộp bài</button>
```

---

## Yêu cầu Report & Analytics

### 1. Thêm API: Get User Statistics

**Yêu cầu**: User có thể xem lịch sử làm bài của mình (tổng bài, tổng điểm, ...)

**Hướng dẫn thực hiện**:

#### Bước 1: Thêm API Endpoint (backend/main.py)

```python
@app.get("/user/statistics")  # ✅ Thêm endpoint
def get_user_statistics(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Lấy thống kê cá nhân của user"""
    submissions = db.query(QuizSubmission).filter(
        QuizSubmission.user_id == current_user.id
    ).all()
    
    if not submissions:
        return {
            "total_quizzes_taken": 0,
            "average_score": 0.0,
            "total_correct": 0,
            "total_questions": 0,
            "submissions": []
        }
    
    total_correct = sum(s.correct_count for s in submissions)
    total_questions = sum(s.total_questions for s in submissions)
    average_score = sum(s.score for s in submissions) / len(submissions)
    
    return {
        "total_quizzes_taken": len(submissions),
        "average_score": round(average_score, 2),
        "total_correct": total_correct,
        "total_questions": total_questions,
        "accuracy": round((total_correct / total_questions * 100), 2) if total_questions > 0 else 0,
        "submissions": [
            {
                "quiz_title": s.quiz.title,
                "score": s.score,
                "correct_count": s.correct_count,
                "total_questions": s.total_questions,
                "submitted_at": s.submitted_at.isoformat()
            }
            for s in sorted(submissions, key=lambda x: x.submitted_at, reverse=True)
        ]
    }
```

#### Bước 2: Frontend - Display Statistics

```javascript
// Thêm state
const [userStats, setUserStats] = useState(null);

// Fetch stats
const fetchUserStats = async () => {
    const headers = getAuthHeaders();
    if (!headers) return;
    
    try {
        const response = await fetch(`${API_BASE_URL}/user/statistics`, { headers });
        if (!response.ok) return;
        
        setUserStats(await response.json());
    } catch (error) { 
        console.error(error); 
    }
};

// JSX: Display stats
{userStats && (
    <div style={{ padding: '20px', backgroundColor: '#f5f5f5', borderRadius: '8px' }}>
        <h2>📊 Thống kê cá nhân</h2>
        <p>📝 Số bài đã làm: <strong>{userStats.total_quizzes_taken}</strong></p>
        <p>⭐ Điểm trung bình: <strong>{userStats.average_score}/10</strong></p>
        <p>✅ Tổng câu đúng: <strong>{userStats.total_correct}/{userStats.total_questions}</strong></p>
        <p>🎯 Độ chính xác: <strong>{userStats.accuracy}%</strong></p>
        
        <h3>Lịch sử submissions</h3>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
                <tr style={{ borderBottom: '2px solid #ddd' }}>
                    <th style={{ padding: '10px', textAlign: 'left' }}>Quiz</th>
                    <th style={{ padding: '10px', textAlign: 'left' }}>Điểm</th>
                    <th style={{ padding: '10px', textAlign: 'left' }}>Thời gian</th>
                </tr>
            </thead>
            <tbody>
                {userStats.submissions.map(sub => (
                    <tr key={sub.quiz_title} style={{ borderBottom: '1px solid #ddd' }}>
                        <td style={{ padding: '10px' }}>{sub.quiz_title}</td>
                        <td style={{ padding: '10px' }}>{sub.correct_count}/{sub.total_questions} ({sub.score}/10)</td>
                        <td style={{ padding: '10px' }}>{new Date(sub.submitted_at).toLocaleDateString()}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
)}
```

---

### 2. Thêm Admin Report: Top Users

**Yêu cầu**: Admin có thể xem top users với điểm cao nhất

**Hướng dẫn thực hiện**:

```python
@app.get("/admin/top-users")  # ✅ Thêm endpoint
def get_top_users(limit: int = 10, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Lấy top users theo điểm cao nhất"""
    from sqlalchemy import func
    
    top_users = db.query(
        User.username,
        func.count(QuizSubmission.id).label('quizzes_taken'),
        func.avg(QuizSubmission.score).label('average_score'),
        func.sum(QuizSubmission.correct_count).label('total_correct')
    ).outerjoin(
        QuizSubmission, User.id == QuizSubmission.user_id
    ).group_by(
        User.id, User.username
    ).order_by(
        func.avg(QuizSubmission.score).desc()
    ).limit(limit).all()
    
    return [
        {
            "username": user.username,
            "quizzes_taken": user.quizzes_taken,
            "average_score": round(float(user.average_score), 2) if user.average_score else 0,
            "total_correct": user.total_correct or 0
        }
        for user in top_users
    ]
```

---

## Yêu cầu Bảo mật & Performance

### 1. Thêm Rate Limiting (Chống Brute Force)

**Yêu cầu**: Giới hạn số lần login fail để chống tấn công Brute Force

**Hướng dẫn thực hiện**:

#### Bước 1: Thêm package (backend/requirements.txt)

```
slowapi==0.1.8
```

#### Bước 2: Sửa backend/main.py

```python
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter

# ✅ Thêm rate limit vào login endpoint
@app.post("/login", response_model=TokenResponse)
@limiter.limit("5/minute")  # Tối đa 5 lần login/phút
def login(request: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == request.username).first()
    if not user or not verify_password(request.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    access_token = create_access_token(data={"sub": str(user.id), "username": user.username})
    return {
        "access_token": access_token, 
        "token_type": "bearer", 
        "user": {"id": user.id, "username": user.username, "email": user.email, "is_admin": user.is_admin}
    }

# ✅ Thêm rate limit vào register endpoint
@app.post("/register", response_model=TokenResponse)
@limiter.limit("3/minute")  # Tối đa 3 lần register/phút
def register(request: RegisterRequest, db: Session = Depends(get_db)):
    # ... code cũ ...
    pass
```

---

### 2. Thêm Input Validation cho Question Text

**Yêu cầu**: Validate không cho phép question quá dài (>5000 ký tự)

**Hướng dẫn thực hiện**:

```python
# Sửa QuestionCreate (backend/main.py)
from pydantic import validator, Field

class QuestionCreate(BaseModel):
    question_text: str = Field(..., min_length=5, max_length=5000)  # ✅ Thêm validation
    options: List[str]
    correct_answer: str
    question_number: int
    difficulty: DifficultyEnum = DifficultyEnum.MEDIUM
    
    @validator('options')
    def validate_options(cls, v):
        if len(v) < 2:
            raise ValueError('Phải có ít nhất 2 lựa chọn')
        if len(v) > 10:
            raise ValueError('Tối đa 10 lựa chọn')
        if any(len(opt) > 500 for opt in v):
            raise ValueError('Mỗi lựa chọn không quá 500 ký tự')
        return v
    
    @validator('correct_answer')
    def validate_correct_answer(cls, v, values):
        if 'options' in values and v not in values['options']:
            raise ValueError('Đáp án phải là một trong các lựa chọn')
        return v
```

---

### 3. Thêm Hashing cho Sensitive Data

**Yêu cầu**: Không log hoặc show email, mỗi user có ID duy nhất

**Hướng dẫn thực hiện**:

```python
# Sửa UserResponse (backend/main.py)
class UserResponse(BaseModel):
    id: int
    username: str
    # ❌ Bỏ email (sensitive)
    full_name: Optional[str]
    is_admin: bool
    
    class Config:
        from_attributes = True

# Sửa POST /register, /login để không return email
@app.post("/login", response_model=TokenResponse)
def login(request: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == request.username).first()
    if not user or not verify_password(request.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    access_token = create_access_token(data={"sub": str(user.id), "username": user.username})
    return {
        "access_token": access_token, 
        "token_type": "bearer", 
        "user": {
            "id": user.id, 
            "username": user.username,
            # ❌ Không return email
            "full_name": user.full_name,
            "is_admin": user.is_admin
        }
    }
```

---

### 4. Thêm Logging cho Admin Actions

**Yêu cầu**: Log tất cả admin actions (create, update, delete)

**Hướng dẫn thực hiện**:

#### Bước 1: Thêm AdminLog Model (backend/models.py)

```python
class AdminLog(Base):
    __tablename__ = "admin_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    admin_id = Column(Integer, ForeignKey("users.id"))
    action = Column(String)  # "CREATE_QUIZ", "UPDATE_QUIZ", "DELETE_QUIZ"
    target_type = Column(String)  # "Quiz", "Question"
    target_id = Column(Integer)
    details = Column(Text, nullable=True)
    created_at = Column(DateTime, default=func.now())
    
    admin = relationship("User")
```

#### Bước 2: Helper function (backend/main.py)

```python
def log_admin_action(
    db: Session,
    admin_id: int,
    action: str,
    target_type: str,
    target_id: int,
    details: str = None
):
    """Log admin action"""
    from models import AdminLog
    
    log = AdminLog(
        admin_id=admin_id,
        action=action,
        target_type=target_type,
        target_id=target_id,
        details=details
    )
    db.add(log)
    db.commit()
```

#### Bước 3: Sử dụng trong endpoints

```python
@app.post("/admin/quizzes", response_model=dict)
def create_quiz(quiz: QuizCreate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    new_quiz = Quiz(
        title=quiz.title, 
        description=quiz.description, 
        category=quiz.category,
        time_limit_minutes=quiz.time_limit_minutes,
        created_by=current_user.id
    )
    db.add(new_quiz)
    db.commit()
    db.refresh(new_quiz)
    
    # ✅ Log action
    log_admin_action(
        db,
        current_user.id,
        "CREATE_QUIZ",
        "Quiz",
        new_quiz.id,
        f"Title: {new_quiz.title}"
    )
    
    # ... thêm questions ...
    
    return {"id": new_quiz.id, "title": new_quiz.title}
```

---

### 5. Thêm HTTPS & CORS Config cho Production

**Yêu cầu**: Bảo mật kết nối và hạn chế domain truy cập

**Hướng dẫn thực hiện**:

```python
# Sửa backend/main.py
import os
from fastapi.middleware.cors import CORSMiddleware

# ✅ Sữa CORS configuration
ALLOWED_ORIGINS = os.getenv(
    "ALLOWED_ORIGINS", 
    "http://localhost:5173,http://localhost:3000"  # Dev only
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,  # Chỉ cho frontend domain
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type", "Authorization"],
)
```

**Environment variable (.env)**:

```
ALLOWED_ORIGINS=https://quizapp.example.com,https://admin.quizapp.example.com
```

---

## 🎯 Checklist Hoàn Thành

| Yêu cầu | Backend | Frontend | Database |
|---------|---------|----------|----------|
| Category cho Quiz | ✅ | ✅ | ✅ |
| Difficulty Level | ✅ | ✅ | ✅ |
| Time Limit | ✅ | ✅ | ✅ |
| Search Quiz | ✅ | ✅ | - |
| Shuffle Questions | ✅ | - | - |
| Dark Mode | - | ✅ | - |
| Progress Bar | - | ✅ | - |
| Review Answers | - | ✅ | - |
| User Statistics | ✅ | ✅ | - |
| Top Users Report | ✅ | - | - |
| Rate Limiting | ✅ | - | - |
| Input Validation | ✅ | - | - |
| Admin Logging | ✅ | - | ✅ |
| CORS Security | ✅ | - | - |

---

## 📚 Hướng dẫn Kiểm thử

### Kiểm thử Category Filter:
```bash
# Backend
GET http://localhost:8000/quizzes?category=React

# Frontend: Chọn category → kiểm tra danh sách cập nhật
```

### Kiểm thử Timer:
```bash
# Set time_limit_minutes = 1 (1 phút)
# Xem countdown timer chạy
# Sau 1 phút → tự động nộp bài
```

### Kiểm thử Dark Mode:
```bash
# Click nút 🌙
# Refresh page → Dark mode vẫn bật (localStorage)
```

### Kiểm thử Rate Limiting:
```bash
# Login 6 lần trong 1 phút
# Lần thứ 6 → nhận error "429 Too Many Requests"
```

---

**Chúc bạn hoàn thành tất cả các tính năng! 🚀**
