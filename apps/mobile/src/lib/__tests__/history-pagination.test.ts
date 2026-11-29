import { fetchHistoryWindow } from '../history-pagination';

describe('server history windows', () => {
  it('requests just the initial three most recent records', async () => {
    const fetchPage = jest.fn(async (_page: number, size: number) => ({ content: Array.from({ length: size }, (_, i) => i), totalElements: 80, totalPages: Math.ceil(80 / size) }));
    const result = await fetchHistoryWindow(fetchPage, 3);
    expect(result.content).toEqual([0, 1, 2]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(fetchPage).toHaveBeenCalledWith(0, 3);
  });
  it('loads additional pages in bounded batches when history exceeds one page', async () => {
    const fetchPage = jest.fn(async (page: number, size: number) => ({ content: Array.from({ length: size }, (_, i) => page * size + i), totalElements: 120, totalPages: 3 }));
    const result = await fetchHistoryWindow(fetchPage, 63);
    expect(result.content).toHaveLength(63);
    expect(result.content[62]).toBe(62);
    expect(fetchPage).toHaveBeenCalledWith(0, 50);
    expect(fetchPage).toHaveBeenCalledWith(1, 50);
  });
});
