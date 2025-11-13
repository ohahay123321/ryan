<?php
require 'db.php';

// Support preflight (already handled in db.php), continue for actual POST.
$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed; use POST']);
    exit;
}

// Read JSON body
$raw = file_get_contents('php://input');
$input = json_decode($raw, true);

// Fallback to $_POST if JSON decode failed (form post)
if (!$input) {
    // Accept application/x-www-form-urlencoded fallback
    $input = $_POST;
}

$book_id = isset($input['bookId']) ? intval($input['bookId']) : 0;
$category = isset($input['category']) ? $mysqli->real_escape_string($input['category']) : '';
$student_name = isset($input['studentName']) ? $mysqli->real_escape_string($input['studentName']) : '';
$student_id = isset($input['studentId']) ? $mysqli->real_escape_string($input['studentId']) : '';

if (!$book_id || !$student_name || !$student_id) {
    http_response_code(400);
    echo json_encode(['error' => 'Missing required fields: bookId, studentName, studentId']);
    exit;
}

// Optional: check book exists (fail early if not)
$stmtCheck = $mysqli->prepare("SELECT id FROM books WHERE id = ?");
$stmtCheck->bind_param('i', $book_id);
$stmtCheck->execute();
$resCheck = $stmtCheck->get_result();
if ($resCheck->num_rows === 0) {
    http_response_code(400);
    echo json_encode(['error' => 'Book not found']);
    exit;
}

// Insert request
$date_time = date('Y-m-d H:i:s');
$stmt = $mysqli->prepare("INSERT INTO borrow_requests (book_id, category, student_name, student_id, date_time) VALUES (?, ?, ?, ?, ?)");
if (!$stmt) {
    http_response_code(500);
    echo json_encode(['error' => 'Prepare failed: ' . $mysqli->error]);
    exit;
}
$stmt->bind_param('issss', $book_id, $category, $student_name, $student_id, $date_time);
$stmt->execute();

if ($stmt->affected_rows) {
    echo json_encode(['success' => true, 'id' => $stmt->insert_id]);
} else {
    http_response_code(500);
    echo json_encode(['error' => 'Failed to insert request']);
}