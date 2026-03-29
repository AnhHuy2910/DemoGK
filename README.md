
# Hướng Dẫn Chạy Ứng Dụng Trắc Nghiệm (Quiz App)

Dự án này bao gồm 2 phần độc lập: **Backend** (FastAPI - Python) và **Frontend** (React - Vite). Để ứng dụng hoạt động hoàn chỉnh, bạn cần khởi chạy song song cả 2 phần này trên 2 cửa sổ Command Prompt (CMD) riêng biệt.

---

## 🛠 Yêu cầu hệ thống
- **Python** (Phiên bản 3.8+)
- **Node.js** (Khuyến nghị phiên bản tương thích: v18.x trở lên)

**Thư viện Python bắt buộc (sẽ được cài tự động):**
- fastapi, uvicorn, pydantic
- sqlalchemy (Quản lý database SQLite)
- passlib, python-jose (Mã hóa mật khẩu & JWT authentication)
- python-multipart (Hỗ trợ form data)

---

## 🚀 Hướng dẫn khởi chạy

### Bước 1: Chạy Backend (Cung cấp API, Xác Thực & Quản Lý Đề Thi)
Backend xử lý logic, quản lý câu hỏi, tính điểm bài làm, xác thực người dùng, và lưu trữ dữ liệu trên SQLite.

1. Mở cửa sổ **Command Prompt (CMD)**.
2. Di chuyển vào thư mục backend:
   ```cmd
   cd E:\QUIZ-APP1\backend
   ```
3. Kích hoạt môi trường ảo Python:
   ```cmd
   venv\Scripts\activate.bat
   ```
   *(Lưu ý: Nếu dùng PowerShell, hãy chạy lệnh `.\venv\Scripts\activate`)*
4. **Cài đặt các thư viện cần thiết (Lần đầu tiên):**
   ```cmd
   pip install -r requirements.txt
   ```
5. Khởi động máy chủ:
   ```cmd
   uvicorn main:app --reload
   ```
6. 🟢 **Thành công:** Khi Terminal hiện dòng `Uvicorn running on http://127.0.0.1:8000`, hãy để nguyên cửa sổ này chạy ngầm.
7. Kiểm tra API docs tại: **http://127.0.0.1:8000/docs**

---

### Bước 2: Chạy Frontend (Giao diện người dùng)
Frontend hiển thị giao diện để người dùng đăng nhập, đăng ký, làm bài, và xem kết quả.

1. Mở một cửa sổ **Command Prompt (CMD) mới**.
2. Di chuyển vào thư mục frontend:
   ```cmd
   cd E:\QUIZ-APP1\frontend
   ```
3. **Cài đặt các thư viện npm (Lần đầu tiên):**
   ```cmd
   npm install
   ```
4. Khởi động giao diện React:
   ```cmd
   npm run dev
   ```
5. 🟢 **Thành công:** Terminal sẽ hiển thị đường link cục bộ, thường là `http://localhost:5173`.

---

### Bước 3: Trải nghiệm ứng dụng
- Mở trình duyệt web (Chrome, Edge, Cốc Cốc, v.v.).
- Truy cập vào địa chỉ: **http://localhost:5173**
- Bạn sẽ thấy trang **Đăng Nhập**

#### Tài Khoản Demo
**Admin (Quản lý đề thi, xem bài làm):**
- Tên đăng nhập: `admin`
- Mật khẩu: `admin123`

**User (Làm bài trắc nghiệm):**
- Tên đăng nhập: `user`
- Mật khẩu: `user123`

*Hoặc bạn có thể tạo tài khoản mới bằng nút "Đăng ký"*

#### Luồng Ứng Dụng
1. **Trang Đăng Nhập / Đăng Ký:** Nhập thông tin hoặc tạo tài khoản mới
2. **User (Người dùng):**
   - Xem danh sách đề thi có sẵn
   - Chọn đề thi để làm bài
   - Xem kết quả chi tiết (câu đúng, sai, bỏ trống)
3. **Admin (Quản trị viên):**
   - **Tab "Quản Lý Đề Thi":** Tạo, sửa, xóa đề thi và câu hỏi
   - **Tab "Xem Bài Làm":** Xem tất cả bài làm và điểm của người dùng

---

## ⚠️ Khắc phục sự cố thường gặp (Troubleshooting)
- **Lỗi không thể đăng nhập hoặc đăng ký:**
  -> Backend chưa khởi động, kiểm tra cửa sổ CMD backend có chạy port 8000 không, hoặc database chưa khởi tạo (chạy lại backend)
  
- **Database bị lỗi hoặc muốn reset dữ liệu:**
  -> Xóa file `quiz_app.db` trong thư mục `backend` và chạy lại Backend để khởi tạo lại
  
