-- =====================================================
-- ระบบจัดการห้องสมุด: สร้างฐานข้อมูล + ข้อมูลตัวอย่าง
-- รันซ้ำได้: ไฟล์นี้ลบตารางเดิมแล้วสร้างใหม่ (ข้อมูลเดิมจะหายทั้งหมด)
-- =====================================================
CREATE DATABASE IF NOT EXISTS librarydb
CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;

USE librarydb;

DROP TABLE IF EXISTS BorrowTransaction;
DROP TABLE IF EXISTS BookCopy;
DROP TABLE IF EXISTS BookAuthor;
DROP TABLE IF EXISTS Book;
DROP TABLE IF EXISTS Author;
DROP TABLE IF EXISTS Category;
DROP TABLE IF EXISTS Member;

-- =====================================================
-- ตาราง: สมาชิก
-- =====================================================
CREATE TABLE Member (
    MemberID INT AUTO_INCREMENT PRIMARY KEY,
    FullName VARCHAR(100) NOT NULL,
    Address VARCHAR(255),
    Phone VARCHAR(15),
    Email VARCHAR(100),
    RegisterDate DATE
);

INSERT INTO Member (FullName, Address, Phone, Email, RegisterDate) VALUES
('สมชาย ใจดี', '123 ถนนสุขุมวิท กรุงเทพฯ', '0811111111', 'somchai@example.com', '2023-01-05'),
('สมหญิง ศรีสวัสดิ์', '45 ถ.เพชรบุรี กรุงเทพฯ', '0812222222', 'somying@example.com', '2023-02-15'),
('อนันต์ พรหมสุข', '99 ถ.เชียงใหม่', '0813333333', 'anan@example.com', '2023-03-10'),
('ปวีณา สุขใจ', '67 ม.3 อ.เมือง ขอนแก่น', '0814444444', 'paweena@example.com', '2023-03-25'),
('จักรกฤษณ์ ศักดิ์ดี', '12 ถ.รามคำแหง กรุงเทพฯ', '0815555555', 'jakkrid@example.com', '2023-04-01');

-- =====================================================
-- ตาราง: หมวดหมู่
-- =====================================================
CREATE TABLE Category (
    CategoryID INT AUTO_INCREMENT PRIMARY KEY,
    CategoryName VARCHAR(50) NOT NULL
);

INSERT INTO Category (CategoryName) VALUES
('วิทยาศาสตร์'),
('เทคโนโลยีสารสนเทศ'),
('นวนิยายไทย'),
('บริหารธุรกิจ'),
('ประวัติศาสตร์');

-- =====================================================
-- ตาราง: หนังสือ (ลบหมวดหมู่แล้ว หนังสือยังอยู่ แต่ไม่มีหมวดหมู่)
-- =====================================================
CREATE TABLE Book (
    BookID INT AUTO_INCREMENT PRIMARY KEY,
    BookName VARCHAR(100) NOT NULL,
    Publisher VARCHAR(100),
    PublishYear YEAR,
    CategoryID INT,
    FOREIGN KEY (CategoryID) REFERENCES Category(CategoryID)
        ON UPDATE CASCADE ON DELETE SET NULL
);

INSERT INTO Book (BookName, Publisher, PublishYear, CategoryID) VALUES
('พื้นฐานวิทยาศาสตร์', 'ซีเอ็ด', 2020, 1),
('ระบบฐานข้อมูลเบื้องต้น', 'โปรเพรส', 2021, 2),
('เจ้าหญิงแห่งสายน้ำ', 'อมรินทร์', 2019, 3),
('การจัดการองค์กร', 'เอ็มบีเอเพรส', 2022, 4),
('สงครามโลกครั้งที่สอง', 'ประวัติสยาม', 2018, 5);

-- =====================================================
-- ตาราง: ผู้แต่ง
-- =====================================================
CREATE TABLE Author (
    AuthorID INT AUTO_INCREMENT PRIMARY KEY,
    AuthorName VARCHAR(100) NOT NULL
);

