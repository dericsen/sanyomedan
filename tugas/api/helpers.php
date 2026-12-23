<?php
declare(strict_types=1);

const NFC_UNLOCK_DURATION_SECONDS = 3600; // 60 minutes per booth tap
const DEVICE_COOKIE_NAME = 'sanyo_device_id';

function jsonResponse(int $status, mixed $payload): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store, max-age=0');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function getJsonBody(): array
{
    $raw = file_get_contents('php://input');
    if (!is_string($raw) || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function getRequestHeader(string $name): string
{
    $upper = strtoupper(str_replace('-', '_', $name));
    $candidates = ['HTTP_' . $upper, $upper, 'REDIRECT_HTTP_' . $upper];
    foreach ($candidates as $key) {
        if (!empty($_SERVER[$key])) {
            return trim((string) $_SERVER[$key]);
        }
    }
    if (function_exists('getallheaders')) {
        foreach (getallheaders() as $hKey => $hVal) {
            if (strcasecmp((string) $hKey, $name) === 0) {
                return trim((string) $hVal);
            }
        }
    }
    return '';
}

function isValidDeviceToken(?string $value): bool
{
    if ($value === null) {
        return false;
    }
    $trimmed = trim($value);
    $len = strlen($trimmed);
    return $len >= 8 && $len <= 128 && preg_match('/^[a-zA-Z0-9_-]+$/', $trimmed) === 1;
}

function resolveVisitorTokens(array $body, bool $issueIfMissing = false): array
{
    $cookieToken = $_COOKIE[DEVICE_COOKIE_NAME] ?? null;
    $headerToken = getRequestHeader('x-visitor-token');
    $payloadToken = isset($body['visitorToken']) && is_string($body['visitorToken']) ? $body['visitorToken'] : null;

    $validCookie = isValidDeviceToken(is_string($cookieToken) ? $cookieToken : null) ? trim((string) $cookieToken) : null;
    $validHeader = isValidDeviceToken($headerToken) ? trim($headerToken) : null;
    $validPayload = isValidDeviceToken($payloadToken) ? trim((string) $payloadToken) : null;

    $activeCookie = $validCookie;
    if ($activeCookie === null && ($validHeader !== null || $validPayload !== null || $issueIfMissing)) {
        $activeCookie = $validHeader ?? $validPayload ?? bin2hex(random_bytes(16));
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ||
            strtolower(getRequestHeader('x-forwarded-proto')) === 'https';

        setcookie(DEVICE_COOKIE_NAME, $activeCookie, [
            'expires' => time() + 31536000,
            'path' => '/',
            'secure' => $isHttps,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }

    $tokens = [];
    foreach ([$activeCookie, $validHeader, $validPayload] as $t) {
        if ($t !== null && !in_array($t, $tokens, true)) {
            $tokens[] = $t;
        }
    }
    return $tokens;
}

function normalizeVisitorTokens(array $tokens): array
{
    $seen = [];
    foreach ($tokens as $raw) {
        $trimmed = is_string($raw) ? trim($raw) : '';
        if (strlen($trimmed) >= 8 && strlen($trimmed) <= 128 && !in_array($trimmed, $seen, true)) {
            $seen[] = $trimmed;
        }
    }
    return $seen;
}

function generateNfcTapToken(): string
{
    return rtrim(strtr(base64_encode(random_bytes(12)), '+/', '-_'), '=');
}

function hashVisitorFingerprint(string $projectCode, string $visitorToken): string
{
    return hash('sha256', $projectCode . ':' . $visitorToken);
}

function hashGlobalDeviceFingerprint(string $visitorToken): string
{
    return hash('sha256', 'GLOBAL_EXHIBITION:' . $visitorToken);
}

function timingSafeTokenMatch(string $expected, string $provided): bool
{
    return hash_equals(hash('sha256', $expected, true), hash('sha256', $provided, true));
}

function normalizeSafeLaunchUrlPhp(?string $rawLink): ?string
{
    $trimmed = trim((string) ($rawLink ?? ''));
    if ($trimmed === '') {
        return null;
    }

    $candidate = preg_match('#^https?://#i', $trimmed) === 1 ? $trimmed : 'https://' . $trimmed;
    $parts = parse_url($candidate);
    if (!is_array($parts)) {
        return null;
    }
    $scheme = strtolower((string) ($parts['scheme'] ?? ''));
    $host = (string) ($parts['host'] ?? '');
    if (($scheme !== 'http' && $scheme !== 'https') || $host === '' || !str_contains($host, '.')) {
        return null;
    }
    if (!filter_var($candidate, FILTER_VALIDATE_URL)) {
        return null;
    }
    return $candidate;
}

function sanitizeClientIp(?string $raw): string
{
    if ($raw === null || $raw === '') {
        return '';
    }
    $parts = explode(',', $raw);
    $candidate = trim($parts[0] ?? '');
    if ($candidate === '') {
        return '';
    }
    if (str_starts_with($candidate, '::ffff:')) {
        $candidate = substr($candidate, 7);
    }
    if (str_starts_with($candidate, '[')) {
        $closeIdx = strpos($candidate, ']');
        if ($closeIdx !== false && $closeIdx > 1) {
            $candidate = substr($candidate, 1, $closeIdx - 1);
        }
    } elseif (preg_match('/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/', $candidate) === 1) {
        $candidate = explode(':', $candidate)[0] ?? $candidate;
    }
    $cleaned = substr((string) preg_replace('/[^a-fA-F0-9:.]/', '', $candidate), 0, 64);
    return preg_match('/^[a-fA-F0-9:.]{3,64}$/', $cleaned) === 1 ? $cleaned : '';
}

function sanitizeUserAgent(?string $raw): string
{
    if ($raw === null || $raw === '') {
        return '';
    }
    $cleaned = (string) preg_replace('/[\r\n\t\x00-\x1f\x7f]/', ' ', $raw);
    $collapsed = trim((string) preg_replace('/\s+/', ' ', $cleaned));
    return substr($collapsed, 0, 256);
}

function extractClientMetadata(): array
{
    $ipCandidates = [
        getRequestHeader('x-vercel-forwarded-for'),
        getRequestHeader('x-real-ip'),
        getRequestHeader('cf-connecting-ip'),
        getRequestHeader('x-forwarded-for'),
        $_SERVER['REMOTE_ADDR'] ?? '',
    ];

    $ipAddress = '';
    foreach ($ipCandidates as $candidate) {
        $parsed = sanitizeClientIp($candidate);
        if ($parsed !== '') {
            $ipAddress = $parsed;
            break;
        }
    }

    $userAgent = sanitizeUserAgent(getRequestHeader('user-agent'));
    return [
        'ipAddress' => $ipAddress,
        'userAgent' => $userAgent,
    ];
}

function base64UrlEncode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64UrlDecode(string $data): string|false
{
    $padded = strtr($data, '-_', '+/');
    $mod = strlen($padded) % 4;
    if ($mod > 0) {
        $padded .= str_repeat('=', 4 - $mod);
    }
    return base64_decode($padded, true);
}

function getSigningSecret(PDO $pdo): string
{
    $envSecret = envValue('SESSION_SECRET');
    if (strlen($envSecret) >= 16) {
        return $envSecret;
    }

    $stmt = $pdo->prepare("SELECT config_value FROM admin_config WHERE config_key = 'session_signing_secret'");
    $stmt->execute();
    $existing = $stmt->fetchColumn();
    if (is_string($existing) && strlen($existing) >= 32) {
        return $existing;
    }

    $generated = bin2hex(random_bytes(32));
    $ins = $pdo->prepare("INSERT IGNORE INTO admin_config (config_key, config_value) VALUES ('session_signing_secret', ?)");
    $ins->execute([$generated]);

    $stmt->execute();
    $stored = $stmt->fetchColumn();
    return is_string($stored) && $stored !== '' ? $stored : $generated;
}

function issueAdminToken(PDO $pdo): string
{
    $payload = base64UrlEncode((string) json_encode([
        'role' => 'admin',
        'exp' => time() + (12 * 3600),
    ]));
    $sig = base64UrlEncode(hash_hmac('sha256', $payload, getSigningSecret($pdo), true));
    return $payload . '.' . $sig;
}

function verifyAdminToken(PDO $pdo, string $token): bool
{
    $parts = explode('.', $token);
    if (count($parts) !== 2) {
        return false;
    }
    [$payload, $sig] = $parts;
    if ($payload === '' || $sig === '') {
        return false;
    }

    $expectedSig = base64UrlEncode(hash_hmac('sha256', $payload, getSigningSecret($pdo), true));
    if (!hash_equals($expectedSig, $sig)) {
        return false;
    }

    $decoded = base64UrlDecode($payload);
    if (!is_string($decoded)) {
        return false;
    }
    $parsed = json_decode($decoded, true);
    if (!is_array($parsed)) {
        return false;
    }

    return ($parsed['role'] ?? '') === 'admin' && is_numeric($parsed['exp'] ?? null) && ((int) $parsed['exp']) > time();
}

function requireAdminAuth(PDO $pdo): void
{
    $auth = getRequestHeader('authorization');
    if (!preg_match('/^Bearer\s+(.+)$/i', $auth, $m) || !verifyAdminToken($pdo, trim($m[1]))) {
        jsonResponse(401, ['error' => 'Unauthorized. Please sign in to the admin console.']);
    }
}

function mapProjectRow(array $row, array $reviewsForProject): array
{
    $activeReviews = array_filter($reviewsForProject, static fn(array $r): bool => (int) $r['is_hidden'] === 0);
    $distribution = ['5' => 0, '4' => 0, '3' => 0, '2' => 0, '1' => 0];
    $sum = 0;
    $count = 0;

    foreach ($activeReviews as $r) {
        $score = (int) $r['rating'];
        if ($score >= 1 && $score <= 5) {
            $distribution[(string) $score] += 1;
            $sum += $score;
            $count += 1;
        }
    }

    $avgRating = $count > 0 ? round($sum / $count, 1) : null;

    return [
        'projectCode' => (string) $row['project_code'],
        'excelRow' => (int) $row['excel_row'],
        'excelId' => (int) $row['excel_id'],
        'picName' => (string) $row['pic_name'],
        'nimPic' => (string) $row['nim_pic'],
        'nimMember1' => $row['nim_member_1'] !== null ? (string) $row['nim_member_1'] : null,
        'nimMember2' => $row['nim_member_2'] !== null ? (string) $row['nim_member_2'] : null,
        'title' => (string) $row['title'],
        'description' => (string) $row['description'],
        'rawLink' => (string) $row['raw_link'],
        'launchUrl' => $row['launch_url'] !== null ? (string) $row['launch_url'] : null,
        'category' => (string) $row['category'],
        'inputMode' => (string) $row['input_mode'],
        'accentColor' => $row['accent_color'] === 'amber' ? 'amber' : 'cyan',
        'artifactKind' => (string) $row['artifact_kind'],
        'coverImage' => (string) $row['cover_image'],
        'isFeatured' => (int) $row['is_featured'] === 1,
        'isVisible' => (int) $row['is_visible'] === 1,
        'avgRating' => $avgRating,
        'ratingCount' => $count,
        'distribution' => [
            5 => $distribution['5'],
            4 => $distribution['4'],
            3 => $distribution['3'],
            2 => $distribution['2'],
            1 => $distribution['1'],
        ],
    ];
}
