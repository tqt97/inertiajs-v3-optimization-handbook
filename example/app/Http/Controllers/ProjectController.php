<?php

namespace App\Http\Controllers;

use App\Http\Resources\ProjectDashboardResource;
use App\Models\ActivityType;
use App\Models\Project;
use App\Queries\ProjectDashboardQuery;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

final class ProjectController extends Controller
{
    public function __construct(
        private readonly ProjectDashboardQuery $dashboard,
    ) {
    }

    public function show(Request $request, Project $project): Response
    {
        $this->authorize('view', $project);

        return Inertia::render('Projects/Show', [
            // Critical: needed to establish the page identity immediately.
            'project' => fn () => ProjectDashboardResource::make($project),

            // Growing collection: server configures merge + pagination metadata.
            'activity' => Inertia::scroll(
                fn () => $this->dashboard->activity($request, $project),
            ),

            // Expensive but non-critical. Failure must not take down the page.
            'stats' => Inertia::defer(
                fn () => $this->dashboard->stats($project),
                rescue: true,
            ),

            // Below-the-fold: not evaluated until requested by WhenVisible.
            'auditPreview' => Inertia::optional(
                fn () => $project->auditLogs()
                    ->select(['id', 'project_id', 'event', 'created_at'])
                    ->latest('id')
                    ->limit(20)
                    ->get(),
            ),

            // Reference data: resolve once, then keep on the client for six hours.
            'activityTypes' => Inertia::once(
                fn () => ActivityType::query()
                    ->orderBy('name')
                    ->get(['id', 'name']),
            )->until(now()->addHours(6)),

            // Narrow live-ish state: polling requests only this prop.
            'deploymentStatus' => fn () => [
                'state' => $project->deployment_state,
                'updatedAt' => $project->updated_at?->toIso8601String(),
            ],
        ]);
    }

    public function bookmark(Request $request, Project $project): RedirectResponse
    {
        $this->authorize('view', $project);

        $request->user()
            ->bookmarkedProjects()
            ->toggle($project->getKey());

        return back();
    }
}
