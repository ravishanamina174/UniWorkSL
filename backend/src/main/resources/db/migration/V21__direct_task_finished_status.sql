alter table direct_tasks drop constraint direct_tasks_status_check;
alter table direct_tasks add constraint direct_tasks_status_check check (status in ('SENT','COUNTEROFFERED','ACCEPTED','DECLINED','COUNTER_REJECTED','FINISHED'));
