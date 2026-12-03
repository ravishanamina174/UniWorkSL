module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/src/**/*.test.ts'],
  clearMocks: true,
  moduleNameMapper: { '^@uniwork/api-contracts$': '<rootDir>/../../packages/api-contracts/src/index.ts' },
};
