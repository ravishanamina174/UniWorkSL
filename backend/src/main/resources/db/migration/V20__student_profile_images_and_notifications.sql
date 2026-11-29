alter table student_profiles add column profile_image_key varchar(240);

create table user_notifications (
    notification_id uuid primary key,
    recipient_user_id uuid not null references uniwork_users(user_id) on delete cascade,
    event_key varchar(180) not null,
    notification_type varchar(40) not null,
    title varchar(160) not null,
    message varchar(500) not null,
    resource_type varchar(40),
    resource_id varchar(100),
    created_at timestamptz not null default now(),
    read_at timestamptz,
    constraint uq_notification_recipient_event unique(recipient_user_id, event_key)
);
create index ix_user_notifications_recipient_created on user_notifications(recipient_user_id, created_at desc);
create index ix_user_notifications_unread on user_notifications(recipient_user_id, created_at desc) where read_at is null;
