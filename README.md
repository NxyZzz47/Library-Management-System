# 📚 Library Management System
ระบบจัดการห้องสมุด (Library Management System) เป็นเว็บแอปพลิเคชันสำหรับจัดการข้อมูลหนังสือ สมาชิก หมวดหมู่ ผู้แต่ง และการยืม–คืนหนังสือ  
พัฒนาเพื่อใช้เป็นโปรเจกต์ทางการศึกษา โดยเน้นการออกแบบระบบ ฐานข้อมูลเชิงสัมพันธ์ และการพัฒนาเว็บฝั่ง Backend

---

## 📌 Notes
- โปรเจกต์นี้จัดทำขึ้นเพื่อการศึกษา
- ยังไม่ได้เน้นด้าน Security ขั้นสูง

---

## 🔧 Features
- ระบบล็อกอิน (Session-based Authentication)
- จัดการข้อมูลหนังสือ (Add / Edit / Delete)
- จัดการสมาชิกห้องสมุด
- จัดการผู้แต่ง (Authors) และความสัมพันธ์กับหนังสือ
- จัดการหมวดหมู่หนังสือ
- ระบบยืม–คืนหนังสือ
  - อัปเดตสถานะหนังสือ (ว่าง / ถูกยืม)
  - บันทึกประวัติการยืม–คืน
- แสดงข้อมูลด้วยการเชื่อมโยงหลายตาราง (JOIN)

---

## 🧱 Tech Stack
- **Backend:** Node.js, Express.js  
- **Frontend:** EJS, HTML, CSS, JavaScript  
- **Database:** MySQL  
- **Authentication:** express-session  

---

## 🗄 Database Structure (Main Tables)
- Book
- BookCopy
- Category
- Member
- Author
- BookAuthor
- BorrowTransaction

> ฐานข้อมูลออกแบบในรูปแบบ Relational Database และใช้ SQL JOIN เพื่อเชื่อมโยงข้อมูลระหว่างตาราง

---

## 🚀 Installation & Setup

### 1️⃣ Clone Repository
```bash
git clone https://github.com/NxyZzz47/library-management-system.git
cd library-management-system
```

### 2️⃣ Install Dependencies
```bash
npm install
```

### 3️⃣ Configure Database
Create a MySQL database named `librarydb`.
```sql
CREATE DATABASE librarydb;
USE librarydb;
```

Import Database Tables
```bash
mysql -u [DB_USER] -p librarydb < database.sql
```
Make sure all required tables are created
(Book, BookCopy, Category, Member, Author, BookAuthor, BorrowTransaction)

Database Connection (app.js)
Update the database configuration in app.js.
```js
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'yourpassword',
  database: 'librarydb'
});
```
### ⚠️ Important Note
This configuration is intended for educational purposes only.
For real-world applications, it is recommended to use environment variables
(e.g. .env file) to store sensitive information such as database credentials.

### 4️⃣ Run Server
```bash
node server.js
```
จากนั้นเปิดเบราว์เซอร์ที่
```bash
http://localhost:3000
```

### 🔐 Login (Demo)
```bash
Username: admin
Password: 1234
```
ข้อมูลล็อกอินนี้ใช้สำหรับการทดสอบระบบเท่านั้น

---

## 📁 Project Structure (Example)
```bash
├── app.js
├── views/
│   ├── login.ejs
│   ├── index.ejs
│   ├── books.ejs
│   ├── members.ejs
│   ├── borrow.ejs
│   └── ...
├── public/
│   ├── css/
│   └── js/
├── package.json
```
