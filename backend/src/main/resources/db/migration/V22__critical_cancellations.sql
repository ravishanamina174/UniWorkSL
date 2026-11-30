alter table user_notifications add column acknowledged_at timestamptz;
alter table user_notifications alter column message type varchar(1500);
create index ix_user_notifications_critical_pending on user_notifications(recipient_user_id, created_at desc)
  where notification_type = 'TASK_CANCELLATION' and acknowledged_at is null;

create table task_cancellations (
  task_id uuid primary key references tasks(task_id),
  cancelled_by_user_id uuid not null references uniwork_users(user_id),
  reason varchar(1000) not null,
  cancelled_at timestamptz not null default now()
);

alter table direct_tasks drop constraint direct_tasks_status_check;
alter table direct_tasks add constraint direct_tasks_status_check
  check (status in ('SENT','COUNTEROFFERED','ACCEPTED','DECLINED','COUNTER_REJECTED','FINISHED','CANCELLED'));