- **Lỗi "Api từ chối kết nối" khi submit bài:**
  -> Kiểm tra cửa sổ CMD Backend có đang chạy không, hoặc có lỗi CORS (chắc chắn rằng Frontend address đúng)
  
- **Lỗi `npm ERR!` khi chạy Frontend:**
  -> Xóa thư mục `node_modules` và file `package-lock.json`, sau đó chạy lại:
  ```cmd
  npm install
  npm run dev
  ```
  
- **Không thấy tài khoản admin hoặc user demo:**
  -> Backend tự động tạo trên lần chạy đầu, nếu chưa có thì:
  1. Xóa file `quiz_app.db` trong thư mục `backend`
  2. Khởi động lại Backend
  3. Tài khoản sẽ được tạo tự động (admin/user123, user/user123)

- **Mất tài khoản hoặc dữ liệu sau khi restart:**
  -> Dữ liệu được lưu trong file `quiz_app.db` (SQLite), chỉ bị mất nếu bạn xóa file này

---

## 📚 Cấu Trúc Dự Án

```
QUIZ-APP1/
├── backend/
│   ├── main.py              # API endpoints & logic chính
│   ├── database.py          # Kết nối database SQLite
│   ├── models.py            # Định nghĩa bảng database
│   ├── utils.py             # Xác thực & mã hóa mật khẩu
│   ├── requirements.txt      # Thư viện Python cần thiết
│   ├── venv/                # Virtual environment
│   └── quiz_app.db          # Database SQLite (tạo tự động)
│
└── frontend/
    ├── src/
    │   ├── App.jsx          # Component chính (Login, Quiz, Admin)
    │   ├── App.css          # Styling
    │   ├── main.jsx         # Entry point
    │   └── index.css        # Global styles
    ├── package.json         # Dependencies npm
    └── vite.config.js       # Cấu hình Vite
```

---

## 🔐 Tính Năng Bảo Mật
- ✅ Mất khẩu mã hóa bằng **bcrypt**
- ✅ Xác thực với **JWT tokens**
- ✅ Authorization: Phân biệt Admin vs User
- ✅ Database **SQLite** lưu trữ an toàn
- ✅ CORS được kích hoạt cho giao tiếp Frontend-Backend

---

## 📱 Tầng Ứng Dụng

### Backend (FastAPI)
- GET `/quizzes` - Lấy danh sách đề thi
- GET `/quizzes/{quiz_id}` - Lấy chi tiết một đề thi
- POST `/submit` - Nộp bài (yêu cầu auth)
- POST `/login` - Đăng nhập
- POST `/register` - Đăng ký
- **Admin:**
  - POST `/admin/quizzes` - Tạo đề thi
  - PUT `/admin/quizzes/{quiz_id}` - Sửa đề thi
  - DELETE `/admin/quizzes/{quiz_id}` - Xóa đề thi
  - POST `/admin/quizzes/{quiz_id}/questions` - Thêm câu hỏi
  - GET `/admin/submissions` - Xem tất cả bài làm

### Frontend (React + Vite)
- Trang Đăng Nhập / Đăng Ký
- Trang Chọn Đề Thi (User)
- Trang Làm Bài (User)
- Trang Kết Quả (User)
- Trang Admin Dashboard (Admin)

---

## 🎯 Tiếp Theo?
- Thêm tính năng chỉnh sửa câu hỏi cho Admin
- Thêm phân trang cho danh sách bài làm
- Xuất báo cáo CSV/PDF
- Thêm hạn chế thời gian làm bài
- Thêm hình ảnh/video cho câu hỏi

---

## 📤 Hướng Dẫn Push Dự Án Lên GitHub

