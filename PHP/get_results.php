<?php
header('Content-Type: application/json');

// SQLiteファイルに接続
$db = new SQLite3('users.db');

// パラメータ取得
$nickname = $_GET['nickname'] ?? '';

if ($nickname === '') {
  http_response_code(400);
  echo json_encode(['error' => 'ニックネームが指定されていません']);
  exit;
}

// SQL準備・バインド
$stmt = $db->prepare("SELECT * FROM results WHERE nickname = :nickname ORDER BY created_at DESC");
$stmt->bindValue(':nickname', $nickname, SQLITE3_TEXT);
$result = $stmt->execute();

// 結果を配列に整形
$data = [];
while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
  $row['mistake_details'] = json_decode($row['mistake_details'], true);
  $data[] = $row;
}

echo json_encode($data);
?>