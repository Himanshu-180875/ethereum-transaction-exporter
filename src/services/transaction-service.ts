/**
 * Main transaction service - orchestrates the entire flow
 */

import EtherscanAPI from './etherscan-api';
import TransactionProcessor from './transaction-processor';
import CSVExporter from '../exporters/csv-exporter';
import Validators from '../utils/validators';
import logger from '../utils/logger';
import { ProcessedTransaction, TransactionStats, FetchOptions } from '../models/types';

export class TransactionService {
  private etherscanAPI: EtherscanAPI;
  private processor: TransactionProcessor;
  private exporter: CSVExporter;

  constructor() {
    this.etherscanAPI = new EtherscanAPI();
    this.processor = new TransactionProcessor();
    this.exporter = new CSVExporter();
  }

  /**
   * Main method to fetch, process, and export transactions
   */
  public async fetchAndExport(
    address: string,
    outputPath?: string,
    options: FetchOptions = {}
  ): Promise<{
    transactions: ProcessedTransaction[];
    stats: TransactionStats;
    outputPath: string;
  }> {
    const startTime = Date.now();

    try {
      // Validate input
      const validatedAddress = Validators.validateEthereumAddress(address);
      logger.info(`Starting transaction fetch for address: ${validatedAddress}`);

      // Validate block range if provided
      if (options.startBlock !== undefined && options.endBlock !== undefined) {
        Validators.validateBlockRange(options.startBlock, options.endBlock);
      }

      // Fetch all transaction data
      const rawData = await this.etherscanAPI.fetchAllTransactions(
        validatedAddress,
        options
      );

      // Process transactions
      const processedTransactions = this.processor.processAllTransactions(rawData);

      // Calculate statistics
      const stats = this.processor.calculateStats(processedTransactions, rawData);

      // Log statistics
      this.logStatistics(stats);

      // Generate output path if not provided
      const finalOutputPath =
        outputPath || this.exporter.generateFileName(validatedAddress);

      // Export to CSV
      await this.exporter.exportToCSV(processedTransactions, finalOutputPath, stats);

      const duration = ((Date.now() - startTime) / 1000).toFixed(2);
      logger.info(`✅ Process completed in ${duration}s`);

      return {
        transactions: processedTransactions,
        stats,
        outputPath: finalOutputPath,
      };
    } catch (error) {
      logger.error('Transaction service error', error);
      throw error;
    }
  }

  /**
   * Fetch transactions without exporting (useful for testing)
   */
  public async fetchTransactions(
    address: string,
    options: FetchOptions = {}
  ): Promise<ProcessedTransaction[]> {
    const validatedAddress = Validators.validateEthereumAddress(address);
    const rawData = await this.etherscanAPI.fetchAllTransactions(
      validatedAddress,
      options
    );
    return this.processor.processAllTransactions(rawData);
  }

  /**
   * Get transaction statistics without full processing
   */
  public async getStatistics(
    address: string,
    options: FetchOptions = {}
  ): Promise<TransactionStats> {
    const validatedAddress = Validators.validateEthereumAddress(address);
    const rawData = await this.etherscanAPI.fetchAllTransactions(
      validatedAddress,
      options
    );
    const processed = this.processor.processAllTransactions(rawData);
    return this.processor.calculateStats(processed, rawData);
  }

  /**
   * Log statistics in a formatted manner
   */
  private logStatistics(stats: TransactionStats): void {
    logger.info('╔════════════════════════════════════════╗');
    logger.info('║     TRANSACTION STATISTICS             ║');
    logger.info('╠════════════════════════════════════════╣');
    logger.info(
      `║ Total Transactions:    ${stats.totalTransactions.toString().padStart(14)} ║`
    );
    logger.info(
      `║ Normal Transfers:      ${stats.normalTransactions.toString().padStart(14)} ║`
    );
    logger.info(
      `║ Internal Transfers:    ${stats.internalTransactions.toString().padStart(14)} ║`
    );
    logger.info(
      `║ ERC-20 Transfers:      ${stats.erc20Transfers.toString().padStart(14)} ║`
    );
    logger.info(
      `║ ERC-721 Transfers:     ${stats.erc721Transfers.toString().padStart(14)} ║`
    );
    logger.info(
      `║ ERC-1155 Transfers:    ${stats.erc1155Transfers.toString().padStart(14)} ║`
    );
    logger.info(
      `║ Failed Transactions:   ${stats.failedTransactions.toString().padStart(14)} ║`
    );
    logger.info(`║ Total Gas Fees:   ${stats.totalGasFees.padStart(18)} ETH ║`);
    logger.info('╚════════════════════════════════════════╝');
  }
}

export default TransactionService;
