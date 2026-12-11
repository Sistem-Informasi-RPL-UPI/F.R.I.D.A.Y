<?php

namespace Database\Factories\Modules\Identity\Models;

use App\Modules\Identity\Models\Organization;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Organization>
 */
class OrganizationFactory extends Factory
{
    protected $model = Organization::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => null,
            'code' => fake()->unique()->bothify('ORG-####'),
            'name' => fake()->unique()->company(),
            'faculty' => fake()->optional()->word(),
            'logo_url' => null,
            'contact_email' => fake()->safeEmail(),
            'contact_phone' => fake()->numerify('08##########'),
        ];
    }
}
