import { reliabilityLabel } from '@uniwork/api-contracts';

it('renders index points without implying probability or revealing hidden bounds', () => {
  expect(reliabilityLabel({status:'ESTABLISHED',low:900/11,high:900/11})).toBe('Reliability 81.82');
  expect(reliabilityLabel({status:'RANGE',low:75,high:90})).toBe('Reliability 75–90 · unresolved');
  expect(reliabilityLabel({status:'BUILDING'})).toContain('insufficient commitment history');
  expect(reliabilityLabel({status:'UPDATING',low:50,high:50})).not.toContain('50');
  expect(reliabilityLabel()).toContain('unavailable');
});
