<?php
header('Content-Type: application/json');
$db = new SQLite3('users.db');

// 結果保存用テーブル（1回目だけ自動作成）
$db->exec("CREATE TABLE IF NOT EXISTS results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname TEXT,
  file TEXT,
  total INTEGER,
  correct INTEGER,
  mistake_details TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)");

// JSON入力受け取り
$input = json_decode(file_get_contents('php://input'), true);
$nickname = trim($input['nickname'] ?? '');
$file = trim($input['file'] ?? '');
$total = intval($input['total'] ?? 0);
$correct = intval($input['correct'] ?? 0);
$mistakes = $input['mistakes'] ?? [];

if ($nickname === '' || $file === '') {
  http_response_code(400);
  echo json_encode(['error' => '必須項目が足りません']);
  exit;
}

// JSON形式でミス記録を保存
$mistakeJson = json_encode($mistakes);

$stmt = $db->prepare("INSERT INTO results (nickname, file, total, correct, mistake_details) VALUES (?, ?, ?, ?, ?)");
$stmt->bindValue(1, $nickname, SQLITE3_TEXT);
$stmt->bindValue(2, $file, SQLITE3_TEXT);
$stmt->bindValue(3, $total, SQLITE3_INTEGER);
$stmt->bindValue(4, $correct, SQLITE3_INTEGER);
$stmt->bindValue(5, $mistakeJson, SQLITE3_TEXT);
$stmt->execute();

echo json_encode(['status' => 'saved']);
?>