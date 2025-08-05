<?php
// login.php
header('Content-Type: application/json');
$dbFile = 'users.db';

// SQLite接続
$db = new SQLite3($dbFile);
$db->exec("CREATE TABLE IF NOT EXISTS users (nickname TEXT PRIMARY KEY)");

// リクエスト取得
$input = json_decode(file_get_contents('php://input'), true);
$nickname = trim($input['nickname'] ?? '');

// バリデーション
if ($nickname === '') {
    http_response_code(400);
    echo json_encode(['error' => 'ニックネームが必要です']);
    exit;
}

// ユーザー存在チェック
$exists = $db->querySingle("SELECT 1 FROM users WHERE nickname = '$nickname'");

if ($exists) {
    // すでに存在 → ログイン成功
    echo json_encode(['status' => 'exists']);
} else {
    // 新規登録
    $stmt = $db->prepare("INSERT INTO users (nickname) VALUES (:nickname)");
    $stmt->bindValue(':nickname', $nickname, SQLITE3_TEXT);
    $stmt->execute();
    echo json_encode(['status' => 'new']);
}
?>