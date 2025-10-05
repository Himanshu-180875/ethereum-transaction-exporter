/**
 * Unit tests for validators
 */

import Validators from '../utils/validators';
import { ValidationError } from '../models/types';

describe('Validators', () => {
  describe('validateEthereumAddress', () => {
    test('should accept valid Ethereum addresses', () => {
      const validAddresses = [
        '0xa39b189482f984388a34460636fea9eb181ad1a6',
        '0xd620AADaBaA20d2af700853C4504028cba7C3333',
        '0xFB50526F49894B78541B776F5AAEFE43E3BD8590',
      ];

      validAddresses.forEach((address) => {
        expect(() => Validators.validateEthereumAddress(address)).not.toThrow();
        const result = Validators.validateEthereumAddress(address);
        expect(result).toBe(address.toLowerCase());
      });
    });

    test('should reject invalid Ethereum addresses', () => {
      const invalidAddresses = [
        '',
        '0x123',
        '0xZZZb189482f984388a34460636fea9eb181ad1a6',
        'not_an_address',
        '0xa39b189482f984388a34460636fea9eb181ad1a6123', // too long
      ];

      invalidAddresses.forEach((address) => {
        expect(() => Validators.validateEthereumAddress(address)).toThrow(
          ValidationError
        );
      });
    });

    test('should normalize address to lowercase', () => {
      const address = '0xD620AADaBaA20d2af700853C4504028cba7C3333';
      const result = Validators.validateEthereumAddress(address);
      expect(result).toBe(address.toLowerCase());
    });
  });

  describe('validateBlockNumber', () => {
    test('should accept valid block numbers', () => {
      expect(Validators.validateBlockNumber(0, 'startBlock')).toBe(0);
      expect(Validators.validateBlockNumber(15000000, 'endBlock')).toBe(15000000);
    });

    test('should reject negative block numbers', () => {
      expect(() => Validators.validateBlockNumber(-1, 'startBlock')).toThrow(
        ValidationError
      );
    });

    test('should reject non-integer block numbers', () => {
      expect(() => Validators.validateBlockNumber(15.5, 'startBlock')).toThrow(
        ValidationError
      );
    });

    test('should return 0 for undefined block numbers', () => {
      expect(Validators.validateBlockNumber(undefined, 'startBlock')).toBe(0);
    });
  });

  describe('validateBlockRange', () => {
    test('should accept valid block ranges', () => {
      expect(() => Validators.validateBlockRange(0, 1000000)).not.toThrow();
      expect(() => Validators.validateBlockRange(1000, 1000)).not.toThrow();
    });

    test('should reject invalid block ranges', () => {
      expect(() => Validators.validateBlockRange(1000, 500)).toThrow(ValidationError);
    });
  });

  describe('validateFilePath', () => {
    test('should accept valid file paths', () => {
      const validPaths = ['output.csv', './output/transactions.csv', '/tmp/data.csv'];

      validPaths.forEach((path) => {
        expect(() => Validators.validateFilePath(path)).not.toThrow();
      });
    });

    test('should append .csv extension if missing', () => {
      const result = Validators.validateFilePath('output');
      expect(result).toBe('output.csv');
    });

    test('should reject paths with ..', () => {
      expect(() => Validators.validateFilePath('../etc/passwd.csv')).toThrow(
        ValidationError
      );
    });

    test('should reject empty file paths', () => {
      expect(() => Validators.validateFilePath('')).toThrow(ValidationError);
    });
  });

  describe('sanitizeForCSV', () => {
    test('should escape double quotes', () => {
      const input = 'Hello "World"';
      const result = Validators.sanitizeForCSV(input);
      expect(result).toBe('Hello ""World""');
    });

    test('should replace newlines with spaces', () => {
      const input = 'Line 1\nLine 2\rLine 3';
      const result = Validators.sanitizeForCSV(input);
      expect(result).toBe('Line 1 Line 2 Line 3');
    });

    test('should handle null and undefined', () => {
      expect(Validators.sanitizeForCSV(null)).toBe('');
      expect(Validators.sanitizeForCSV(undefined)).toBe('');
    });
  });

  describe('validateAPIResponse', () => {
    test('should return result for successful responses', () => {
      const response = {
        status: '1',
        message: 'OK',
        result: [{ hash: '0x123' }],
      };

      const result = Validators.validateAPIResponse(response);
      expect(result).toEqual([{ hash: '0x123' }]);
    });

    test('should handle "No transactions found" message', () => {
      const response = {
        status: '0',
        message: 'No transactions found',
        result: [],
      };

      const result = Validators.validateAPIResponse(response);
      expect(result).toEqual([]);
    });

    test('should throw error for failed API responses', () => {
      const response = {
        status: '0',
        message: 'Invalid API key',
        result: null,
      };

      expect(() => Validators.validateAPIResponse(response)).toThrow();
    });
  });
});
