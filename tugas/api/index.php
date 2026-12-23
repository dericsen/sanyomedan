<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';

try {
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    $rawRoute = '';
    if (isset($_GET['route']) && is_string($_GET['route'])) {
        $rawRoute = $_GET['route'];
    } elseif (!empty($_SERVER['PATH_INFO'])) {
        $rawRoute = (string) $_SERVER['PATH_INFO'];
    } else {
        $uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        $pos = strpos($uriPath, '/api/');
        if ($pos !== false) {
            $rawRoute = substr($uriPath, $pos + 4);
        }
    }

    $route = '/' . trim($rawRoute, '/');
    if ($route === '/') {
        $route = '/health';
    }

    if ($route === '/health' && $method === 'GET') {
        try {
            $pdo = getMysqlPdo();
            ensureMysqlSchema($pdo);
            jsonResponse(200, ['ok' => true, 'db' => 'mysql']);
        } catch (Throwable $e) {
            jsonResponse(503, ['ok' => false, 'db' => 'mysql_error', 'error' => 'Unable to connect to MySQL database. Check .env configuration.']);
        }
    }

    $pdo = getMysqlPdo();

    if ($route === '/projects' && $method === 'GET') {
        $projects = dbListPublicProjects($pdo);
        $search = isset($_GET['search']) && is_string($_GET['search']) ? strtolower(trim($_GET['search'])) : '';
        $category = isset($_GET['category']) && is_string($_GET['category']) ? trim($_GET['category']) : '';
        $featured = ($_GET['featured'] ?? '') === 'true';

        $filtered = array_values(array_filter($projects, static function (array $p) use ($featured, $category, $search): bool {
            if ($featured && !$p['isFeatured']) {
                return false;
            }
            if ($category !== '' && $category !== 'All' && $p['category'] !== $category) {
                return false;
            }
            if ($search !== '') {
                $haystack = strtolower(implode(' ', [
                    $p['projectCode'],
                    $p['title'],
                    $p['picName'],
                    $p['nimPic'],
                    $p['nimMember1'] ?? '',
                    $p['nimMember2'] ?? '',
                    $p['description'],
                    $p['category'],
                ]));
                if (!str_contains($haystack, $search)) {
                    return false;
                }
            }
            return true;
        }));

        jsonResponse(200, ['projects' => $filtered]);
    }

    if (preg_match('#^/projects/([^/]+)$#', $route, $m) && $method === 'GET') {
        $code = urldecode($m[1]);
        $visitorTokens = resolveVisitorTokens([], false);
        $detail = dbGetPublicProjectDetail($pdo, $code, $visitorTokens);
        if ($detail === null) {
            jsonResponse(404, ['error' => 'Project not found.']);
        }
        jsonResponse(200, $detail);
    }

    if (preg_match('#^/projects/([^/]+)/unlock$#', $route, $m) && $method === 'POST') {
        $code = urldecode($m[1]);
        $body = getJsonBody();
        $visitorTokens = resolveVisitorTokens($body, true);
        if (count($visitorTokens) === 0) {
            jsonResponse(400, ['error' => 'Invalid visitor session identifier.']);
        }

        $tapToken = isset($body['tapToken']) && is_string($body['tapToken']) ? trim($body['tapToken']) : '';
        if ($tapToken === '' || strlen($tapToken) > 128) {
            jsonResponse(400, ['error' => 'Invalid booth token.']);
        }

        $accessMethod = ($body['method'] ?? '') === 'qr' ? 'qr' : 'nfc';
        $meta = extractClientMetadata();

        $result = dbUnlockProjectViaTap($pdo, [
            'codeOrId' => $code,
            'tapToken' => $tapToken,
            'visitorTokens' => $visitorTokens,
            'method' => $accessMethod,
            'ipAddress' => $meta['ipAddress'],
            'userAgent' => $meta['userAgent'],
        ]);

        if (!$result['ok']) {
            jsonResponse((int) $result['status'], ['error' => $result['error']]);
        }
        jsonResponse(200, $result['detail']);
    }

    if (preg_match('#^/projects/([^/]+)/reviews$#', $route, $m) && $method === 'POST') {
        $code = urldecode($m[1]);
        $body = getJsonBody();
        $visitorTokens = resolveVisitorTokens($body, true);
        if (count($visitorTokens) === 0) {
            jsonResponse(400, ['error' => 'Invalid visitor session identifier.']);
        }

        $ratingRaw = $body['rating'] ?? null;
        if (!is_numeric($ratingRaw) || (float) $ratingRaw != (int) $ratingRaw) {
            jsonResponse(400, ['error' => 'Rating must be an integer between 1 and 5.']);
        }
        $rating = (int) $ratingRaw;
        if ($rating < 1 || $rating > 5) {
            jsonResponse(400, ['error' => 'Rating must be an integer between 1 and 5.']);
        }

        $rawName = isset($body['visitorName']) && is_string($body['visitorName']) ? trim($body['visitorName']) : '';
        $visitorName = $rawName !== '' ? $rawName : 'Exhibition Visitor';
        if (mb_strlen($visitorName) > 60) {
            jsonResponse(400, ['error' => 'Visitor name must be 60 characters or fewer.']);
        }

        $comment = isset($body['comment']) && is_string($body['comment']) ? trim($body['comment']) : '';
        if (mb_strlen($comment) > 1500) {
            jsonResponse(400, ['error' => 'Feedback must be 1500 characters or fewer.']);
        }

        $meta = extractClientMetadata();
        $result = dbCreateProjectReview($pdo, [
            'codeOrId' => $code,
            'visitorName' => $visitorName,
            'rating' => $rating,
            'comment' => $comment,
            'visitorTokens' => $visitorTokens,
            'ipAddress' => $meta['ipAddress'],
            'userAgent' => $meta['userAgent'],
        ]);

        if (!$result['ok']) {
            jsonResponse((int) $result['status'], ['error' => $result['error']]);
        }
        jsonResponse(201, $result['detail']);
    }

    if ($route === '/admin/status' && $method === 'GET') {
        jsonResponse(200, dbGetAdminAuthStatus($pdo));
    }

    if ($route === '/admin/setup' && $method === 'POST') {
        $body = getJsonBody();
        $password = isset($body['password']) && is_string($body['password']) ? trim($body['password']) : '';
        $len = strlen($password);
        if ($len < 6 || $len > 128) {
            jsonResponse(400, ['error' => 'Admin password must be between 6 and 128 characters.']);
        }
        if (!dbClaimInitialAdminPassword($pdo, $password)) {
            jsonResponse(409, ['error' => 'Admin passcode is already configured.']);
        }
        jsonResponse(201, ['token' => issueAdminToken($pdo)]);
    }

    if ($route === '/admin/login' && $method === 'POST') {
        $status = dbGetAdminAuthStatus($pdo);
        if (!$status['configured']) {
            jsonResponse(409, ['error' => 'Admin password has not been initialized yet.']);
        }
        $body = getJsonBody();
        $password = isset($body['password']) && is_string($body['password']) ? $body['password'] : '';
        if ($password === '' || !dbVerifyAdminPassword($pdo, $password)) {
            jsonResponse(401, ['error' => 'Invalid admin passcode.']);
        }
        jsonResponse(200, ['token' => issueAdminToken($pdo)]);
    }

    if ($route === '/admin/overview' && $method === 'GET') {
        requireAdminAuth($pdo);
        jsonResponse(200, dbGetAdminOverview($pdo));
    }

    if ($route === '/admin/settings' && $method === 'PATCH') {
        requireAdminAuth($pdo);
        $body = getJsonBody();
        $mode = $body['ratingLimitMode'] ?? '';
        if ($mode !== 'global' && $mode !== 'per_booth') {
            jsonResponse(400, ['error' => 'Invalid ratingLimitMode value.']);
        }
        dbSetAdminRatingLimitMode($pdo, $mode);
        jsonResponse(200, dbGetAdminOverview($pdo));
    }

    if ($route === '/admin/projects' && $method === 'POST') {
        requireAdminAuth($pdo);
        $body = getJsonBody();

        $title = isset($body['title']) && is_string($body['title']) ? trim($body['title']) : '';
        $picName = isset($body['picName']) && is_string($body['picName']) ? trim($body['picName']) : '';
        $nimPic = isset($body['nimPic']) && is_string($body['nimPic']) ? trim($body['nimPic']) : '';

        if ($title === '' || mb_strlen($title) > 255) {
            jsonResponse(400, ['error' => 'Product / game title is required (max 255 characters).']);
        }
        if ($picName === '' || mb_strlen($picName) > 255) {
            jsonResponse(400, ['error' => 'PIC name is required (max 255 characters).']);
        }
        if ($nimPic === '' || mb_strlen($nimPic) > 128) {
            jsonResponse(400, ['error' => 'NIM PIC is required (max 128 characters).']);
        }

        $nimMember1Raw = isset($body['nimMember1']) && is_string($body['nimMember1']) ? trim($body['nimMember1']) : '';
        $nimMember2Raw = isset($body['nimMember2']) && is_string($body['nimMember2']) ? trim($body['nimMember2']) : '';
        if (mb_strlen($nimMember1Raw) > 128 || mb_strlen($nimMember2Raw) > 128) {
            jsonResponse(400, ['error' => 'Member NIM must be 128 characters or fewer.']);
        }

        $allowedCategories = [
            'Action & Arena',
            'Stealth & Survival',
            'Simulation & Multitasking',
            'Puzzle & Logic',
            'Typing & Reflex',
            'Voice & Motion Control',
        ];
        $categoryRaw = isset($body['category']) && is_string($body['category']) ? trim($body['category']) : '';
        $category = in_array($categoryRaw, $allowedCategories, true) ? $categoryRaw : $allowedCategories[0];

        $inputModeRaw = isset($body['inputMode']) && is_string($body['inputMode']) ? trim($body['inputMode']) : '';
        $inputMode = $inputModeRaw !== '' ? mb_substr($inputModeRaw, 0, 128) : 'Keyboard & Mouse';

        $description = isset($body['description']) && is_string($body['description']) ? trim($body['description']) : '';
        if (mb_strlen($description) > 5000) {
            jsonResponse(400, ['error' => 'Description must be 5000 characters or fewer.']);
        }

        $rawLink = isset($body['rawLink']) && is_string($body['rawLink']) ? trim($body['rawLink']) : '';
        if (mb_strlen($rawLink) > 1000) {
            jsonResponse(400, ['error' => 'Game URL must be 1000 characters or fewer.']);
        }
        if ($rawLink !== '' && normalizeSafeLaunchUrlPhp($rawLink) === null) {
            jsonResponse(400, ['error' => 'Please enter a valid http:// or https:// URL for the game link.']);
        }

        $projectCode = isset($body['projectCode']) && is_string($body['projectCode']) ? trim($body['projectCode']) : '';

        $result = dbCreateProject($pdo, [
            'projectCode' => $projectCode,
            'title' => $title,
            'picName' => $picName,
            'nimPic' => $nimPic,
            'nimMember1' => $nimMember1Raw !== '' ? $nimMember1Raw : null,
            'nimMember2' => $nimMember2Raw !== '' ? $nimMember2Raw : null,
            'category' => $category,
            'inputMode' => $inputMode,
            'description' => $description,
            'rawLink' => $rawLink,
            'isFeatured' => !empty($body['isFeatured']),
            'isVisible' => array_key_exists('isVisible', $body) ? (bool) $body['isVisible'] : true,
        ]);

        if (!$result['ok']) {
            jsonResponse((int) $result['status'], ['error' => $result['error']]);
        }

        $overview = dbGetAdminOverview($pdo);
        $overview['createdProjectCode'] = $result['projectCode'];
        jsonResponse(201, $overview);
    }

    if (preg_match('#^/admin/projects/([^/]+)$#', $route, $m) && $method === 'PATCH') {
        requireAdminAuth($pdo);
        $code = urldecode($m[1]);
        $body = getJsonBody();
        $updates = [];
        if (isset($body['isVisible']) && is_bool($body['isVisible'])) {
            $updates['isVisible'] = $body['isVisible'];
        }
        if (isset($body['isFeatured']) && is_bool($body['isFeatured'])) {
            $updates['isFeatured'] = $body['isFeatured'];
        }
        if (count($updates) === 0) {
            jsonResponse(400, ['error' => 'No valid update fields provided.']);
        }
        if (!dbUpdateProjectAdminFlags($pdo, $code, $updates)) {
            jsonResponse(404, ['error' => 'Project not found.']);
        }
        jsonResponse(200, dbGetAdminOverview($pdo));
    }

    if (preg_match('#^/admin/projects/([^/]+)/rotate-tap$#', $route, $m) && $method === 'POST') {
        requireAdminAuth($pdo);
        $code = urldecode($m[1]);
        if (!dbRotateProjectTapToken($pdo, $code)) {
            jsonResponse(404, ['error' => 'Project not found.']);
        }
        jsonResponse(200, dbGetAdminOverview($pdo));
    }

    if (preg_match('#^/admin/reviews/(\d+)$#', $route, $m) && $method === 'PATCH') {
        requireAdminAuth($pdo);
        $reviewId = (int) $m[1];
        $body = getJsonBody();
        if ($reviewId <= 0 || !isset($body['isHidden']) || !is_bool($body['isHidden'])) {
            jsonResponse(400, ['error' => 'Invalid review moderation request.']);
        }
        if (!dbModerateReviewVisibility($pdo, $reviewId, $body['isHidden'])) {
            jsonResponse(404, ['error' => 'Review not found.']);
        }
        jsonResponse(200, dbGetAdminOverview($pdo));
    }

    if (preg_match('#^/admin/reviews/(\d+)$#', $route, $m) && $method === 'DELETE') {
        requireAdminAuth($pdo);
        $reviewId = (int) $m[1];
        if ($reviewId <= 0) {
            jsonResponse(400, ['error' => 'Invalid review ID.']);
        }
        if (!dbDeleteReviewById($pdo, $reviewId)) {
            jsonResponse(404, ['error' => 'Review not found.']);
        }
        jsonResponse(200, dbGetAdminOverview($pdo));
    }

    if ($route === '/admin/reviews/reset' && $method === 'POST') {
        requireAdminAuth($pdo);
        dbResetAllReviews($pdo);
        jsonResponse(200, dbGetAdminOverview($pdo));
    }

    jsonResponse(404, ['error' => 'API endpoint not found.']);
} catch (PDOException $e) {
    error_log('MySQL API Error: ' . $e->getMessage());
    jsonResponse(503, ['error' => 'MySQL database error. Verify your MySQL server is running and .env credentials are correct.']);
} catch (Throwable $e) {
    error_log('API Error: ' . $e->getMessage());
    jsonResponse(500, ['error' => 'Internal server error.']);
}
