<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

abstract class CamelCaseModel extends Model
{
    use HasUuids;

    public $incrementing = false;
    protected $keyType = 'string';

    public function toArray(): array
    {
        $result = [];

        foreach ($this->attributesToArray() as $key => $value) {
            $camelKey = Str::camel($key);
            if ($camelKey === 'applicationsCount') {
                $result['_count'] = ['applications' => $value];
                continue;
            }
            $result[$camelKey] = $value;
        }

        foreach ($this->getRelations() as $relName => $relValue) {
            $camelRel = Str::camel($relName);
            if ($relValue instanceof EloquentCollection) {
                $result[$camelRel] = $relValue->map(fn (Model $item) => $item->toArray())->all();
            } elseif ($relValue instanceof Model) {
                $result[$camelRel] = $relValue->toArray();
            } else {
                $result[$camelRel] = $relValue;
            }
        }

        return $result;
    }
}
