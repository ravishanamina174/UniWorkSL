create table platform_feedback (
    feedback_id uuid primary key,
    user_type varchar(20) not null check (user_type in ('STUDENT', 'TASK_POSTER')),
    selected_areas jsonb not null default '[]'::jsonb,
    feedback_text varchar(4000),
    submitted_at timestamptz not null default now(),
    constraint platform_feedback_areas_valid check (
        jsonb_typeof(selected_areas) = 'array'
        and jsonb_array_length(selected_areas) <= 9
        and selected_areas <@ '["UI_UX_DESIGN","FINDING_TASKS_STUDENTS","TASK_POSTING_APPLICATIONS","DIRECT_TASKS_QUOTES","SAFETY_TRUST","NOTIFICATIONS","PERFORMANCE_BUGS","NEW_FEATURE_SUGGESTIONS","OTHER"]'::jsonb
    ),
    constraint platform_feedback_not_empty check (
        jsonb_array_length(selected_areas) > 0 or nullif(btrim(feedback_text), '') is not null
    )
);

create index ix_platform_feedback_submitted_at on platform_feedback (submitted_at desc);
