/** Shared 404 page for routes that look up a row by id. */
function notFound(res, message = 'ไม่พบข้อมูลที่ต้องการ') {
  return res.status(404).render('error', { title: 'ไม่พบข้อมูล', message });
}

module.exports = { notFound };
