<?php

namespace App\Services;

use Smalot\PdfParser\Parser as PdfParser;

class CvParserService
{
    public const SKILL_SYNONYMS = [
        'ts' => 'typescript',
        'type script' => 'typescript',
        'typescript' => 'typescript',
        'js' => 'javascript',
        'java script' => 'javascript',
        'ecmascript' => 'javascript',
        'javascript' => 'javascript',
        'reactjs' => 'react',
        'react.js' => 'react',
        'react' => 'react',
        'vuejs' => 'vue',
        'vue.js' => 'vue',
        'vue' => 'vue',
        'nodejs' => 'node.js',
        'node.js' => 'node.js',
        'node' => 'node.js',
        'postgres' => 'postgresql',
        'postgresql' => 'postgresql',
        'psql' => 'postgresql',
        'k8s' => 'kubernetes',
        'kubernetes' => 'kubernetes',
        'aws' => 'aws',
        'amazon web services' => 'aws',
        'gcp' => 'google cloud',
        'google cloud platform' => 'google cloud',
        'docker' => 'docker',
        'python' => 'python',
        'py' => 'python',
        'java' => 'java',
        'php' => 'php',
        'laravel' => 'laravel',
        'sql' => 'sql',
        'graphql' => 'graphql',
        'rest' => 'rest api',
        'rest api' => 'rest api',
        'ci' => 'ci/cd',
        'ci/cd' => 'ci/cd',
        'devops' => 'devops',
        'agile' => 'agile',
        'scrum' => 'scrum',
        'figma' => 'figma',
        'rh' => 'ressources humaines',
        'hr' => 'ressources humaines',
        'talent acquisition' => 'recrutement',
        'recrutement' => 'recrutement',
        'ats' => 'ats',
        'comptabilite' => 'comptabilite',
        'accounting' => 'comptabilite',
        'machine learning' => 'machine learning',
        'ml' => 'machine learning',
        'ia' => 'intelligence artificielle',
        'ai' => 'intelligence artificielle',
    ];

    public static function normalizeSkill(string $skill): string
    {
        $cleaned = strtolower(trim($skill));
        return self::SKILL_SYNONYMS[$cleaned] ?? $cleaned;
    }

    public static function parseBuffer(string $content, string $mimeType, string $originalName): array
    {
        $rawText = '';
        $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));

        try {
            if ($ext === 'pdf' || str_contains($mimeType, 'pdf')) {
                $parser = new PdfParser();
                $pdf = $parser->parseContent($content);
                $rawText = $pdf->getText();
            } elseif ($ext === 'docx' || str_contains($mimeType, 'wordprocessingml')) {
                $tmpPath = tempnam(sys_get_temp_dir(), 'docx_');
                file_put_contents($tmpPath, $content);
                $zip = new \ZipArchive();
                if ($zip->open($tmpPath) === true) {
                    $xml = $zip->getFromName('word/document.xml');
                    $zip->close();
                    if ($xml !== false) {
                        $rawText = trim(html_entity_decode(strip_tags(str_replace('</w:p>', "\n", $xml))));
                    }
                }
                @unlink($tmpPath);
            } else {
                $rawText = $content;
            }
        } catch (\Throwable $e) {
            return array_merge(self::extractStructuredFieldsFromText(''), [
                'parseSuccess' => false,
                'parseError' => $e->getMessage(),
            ]);
        }

        return self::extractStructuredFieldsFromText($rawText);
    }

    public static function extractStructuredFieldsFromText(string $text): array
    {
        $normalizedText = trim(str_replace("\r\n", "\n", $text));
        $lower = strtolower($normalizedText);

        preg_match('/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/', $normalizedText, $emailMatch);
        $email = isset($emailMatch[0]) ? strtolower($emailMatch[0]) : null;

        preg_match('/(?:\+?\d{1,3}[\s.-]?)?(?:\(0\)|0)?[1-9](?:[\s.-]?\d{2}){4}/', $normalizedText, $phoneMatch);
        $phone = isset($phoneMatch[0]) ? preg_replace('/[\s.-]/', '', $phoneMatch[0]) : null;

        $lines = array_values(array_filter(array_map('trim', explode("\n", $normalizedText))));
        $firstName = null;
        $lastName = null;
        if (count($lines) > 0) {
            $firstLine = $lines[0];
            $words = preg_split('/\s+/', $firstLine);
            if (!str_contains($firstLine, '@') && !preg_match('/\d/', $firstLine) && count($words) <= 4) {
                $firstName = $words[0] ?? null;
                $rest = array_slice($words, 1);
                $lastName = count($rest) > 0 ? implode(' ', $rest) : null;
            }
        }

        $experienceYears = 0;
        if (preg_match('/(\d{1,2})\s*(?:\+\s*)?(?:ans?|years?|années?)\s*(?:d[\'’]expérience|of experience|exp)/i', $normalizedText, $expMatch)) {
            $experienceYears = min(45, (int) $expMatch[1]);
        } elseif (preg_match_all('/\b(199\d|20[0-2]\d)\b/', $normalizedText, $yearMatches) && count($yearMatches[1]) >= 2) {
            $years = array_map('intval', $yearMatches[1]);
            $diff = max($years) - min($years);
            if ($diff > 0 && $diff <= 40) {
                $experienceYears = $diff;
            }
        }

        $foundSkills = [];
        foreach (self::SKILL_SYNONYMS as $synonym => $canonical) {
            $escaped = preg_quote($synonym, '/');
            if (preg_match('/(^|[^a-z0-9])' . $escaped . '([^a-z0-9]|$)/i', $lower)) {
                $foundSkills[$canonical] = true;
            }
        }

        $cities = ['paris', 'lyon', 'marseille', 'toulouse', 'bordeaux', 'nantes', 'lille', 'casablanca', 'rabat', 'london', 'remote', 'télétravail'];
        $location = null;
        foreach ($cities as $city) {
            if (str_contains($lower, $city)) {
                $location = ucfirst($city);
                break;
            }
        }

        $languages = [];
        foreach (['français' => 'fr', 'french' => 'fr', 'anglais' => 'en', 'english' => 'en', 'arabe' => 'ar', 'arabic' => 'ar', 'espagnol' => 'es', 'spanish' => 'es'] as $kw => $code) {
            if (str_contains($lower, $kw)) {
                $languages[$code] = true;
            }
        }

        return [
            'rawText' => $normalizedText,
            'firstName' => $firstName,
            'lastName' => $lastName,
            'email' => $email,
            'phone' => $phone,
            'location' => $location,
            'experienceYears' => $experienceYears,
            'normalizedSkills' => array_keys($foundSkills),
            'languages' => array_keys($languages),
            'education' => [],
            'parseSuccess' => true,
        ];
    }
}
