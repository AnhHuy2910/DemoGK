import React, { useState, useEffect } from "react";
import "./App.css";

function App() {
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

  // States dành cho việc Thêm câu hỏi
  const [editingQuizId, setEditingQuizId] = useState(null);
  const [newQ, setNewQ] = useState({ question: "", opt1: "", opt2: "", opt3: "", opt4: "", correct: "" });

  const API_BASE_URL = "http://localhost:8000";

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

  const handleLogin = async (username, password) => {
    setAuthLoading(true); setAuthError("");
    try {
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });
      if (!response.ok) throw new Error("Tên đăng nhập hoặc mật khẩu sai");
      const data = await response.json();
      setToken(data.access_token); setUser(data.user);
      localStorage.setItem("token", data.access_token);
      localStorage.setItem("user", JSON.stringify(data.user));
    } catch (error) { setAuthError(error.message); } 
    finally { setAuthLoading(false); }
  };

  const handleRegister = async (username, email, password, confirmPassword, fullName) => {
    setAuthLoading(true); setAuthError("");
    if (password !== confirmPassword) { setAuthError("Mật khẩu không khớp"); setAuthLoading(false); return; }
    if (password.length < 6) { setAuthError("Mật khẩu phải có ít nhất 6 ký tự"); setAuthLoading(false); return; }
    try {
      const response = await fetch(`${API_BASE_URL}/register`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password, full_name: fullName })
      });
      if (!response.ok) throw new Error("Tên đăng nhập hoặc email đã tồn tại");
      const data = await response.json();
      setToken(data.access_token); setUser(data.user);
      localStorage.setItem("token", data.access_token);
      localStorage.setItem("user", JSON.stringify(data.user));
    } catch (error) { setAuthError(error.message); } 
    finally { setAuthLoading(false); }
  };

  const handleLogout = () => {
    setUser(null); setToken(null);
    localStorage.removeItem("token"); localStorage.removeItem("user");
    setQuizStarted(false); setResult(null); setAnswers({}); setAdminTab("quizzes");
  };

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
      setQuestions(data.questions); setQuizStarted(true);
    } catch (err) { alert("Không thể kết nối đến máy chủ!"); } 
    finally { setLoading(false); }
  };

  const handleOptionChange = (questionId, option) => setAnswers({ ...answers, [questionId]: option });

  const handleSubmit = async () => {
    const headers = getAuthHeaders();
    if (!headers) return;
    
    const formattedAnswers = Object.keys(answers).map((qId) => ({ question_id: parseInt(qId), selected_answer: answers[qId] }));
    if (formattedAnswers.length < questions.length && !window.confirm("Bạn chưa làm hết. Vẫn nộp bài?")) return;
    try {
      const response = await fetch(`${API_BASE_URL}/submit`, {
        method: "POST", 
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ quiz_id: selectedQuizId, answers: formattedAnswers }),
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (handleTokenError(errorData)) return;
        alert("Không thể nộp bài. Vui lòng thử lại.");
        return;
      }
      setResult(await response.json());
    } catch (error) { alert("Không thể kết nối đến máy chủ!"); }
  };
  // Đã sửa lỗi dư dấu }; ở đây!

  const handleRetry = () => { setAnswers({}); setResult(null); setQuizStarted(false); setSelectedQuizId(null); };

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
    } catch (error) { console.error(error); } 
    finally { setLoading(false); }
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
    } catch (error) { console.error(error); } 
    finally { setLoading(false); }
  };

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
          questions: []
        })
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (handleTokenError(errorData)) return;
        alert(`Lỗi: ${errorData.detail || "Không thể tạo đề thi"}`);
        return;
      }
      
      alert("Tạo đề thi thành công!");
      setNewQuizTitle("");
      setNewQuizDesc("");
      fetchQuizzes();
    } catch (error) {
      alert(`Lỗi: ${error.message}`);
    }
  };

  const handleDeleteQuiz = async (quizId) => {
    const headers = getAuthHeaders();
    if (!headers) return;
    
    if (!window.confirm("Bạn chắc chắn muốn xóa đề thi này?")) return;
    try {
      const response = await fetch(`${API_BASE_URL}/admin/quizzes/${quizId}`, { 
        method: "DELETE", 
        headers
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (handleTokenError(errorData)) return;
      }
      if (response.ok) fetchQuizzes();
    } catch (error) { console.error(error); }
  };

  // CHỨC NĂNG THÊM CÂU HỎI MỚI CHO ADMIN
  const handleAddQuestion = async (e) => {
    e.preventDefault();
    const headers = getAuthHeaders();
    if (!headers) return;

    try {
      const response = await fetch(`${API_BASE_URL}/admin/quizzes/${editingQuizId}/questions`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          question_text: newQ.question,
          options: [newQ.opt1, newQ.opt2, newQ.opt3, newQ.opt4],
          correct_answer: newQ.correct,
          question_number: 1 // Hệ thống hiện không ép thứ tự
        })
      });
      if (response.ok) {
        alert("Đã thêm câu hỏi vào đề thi!");
        setNewQ({ question: "", opt1: "", opt2: "", opt3: "", opt4: "", correct: "" });
        fetchQuizzes();
      } else {
        alert("Lỗi khi thêm câu hỏi");
      }
    } catch (err) { console.error(err); }
  };

  // ========================= GIAO DIỆN =========================

  if (!user || !token) {
    return (
      <div className="main-wrapper center-wrapper">
        <div className="auth-card">
          <h1>{authPage === "login" ? "Đăng Nhập" : "Đăng Ký"}</h1>
          {authError && <div className="error-message">{authError}</div>}
          
          <form onSubmit={(e) => {
            e.preventDefault();
            if (authPage === "login") handleLogin(e.target.username.value, e.target.password.value);
            else handleRegister(e.target.username.value, e.target.email.value, e.target.password.value, e.target.confirmPassword.value, e.target.fullName.value);
          }}>
            {authPage === "register" && (
              <div className="form-group"><label>Họ tên:</label><input name="fullName" type="text" placeholder="Nhập họ tên" /></div>
            )}
            <div className="form-group"><label>Tên đăng nhập:</label><input name="username" type="text" required /></div>
            {authPage === "register" && (
              <div className="form-group"><label>Email:</label><input name="email" type="email" required /></div>
            )}
            <div className="form-group"><label>Mật khẩu:</label><input name="password" type="password" required /></div>
            {authPage === "register" && (
              <div className="form-group"><label>Xác nhận mật khẩu:</label><input name="confirmPassword" type="password" required /></div>
            )}
            <button type="submit" className="submit-btn" disabled={authLoading}>{authLoading ? "Đang xử lý..." : (authPage === "login" ? "Đăng Nhập" : "Đăng Ký")}</button>
          </form>
          
          <p className="switch-text">
            {authPage === "login" ? "Chưa có tài khoản? " : "Đã có tài khoản? "}
            <button className="switch-link" onClick={() => { setAuthPage(authPage === "login" ? "register" : "login"); setAuthError(""); }}>
              {authPage === "login" ? "Đăng ký ngay" : "Đăng nhập ngay"}
            </button>
          </p>
        </div>
      </div>
    );
  }

  if (user.is_admin) {
    return (
      <div className="main-wrapper">
        <header className="top-navbar">
          <h1>⚡ Admin Dashboard</h1>
          <div className="user-info">
            <span>Hi, {user.username}</span>
            <button className="logout-btn" onClick={handleLogout}>Đăng xuất</button>
          </div>
        </header>

        <main className="app-container admin-container">
          <div className="admin-tabs">
            <button className={`tab-btn ${adminTab === "quizzes" ? "active" : ""}`} onClick={() => { setAdminTab("quizzes"); fetchQuizzes(); setEditingQuizId(null); }}>📚 Quản Lý Đề Thi</button>
            <button className={`tab-btn ${adminTab === "submissions" ? "active" : ""}`} onClick={() => { setAdminTab("submissions"); fetchSubmissions(); setEditingQuizId(null); }}>📊 Xem Bài Làm</button>
          </div>

          {/* Giao diện Thêm Câu Hỏi khi Admin chọn Sửa 1 Đề */}
          {editingQuizId ? (
            <div className="create-quiz-form">
              <button onClick={() => setEditingQuizId(null)} style={{background:"transparent", color:"var(--primary-accent)", border:"none", cursor:"pointer", marginBottom:"15px"}}>← Quay lại danh sách đề thi</button>
              <h2 style={{marginTop:0, marginBottom:"15px", fontSize:"20px"}}>➕ Thêm Câu Hỏi Vào Đề</h2>
              <form onSubmit={handleAddQuestion}>
                <input required placeholder="Nội dung câu hỏi" value={newQ.question} onChange={e=>setNewQ({...newQ, question: e.target.value})} />
                <input required placeholder="Đáp án A" value={newQ.opt1} onChange={e=>setNewQ({...newQ, opt1: e.target.value})} />
                <input required placeholder="Đáp án B" value={newQ.opt2} onChange={e=>setNewQ({...newQ, opt2: e.target.value})} />
                <input required placeholder="Đáp án C" value={newQ.opt3} onChange={e=>setNewQ({...newQ, opt3: e.target.value})} />
                <input required placeholder="Đáp án D" value={newQ.opt4} onChange={e=>setNewQ({...newQ, opt4: e.target.value})} />
                <input required placeholder="Copy đáp án ĐÚNG vào đây" value={newQ.correct} onChange={e=>setNewQ({...newQ, correct: e.target.value})} />
                <button type="submit" className="submit-btn" style={{backgroundColor: "var(--color-correct)"}}>Lưu Câu Hỏi</button>
              </form>
            </div>
          ) : (
            <>
              {adminTab === "quizzes" && (
                <div>
                  <div className="create-quiz-form">
                    <h2 style={{marginTop:0, marginBottom:"15px", fontSize:"20px"}}>Tạo Đề Thi Mới</h2>
                    <form onSubmit={handleCreateQuiz}>
                      <input type="text" placeholder="Tên đề thi" value={newQuizTitle} onChange={(e) => setNewQuizTitle(e.target.value)} required />
                      <textarea placeholder="Mô tả đề thi (tùy chọn)" value={newQuizDesc} onChange={(e) => setNewQuizDesc(e.target.value)} rows="2" />
                      <button type="submit" className="submit-btn" style={{maxWidth: "150px", marginTop: "5px"}}>+ Tạo Đề Thi</button>
                    </form>
                  </div>

                  <h2 style={{fontSize:"20px"}}>Danh Sách Đề Thi</h2>
                  {loading ? <p>Đang tải...</p> : quizzes.length === 0 ? <p>Chưa có đề thi nào.</p> : (
                    <div className="quizzes-list">
                      {quizzes.map((quiz) => (
                        <div key={quiz.id} className="quiz-item">
                          <div className="quiz-info">
                            <h3>{quiz.title}</h3>
                            <p>{quiz.description}</p>
                            <small>{quiz.question_count} câu hỏi</small>
                          </div>
                          <div className="quiz-actions">
                            {/* Nút Sửa giờ đây sẽ mở form thêm câu hỏi */}
                            <button className="edit-btn" onClick={() => setEditingQuizId(quiz.id)}>Sửa/Thêm Câu Hỏi</button>
                            <button className="delete-btn" onClick={() => handleDeleteQuiz(quiz.id)}>Xóa</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {adminTab === "submissions" && (
                <div>
                  <h2 style={{fontSize:"20px", marginTop:0}}>Bài Làm Của Người Dùng</h2>
                  {loading ? <p>Đang tải...</p> : submissions.length === 0 ? <p>Chưa có bài làm nào.</p> : (
                    <div className="table-responsive">
                      <table className="submissions-list table">
                        <thead>
                          <tr><th>Người Dùng</th><th>Đề Thi</th><th>Điểm</th><th>Đúng/Tổng</th><th>Thời Gian</th></tr>
                        </thead>
                        <tbody>
                          {submissions.map((sub) => (
                            <tr key={sub.id}>
                              <td>{sub.user.username}</td><td>{sub.quiz_title}</td>
                              <td style={{fontWeight: "bold", color: "var(--color-correct)"}}>{sub.score.toFixed(1)}</td>
                              <td>{sub.correct_count}/{sub.total_questions}</td>
                              <td>{new Date(sub.submitted_at).toLocaleDateString("vi-VN")}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>
    );
  }

  // 3. MÀN HÌNH CHỌN ĐỀ THI (USER)
  if (!quizStarted) {
    return (
      <div className="main-wrapper">
        <header className="top-navbar">
          <h1>🎯 Quiz Platform</h1>
          <div className="user-info">
            <span>Hi, {user.username}</span>
            <button className="logout-btn" onClick={handleLogout}>Đăng xuất</button>
          </div>
        </header>

        <main className="app-container">
          {selectedQuizId ? (
            <div className="start-screen" style={{textAlign:"center", padding:"30px 0"}}>
              <h2 style={{fontSize:"24px", marginBottom:"10px"}}>Bạn đã sẵn sàng?</h2>
              <p style={{color:"var(--text-secondary)", marginBottom:"25px"}}>Nhấn Bắt Đầu để tính điểm bài làm.</p>
              <button className="start-btn" onClick={handleStartQuiz} disabled={loading}>{loading ? "Đang tải..." : "Bắt Đầu Quiz"}</button>
              <button className="submit-btn" onClick={() => setSelectedQuizId(null)} style={{background:"transparent", border:"1px solid var(--border-card)", color:"var(--text-primary)", marginTop:"15px"}}>Quay Lại</button>
            </div>
          ) : (
            <div>
              <h2 className="title">Chọn Đề Thi</h2>
              {loading ? <p style={{textAlign:"center"}}>Đang tải đề thi...</p> : quizzes.length === 0 ? <p style={{textAlign:"center"}}>Chưa có đề thi nào có sẵn.</p> : (
                <div className="quizzes-list">
                  {quizzes.map((quiz) => (
                    <div key={quiz.id} className="quiz-item clickable" onClick={() => setSelectedQuizId(quiz.id)}>
                      <div className="quiz-info">
                        <h3>{quiz.title}</h3>
                        <p>{quiz.description}</p>
                        <small>{quiz.question_count} câu hỏi</small>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    );
  }

  // 4. MÀN HÌNH LÀM BÀI / KẾT QUẢ (USER)
  return (
    <div className="main-wrapper">
      <main className="app-container">
        <h1 className="title">Trắc Nghiệm Công Nghệ</h1>
        {result ? (
          <div className="result-container">
            <h2 className="result-title">Kết Quả Bài Làm</h2>
            <p className="score-text">Đúng: <strong>{result.correct_count} / {result.total_questions}</strong></p>
            <span className="score-highlight">{result.score} Điểm</span>
            <hr style={{ borderColor: "var(--border-card)", margin: "25px 0" }} />
            
            {questions.map((q, idx) => {
              const qResult = result.details.find((d) => d.question_id === q.id);
              const isSkipped = qResult?.selected_answer === "[⚠️ Chưa chọn đáp án]";
              return (
                <div key={q.id} className="detail-item">
                  <p><strong>Câu {idx + 1}: {q.question}</strong></p>
                  <p style={{ color: "var(--color-correct)", margin: "8px 0" }}>Đáp án đúng: <strong>{qResult?.correct_answer}</strong></p>
                  {isSkipped ? (
                    <p style={{ color: "var(--color-warning)", margin: "5px 0" }}>⚠️ Đã bỏ trống</p>
                  ) : (
                    <p style={{ color: qResult?.is_correct ? "var(--color-correct)" : "var(--color-incorrect)", margin: "5px 0" }}>
                      Bạn chọn: <strong>{qResult?.selected_answer}</strong> {qResult?.is_correct ? "✅" : "❌"}
                    </p>
                  )}
                </div>
              );
            })}
            <button className="submit-btn" onClick={handleRetry} style={{ marginTop: "25px" }}>Về Trang Chủ</button>
          </div>
        ) : (
          <div>
            {questions.map((q) => (
              <div key={q.id} className="question-card">
                <p className="question-text">{q.question_number || q.id}. {q.question}</p>
                {q.options.map((opt, index) => (
                  <label key={index} className="option-label">
                    <input type="radio" name={`question_${q.id}`} value={opt} checked={answers[q.id] === opt} onChange={() => handleOptionChange(q.id, opt)} />
                    {opt}
                  </label>
                ))}
              </div>
            ))}
            <button className="submit-btn" onClick={handleSubmit}>Nộp Bài Ngay</button>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;