<?php

namespace App\Queries;

use App\Models\Activity;
use App\Models\Project;
use Illuminate\Contracts\Pagination\CursorPaginator;
use Illuminate\Http\Request;

final class ProjectDashboardQuery
{
    public function activity(Request $request, Project $project): CursorPaginator
    {
        return Activity::query()
            ->select(['id', 'project_id', 'type_id', 'message', 'created_at'])
            ->where('project_id', $project->getKey())
            ->when(
                $request->string('search')->isNotEmpty(),
                fn ($query) => $query->where('message', 'like', '%'.$request->string('search').'%'),
            )
            ->when(
                $request->filled('type'),
                fn ($query) => $query->where('type_id', $request->integer('type')),
            )
            ->latest('id')
            ->cursorPaginate(30)
            ->withQueryString();
    }

    /** @return array{activityCount:int, memberCount:int, eventsLast24Hours:int} */
    public function stats(Project $project): array
    {
        return [
            'activityCount' => $project->activities()->count(),
            'memberCount' => $project->members()->count(),
            'eventsLast24Hours' => $project->activities()
                ->where('created_at', '>=', now()->subDay())
                ->count(),
        ];
    }
}
