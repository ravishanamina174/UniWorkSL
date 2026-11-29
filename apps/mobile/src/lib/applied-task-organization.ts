export type AppliedRow = {
  id: string;
  taskId: string;
  title: string;
  status: string;
  date: string;
  detail: string;
  source: 'application' | 'execution';
};

export function groupRows(rows: AppliedRow[]) {
  const historyStatuses = ['COMPLETED', 'REJECTED', 'WITHDRAWN', 'CANCELLED', 'DECLINED'];
  const active = rows.filter((row) => !historyStatuses.includes(row.status)).sort((a,b) => (['PENDING','ACCEPTED','STARTED'].indexOf(a.status) - ['PENDING','ACCEPTED','STARTED'].indexOf(b.status)) || b.date.localeCompare(a.date));
  const history = rows.filter((row) => historyStatuses.includes(row.status)).sort((a,b) => b.date.localeCompare(a.date));
  return { active, history };
}
