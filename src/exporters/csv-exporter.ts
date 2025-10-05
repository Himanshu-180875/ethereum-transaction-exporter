/**
 * CSV exporter for transaction data
 */

import { createObjectCsvWriter } from 'csv-writer';
import * as fs from 'fs';
import * as path from 'path';
import { ProcessedTransaction, TransactionStats, CsvRow } from '../models/types';
import logger from '../utils/logger';
import Validators from '../utils/validators';

export class CSVExporter {
  private readonly headers = [
    { id: 'transactionHash', title: 'Transaction Hash' },
    { id: 'dateTime', title: 'Date & Time' },
    { id: 'fromAddress', title: 'From Address' },
    { id: 'toAddress', title: 'To Address' },
    { id: 'transactionType', title: 'Transaction Type' },
    { id: 'assetContractAddress', title: 'Asset Contract Address' },
    { id: 'assetSymbolName', title: 'Asset Symbol / Name' },
    { id: 'tokenId', title: 'Token ID' },
    { id: 'valueAmount', title: 'Value / Amount' },
    { id: 'gasFeeEth', title: 'Gas Fee (ETH)' },
  ];

  /**
   * Ensures output directory exists
   */
  private ensureDirectoryExists(filePath: string): void {
    const directory = path.dirname(filePath);
    if (!fs.existsSync(directory)) {
      fs.mkdirSync(directory, { recursive: true });
      logger.info(`Created output directory: ${directory}`);
    }
  }

  /**
   * Sanitizes transaction data for CSV export
   */
  private sanitizeTransaction(tx: ProcessedTransaction): CsvRow {
    return {
      transactionHash: Validators.sanitizeForCSV(tx.transactionHash),
      dateTime: Validators.sanitizeForCSV(tx.dateTime),
      fromAddress: Validators.sanitizeForCSV(tx.fromAddress),
      toAddress: Validators.sanitizeForCSV(tx.toAddress),
      transactionType: Validators.sanitizeForCSV(tx.transactionType),
      assetContractAddress: Validators.sanitizeForCSV(tx.assetContractAddress),
      assetSymbolName: Validators.sanitizeForCSV(tx.assetSymbolName),
      tokenId: Validators.sanitizeForCSV(tx.tokenId),
      valueAmount: Validators.sanitizeForCSV(tx.valueAmount),
      gasFeeEth: Validators.sanitizeForCSV(tx.gasFeeEth),
    };
  }

  /**
   * Exports transactions to CSV file
   */
  public async exportToCSV(
    transactions: ProcessedTransaction[],
    outputPath: string,
    stats?: TransactionStats
  ): Promise<void> {
    try {
      logger.info(`Exporting ${transactions.length} transactions to CSV...`);

      // Validate and normalize file path
      const normalizedPath = Validators.validateFilePath(outputPath);
      this.ensureDirectoryExists(normalizedPath);

      // Sanitize data
      const sanitizedTransactions = transactions.map((tx) =>
        this.sanitizeTransaction(tx)
      );

      // Create CSV writer
      const csvWriter = createObjectCsvWriter({
        path: normalizedPath,
        header: this.headers,
      });

      // Write data
      await csvWriter.writeRecords(sanitizedTransactions);

      // Write stats as metadata in a separate file if provided
      if (stats) {
        await this.exportStatsMetadata(normalizedPath, stats);
      }

      const fileSize = fs.statSync(normalizedPath).size;
      logger.info(
        `Successfully exported to: ${normalizedPath} (${this.formatFileSize(fileSize)})`
      );
    } catch (error) {
      logger.error('Error exporting to CSV', error);
      throw error;
    }
  }

  /**
   * Exports statistics metadata
   */
  private async exportStatsMetadata(
    csvPath: string,
    stats: TransactionStats
  ): Promise<void> {
    const metadataPath = csvPath.replace('.csv', '_metadata.json');
    const metadata = {
      exportedAt: new Date().toISOString(),
      statistics: stats,
    };

    fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));
    logger.info(`Metadata exported to: ${metadataPath}`);
  }

  /**
   * Formats file size for human readability
   */
  private formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * Generates default file name based on address and timestamp
   */
  public generateFileName(address: string, outputDir: string = './output'): string {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const shortAddress = address.slice(0, 10);
    return path.join(outputDir, `transactions_${shortAddress}_${timestamp}.csv`);
  }
}

export default CSVExporter;
