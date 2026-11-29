import { groupRows, type AppliedRow } from '../applied-task-organization';

describe('applied task organization', () => {
  it('prioritizes actionable records and sorts history newest first', () => {
    const rows: AppliedRow[] = [
      { id: 'old', taskId: '1', title: 'Old', status: 'COMPLETED', date: '2026-01-01', detail: '', source: 'execution' },
      { id: 'started', taskId: '2', title: 'Started', status: 'STARTED', date: '2026-05-01', detail: '', source: 'execution' },
      { id: 'pending', taskId: '3', title: 'Pending', status: 'PENDING', date: '2026-01-01', detail: '', source: 'application' },
      { id: 'new', taskId: '4', title: 'New history', status: 'WITHDRAWN', date: '2026-06-01', detail: '', source: 'application' },
    ];
    const grouped = groupRows(rows);
    expect(grouped.active.map((row) => row.status)).toEqual(['PENDING', 'STARTED']);
    expect(grouped.history.map((row) => row.id)).toEqual(['new', 'old']);
  });
});
