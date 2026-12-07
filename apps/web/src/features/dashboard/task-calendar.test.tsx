import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { TaskCalendarPage } from './task-calendar';
const request = vi.hoisted(() => vi.fn());
vi.mock('./use-api', () => ({ useAuthenticatedApi: () => request }));
afterEach(() => { cleanup(); request.mockReset(); });
it('shows authorized monthly task events and opens task details', async () => {
  const now = new Date();
  const scheduledAt = new Date(now.getFullYear(), now.getMonth(), 9, 12).toISOString();
  request.mockResolvedValue([{ taskId: 'task-1', directTaskId: null, title: 'Garden work', scheduledAt, locationAddress: 'Colombo', status: 'COMPLETED', direct: false }]);
  render(<TaskCalendarPage />);
  expect(await screen.findByRole('link', { name: 'Garden work' })).toHaveAttribute('href', '/dashboard/tasks/task-1');
  expect(request.mock.calls[0][0]).toContain('/api/v1/poster/calendar?');
  fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
  expect(request).toHaveBeenCalledTimes(2);
});