### Bước 1: Tạo Repository Trên GitHub
1. Truy cập [github.com](https://github.com)
2. Đăng nhập tài khoản GitHub (tạo nếu chưa có)
3. Click nút **"New"** hoặc **"+"** → **"New repository"**
4. Điền thông tin:
   - **Repository name:** `quiz-app` (hoặc tên tùy thích)
   - **Description:** `Quiz application with React frontend and FastAPI backend`
   - **Public** hoặc **Private** (tuỳ thích)
   - ✅ **Add a README file** (không cần - ta sẽ push file hiện tại)
   - ✅ **Add .gitignore** → Chọn **Python** + **Node**
5. Click **"Create repository"**

### Bước 2: Setup Git Trên Máy Local
Mở **Command Prompt** hoặc **PowerShell** tại thư mục gốc dự án (`E:\QUIZ-APP1`):

#### 2.1: Khởi tạo Git Repository (Lần đầu tiên)
```cmd
cd E:\QUIZ-APP1
git init
```

#### 2.2: Thêm file vào Git (Staging)
```cmd
git add .
```
*(Dấu `.` có nghĩa là thêm tất cả file)*

#### 2.3: Commit lần đầu
```cmd
git commit -m "Initial commit: Quiz App with React frontend and FastAPI backend"
```

#### 2.4: Thêm Remote URL (liên kết tới GitHub)
```cmd
git remote add origin https://github.com/YOUR_USERNAME/quiz-app.git
```
*(Thay `YOUR_USERNAME` bằng username GitHub của bạn, và `quiz-app` bằng tên repository)*

#### 2.5: Đổi branch (nếu cần)
```cmd
git branch -M main
```

#### 2.6: Push lên GitHub
```cmd
git push -u origin main
```
*(Nhập username và password GitHub khi được yêu cầu)*

---

### Bước 3: Kiểm Tra Trên GitHub
- Truy cập `https://github.com/YOUR_USERNAME/quiz-app`
- Xác minh tất cả file đã được push thành công

---

## 📝 Các Lệnh Git Thường Dùng

| Lệnh | Ý Nghĩa |
|------|---------|
| `git status` | Xem trạng thái file thay đổi |
| `git add .` | Thêm tất cả file vào staging area |
| `git add filename` | Thêm file cụ thể |
| `git commit -m "message"` | Lưu thay đổi với message |
| `git push` | Đẩy commit lên GitHub |
| `git pull` | Kéo code từ GitHub về local |
| `git log` | Xem lịch sử commit |
| `git diff` | Xem các thay đổi chưa commit |
| `git reset --hard HEAD~1` | Quay lại commit trước đó |

---

## 🔄 Workflow Thường Ngày

### Khi muốn cập nhật (push) lên GitHub:
```cmd
# 1. Xem trạng thái
git status

# 2. Thêm file đã thay đổi
git add .

# 3. Commit với message
git commit -m "Add feature: Dark mode"

# 4. Push lên GitHub
git push
```

### Khi muốn kéo code từ GitHub:
```cmd
git pull
```

### Khi muốn xem lịch sử:
```cmd
git log --oneline
```

---

## ⚠️ Lưu Ý Important

### 1. **Không push thư mục lớn:**
```
❌ Không push: venv/, node_modules/, __pycache__/
✅ Những file này nên ignore bằng .gitignore
```

### 2. **Kiểm tra .gitignore (nếu github tư động tạo):**
```
# Python
venv/
__pycache__/
*.pyc
*.pyo
*.db

# Node
node_modules/
npm-debug.log
dist/

# IDE
.vscode/
.idea/
*.swp
```

### 3. **Nếu quên add .gitignore trước khi push:**
```cmd
# Xóa cache
git rm -r --cached .

# Thêm lại (sẽ ignore các file trong .gitignore)
git add .

# Commit
git commit -m "Remove ignored files"

# Push
git push
```

### 4. **Xác thực GitHub (Authentication)**
Nếu dùng **HTTPS**, GitHub có thể yêu cầu Personal Access Token thay vì password:
1. Tìm kiếm **"Personal access tokens"** trên GitHub Settings
2. Tạo token mới và copy
3. Paste token khi được yêu cầu mật khẩu

**Hoặc dùng SSH** (an toàn hơn):
```cmd
# Tạo SSH key (nếu chưa có)
ssh-keygen -t rsa -b 4096 -C "your_email@example.com"

# Thêm SSH key vào GitHub settings
# Rồi dùng: git remote add origin git@github.com:YOUR_USERNAME/quiz-app.git
```

---

## 🎁 Bonus: Tạo .gitignore từ đầu

Tạo file `.gitignore` tại thư mục gốc `E:\QUIZ-APP1`:
```
# Python
venv/
env/
__pycache__/
*.pyc
*.pyo
*.pyd
.Python
*.egg-info/
dist/
build/
.pytest_cache/
*.db

# Node
node_modules/
npm-debug.log
yarn-error.log
dist/
.parcel-cache
build/

# IDE
.vscode/
.idea/
*.sublime-project
*.sublime-workspace
.DS_Store
.env
.env.local

# OS
Thumbs.db
.DS_Store

# Misc
npm-cache
.cache
```

Sau đó:
```cmd
git add .gitignore
git commit -m "Add .gitignore file"
git push
```

---

## 🚀 Quick Start (Tóm tắt)

```cmd
# 1. Di chuyển vào thư mục dự án
cd E:\QUIZ-APP1

# 2. Khởi tạo Git (lần đầu)
git init

# 3. Tạo .gitignore (tuỳ chọn)
# Tạo file .gitignore với nội dung ở trên

# 4. Thêm file
git add .

# 5. Commit đầu tiên
git commit -m "Initial commit: Quiz App"

# 6. Kết nối tới GitHub
git remote add origin https://github.com/YOUR_USERNAME/quiz-app.git

# 7. Đổi branch (nếu cần)
git branch -M main

# 8. Push lên GitHub
git push -u origin main

# ✅ Xong! Kiểm tra GitHub repository
```

