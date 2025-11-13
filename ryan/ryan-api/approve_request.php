<?php
// approve_request.php
require 'db.php';

$input = json_decode(file_get_contents('php://input'), true);
$id = intval($input['id'] ?? 0);
$admin = $mysqli->real_escape_string($input['admin'] ?? 'admin');

if (!$id) {
    http_response_code(400);
    echo json_encode(['error' => 'Missing id']);
    exit;
}

// fetch request
$res = $mysqli->query("SELECT * FROM borrow_requests WHERE id = $id");
$req = $res->fetch_assoc();
if (!$req) {
    http_response_code(404);
    echo json_encode(['error' => 'Request not found']);
    exit;
}

// check book availability
$res2 = $mysqli->query("SELECT is_available FROM books WHERE id = " . intval($req['book_id']));
$b = $res2->fetch_assoc();
if (!$b) {
    http_response_code(400);
    echo json_encode(['error' => 'Book not found']);
    exit;
}
if (!$b['is_available']) {
    http_response_code(400);
    echo json_encode(['error' => 'Book not available']);
    exit;
}

// mark book unavailable
$mysqli->query("UPDATE books SET is_available = 0 WHERE id = " . intval($req['book_id']));
// insert into borrowed_books
$stmt = $mysqli->prepare("INSERT INTO borrowed_books (book_id, student_name, student_id, date_time) VALUES (?, ?, ?, ?)");
$dt = date('Y-m-d H:i:s');
$stmt->bind_param('isss', $req['book_id'], $req['student_name'], $req['student_id'], $dt);
$stmt->execute();

// update request row
$admin_esc = $mysqli->real_escape_string($admin);
$mysqli->query("UPDATE borrow_requests SET status='APPROVED', action_by='$admin_esc', action_at='$dt' WHERE id = $id");

echo json_encode(['success' => true]);