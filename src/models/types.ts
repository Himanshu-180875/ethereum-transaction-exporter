/**
 * Core type definitions for Ethereum transaction tracking
 */

export enum TransactionType {
  ETH_TRANSFER = 'ETH_TRANSFER',
  INTERNAL_TRANSFER = 'INTERNAL_TRANSFER',
  ERC20_TRANSFER = 'ERC20_TRANSFER',
  ERC721_TRANSFER = 'ERC721_TRANSFER',
  ERC1155_TRANSFER = 'ERC1155_TRANSFER',
  CONTRACT_INTERACTION = 'CONTRACT_INTERACTION',
}

export interface BaseTransaction {
  hash: string;
  blockNumber: string;
  timeStamp: string;
  from: string;
  to: string;
  value: string;
  gas: string;
  gasPrice: string;
  gasUsed: string;
  isError: string;
}

export interface NormalTransaction extends BaseTransaction {
  nonce: string;
  input: string;
  contractAddress: string;
  cumulativeGasUsed: string;
  confirmations: string;
}

export interface InternalTransaction {
  hash: string;
  blockNumber: string;
  timeStamp: string;
  from: string;
  to: string;
  value: string;
  contractAddress: string;
  input: string;
  type: string;
  gas: string;
  gasUsed: string;
  traceId: string;
  isError: string;
  errCode: string;
}

export interface TokenTransfer {
  hash: string;
  blockNumber: string;
  timeStamp: string;
  from: string;
  to: string;
  value: string;
  contractAddress: string;
  tokenName: string;
  tokenSymbol: string;
  tokenDecimal: string;
  transactionIndex: string;
  gas: string;
  gasPrice: string;
  gasUsed: string;
  cumulativeGasUsed: string;
  input: string;
  confirmations: string;
}

export interface NFTTransfer {
  hash: string;
  blockNumber: string;
  timeStamp: string;
  from: string;
  to: string;
  tokenID: string;
  contractAddress: string;
  tokenName: string;
  tokenSymbol: string;
  transactionIndex: string;
  gas: string;
  gasPrice: string;
  gasUsed: string;
  cumulativeGasUsed: string;
  input: string;
  confirmations: string;
  tokenDecimal?: string;
}

export interface ProcessedTransaction {
  transactionHash: string;
  dateTime: string;
  fromAddress: string;
  toAddress: string;
  transactionType: TransactionType;
  assetContractAddress: string;
  assetSymbolName: string;
  tokenId: string;
  valueAmount: string;
  gasFeeEth: string;
}

export interface CsvRow {
  transactionHash: string;
  dateTime: string;
  fromAddress: string;
  toAddress: string;
  transactionType: string;
  assetContractAddress: string;
  assetSymbolName: string;
  tokenId: string;
  valueAmount: string;
  gasFeeEth: string;
}

export interface EtherscanResponse<T> {
  status: string;
  message: string;
  result: T;
}

export interface RateLimitConfig {
  maxRequestsPerSecond: number;
  maxConcurrentRequests: number;
}

export interface APIConfig {
  baseUrl: string;
  apiKey: string;
  rateLimit: RateLimitConfig;
}

export interface FetchOptions {
  startBlock?: number;
  endBlock?: number;
  page?: number;
  offset?: number;
}

export interface TransactionStats {
  totalTransactions: number;
  normalTransactions: number;
  internalTransactions: number;
  erc20Transfers: number;
  erc721Transfers: number;
  erc1155Transfers: number;
  failedTransactions: number;
  totalGasFees: string;
}

export class TransactionError extends Error {
  constructor(
    message: string,
    public code: string,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'TransactionError';
  }
}

export class APIError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public response?: any
  ) {
    super(message);
    this.name = 'APIError';
  }
}

export class ValidationError extends Error {
  constructor(
    message: string,
    public field?: string
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}
