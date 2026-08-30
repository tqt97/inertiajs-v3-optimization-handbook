<?php

use App\Models\Project;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

it('renders the project dashboard contract', function (): void {
    $user = User::factory()->create();
    $project = Project::factory()->create();

    $this->actingAs($user)
        ->get(route('projects.show', $project))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Projects/Show')
            ->has('project')
            ->has('activity')
            ->has('activityTypes')
            ->has('deploymentStatus'));
});

it('authorizes bookmark mutations on the server', function (): void {
    $user = User::factory()->create();
    $project = Project::factory()->create();

    // Adapt this assertion to your ProjectPolicy fixture.
    $this->actingAs($user)
        ->post(route('projects.bookmark', $project))
        ->assertRedirect();
});
