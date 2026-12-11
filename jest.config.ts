import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  clearMocks: true,
  setupFilesAfterEnv: ['<rootDir>/src/__mocks__/fullGameRelease.ts'],
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  globals: {
    __DEV__: false,
  },
  moduleNameMapper: {
    '@react-native-async-storage/async-storage':
      '<rootDir>/src/__mocks__/asyncStorage.ts',
    '\\.png$': '<rootDir>/src/__mocks__/fileStub.ts',
  },
};

export default config;
