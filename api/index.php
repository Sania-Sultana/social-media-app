<?php

declare(strict_types=1);

require_once __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function respond(array $data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function nowIso(string $value): string
{
    return gmdate('c', strtotime($value . ' UTC'));
}

function uid(string $prefix): string
{
    return $prefix . '_' . bin2hex(random_bytes(6));
}

function requestBody(): array
{
    $raw = file_get_contents('php://input');
    if (!$raw) {
        return [];
    }

    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function tokenUserId(?string $authHeader): ?string
{
    if (!$authHeader || !str_starts_with($authHeader, 'Bearer ')) {
        return null;
    }

    $token = trim(substr($authHeader, 7));
    if (!str_starts_with($token, 'db-token:')) {
        return null;
    }

    $userId = substr($token, strlen('db-token:'));
    return $userId !== '' ? $userId : null;
}

function userById(PDO $db, string $userId): ?array
{
    $stmt = $db->prepare('SELECT id, username, email, bio, created_at FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([$userId]);
    $row = $stmt->fetch();

    if (!$row) {
        return null;
    }

    return [
        'id' => $row['id'],
        'username' => $row['username'],
        'email' => $row['email'],
        'bio' => $row['bio'] ?? '',
        'followers' => followerIds($db, $row['id']),
        'following' => followingIds($db, $row['id']),
        'createdAt' => nowIso($row['created_at']),
    ];
}

function followerIds(PDO $db, string $userId): array
{
    $stmt = $db->prepare('SELECT follower_id FROM follows WHERE following_id = ?');
    $stmt->execute([$userId]);
    return array_values(array_map(static fn ($row) => $row['follower_id'], $stmt->fetchAll()));
}

function followingIds(PDO $db, string $userId): array
{
    $stmt = $db->prepare('SELECT following_id FROM follows WHERE follower_id = ?');
    $stmt->execute([$userId]);
    return array_values(array_map(static fn ($row) => $row['following_id'], $stmt->fetchAll()));
}

function requireAuthUser(PDO $db): array
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? $headers['authorization'] ?? null;
    $userId = tokenUserId($authHeader);

    if (!$userId) {
        respond(['message' => 'Unauthorized'], 401);
    }

    $user = userById($db, $userId);
    if (!$user) {
        respond(['message' => 'Unauthorized'], 401);
    }

    return $user;
}

function enrichPost(PDO $db, array $post): array
{
    $author = userById($db, $post['user_id']);

    $likesStmt = $db->prepare('SELECT user_id FROM post_likes WHERE post_id = ?');
    $likesStmt->execute([$post['id']]);
    $likes = array_values(array_map(static fn ($row) => $row['user_id'], $likesStmt->fetchAll()));

    $commentsStmt = $db->prepare('SELECT id, user_id, text, created_at FROM comments WHERE post_id = ? ORDER BY created_at ASC');
    $commentsStmt->execute([$post['id']]);
    $commentsRows = $commentsStmt->fetchAll();

    $comments = array_map(
        static function (array $comment) use ($db): array {
            return [
                'id' => $comment['id'],
                'userId' => $comment['user_id'],
                'text' => $comment['text'],
                'createdAt' => nowIso($comment['created_at']),
                'author' => userById($db, $comment['user_id']),
            ];
        },
        $commentsRows
    );

    return [
        'id' => $post['id'],
        'userId' => $post['user_id'],
        'content' => $post['content'],
        'likes' => $likes,
        'comments' => $comments,
        'createdAt' => nowIso($post['created_at']),
        'author' => $author,
    ];
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$path = urldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/');
$script = urldecode($_SERVER['SCRIPT_NAME'] ?? '/api/index.php');
$baseDir = rtrim(str_replace('\\', '/', dirname($script)), '/');
$route = $path;

if ($baseDir !== '' && $baseDir !== '/' && str_starts_with($route, $baseDir)) {
    $route = substr($route, strlen($baseDir));
}

$route = '/' . ltrim($route, '/');

if (str_starts_with($route, '/index.php/')) {
    $route = '/' . ltrim(substr($route, strlen('/index.php/')), '/');
}

if (str_starts_with($route, '/api/')) {
    $route = '/' . ltrim(substr($route, strlen('/api/')), '/');
}

try {
    $db = getDb();

    if ($route === '/auth/register' && $method === 'POST') {
        $body = requestBody();
        $username = trim((string)($body['username'] ?? ''));
        $email = trim((string)($body['email'] ?? ''));
        $password = (string)($body['password'] ?? '');

        if ($username === '' || $email === '' || $password === '') {
            respond(['message' => 'All fields are required'], 400);
        }

        $exists = $db->prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1');
        $exists->execute([$email]);
        if ($exists->fetch()) {
            respond(['message' => 'Email already registered'], 409);
        }

        $userId = uid('usr');
        $insert = $db->prepare('INSERT INTO users (id, username, email, password_hash, bio) VALUES (?, ?, ?, ?, ?)');
        $insert->execute([$userId, $username, $email, password_hash($password, PASSWORD_DEFAULT), '']);

        $user = userById($db, $userId);
        respond(['user' => $user], 201);
    }

    if ($route === '/auth/login' && $method === 'POST') {
        $body = requestBody();
        $email = trim((string)($body['email'] ?? ''));
        $password = (string)($body['password'] ?? '');

        $stmt = $db->prepare('SELECT id, password_hash FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1');
        $stmt->execute([$email]);
        $userRow = $stmt->fetch();

        if (!$userRow || !password_verify($password, $userRow['password_hash'])) {
            respond(['message' => 'Invalid credentials'], 401);
        }

        $user = userById($db, $userRow['id']);
        respond([
            'token' => 'db-token:' . $userRow['id'],
            'user' => $user,
        ]);
    }

    if ($route === '/users/me' && $method === 'GET') {
        $me = requireAuthUser($db);
        respond(['user' => $me]);
    }

    if ($route === '/posts' && $method === 'GET') {
        $stmt = $db->query('SELECT id, user_id, content, created_at FROM posts ORDER BY created_at DESC');
        $posts = array_map(static fn (array $post) => enrichPost($db, $post), $stmt->fetchAll());
        respond(['posts' => $posts]);
    }

    if ($route === '/posts' && $method === 'POST') {
        $me = requireAuthUser($db);
        $body = requestBody();
        $content = trim((string)($body['content'] ?? ''));

        if ($content === '') {
            respond(['message' => 'Post content is required'], 400);
        }

        $postId = uid('pst');
        $insert = $db->prepare('INSERT INTO posts (id, user_id, content) VALUES (?, ?, ?)');
        $insert->execute([$postId, $me['id'], $content]);

        $stmt = $db->prepare('SELECT id, user_id, content, created_at FROM posts WHERE id = ? LIMIT 1');
        $stmt->execute([$postId]);
        $post = $stmt->fetch();

        respond(['post' => enrichPost($db, $post)], 201);
    }

    if (preg_match('#^/users/([^/]+)$#', $route, $m) && $method === 'GET') {
        $user = userById($db, $m[1]);
        if (!$user) {
            respond(['message' => 'User not found'], 404);
        }
        respond(['user' => $user]);
    }

    if (preg_match('#^/users/([^/]+)/posts$#', $route, $m) && $method === 'GET') {
        $userId = $m[1];
        $stmt = $db->prepare('SELECT id, user_id, content, created_at FROM posts WHERE user_id = ? ORDER BY created_at DESC');
        $stmt->execute([$userId]);
        $posts = array_map(static fn (array $post) => enrichPost($db, $post), $stmt->fetchAll());
        respond(['posts' => $posts]);
    }

    if (preg_match('#^/users/([^/]+)/follow$#', $route, $m) && ($method === 'POST' || $method === 'DELETE')) {
        $me = requireAuthUser($db);
        $targetId = $m[1];
        $target = userById($db, $targetId);

        if (!$target) {
            respond(['message' => 'User not found'], 404);
        }

        if ($targetId === $me['id']) {
            respond(['message' => 'Cannot follow yourself'], 400);
        }

        if ($method === 'POST') {
            $insert = $db->prepare('INSERT IGNORE INTO follows (follower_id, following_id) VALUES (?, ?)');
            $insert->execute([$me['id'], $targetId]);
        } else {
            $delete = $db->prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?');
            $delete->execute([$me['id'], $targetId]);
        }

        respond([
            'user' => userById($db, $targetId),
            'me' => userById($db, $me['id']),
        ]);
    }

    if (preg_match('#^/posts/([^/]+)/likes$#', $route, $m) && ($method === 'POST' || $method === 'DELETE')) {
        $me = requireAuthUser($db);
        $postId = $m[1];

        $exists = $db->prepare('SELECT id, user_id, content, created_at FROM posts WHERE id = ? LIMIT 1');
        $exists->execute([$postId]);
        $post = $exists->fetch();

        if (!$post) {
            respond(['message' => 'Post not found'], 404);
        }

        if ($method === 'POST') {
            $insert = $db->prepare('INSERT IGNORE INTO post_likes (post_id, user_id) VALUES (?, ?)');
            $insert->execute([$postId, $me['id']]);
        } else {
            $delete = $db->prepare('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?');
            $delete->execute([$postId, $me['id']]);
        }

        respond(['post' => enrichPost($db, $post)]);
    }

    if (preg_match('#^/posts/([^/]+)/comments$#', $route, $m) && $method === 'POST') {
        $me = requireAuthUser($db);
        $postId = $m[1];
        $body = requestBody();
        $text = trim((string)($body['text'] ?? ''));

        if ($text === '') {
            respond(['message' => 'Comment text is required'], 400);
        }

        $postCheck = $db->prepare('SELECT id FROM posts WHERE id = ? LIMIT 1');
        $postCheck->execute([$postId]);
        if (!$postCheck->fetch()) {
            respond(['message' => 'Post not found'], 404);
        }

        $commentId = uid('cmt');
        $insert = $db->prepare('INSERT INTO comments (id, post_id, user_id, text) VALUES (?, ?, ?, ?)');
        $insert->execute([$commentId, $postId, $me['id'], $text]);

        $postStmt = $db->prepare('SELECT id, user_id, content, created_at FROM posts WHERE id = ? LIMIT 1');
        $postStmt->execute([$postId]);
        $post = $postStmt->fetch();

        respond(['post' => enrichPost($db, $post)], 201);
    }

    respond(['message' => 'Not found'], 404);
} catch (Throwable $e) {
    respond(['message' => 'Server error'], 500);
}
