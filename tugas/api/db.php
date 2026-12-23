<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/helpers.php';

function ensureMysqlSchema(PDO $pdo): void
{
    static $initialized = false;
    if ($initialized) {
        return;
    }

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS projects (
            project_code VARCHAR(16) NOT NULL PRIMARY KEY,
            excel_row INT NOT NULL,
            excel_id INT NOT NULL,
            pic_name VARCHAR(255) NOT NULL,
            nim_pic VARCHAR(128) NOT NULL,
            nim_member_1 VARCHAR(128) NULL,
            nim_member_2 VARCHAR(128) NULL,
            title VARCHAR(255) NOT NULL,
            description MEDIUMTEXT NOT NULL,
            raw_link TEXT NOT NULL,
            launch_url TEXT NULL,
            category VARCHAR(128) NOT NULL,
            input_mode VARCHAR(128) NOT NULL,
            accent_color VARCHAR(32) NOT NULL DEFAULT 'cyan',
            artifact_kind VARCHAR(32) NOT NULL DEFAULT 'cube',
            cover_image VARCHAR(255) NOT NULL DEFAULT '',
            is_featured TINYINT(1) NOT NULL DEFAULT 0,
            is_visible TINYINT(1) NOT NULL DEFAULT 1,
            nfc_tap_token VARCHAR(128) NOT NULL DEFAULT '',
            nfc_tap_count INT NOT NULL DEFAULT 0,
            qr_scan_count INT NOT NULL DEFAULT 0
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS reviews (
            id INT AUTO_INCREMENT PRIMARY KEY,
            project_code VARCHAR(16) NOT NULL,
            visitor_name VARCHAR(120) NOT NULL,
            rating TINYINT NOT NULL,
            comment TEXT NOT NULL,
            fingerprint_hash VARCHAR(64) NOT NULL,
            device_fingerprint_hash VARCHAR(64) NOT NULL DEFAULT '',
            ip_address VARCHAR(64) NOT NULL DEFAULT '',
            user_agent VARCHAR(256) NOT NULL DEFAULT '',
            is_hidden TINYINT(1) NOT NULL DEFAULT 0,
            created_at VARCHAR(40) NOT NULL,
            UNIQUE KEY idx_reviews_unique_visitor (project_code, fingerprint_hash),
            KEY idx_reviews_device_fp (device_fingerprint_hash),
            CONSTRAINT fk_reviews_project FOREIGN KEY (project_code) REFERENCES projects(project_code) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS nfc_unlocks (
            project_code VARCHAR(16) NOT NULL,
            fingerprint_hash VARCHAR(64) NOT NULL,
            unlocked_at VARCHAR(40) NOT NULL,
            expires_at VARCHAR(40) NOT NULL,
            unlock_method VARCHAR(16) NOT NULL DEFAULT 'nfc',
            PRIMARY KEY (project_code, fingerprint_hash),
            CONSTRAINT fk_unlocks_project FOREIGN KEY (project_code) REFERENCES projects(project_code) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS booth_access_logs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            project_code VARCHAR(16) NOT NULL,
            access_method VARCHAR(16) NOT NULL,
            fingerprint_hash VARCHAR(64) NOT NULL,
            ip_address VARCHAR(64) NOT NULL DEFAULT '',
            user_agent VARCHAR(256) NOT NULL DEFAULT '',
            created_at VARCHAR(40) NOT NULL,
            KEY idx_booth_access_logs_lookup (project_code, fingerprint_hash, access_method),
            CONSTRAINT fk_access_logs_project FOREIGN KEY (project_code) REFERENCES projects(project_code) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS admin_config (
            config_key VARCHAR(128) NOT NULL PRIMARY KEY,
            config_value TEXT NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    // Seed all 43 projects if not yet present
    $seedProjects = require __DIR__ . '/../data/projects.php';
    $insertStmt = $pdo->prepare("
        INSERT IGNORE INTO projects (
            project_code, excel_row, excel_id, pic_name, nim_pic,
            nim_member_1, nim_member_2, title, description, raw_link,
            launch_url, category, input_mode, accent_color, artifact_kind,
            cover_image, is_featured, is_visible, nfc_tap_token
        ) VALUES (
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?
        )
    ");

    foreach ($seedProjects as $p) {
        $insertStmt->execute([
            $p['projectCode'],
            $p['excelRow'],
            $p['excelId'],
            $p['picName'],
            $p['nimPic'],
            $p['nimMember1'],
            $p['nimMember2'],
            $p['title'],
            $p['description'],
            $p['rawLink'],
            $p['launchUrl'],
            $p['category'],
            $p['inputMode'],
            $p['accentColor'],
            $p['artifactKind'],
            $p['coverImage'],
            $p['isFeatured'],
            $p['isVisible'],
            generateNfcTapToken(),
        ]);
    }

    $missingStmt = $pdo->query("SELECT project_code FROM projects WHERE nfc_tap_token IS NULL OR TRIM(nfc_tap_token) = ''");
    $updateTokenStmt = $pdo->prepare("UPDATE projects SET nfc_tap_token = ? WHERE project_code = ?");
    while ($row = $missingStmt->fetch()) {
        $updateTokenStmt->execute([generateNfcTapToken(), $row['project_code']]);
    }

    $initialized = true;
}

function resolveProjectCode(PDO $pdo, string $inputCode): ?string
{
    $cleaned = strtoupper(trim($inputCode));
    if ($cleaned === '') {
        return null;
    }

    $byCode = $pdo->prepare('SELECT project_code FROM projects WHERE UPPER(project_code) = ? LIMIT 1');
    $byCode->execute([$cleaned]);
    $found = $byCode->fetchColumn();
    if (is_string($found) && $found !== '') {
        return $found;
    }

    if (preg_match('/^\d+$/', $cleaned) === 1) {
        $byId = $pdo->prepare('SELECT project_code FROM projects WHERE excel_id = ? LIMIT 1');
        $byId->execute([(int) $cleaned]);
        $foundId = $byId->fetchColumn();
        if (is_string($foundId) && $foundId !== '') {
            return $foundId;
        }
    }

    return null;
}

function getAllActiveReviewsGrouped(PDO $pdo): array
{
    $stmt = $pdo->query('SELECT id, project_code, visitor_name, rating, comment, is_hidden, created_at FROM reviews WHERE is_hidden = 0 ORDER BY id DESC');
    $grouped = [];
    while ($r = $stmt->fetch()) {
        $grouped[$r['project_code']][] = $r;
    }
    return $grouped;
}

function getRatingLimitMode(PDO $pdo): string
{
    $stmt = $pdo->prepare("SELECT config_value FROM admin_config WHERE config_key = 'rating_limit_mode' LIMIT 1");
    $stmt->execute();
    $val = $stmt->fetchColumn();
    return $val === 'per_booth' ? 'per_booth' : 'global';
}

function getActiveTapUnlock(PDO $pdo, string $projectCode, array $fingerprintHashes): ?array
{
    if (count($fingerprintHashes) === 0) {
        return null;
    }
    $placeholders = implode(',', array_fill(0, count($fingerprintHashes), '?'));
    $stmt = $pdo->prepare("SELECT expires_at FROM nfc_unlocks WHERE project_code = ? AND fingerprint_hash IN ($placeholders)");
    $stmt->execute(array_merge([$projectCode], $fingerprintHashes));

    $now = time();
    $bestRow = null;
    $bestTs = 0;
    while ($row = $stmt->fetch()) {
        $ts = strtotime((string) $row['expires_at']);
        if ($ts !== false && $ts > $now && $ts > $bestTs) {
            $bestTs = $ts;
            $bestRow = $row;
        }
    }
    return $bestRow;
}

function dbListPublicProjects(PDO $pdo): array
{
    ensureMysqlSchema($pdo);
    $projects = $pdo->query('SELECT * FROM projects WHERE is_visible = 1 ORDER BY excel_row ASC')->fetchAll();
    $reviewsByCode = getAllActiveReviewsGrouped($pdo);

    return array_map(
        static fn(array $row): array => mapProjectRow($row, $reviewsByCode[$row['project_code']] ?? []),
        $projects
    );
}

function dbGetPublicProjectDetail(PDO $pdo, string $codeOrId, array $visitorTokens): ?array
{
    ensureMysqlSchema($pdo);
    $resolved = resolveProjectCode($pdo, $codeOrId);
    if ($resolved === null) {
        return null;
    }

    $projStmt = $pdo->prepare('SELECT * FROM projects WHERE project_code = ? AND is_visible = 1 LIMIT 1');
    $projStmt->execute([$resolved]);
    $row = $projStmt->fetch();
    if (!$row) {
        return null;
    }

    $revStmt = $pdo->prepare('SELECT id, project_code, visitor_name, rating, comment, is_hidden, created_at FROM reviews WHERE project_code = ? AND is_hidden = 0 ORDER BY id DESC');
    $revStmt->execute([$resolved]);
    $reviewRows = $revStmt->fetchAll();

    $cleanTokens = normalizeVisitorTokens($visitorTokens);
    $ratingLimitMode = getRatingLimitMode($pdo);
    $hasReviewed = false;
    $ratedOtherProjectCode = null;
    $canRate = false;
    $tapUnlockExpiresAt = null;

    if (count($cleanTokens) > 0) {
        $perProjectFps = array_map(static fn(string $t): string => hashVisitorFingerprint($resolved, $t), $cleanTokens);
        $globalFps = array_map(static fn(string $t): string => hashGlobalDeviceFingerprint($t), $cleanTokens);

        $ph = implode(',', array_fill(0, count($perProjectFps), '?'));
        $existStmt = $pdo->prepare("SELECT id FROM reviews WHERE project_code = ? AND fingerprint_hash IN ($ph) LIMIT 1");
        $existStmt->execute(array_merge([$resolved], $perProjectFps));
        $hasReviewed = (bool) $existStmt->fetchColumn();

        if (!$hasReviewed && $ratingLimitMode === 'global') {
            $gPh = implode(',', array_fill(0, count($globalFps), '?'));
            $otherStmt = $pdo->prepare("SELECT project_code FROM reviews WHERE device_fingerprint_hash <> '' AND device_fingerprint_hash IN ($gPh) LIMIT 1");
            $otherStmt->execute($globalFps);
            $otherCode = $otherStmt->fetchColumn();
            if (is_string($otherCode) && $otherCode !== '') {
                $ratedOtherProjectCode = $otherCode;
            }
        }

        $activeUnlock = getActiveTapUnlock($pdo, $resolved, $perProjectFps);
        if ($activeUnlock !== null) {
            $tapUnlockExpiresAt = (string) $activeUnlock['expires_at'];
        }
        $canRate = $activeUnlock !== null && !$hasReviewed && $ratedOtherProjectCode === null;
    }

    return [
        'project' => mapProjectRow($row, $reviewRows),
        'reviews' => array_map(static fn(array $r): array => [
            'id' => (int) $r['id'],
            'projectCode' => (string) $r['project_code'],
            'visitorName' => (string) $r['visitor_name'],
            'rating' => (int) $r['rating'],
            'comment' => (string) $r['comment'],
            'isHidden' => (int) $r['is_hidden'] === 1,
            'createdAt' => (string) $r['created_at'],
        ], $reviewRows),
        'hasReviewed' => $hasReviewed,
        'ratedOtherProjectCode' => $ratedOtherProjectCode,
        'ratingLimitMode' => $ratingLimitMode,
        'canRate' => $canRate,
        'tapUnlockExpiresAt' => $tapUnlockExpiresAt,
    ];
}

function dbUnlockProjectViaTap(PDO $pdo, array $params): array
{
    ensureMysqlSchema($pdo);
    $cleanTokens = normalizeVisitorTokens($params['visitorTokens'] ?? []);
    if (count($cleanTokens) === 0) {
        return ['ok' => false, 'status' => 400, 'error' => 'Invalid visitor session identifier.'];
    }

    $resolved = resolveProjectCode($pdo, (string) ($params['codeOrId'] ?? ''));
    if ($resolved === null) {
        return ['ok' => false, 'status' => 404, 'error' => 'Project not found.'];
    }

    $projStmt = $pdo->prepare('SELECT project_code, nfc_tap_token FROM projects WHERE project_code = ? AND is_visible = 1 LIMIT 1');
    $projStmt->execute([$resolved]);
    $projectRow = $projStmt->fetch();
    if (!$projectRow) {
        return ['ok' => false, 'status' => 404, 'error' => 'Project is not publicly visible.'];
    }

    $cleanedTap = trim((string) ($params['tapToken'] ?? ''));
    if ($cleanedTap === '' || !timingSafeTokenMatch((string) $projectRow['nfc_tap_token'], $cleanedTap)) {
        return [
            'ok' => false,
            'status' => 403,
            'error' => 'Invalid booth token. Please tap the NFC card or scan the QR code at this game booth.',
        ];
    }

    $accessMethod = ($params['method'] ?? '') === 'qr' ? 'qr' : 'nfc';
    $perProjectFps = array_map(static fn(string $t): string => hashVisitorFingerprint($resolved, $t), $cleanTokens);
    $now = time();
    $unlockedAt = gmdate('Y-m-d\TH:i:s\Z', $now);
    $expiresAt = gmdate('Y-m-d\TH:i:s\Z', $now + NFC_UNLOCK_DURATION_SECONDS);

    $unlockStmt = $pdo->prepare("
        INSERT INTO nfc_unlocks (project_code, fingerprint_hash, unlocked_at, expires_at, unlock_method)
        VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE unlocked_at = VALUES(unlocked_at), expires_at = VALUES(expires_at), unlock_method = VALUES(unlock_method)
    ");
    foreach ($perProjectFps as $fp) {
        $unlockStmt->execute([$resolved, $fp, $unlockedAt, $expiresAt, $accessMethod]);
    }

    $ph = implode(',', array_fill(0, count($perProjectFps), '?'));
    $recentStmt = $pdo->prepare("SELECT created_at FROM booth_access_logs WHERE project_code = ? AND fingerprint_hash IN ($ph) AND access_method = ? ORDER BY id DESC LIMIT 1");
    $recentStmt->execute(array_merge([$resolved], $perProjectFps, [$accessMethod]));
    $lastCreated = $recentStmt->fetchColumn();
    $lastTs = is_string($lastCreated) ? strtotime($lastCreated) : false;
    $isDuplicateBurst = $lastTs !== false && ($now - $lastTs) < 15;

    if (!$isDuplicateBurst) {
        $logStmt = $pdo->prepare('INSERT INTO booth_access_logs (project_code, access_method, fingerprint_hash, ip_address, user_agent, created_at) VALUES (?, ?, ?, ?, ?, ?)');
        $logStmt->execute([
            $resolved,
            $accessMethod,
            $perProjectFps[0],
            (string) ($params['ipAddress'] ?? ''),
            (string) ($params['userAgent'] ?? ''),
            $unlockedAt,
        ]);

        if ($accessMethod === 'qr') {
            $pdo->prepare('UPDATE projects SET qr_scan_count = qr_scan_count + 1 WHERE project_code = ?')->execute([$resolved]);
        } else {
            $pdo->prepare('UPDATE projects SET nfc_tap_count = nfc_tap_count + 1 WHERE project_code = ?')->execute([$resolved]);
        }
    }

    $detail = dbGetPublicProjectDetail($pdo, $resolved, $cleanTokens);
    if ($detail === null) {
        return ['ok' => false, 'status' => 500, 'error' => 'Failed to load unlocked project.'];
    }
    return ['ok' => true, 'detail' => $detail];
}

function dbCreateProjectReview(PDO $pdo, array $params): array
{
    ensureMysqlSchema($pdo);
    $cleanTokens = normalizeVisitorTokens($params['visitorTokens'] ?? []);
    if (count($cleanTokens) === 0) {
        return ['ok' => false, 'status' => 400, 'error' => 'Invalid visitor session identifier.'];
    }

    $resolved = resolveProjectCode($pdo, (string) ($params['codeOrId'] ?? ''));
    if ($resolved === null) {
        return ['ok' => false, 'status' => 404, 'error' => 'Project not found.'];
    }

    $visStmt = $pdo->prepare('SELECT project_code FROM projects WHERE project_code = ? AND is_visible = 1 LIMIT 1');
    $visStmt->execute([$resolved]);
    if (!$visStmt->fetchColumn()) {
        return ['ok' => false, 'status' => 404, 'error' => 'Project is not publicly visible.'];
    }

    $perProjectFps = array_map(static fn(string $t): string => hashVisitorFingerprint($resolved, $t), $cleanTokens);
    $globalFps = array_map(static fn(string $t): string => hashGlobalDeviceFingerprint($t), $cleanTokens);

    $ph = implode(',', array_fill(0, count($perProjectFps), '?'));
    $existStmt = $pdo->prepare("SELECT id FROM reviews WHERE project_code = ? AND fingerprint_hash IN ($ph) LIMIT 1");
    $existStmt->execute(array_merge([$resolved], $perProjectFps));
    if ($existStmt->fetchColumn()) {
        return ['ok' => false, 'status' => 409, 'error' => 'A rating from this device has already been recorded for this project.'];
    }

    $ratingLimitMode = getRatingLimitMode($pdo);
    if ($ratingLimitMode === 'global') {
        $gPh = implode(',', array_fill(0, count($globalFps), '?'));
        $otherStmt = $pdo->prepare("SELECT project_code FROM reviews WHERE device_fingerprint_hash <> '' AND device_fingerprint_hash IN ($gPh) LIMIT 1");
        $otherStmt->execute($globalFps);
        $otherCode = $otherStmt->fetchColumn();
        if (is_string($otherCode) && $otherCode !== '') {
            return [
                'ok' => false,
                'status' => 409,
                'error' => "This device has already submitted its 1 exhibition rating (for $otherCode). Only 1 rating per device is allowed.",
            ];
        }
    }

    $activeUnlock = getActiveTapUnlock($pdo, $resolved, $perProjectFps);
    if ($activeUnlock === null) {
        return [
            'ok' => false,
            'status' => 403,
            'error' => 'Rating is locked. Please tap the NFC card or scan the QR code at this game booth to unlock rating.',
        ];
    }

    $nowIso = gmdate('Y-m-d\TH:i:s\Z');
    try {
        $insStmt = $pdo->prepare('
            INSERT INTO reviews (
                project_code, visitor_name, rating, comment, fingerprint_hash, device_fingerprint_hash, ip_address, user_agent, is_hidden, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
        ');
        $insStmt->execute([
            $resolved,
            (string) $params['visitorName'],
            (int) $params['rating'],
            (string) $params['comment'],
            $perProjectFps[0],
            $globalFps[0],
            (string) ($params['ipAddress'] ?? ''),
            (string) ($params['userAgent'] ?? ''),
            $nowIso,
        ]);
    } catch (PDOException $e) {
        if ((string) $e->getCode() === '23000') {
            return ['ok' => false, 'status' => 409, 'error' => 'A rating from this device has already been recorded for this project.'];
        }
        throw $e;
    }

    $detail = dbGetPublicProjectDetail($pdo, $resolved, $cleanTokens);
    if ($detail === null) {
        return ['ok' => false, 'status' => 500, 'error' => 'Failed to reload updated project detail.'];
    }
    return ['ok' => true, 'detail' => $detail];
}

function dbGetAdminAuthStatus(PDO $pdo): array
{
    $envPass = envValue('ADMIN_PASSCODE');
    if ($envPass !== '') {
        return ['configured' => true, 'source' => 'env'];
    }
    ensureMysqlSchema($pdo);
    $stmt = $pdo->prepare("SELECT config_value FROM admin_config WHERE config_key = 'admin_password_hash' LIMIT 1");
    $stmt->execute();
    if ($stmt->fetchColumn()) {
        return ['configured' => true, 'source' => 'claimed'];
    }
    return ['configured' => false, 'source' => 'unclaimed'];
}

function dbClaimInitialAdminPassword(PDO $pdo, string $password): bool
{
    $status = dbGetAdminAuthStatus($pdo);
    if ($status['configured']) {
        return false;
    }
    ensureMysqlSchema($pdo);
    $hashed = password_hash($password, PASSWORD_DEFAULT);
    $stmt = $pdo->prepare("INSERT IGNORE INTO admin_config (config_key, config_value) VALUES ('admin_password_hash', ?)");
    $stmt->execute([$hashed]);
    return $stmt->rowCount() > 0;
}

function dbVerifyAdminPassword(PDO $pdo, string $password): bool
{
    $envPass = envValue('ADMIN_PASSCODE');
    if ($envPass !== '') {
        return timingSafeTokenMatch($envPass, $password);
    }
    ensureMysqlSchema($pdo);
    $stmt = $pdo->prepare("SELECT config_value FROM admin_config WHERE config_key = 'admin_password_hash' LIMIT 1");
    $stmt->execute();
    $hash = $stmt->fetchColumn();
    if (!is_string($hash) || $hash === '') {
        return false;
    }
    return password_verify($password, $hash);
}

function dbGetAdminOverview(PDO $pdo): array
{
    ensureMysqlSchema($pdo);
    $projectRows = $pdo->query('SELECT * FROM projects ORDER BY excel_row ASC')->fetchAll();
    $reviewsByCode = getAllActiveReviewsGrouped($pdo);

    $projects = [];
    $titleByCode = [];
    $totalNfcTaps = 0;
    $totalQrScans = 0;
    $visibleCount = 0;

    foreach ($projectRows as $row) {
        $mapped = mapProjectRow($row, $reviewsByCode[$row['project_code']] ?? []);
        $mapped['nfcTapToken'] = (string) $row['nfc_tap_token'];
        $mapped['nfcTapCount'] = (int) $row['nfc_tap_count'];
        $mapped['qrScanCount'] = (int) $row['qr_scan_count'];
        $projects[] = $mapped;
        $titleByCode[$mapped['projectCode']] = $mapped['title'];
        $totalNfcTaps += $mapped['nfcTapCount'];
        $totalQrScans += $mapped['qrScanCount'];
        if ($mapped['isVisible']) {
            $visibleCount += 1;
        }
    }

    $allReviews = $pdo->query('SELECT id, project_code, visitor_name, rating, comment, is_hidden, created_at, device_fingerprint_hash, ip_address, user_agent FROM reviews ORDER BY id DESC')->fetchAll();

    $reviews = [];
    $hiddenReviews = 0;
    foreach ($allReviews as $r) {
        $isHidden = (int) $r['is_hidden'] === 1;
        if ($isHidden) {
            $hiddenReviews += 1;
        }
        $fp = (string) ($r['device_fingerprint_hash'] ?? '');
        $reviews[] = [
            'id' => (int) $r['id'],
            'projectCode' => (string) $r['project_code'],
            'projectTitle' => $titleByCode[$r['project_code']] ?? (string) $r['project_code'],
            'visitorName' => (string) $r['visitor_name'],
            'rating' => (int) $r['rating'],
            'comment' => (string) $r['comment'],
            'isHidden' => $isHidden,
            'createdAt' => (string) $r['created_at'],
            'ipAddress' => (string) ($r['ip_address'] ?? ''),
            'userAgent' => (string) ($r['user_agent'] ?? ''),
            'deviceHash' => $fp !== '' ? substr($fp, 0, 12) : '',
        ];
    }

    return [
        'projects' => $projects,
        'reviews' => $reviews,
        'ratingLimitMode' => getRatingLimitMode($pdo),
        'stats' => [
            'totalProjects' => count($projects),
            'visibleProjects' => $visibleCount,
            'totalReviews' => count($reviews),
            'hiddenReviews' => $hiddenReviews,
            'totalNfcTaps' => $totalNfcTaps,
            'totalQrScans' => $totalQrScans,
        ],
    ];
}

function dbSetAdminRatingLimitMode(PDO $pdo, string $mode): void
{
    ensureMysqlSchema($pdo);
    $normalized = $mode === 'per_booth' ? 'per_booth' : 'global';
    $stmt = $pdo->prepare("INSERT INTO admin_config (config_key, config_value) VALUES ('rating_limit_mode', ?) ON DUPLICATE KEY UPDATE config_value = VALUES(config_value)");
    $stmt->execute([$normalized]);
}

function dbRotateProjectTapToken(PDO $pdo, string $code): bool
{
    ensureMysqlSchema($pdo);
    $resolved = resolveProjectCode($pdo, $code);
    if ($resolved === null) {
        return false;
    }
    $stmt = $pdo->prepare('UPDATE projects SET nfc_tap_token = ? WHERE project_code = ?');
    $stmt->execute([generateNfcTapToken(), $resolved]);
    return $stmt->rowCount() > 0;
}

function dbUpdateProjectAdminFlags(PDO $pdo, string $code, array $updates): bool
{
    ensureMysqlSchema($pdo);
    $resolved = resolveProjectCode($pdo, $code);
    if ($resolved === null) {
        return false;
    }

    $sel = $pdo->prepare('SELECT is_visible, is_featured FROM projects WHERE project_code = ? LIMIT 1');
    $sel->execute([$resolved]);
    $existing = $sel->fetch();
    if (!$existing) {
        return false;
    }

    $nextVisible = array_key_exists('isVisible', $updates) ? ($updates['isVisible'] ? 1 : 0) : (int) $existing['is_visible'];
    $nextFeatured = array_key_exists('isFeatured', $updates) ? ($updates['isFeatured'] ? 1 : 0) : (int) $existing['is_featured'];

    $upd = $pdo->prepare('UPDATE projects SET is_visible = ?, is_featured = ? WHERE project_code = ?');
    $upd->execute([$nextVisible, $nextFeatured, $resolved]);
    return true;
}

function dbCreateProject(PDO $pdo, array $data): array
{
    ensureMysqlSchema($pdo);

    $maxRow = (int) ($pdo->query('SELECT COALESCE(MAX(excel_row), 0) FROM projects')->fetchColumn() ?: 0);
    $maxId = (int) ($pdo->query('SELECT COALESCE(MAX(excel_id), 0) FROM projects')->fetchColumn() ?: 0);
    $nextRow = $maxRow + 1;
    $nextId = $maxId + 1;

    $rawCode = strtoupper(trim((string) ($data['projectCode'] ?? '')));
    if ($rawCode === '') {
        $candidateId = $nextId;
        do {
            $projectCode = 'PRJ' . str_pad((string) $candidateId, 3, '0', STR_PAD_LEFT);
            $chk = $pdo->prepare('SELECT 1 FROM projects WHERE UPPER(project_code) = ? LIMIT 1');
            $chk->execute([$projectCode]);
            $exists = (bool) $chk->fetchColumn();
            $candidateId += 1;
        } while ($exists);
    } else {
        if (preg_match('/^[A-Z0-9_-]{3,16}$/', $rawCode) !== 1) {
            return [
                'ok' => false,
                'status' => 400,
                'error' => 'Project code must be 3-16 characters using letters, numbers, hyphens, or underscores.',
            ];
        }
        $chk = $pdo->prepare('SELECT 1 FROM projects WHERE UPPER(project_code) = ? LIMIT 1');
        $chk->execute([$rawCode]);
        if ($chk->fetchColumn()) {
            return [
                'ok' => false,
                'status' => 409,
                'error' => "Project code $rawCode already exists. Leave blank to auto-generate or choose another code.",
            ];
        }
        $projectCode = $rawCode;
    }

    $rawLink = trim((string) ($data['rawLink'] ?? ''));
    $launchUrl = normalizeSafeLaunchUrlPhp($rawLink);
    $isFeatured = !empty($data['isFeatured']) ? 1 : 0;
    $isVisible = array_key_exists('isVisible', $data) ? (!empty($data['isVisible']) ? 1 : 0) : 1;
    $tapToken = generateNfcTapToken();

    $stmt = $pdo->prepare('
        INSERT INTO projects (
            project_code, excel_row, excel_id, pic_name, nim_pic,
            nim_member_1, nim_member_2, title, description, raw_link,
            launch_url, category, input_mode, accent_color, artifact_kind,
            cover_image, is_featured, is_visible, nfc_tap_token
        ) VALUES (
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?
        )
    ');

    try {
        $stmt->execute([
            $projectCode,
            $nextRow,
            $nextId,
            (string) $data['picName'],
            (string) $data['nimPic'],
            $data['nimMember1'],
            $data['nimMember2'],
            (string) $data['title'],
            (string) ($data['description'] ?? ''),
            $rawLink,
            $launchUrl,
            (string) $data['category'],
            (string) $data['inputMode'],
            'cyan',
            'cube',
            '',
            $isFeatured,
            $isVisible,
            $tapToken,
        ]);
    } catch (PDOException $e) {
        if ((string) $e->getCode() === '23000') {
            return ['ok' => false, 'status' => 409, 'error' => "Project code $projectCode already exists."];
        }
        throw $e;
    }

    return ['ok' => true, 'projectCode' => $projectCode];
}

function dbModerateReviewVisibility(PDO $pdo, int $reviewId, bool $isHidden): bool
{
    ensureMysqlSchema($pdo);
    $sel = $pdo->prepare('SELECT id FROM reviews WHERE id = ? LIMIT 1');
    $sel->execute([$reviewId]);
    if (!$sel->fetchColumn()) {
        return false;
    }
    $stmt = $pdo->prepare('UPDATE reviews SET is_hidden = ? WHERE id = ?');
    $stmt->execute([$isHidden ? 1 : 0, $reviewId]);
    return true;
}

function dbDeleteReviewById(PDO $pdo, int $reviewId): bool
{
    ensureMysqlSchema($pdo);
    $stmt = $pdo->prepare('DELETE FROM reviews WHERE id = ?');
    $stmt->execute([$reviewId]);
    return $stmt->rowCount() > 0;
}

function dbResetAllReviews(PDO $pdo): int
{
    ensureMysqlSchema($pdo);
    $stmt = $pdo->prepare('DELETE FROM reviews');
    $stmt->execute();
    return $stmt->rowCount();
}
