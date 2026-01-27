const express = require('express');
const mysql = require('mysql2');
const session = require('express-session');
const path = require('path');

const app = express();
const port = 3000;

// ---------------------- CONFIG ----------------------
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(session({
    secret: 'supersecretkey',
    resave: false,
    saveUninitialized: true
}));

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ---------------------- DATABASE ----------------------
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '12345678',
    database: 'librarydb'
});

db.connect(err => {
    if (err) throw err;
    console.log('✅ Connected to MySQL Database: librarydb');
});

// ---------------------- LOGIN SYSTEM ----------------------
app.get('/', (req, res) => {
    res.render('login', { error: null });
});

app.post('/login', (req, res) => {
    const { username, password } = req.body;

    // คุณสามารถเปลี่ยนตรงนี้ให้เชื่อมกับตารางผู้ใช้จริงได้
    if (username === 'admin' && password === '1234') {
        req.session.user = username;
        return res.redirect('/home');
    }
    res.render('login', { error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
});

app.get('/logout', (req, res) => {
    req.session.destroy(() => res.redirect('/'));
});

// ---------------------- MIDDLEWARE CHECK LOGIN ----------------------
function checkAuth(req, res, next) {
    if (!req.session.user) return res.redirect('/');
    next();
}

// ---------------------- HOME ----------------------
app.get('/home', checkAuth, (req, res) => {
    res.render('index', { user: req.session.user });
});

// -------------------- BOOKS CRUD --------------------

// แสดงรายการหนังสือ
app.get('/books', checkAuth, (req, res) => {
  const sql = `
    SELECT Book.*, Category.CategoryName
    FROM Book
    LEFT JOIN Category ON Book.CategoryID = Category.CategoryID
  `;
  db.query(sql, (err, books) => {
    if (err) throw err;
    res.render('books', { books });
  });
});

// หน้าเพิ่มหนังสือ
app.get('/books/add', checkAuth, (req, res) => {
  db.query("SELECT * FROM Category", (err, categories) => {
    res.render('book-form', { action: 'add', book: {}, categories });
  });
});

// บันทึกเพิ่มหนังสือ
app.post('/books/add', checkAuth, (req, res) => {
  db.query("INSERT INTO Book SET ?", req.body, err => {
    if (err) throw err;
    res.redirect('/books');
  });
});

// หน้าแก้ไขหนังสือ
app.get('/books/edit/:id', checkAuth, (req, res) => {
  db.query("SELECT * FROM Book WHERE BookID=?", [req.params.id], (err, result) => {
    db.query("SELECT * FROM Category", (err2, categories) => {
      res.render('book-form', { action: 'edit', book: result[0], categories });
    });
  });
});

// บันทึกแก้ไข
app.post('/books/edit/:id', checkAuth, (req, res) => {
  db.query("UPDATE Book SET ? WHERE BookID=?", [req.body, req.params.id], err => {
    res.redirect('/books');
  });
});

// ลบ
app.get('/books/delete/:id', checkAuth, (req, res) => {
  db.query("DELETE FROM Book WHERE BookID=?", [req.params.id], err => {
    res.redirect('/books');
  });
});

// -------------------- MEMBERS CRUD --------------------

// แสดงรายชื่อสมาชิก
app.get('/members', checkAuth, (req, res) => {
  db.query("SELECT * FROM Member", (err, members) => {
    if (err) throw err;
    res.render('members', { members });
  });
});

// หน้าเพิ่มสมาชิก
app.get('/members/add', checkAuth, (req, res) => {
  res.render('member-form', { action: 'add', member: {} });
});

// บันทึกเพิ่มสมาชิก
app.post('/members/add', checkAuth, (req, res) => {
  db.query("INSERT INTO Member SET ?", req.body, err => {
    if (err) throw err;
    res.redirect('/members');
  });
});

// หน้าแก้ไขสมาชิก
app.get('/members/edit/:id', checkAuth, (req, res) => {
  db.query("SELECT * FROM Member WHERE MemberID=?", [req.params.id], (err, result) => {
    res.render('member-form', { action: 'edit', member: result[0] });
  });
});

// บันทึกแก้ไขสมาชิก
app.post('/members/edit/:id', checkAuth, (req, res) => {
  db.query("UPDATE Member SET ? WHERE MemberID=?", [req.body, req.params.id], err => {
    res.redirect('/members');
  });
});

// ลบสมาชิก
app.get('/members/delete/:id', checkAuth, (req, res) => {
  db.query("DELETE FROM Member WHERE MemberID=?", [req.params.id], err => {
    res.redirect('/members');
  });
});

// -------------------- BORROW CRUD --------------------
// หน้า Borrow
app.get('/borrow', checkAuth, (req, res) => {
  const getMembers = "SELECT * FROM Member";
  const getBooks = `
    SELECT BookCopy.CopyID, BookCopy.BookStatus, Book.BookName 
    FROM BookCopy 
    JOIN Book ON Book.BookID = BookCopy.BookID
    WHERE BookCopy.BookStatus = 'ว่าง'
  `;

  const getBorrowList = `
    SELECT BorrowTransaction.*, Member.FullName, Book.BookName
    FROM BorrowTransaction
    JOIN Member ON BorrowTransaction.MemberID = Member.MemberID
    JOIN BookCopy ON BorrowTransaction.CopyID = BookCopy.CopyID
    JOIN Book ON BookCopy.BookID = Book.BookID
    WHERE BorrowTransaction.ReturnDate IS NULL
    ORDER BY BorrowTransaction.TransactionID ASC
  `;

  db.query(getMembers, (err, members) => {
    db.query(getBooks, (err2, copies) => {
      db.query(getBorrowList, (err3, borrowList) => {
        res.render('borrow', { members, copies, borrowList });
      });
    });
  });
});

// บันทึกการยืม
app.post('/borrow', checkAuth, (req, res) => {
  db.query("INSERT INTO BorrowTransaction SET ?", req.body);
  db.query("UPDATE BookCopy SET BookStatus='ถูกยืม' WHERE CopyID=?", [req.body.CopyID]);
  res.redirect('/borrow');
});

// คืนหนังสือ
app.get('/borrow/return/:id', checkAuth, (req, res) => {
  db.query("SELECT * FROM BorrowTransaction WHERE TransactionID=?", [req.params.id], (err, result) => {
    const copyID = result[0].CopyID;
    db.query("UPDATE BorrowTransaction SET ReturnDate=CURDATE() WHERE TransactionID=?", [req.params.id]);
    db.query("UPDATE BookCopy SET BookStatus='ว่าง' WHERE CopyID=?", [copyID]);
    res.redirect('/borrow');
  });
});

// ประวัติการยืมคืน
app.get('/borrow/history', checkAuth, (req, res) => {
  const sql = `
    SELECT BorrowTransaction.*, Member.FullName, Book.BookName
  FROM BorrowTransaction
  JOIN Member   ON BorrowTransaction.MemberID = Member.MemberID
  JOIN BookCopy ON BorrowTransaction.CopyID   = BookCopy.CopyID
  JOIN Book     ON BookCopy.BookID            = Book.BookID
  ORDER BY BorrowTransaction.TransactionID ASC
  `;
  db.query(sql, (err, history) => {
    res.render('borrow-history', { history });
  });
});

// -------------------- AUTHORS CRUD --------------------

// แสดงรายชื่อผู้แต่ง
app.get('/authors', checkAuth, (req, res) => {
  const sql = `
    SELECT Author.*, COUNT(BookAuthor.BookID) AS BookCount
    FROM Author
    LEFT JOIN BookAuthor ON Author.AuthorID = BookAuthor.AuthorID
    GROUP BY Author.AuthorID
  `;
  db.query(sql, (err, authors) => {
    res.render('authors', { authors });
  });
});

// หน้าเพิ่มผู้แต่ง
app.get('/authors/add', checkAuth, (req, res) => {
  res.render('author-form', { action: 'add', author: {} });
});

// บันทึกเพิ่ม
app.post('/authors/add', checkAuth, (req, res) => {
  db.query("INSERT INTO Author SET ?", req.body, err => {
    res.redirect('/authors');
  });
});

// หน้าแก้ไข
app.get('/authors/edit/:id', checkAuth, (req, res) => {
  db.query("SELECT * FROM Author WHERE AuthorID=?", [req.params.id], (err, result) => {
    res.render('author-form', { action: 'edit', author: result[0] });
  });
});

// บันทึกแก้ไข
app.post('/authors/edit/:id', checkAuth, (req, res) => {
  db.query("UPDATE Author SET ? WHERE AuthorID=?", [req.body, req.params.id], err => {
    res.redirect('/authors');
  });
});

// ลบผู้แต่ง
app.get('/authors/delete/:id', checkAuth, (req, res) => {
  db.query("DELETE FROM Author WHERE AuthorID=?", [req.params.id], err => {
    res.redirect('/authors');
  });
});

// ดูหนังสือของผู้แต่ง
app.get('/authors/books/:id', checkAuth, (req, res) => {
  const getAuthor = "SELECT * FROM Author WHERE AuthorID=?";
  const getBooks = `
    SELECT Book.*
    FROM BookAuthor
    JOIN Book ON Book.BookID = BookAuthor.BookID
    WHERE BookAuthor.AuthorID = ?
  `;

  db.query(getAuthor, [req.params.id], (err, authorResult) => {
    db.query(getBooks, [req.params.id], (err2, books) => {
      res.render('author-books', { author: authorResult[0], books });
    });
  });
});

// -------------------- CATEGORIES CRUD --------------------

// แสดงหมวดหมู่ทั้งหมด
app.get('/categories', checkAuth, (req, res) => {
  const sql = `
    SELECT Category.*, COUNT(Book.BookID) AS BookCount
    FROM Category
    LEFT JOIN Book ON Category.CategoryID = Book.CategoryID
    GROUP BY Category.CategoryID
  `;
  db.query(sql, (err, categories) => {
    res.render('categories', { categories });
  });
});

// หน้าเพิ่มหมวดหมู่
app.get('/categories/add', checkAuth, (req, res) => {
  res.render('category-form', { action: 'add', category: {} });
});

// บันทึกเพิ่ม
app.post('/categories/add', checkAuth, (req, res) => {
  db.query("INSERT INTO Category SET ?", req.body, err => {
    res.redirect('/categories');
  });
});

// หน้าแก้ไข
app.get('/categories/edit/:id', checkAuth, (req, res) => {
  db.query("SELECT * FROM Category WHERE CategoryID=?", [req.params.id], (err, result) => {
    res.render('category-form', { action: 'edit', category: result[0] });
  });
});

// บันทึกแก้ไข
app.post('/categories/edit/:id', checkAuth, (req, res) => {
  db.query("UPDATE Category SET ? WHERE CategoryID=?", [req.body, req.params.id], err => {
    res.redirect('/categories');
  });
});

// ลบหมวดหมู่
app.get('/categories/delete/:id', checkAuth, (req, res) => {
  db.query("DELETE FROM Category WHERE CategoryID=?", [req.params.id], err => {
    res.redirect('/categories');
  });
});

// แสดงหนังสือในหมวดหมู่
app.get('/categories/:id', checkAuth, (req, res) => {
  db.query("SELECT * FROM Category WHERE CategoryID=?", [req.params.id], (err, catResult) => {
    db.query("SELECT * FROM Book WHERE CategoryID=?", [req.params.id], (err2, books) => {
      res.render('category-books', { category: catResult[0], books });
    });
  });
});

// ---------------------- RUN SERVER ----------------------
app.listen(port, () => {
    console.log(`🚀 Server running at http://localhost:${port}`);
});
