import { describe, it, expect, beforeEach } from 'vitest';
import { Logger } from '../../src/utils/logger.ts';

describe('Logger', () => {
  let logger: Logger;

  beforeEach(() => {
    logger = new Logger();
  });

  describe('getElapsedTime', () => {
    it('should return elapsed time as string', () => {
      const elapsed = logger.getElapsedTime();
      expect(elapsed).toMatch(/^\d+\.\d+s$/);
    });

    it('should show increasing time', async () => {
      const time1 = parseFloat(logger.getElapsedTime());
      await new Promise(resolve => setTimeout(resolve, 100));
      const time2 = parseFloat(logger.getElapsedTime());
      
      expect(time2).toBeGreaterThan(time1);
    });
  });

  describe('logging methods', () => {
    it('should have info method', () => {
      expect(() => logger.info('test')).not.toThrow();
    });

    it('should have success method', () => {
      expect(() => logger.success('test')).not.toThrow();
    });

    it('should have error method', () => {
      expect(() => logger.error('test')).not.toThrow();
    });

    it('should have warn method', () => {
      expect(() => logger.warn('test')).not.toThrow();
    });

    it('should have progress method', () => {
      expect(() => logger.progress('test')).not.toThrow();
    });

    it('should have final method', () => {
      expect(() => logger.final('test')).not.toThrow();
    });
  });
});
