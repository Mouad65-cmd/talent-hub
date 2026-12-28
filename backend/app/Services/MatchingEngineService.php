<?php

namespace App\Services;

class MatchingEngineService
{
    public const MODEL_VERSION = 'v1.0-weighted-explainable';

    public static function computeMatchScore(array $candidate, array $job): array
    {
        $candSkills = array_flip(array_map([CvParserService::class, 'normalizeSkill'], $candidate['normalizedSkills'] ?? []));
        $candLangs = array_flip(array_map(fn ($l) => strtolower(trim($l)), $candidate['languages'] ?? []));
        $candLoc = strtolower(trim($candidate['location'] ?? ''));
        $jobLoc = strtolower(trim($job['location'] ?? ''));
        $expYears = (float) ($candidate['experienceYears'] ?? 0);

        $eliminatoryReasons = [];
        foreach (($job['eliminatoryCriteria'] ?? []) as $elim) {
            $type = $elim['type'] ?? '';
            $reqVal = $elim['requiredValue'] ?? '';
            if ($type === 'SKILL') {
                $reqSkill = CvParserService::normalizeSkill((string) $reqVal);
                if (!isset($candSkills[$reqSkill])) {
                    $eliminatoryReasons[] = "Compétence éliminatoire manquante : {$reqSkill}";
                }
            } elseif ($type === 'MIN_EXPERIENCE') {
                $minExp = (float) $reqVal;
                if ($expYears < $minExp) {
                    $eliminatoryReasons[] = "Expérience insuffisante : {$expYears} ans < {$minExp} ans requis";
                }
            } elseif ($type === 'LANGUAGE') {
                $reqLang = strtolower(trim((string) $reqVal));
                if (!isset($candLangs[$reqLang])) {
                    $eliminatoryReasons[] = "Langue requise manquante : {$reqLang}";
                }
            } elseif ($type === 'LOCATION' && ($job['remotePolicy'] ?? '') !== 'FULL_REMOTE') {
                $reqLoc = strtolower(trim((string) $reqVal));
                if ($candLoc !== '' && !str_contains($candLoc, $reqLoc)) {
                    $eliminatoryReasons[] = "Localisation différente : {$candidate['location']} != {$reqVal}";
                }
            }
        }

        $criteria = $job['weightedCriteria'] ?? [];
        if (empty($criteria)) {
            $criteria = [];
            foreach (($job['requiredSkills'] ?? []) as $s) {
                $criteria[] = ['name' => "Compétence: {$s}", 'type' => 'SKILL', 'weight' => 10, 'targetValue' => $s];
            }
            $criteria[] = ['name' => 'Localisation / Télétravail', 'type' => 'LOCATION', 'weight' => 10, 'targetValue' => $job['location'] ?? ''];
            $criteria[] = ['name' => 'Expérience globale', 'type' => 'EXPERIENCE', 'weight' => 15, 'targetValue' => 2];
        }

        $totalWeight = max(1, array_sum(array_map(fn ($c) => max(0, (float) ($c['weight'] ?? 0)), $criteria)));
        $breakdown = [];
        $satisfied = [];
        $missing = [];
        $weightedSum = 0;

        foreach ($criteria as $c) {
            $type = $c['type'] ?? 'SKILL';
            $name = $c['name'] ?? $type;
            $weight = max(0, (float) ($c['weight'] ?? 0));
            $targetVal = $c['targetValue'] ?? '';
            $score = 0;
            $isSat = false;
            $reason = '';

            if ($type === 'SKILL') {
                $target = CvParserService::normalizeSkill((string) $targetVal);
                if (isset($candSkills[$target])) {
                    $score = 100;
                    $isSat = true;
                    $reason = "Compétence \"{$target}\" présente dans le profil";
                } else {
                    $reason = "Compétence \"{$target}\" absente du CV";
                }
            } elseif ($type === 'EXPERIENCE') {
                $targetYears = max(1, (float) $targetVal);
                $ratio = min(1, $expYears / $targetYears);
                $score = round($ratio * 100, 1);
                $isSat = $expYears >= $targetYears;
                $reason = "{$expYears} ans d'expérience (cible: {$targetYears} ans)";
            } elseif ($type === 'LOCATION') {
                if (($job['remotePolicy'] ?? '') === 'FULL_REMOTE') {
                    $score = 100;
                    $isSat = true;
                    $reason = 'Poste 100% télétravail';
                } elseif ($candLoc !== '' && $jobLoc !== '' && (str_contains($candLoc, $jobLoc) || str_contains($jobLoc, $candLoc))) {
                    $score = 100;
                    $isSat = true;
                    $reason = 'Localisation compatible';
                } else {
                    $score = 40;
                    $reason = 'Localisation différente';
                }
            } elseif ($type === 'LANGUAGE') {
                $reqLang = strtolower(trim((string) $targetVal));
                if (isset($candLangs[$reqLang])) {
                    $score = 100;
                    $isSat = true;
                    $reason = "Langue \"{$reqLang}\" maîtrisée";
                } else {
                    $reason = "Langue \"{$reqLang}\" non détectée";
                }
            }

            $contribution = round(($score * $weight) / $totalWeight, 2);
            $weightedSum += $contribution;
            $breakdown[] = [
                'criterion' => $name,
                'type' => $type,
                'weight' => $weight,
                'score' => $score,
                'contribution' => $contribution,
                'satisfied' => $isSat,
                'reason' => $reason,
            ];
            if ($isSat) {
                $satisfied[] = $name;
            } else {
                $missing[] = $name;
            }
        }

        return [
            'globalScore' => round(min(100, max(0, $weightedSum)), 2),
            'criteriaBreakdown' => $breakdown,
            'satisfiedCriteria' => $satisfied,
            'missingCriteria' => $missing,
            'eliminatoryFlagged' => count($eliminatoryReasons) > 0,
            'eliminatoryReasons' => $eliminatoryReasons,
            'modelVersion' => self::MODEL_VERSION,
        ];
    }
}
