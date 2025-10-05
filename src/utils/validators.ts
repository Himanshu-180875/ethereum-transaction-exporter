/**
 * Input validation utilities
 */

import { ValidationError } from '../models/types';

export class Validators {
  private static readonly ETH_ADDRESS_REGEX = /^0x[a-fA-F0-9]{40}$/;

  /**
   * Validates an Ethereum address
   */
  public static validateEthereumAddress(address: string): string {
    if (!address) {
      throw new ValidationError('Address is required', 'address');
    }

    const normalizedAddress = address.trim();

    if (!this.ETH_ADDRESS_REGEX.test(normalizedAddress)) {
      throw new ValidationError(`Invalid Ethereum address format: ${address}`, 'address');
    }

    return normalizedAddress.toLowerCase();
  }

  /**
   * Validates block number
   */
  public static validateBlockNumber(
    blockNumber: number | undefined,
    fieldName: string
  ): number {
    if (blockNumber === undefined) {
      return 0;
    }

    if (!Number.isInteger(blockNumber) || blockNumber < 0) {
      throw new ValidationError(`${fieldName} must be a non-negative integer`, fieldName);
    }

    return blockNumber;
  }

  /**
   * Validates block range
   */
  public static validateBlockRange(startBlock: number, endBlock: number): void {
    if (startBlock > endBlock) {
      throw new ValidationError(
        `Start block (${startBlock}) cannot be greater than end block (${endBlock})`,
        'blockRange'
      );
    }
  }

  /**
   * Validates file path
   */
  public static validateFilePath(filePath: string): string {
    if (!filePath) {
      throw new ValidationError('File path is required', 'filePath');
    }

    const normalizedPath = filePath.trim();

    if (normalizedPath.includes('..')) {
      throw new ValidationError('File path cannot contain ".."', 'filePath');
    }

    if (!normalizedPath.endsWith('.csv')) {
      return `${normalizedPath}.csv`;
    }

    return normalizedPath;
  }

  /**
   * Sanitizes string for CSV output
   */
  /**
   * Sanitizes string for CSV output
   */
  public static sanitizeForCSV(value: string | undefined | null): string {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/"/g, '""')
      .replace(/\r\n|[\r\n\u2028\u2029]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Validates API response
   */
  public static validateAPIResponse<T>(response: {
    status: string;
    message: string;
    result: T;
  }): T {
    if (response.status === '0') {
      // Status 0 with "No transactions found" is not an error
      if (
        response.message.toLowerCase().includes('no transactions found') ||
        response.message.toLowerCase().includes('no records found')
      ) {
        return (Array.isArray(response.result) ? [] : response.result) as T;
      }
      throw new Error(`API Error: ${response.message}`);
    }

    if (response.status !== '1') {
      throw new Error(`Unexpected API status: ${response.status}`);
    }

    return response.result;
  }
}

export default Validators;
