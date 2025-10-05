/**
 * Transaction processor - transforms raw API data into standardized format
 */

import { ethers } from 'ethers';
import {
  NormalTransaction,
  InternalTransaction,
  TokenTransfer,
  NFTTransfer,
  ProcessedTransaction,
  TransactionType,
  TransactionStats,
} from '../models/types';
import logger from '../utils/logger';

export class TransactionProcessor {
  /**
   * Converts Wei to ETH with proper formatting
   */
  private weiToEth(wei: string): string {
    try {
      if (!wei || wei === '0') return '0';
      return ethers.formatEther(wei);
    } catch (error) {
      logger.warn(`Error converting Wei to ETH: ${wei}`, error);
      return '0';
    }
  }

  /**
   * Converts token value based on decimals
   */
  private formatTokenValue(value: string, decimals: string): string {
    try {
      if (!value || value === '0') return '0';
      const decimalPlaces = parseInt(decimals || '0', 10);
      return ethers.formatUnits(value, decimalPlaces);
    } catch (error) {
      logger.warn(`Error formatting token value: ${value}`, error);
      return '0';
    }
  }

  /**
   * Calculates gas fee in ETH
   */
  private calculateGasFee(gasUsed: string, gasPrice: string): string {
    try {
      if (!gasUsed || !gasPrice) return '0';
      const gasBigInt = BigInt(gasUsed) * BigInt(gasPrice);
      return ethers.formatEther(gasBigInt.toString());
    } catch (error) {
      logger.warn(`Error calculating gas fee`, error);
      return '0';
    }
  }

  /**
   * Formats Unix timestamp to readable date
   */
  private formatTimestamp(timestamp: string): string {
    try {
      const date = new Date(parseInt(timestamp, 10) * 1000);
      return date.toISOString();
    } catch (error) {
      logger.warn(`Error formatting timestamp: ${timestamp}`, error);
      return new Date().toISOString();
    }
  }

  /**
   * Process normal (external) transactions
   */
  public processNormalTransactions(
    transactions: NormalTransaction[]
  ): ProcessedTransaction[] {
    return transactions.map((tx) => ({
      transactionHash: tx.hash,
      dateTime: this.formatTimestamp(tx.timeStamp),
      fromAddress: tx.from,
      toAddress: tx.to || '',
      transactionType: TransactionType.ETH_TRANSFER,
      assetContractAddress: '',
      assetSymbolName: 'ETH',
      tokenId: '',
      valueAmount: this.weiToEth(tx.value),
      gasFeeEth: this.calculateGasFee(tx.gasUsed, tx.gasPrice),
    }));
  }

  /**
   * Process internal transactions
   */
  public processInternalTransactions(
    transactions: InternalTransaction[]
  ): ProcessedTransaction[] {
    return transactions.map((tx) => ({
      transactionHash: tx.hash,
      dateTime: this.formatTimestamp(tx.timeStamp),
      fromAddress: tx.from,
      toAddress: tx.to || '',
      transactionType: TransactionType.INTERNAL_TRANSFER,
      assetContractAddress: tx.contractAddress || '',
      assetSymbolName: 'ETH',
      tokenId: '',
      valueAmount: this.weiToEth(tx.value),
      gasFeeEth: this.calculateGasFee(tx.gasUsed, '0'), // Internal tx gas is paid by parent
    }));
  }

  /**
   * Process ERC-20 token transfers
   */
  public processERC20Transfers(transfers: TokenTransfer[]): ProcessedTransaction[] {
    return transfers.map((tx) => ({
      transactionHash: tx.hash,
      dateTime: this.formatTimestamp(tx.timeStamp),
      fromAddress: tx.from,
      toAddress: tx.to,
      transactionType: TransactionType.ERC20_TRANSFER,
      assetContractAddress: tx.contractAddress,
      assetSymbolName: `${tx.tokenSymbol || 'UNKNOWN'} (${tx.tokenName || 'Unknown Token'})`,
      tokenId: '',
      valueAmount: this.formatTokenValue(tx.value, tx.tokenDecimal),
      gasFeeEth: this.calculateGasFee(tx.gasUsed, tx.gasPrice),
    }));
  }

