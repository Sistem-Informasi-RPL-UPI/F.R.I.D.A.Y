<?php

namespace Database\Factories\Modules\Identity\Models;

use App\Modules\Identity\Models\UniversityDomain;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<UniversityDomain>
 */
class UniversityDomainFactory extends Factory
{
    protected $model = UniversityDomain::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'domain' => fake()->unique()->domainName(),
            'is_active' => true,
        ];
    }
}
