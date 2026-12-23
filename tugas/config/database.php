<?php
declare(strict_types=1);

/**
 * Loads .env variables (if present) and returns a configured MySQL PDO connection.
 * Supports both Local MySQL (XAMPP / Laragon / MAMP) and Cloud MySQL (with optional TLS).
 */

function loadEnvFile(string $envPath): void
{
    static $loaded = false;
    if ($loaded || !is_file($envPath)) {
        $loaded = true;
        return;
    }
    $loaded = true;

    $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if (!is_array($lines)) {
        return;
    }

    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '#')) {
            continue;
        }
        $eqPos = strpos($trimmed, '=');
        if ($eqPos === false) {
            continue;
        }
        $key = trim(substr($trimmed, 0, $eqPos));
        $val = trim(substr($trimmed, $eqPos + 1));
        if ($key === '') {
            continue;
        }
        if (
            (str_starts_with($val, '"') && str_ends_with($val, '"')) ||
            (str_starts_with($val, "'") && str_ends_with($val, "'"))
        ) {
            $val = substr($val, 1, -1);
        }
        if (getenv($key) === false && !isset($_ENV[$key])) {
            putenv("$key=$val");
            $_ENV[$key] = $val;
        }
    }
}

function envValue(string $key, string $default = ''): string
{
    loadEnvFile(dirname(__DIR__) . '/.env');
    $val = $_ENV[$key] ?? getenv($key);
    if ($val === false || $val === null) {
        return $default;
    }
    return trim((string) $val);
}

function getMysqlPdo(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $databaseUrl = envValue('DATABASE_URL');
    $host = envValue('MYSQL_HOST', '127.0.0.1');
    $port = (int) envValue('MYSQL_PORT', '3306');
    $dbName = envValue('MYSQL_DATABASE', 'sanyo_exhibition');
    $user = envValue('MYSQL_USERNAME', 'root');
    $pass = envValue('MYSQL_PASSWORD', '');
    $sslEnabled = strtolower(envValue('MYSQL_SSL', 'false')) === 'true';
    $sslCa = envValue('MYSQL_SSL_CA', '');

    if ($databaseUrl !== '') {
        $parsed = parse_url($databaseUrl);
        if (is_array($parsed)) {
            $host = $parsed['host'] ?? $host;
            $port = isset($parsed['port']) ? (int) $parsed['port'] : $port;
            $user = isset($parsed['user']) ? urldecode($parsed['user']) : $user;
            $pass = isset($parsed['pass']) ? urldecode($parsed['pass']) : $pass;
            if (!empty($parsed['path'])) {
                $dbName = ltrim($parsed['path'], '/');
            }
            if (!empty($parsed['query'])) {
                parse_str($parsed['query'], $q);
                $sslMode = strtoupper((string) ($q['ssl-mode'] ?? $q['sslmode'] ?? ''));
                if ($sslMode === 'REQUIRED' || $sslMode === 'VERIFY_CA' || $sslMode === 'VERIFY_IDENTITY') {
                    $sslEnabled = true;
                }
            }
        }
    }

    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];

    if ($sslEnabled) {
        if ($sslCa !== '' && is_file($sslCa)) {
            $options[PDO::MYSQL_ATTR_SSL_CA] = $sslCa;
            $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = true;
        } else {
            $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = false;
        }
    }

    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $dbName);
    $pdo = new PDO($dsn, $user, $pass, $options);
    return $pdo;
}