  /**
   * Process ERC-721 NFT transfers
   */
  public processERC721Transfers(transfers: NFTTransfer[]): ProcessedTransaction[] {
    return transfers.map((tx) => ({
      transactionHash: tx.hash,
      dateTime: this.formatTimestamp(tx.timeStamp),
      fromAddress: tx.from,
      toAddress: tx.to,
      transactionType: TransactionType.ERC721_TRANSFER,
      assetContractAddress: tx.contractAddress,
      assetSymbolName: `${tx.tokenSymbol || 'NFT'} (${tx.tokenName || 'Unknown Collection'})`,
      tokenId: tx.tokenID,
      valueAmount: '1', // ERC-721 is always 1 NFT
      gasFeeEth: this.calculateGasFee(tx.gasUsed, tx.gasPrice),
    }));
  }

  /**
   * Process ERC-1155 multi-token transfers
   */
  public processERC1155Transfers(transfers: NFTTransfer[]): ProcessedTransaction[] {
    return transfers.map((tx) => ({
      transactionHash: tx.hash,
      dateTime: this.formatTimestamp(tx.timeStamp),
      fromAddress: tx.from,
      toAddress: tx.to,
      transactionType: TransactionType.ERC1155_TRANSFER,
      assetContractAddress: tx.contractAddress,
      assetSymbolName: `${tx.tokenSymbol || 'MT'} (${tx.tokenName || 'Unknown Multi-Token'})`,
      tokenId: tx.tokenID,
      valueAmount: this.formatTokenValue(tx.tokenDecimal || '1', '0'), // ERC-1155 can have multiple
      gasFeeEth: this.calculateGasFee(tx.gasUsed, tx.gasPrice),
    }));
  }

  /**
   * Process all transactions and combine them
   */
  public processAllTransactions(rawData: {
    normal: NormalTransaction[];
    internal: InternalTransaction[];
    erc20: TokenTransfer[];
    erc721: NFTTransfer[];
    erc1155: NFTTransfer[];
  }): ProcessedTransaction[] {
    logger.info('Processing all transactions...');

    const processed: ProcessedTransaction[] = [
      ...this.processNormalTransactions(rawData.normal),
      ...this.processInternalTransactions(rawData.internal),
      ...this.processERC20Transfers(rawData.erc20),
      ...this.processERC721Transfers(rawData.erc721),
      ...this.processERC1155Transfers(rawData.erc1155),
    ];

    // Sort by timestamp (newest first)
    processed.sort((a, b) => {
      return new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime();
    });

    logger.info(`Total processed transactions: ${processed.length}`);
    return processed;
  }

  /**
   * Calculate transaction statistics
   */
  public calculateStats(
    processed: ProcessedTransaction[],
    rawData: {
      normal: NormalTransaction[];
      internal: InternalTransaction[];
      erc20: TokenTransfer[];
      erc721: NFTTransfer[];
      erc1155: NFTTransfer[];
    }
  ): TransactionStats {
    const failedCount = rawData.normal.filter((tx) => tx.isError === '1').length;

    const totalGasFees = processed
      .reduce((sum, tx) => {
        return sum + parseFloat(tx.gasFeeEth || '0');
      }, 0)
      .toFixed(6);

    return {
      totalTransactions: processed.length,
      normalTransactions: rawData.normal.length,
      internalTransactions: rawData.internal.length,
      erc20Transfers: rawData.erc20.length,
      erc721Transfers: rawData.erc721.length,
      erc1155Transfers: rawData.erc1155.length,
      failedTransactions: failedCount,
      totalGasFees: totalGasFees,
    };
  }
}

export default TransactionProcessor;
