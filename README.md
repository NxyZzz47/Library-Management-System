# 📚 Library Management System
ระบบจัดการห้องสมุด (Library Management System) เป็นเว็บแอปพลิเคชันสำหรับจัดการข้อมูลหนังสือ สำเนาหนังสือ สมาชิก หมวดหมู่ ผู้แต่ง และการยืม–คืนหนังสือ  
พัฒนาเพื่อใช้เป็นโปรเจกต์ทางการศึกษา โดยเน้นการออกแบบระบบ ฐานข้อมูลเชิงสัมพันธ์ และการพัฒนาเว็บฝั่ง Backend

---

## 🔧 Features
- **ล็อกอินเจ้าหน้าที่** (Session-based) · ตั้งชื่อผู้ใช้/รหัสผ่านใน `.env`
- **หนังสือ**: เพิ่ม / แก้ไข / ลบ · เลือกผู้แต่งได้หลายคน · กำหนดจำนวนเล่มตอนเพิ่ม · ปีพิมพ์กรอก ค.ศ. หรือ พ.ศ. ก็ได้
- **สำเนาหนังสือ**: ดูสถานะทีละเล่ม · เพิ่มสำเนาพร้อมตำแหน่งชั้นวาง · ลบสำเนาที่ไม่มีประวัติ
- **สมาชิก / ผู้แต่ง / หมวดหมู่**: เพิ่ม / แก้ไข / ลบ พร้อมตรวจข้อมูลในฟอร์ม
- **ยืม–คืน**
  - ยืมได้เฉพาะเล่มที่ว่าง (ล็อกแถวใน transaction กันยืมเล่มเดียวกันซ้ำ)
  - กำหนดวันครบกำหนดคืน (ค่าเริ่มต้น 14 วัน)
  - คืนช้าคิดค่าปรับต่อวันอัตโนมัติ · แสดงรายการที่เกินกำหนดและค่าปรับสะสม
  - คืนซ้ำไม่ได้
- **เก็บประวัติ**: ลบสมาชิก หนังสือ หรือสำเนาที่มีประวัติการยืมไม่ได้
- แสดงข้อมูลด้วยการเชื่อมโยงหลายตาราง (JOIN, GROUP BY, GROUP_CONCAT)

## 🛡️ Security
- รหัสผ่านฐานข้อมูล, session secret และบัญชีล็อกอินอยู่ใน `.env` (ไม่ขึ้น git)
- ทุกฟอร์ม POST มี CSRF token · การลบและการคืนหนังสือเป็น POST (ไม่ใช่ลิงก์ GET)
- Session cookie แบบ `httpOnly` + `sameSite=lax` · เปลี่ยน session id หลังล็อกอิน
- รับเฉพาะฟิลด์ที่ฟอร์มอนุญาต (กัน mass assignment) · ใช้ parameterized query ทุกจุด
- EJS escape ข้อความทุกจุด (กัน XSS)

> โปรเจกต์นี้จัดทำเพื่อการศึกษา: ยังมีบัญชีผู้ใช้บัญชีเดียว ยังไม่มีการจำกัดจำนวนครั้งล็อกอิน และเก็บ session ในหน่วยความจำ

---

## 🧱 Tech Stack
- **Backend:** Node.js (20+), Express 5
- **Frontend:** EJS, HTML, CSS, JavaScript
- **Database:** MySQL (mysql2 + connection pool + transactions)
- **Authentication:** express-session
- **Testing:** `node:test` + `mysql-memory-server` (MySQL ชั่วคราวสำหรับทดสอบ)

---

## 🗄 Database Structure
| ตาราง | เก็บอะไร |
|---|---|
| Book | หนังสือ (ชื่อ สำนักพิมพ์ ปีพิมพ์ หมวดหมู่) |
| BookCopy | สำเนาแต่ละเล่ม + สถานะ (ว่าง / ถูกยืม) + ชั้นวาง |
| Category | หมวดหมู่ |
| Member | สมาชิก |
| Author | ผู้แต่ง |
| BookAuthor | หนังสือ ↔ ผู้แต่ง (many-to-many) |
| BorrowTransaction | การยืม–คืน (วันยืม ครบกำหนด วันคืน ค่าปรับ) |

---

## 🚀 Installation & Setup

### 1️⃣ Clone Repository
```bash
git clone https://github.com/NxyZzz47/Library-Management-System.git
cd Library-Management-System
```

### 2️⃣ Install Dependencies
```bash
npm install
```

### 3️⃣ Create the Database
ไฟล์ `library.sql` สร้างฐานข้อมูล `librarydb` พร้อมข้อมูลตัวอย่าง (รันซ้ำได้ แต่จะลบข้อมูลเดิม)
```bash
mysql -u root -p < library.sql
```

### 4️⃣ Configure
```bash
cp .env.example .env
```
แก้ค่าใน `.env` ให้ตรงกับเครื่อง (`DB_USER`, `DB_PASSWORD`, `SESSION_SECRET` ฯลฯ)

| ตัวแปร | ค่าเริ่มต้น | ความหมาย |
|---|---|---|
| `LOAN_DAYS` | 14 | จำนวนวันยืม |
| `FINE_PER_DAY` | 5 | ค่าปรับต่อวัน (บาท) |
| `TZ_NAME` | Asia/Bangkok | เขตเวลาที่ใช้คิดว่า "วันนี้" |

### 5️⃣ Run Server
```bash
npm start
```
จากนั้นเปิดเบราว์เซอร์ที่ http://localhost:3000

### 🔐 Login (Demo)
ใช้ค่า `ADMIN_USERNAME` / `ADMIN_PASSWORD` ใน `.env` (ตัวอย่าง: `admin` / `1234`)

---

## 🧪 Tests
```bash
npm test
```
ชุดทดสอบเปิด MySQL ชั่วคราว โหลด `library.sql` ใหม่ทุกเคส แล้วทดสอบผ่าน HTTP จริง: การล็อกอิน, CSRF, วันที่ไม่เลื่อน, การยืม–คืนและค่าปรับ, การกันลบประวัติ, การเพิ่มหนังสือ/สำเนา/ผู้แต่ง และหน้า 404
> ครั้งแรกจะดาวน์โหลด MySQL (~400 MB) ไปไว้ในโฟลเดอร์ชั่วคราวของระบบ

---

## 📁 Project Structure
```text
├── server.js               # จุดเริ่มต้น: โหลด .env เชื่อมฐานข้อมูล เปิดเซิร์ฟเวอร์
├── library.sql             # สร้างตาราง + ข้อมูลตัวอย่าง
├── .env.example            # ตัวอย่างค่าตั้งค่า
├── src/
│   ├── app.js              # สร้าง Express app (session, CSRF, routes, หน้า error)
│   ├── config.js           # อ่านค่าจาก .env
│   ├── db.js               # connection pool + transaction helper
│   ├── dates.js            # คำนวณวันที่/วันเกินกำหนด
│   ├── validate.js         # ตรวจข้อมูลฟอร์ม
│   ├── middleware.js       # ตรวจล็อกอิน, CSRF, ข้อความแจ้งเตือน
│   └── routes/             # auth, books (+ สำเนา), members, borrow, authors, categories
├── views/                  # หน้า EJS + partials (header, footer, errors, ปุ่ม POST)
├── public/                 # style.css, app.js
└── test/                   # ชุดทดสอบ
```

---

## 📌 Notes
- โปรเจกต์นี้จัดทำขึ้นเพื่อการศึกษา
