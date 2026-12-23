<?php
declare(strict_types=1);

/**
 * Built-in PHP development server router:
 *   php -S 127.0.0.1:8080 router.php
 */

$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$filePath = __DIR__ . $uriPath;

// Block direct browser access to internal server folders and .env files
if (preg_match('#^/(\.env|config|database|data)(/|$)#', $uriPath)) {
    http_response_code(403);
    echo 'Forbidden';
    exit;
}

// Serve static assets (CSS, JS, images, HTML) directly if present
if ($uriPath !== '/' && is_file($filePath)) {
    return false;
}

// Route API requests (/api/...)
if (str_starts_with($uriPath, '/api')) {
    $route = substr($uriPath, 4);
    if ($route === false || $route === '') {
        $route = '/';
    }
    $_GET['route'] = $route;
    require __DIR__ . '/api/index.php';
    exit;
}

// Support /project/{code} while keeping relative CSS/JS paths working
if (preg_match('#^/project/([A-Za-z0-9_-]+)/?$#', $uriPath, $matches)) {
    $params = $_GET;
    $params['code'] = $matches[1];
    header('Location: /project.html?' . http_build_query($params), true, 302);
    exit;
}

// Support /admin
if ($uriPath === '/admin' || $uriPath === '/admin/') {
    header('Location: /admin.html', true, 302);
    exit;
}

if ($uriPath === '/' || $uriPath === '/index.html') {
    require __DIR__ . '/index.html';
    exit;
}

http_response_code(404);
require __DIR__ . '/index.html';