INSERT INTO Author (AuthorName) VALUES
('ดร. พิสิษฐ์ วิทยาไทย'),
('อาจารย์ ศิริพร ทองสุข'),
('กนกพร ดาราเดช'),
('รัชพล แสงจันทร์'),
('พิมพ์ชนก สุริยะชัย');

-- =====================================================
-- ตาราง: หนังสือ ↔ ผู้แต่ง (หนึ่งเล่มมีได้หลายผู้แต่ง)
-- =====================================================
CREATE TABLE BookAuthor (
    BookAuthorID INT AUTO_INCREMENT PRIMARY KEY,
    BookID INT NOT NULL,
    AuthorID INT NOT NULL,
    UNIQUE KEY uq_book_author (BookID, AuthorID),
    FOREIGN KEY (BookID) REFERENCES Book(BookID)
        ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (AuthorID) REFERENCES Author(AuthorID)
        ON UPDATE CASCADE ON DELETE CASCADE
);

INSERT INTO BookAuthor (BookID, AuthorID) VALUES
(1, 1),
(2, 2),
(3, 3),
(4, 4),
(5, 5),
(2, 1), -- หนังสือฐานข้อมูลมีผู้ร่วมเขียน
(4, 2); -- หนังสือบริหารมีผู้ร่วมเขียน

-- =====================================================
-- ตาราง: สำเนาหนังสือ (BookStatus: 'ว่าง' / 'ถูกยืม')
-- =====================================================
CREATE TABLE BookCopy (
    CopyID INT AUTO_INCREMENT PRIMARY KEY,
    BookID INT NOT NULL,
    BookStatus VARCHAR(20) NOT NULL DEFAULT 'ว่าง',
    ShelfLocation VARCHAR(50),
    FOREIGN KEY (BookID) REFERENCES Book(BookID)
        ON UPDATE CASCADE ON DELETE CASCADE
);

-- สถานะตรงกับรายการยืมด้านล่าง: เล่มที่ยังไม่คืนคือสำเนา 6 เท่านั้น
INSERT INTO BookCopy (BookID, BookStatus, ShelfLocation) VALUES
(1, 'ว่าง', 'A1-01'),
(1, 'ว่าง', 'A1-02'),
(2, 'ว่าง', 'B2-01'),
(2, 'ว่าง', 'B2-02'),
(3, 'ว่าง', 'C3-01'),
(4, 'ถูกยืม', 'D4-01'),
(5, 'ว่าง', 'E5-01');

-- =====================================================
-- ตาราง: ประวัติการยืม - คืน
-- RESTRICT: ลบสมาชิกหรือสำเนาที่มีประวัติไม่ได้ ประวัติจึงไม่หาย
-- =====================================================
CREATE TABLE BorrowTransaction (
    TransactionID INT AUTO_INCREMENT PRIMARY KEY,
    MemberID INT NOT NULL,
    CopyID INT NOT NULL,
    BorrowDate DATE NOT NULL,
    DueDate DATE NOT NULL,
    ReturnDate DATE,
    Fine DECIMAL(8,2) NOT NULL DEFAULT 0,
    FOREIGN KEY (MemberID) REFERENCES Member(MemberID)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (CopyID) REFERENCES BookCopy(CopyID)
        ON UPDATE CASCADE ON DELETE RESTRICT
);

-- ค่าปรับวันละ 5 บาท (FINE_PER_DAY ใน .env)
INSERT INTO BorrowTransaction (MemberID, CopyID, BorrowDate, DueDate, ReturnDate, Fine) VALUES
(1, 2, '2023-05-01', '2023-05-15', '2023-05-14', 0.00),
(2, 4, '2023-06-10', '2023-06-20', '2023-06-25', 25.00),
(3, 6, '2023-07-01', '2023-07-14', NULL, 0.00),
(4, 3, '2023-08-05', '2023-08-15', '2023-08-14', 0.00),
(5, 1, '2023-09-01', '2023-09-10', '2023-09-12', 10.00);
