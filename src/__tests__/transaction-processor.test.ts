/**
 * Unit tests for TransactionProcessor
 */

import TransactionProcessor from '../services/transaction-processor';
import {
  NormalTransaction,
  InternalTransaction,
  TokenTransfer,
  NFTTransfer,
  TransactionType,
} from '../models/types';

describe('TransactionProcessor', () => {
  let processor: TransactionProcessor;

  beforeEach(() => {
    processor = new TransactionProcessor();
  });

  describe('processNormalTransactions', () => {
    test('should process normal ETH transfer correctly', () => {
      const mockTransaction: NormalTransaction = {
        hash: '0x123abc',
        blockNumber: '15000000',
        timeStamp: '1672531200', // 2023-01-01 00:00:00
        from: '0xabc123',
        to: '0xdef456',
        value: '1000000000000000000', // 1 ETH in Wei
        gas: '21000',
        gasPrice: '20000000000', // 20 Gwei
        gasUsed: '21000',
        isError: '0',
        nonce: '1',
        input: '0x',
        contractAddress: '',
        cumulativeGasUsed: '21000',
        confirmations: '100',
      };

      const result = processor.processNormalTransactions([mockTransaction]);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        transactionHash: '0x123abc',
        fromAddress: '0xabc123',
        toAddress: '0xdef456',
        transactionType: TransactionType.ETH_TRANSFER,
        assetSymbolName: 'ETH',
        valueAmount: '1.0', // 1 ETH
        tokenId: '',
      });

      // Gas fee should be gasUsed * gasPrice
      expect(parseFloat(result[0].gasFeeEth)).toBeCloseTo(0.00042, 6);
    });

    test('should handle zero value transactions', () => {
      const mockTransaction: NormalTransaction = {
        hash: '0x123abc',
        blockNumber: '15000000',
        timeStamp: '1672531200',
        from: '0xabc123',
        to: '0xdef456',
        value: '0',
        gas: '21000',
        gasPrice: '20000000000',
        gasUsed: '21000',
        isError: '0',
        nonce: '1',
        input: '0x',
        contractAddress: '',
        cumulativeGasUsed: '21000',
        confirmations: '100',
      };

      const result = processor.processNormalTransactions([mockTransaction]);
      expect(result[0].valueAmount).toBe('0');
    });
  });

  describe('processInternalTransactions', () => {
    test('should process internal transfer correctly', () => {
      const mockTransaction: InternalTransaction = {
        hash: '0x456def',
        blockNumber: '15000000',
        timeStamp: '1672531200',
        from: '0xcontract1',
        to: '0xuser1',
        value: '500000000000000000', // 0.5 ETH
        contractAddress: '0xcontract1',
        input: '0x',
        type: 'call',
        gas: '100000',
        gasUsed: '50000',
        traceId: '0',
        isError: '0',
        errCode: '',
      };

      const result = processor.processInternalTransactions([mockTransaction]);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        transactionHash: '0x456def',
        transactionType: TransactionType.INTERNAL_TRANSFER,
        assetSymbolName: 'ETH',
        assetContractAddress: '0xcontract1',
      });
      expect(parseFloat(result[0].valueAmount)).toBeCloseTo(0.5, 6);
    });
  });

  describe('processERC20Transfers', () => {
    test('should process ERC20 transfer with correct decimals', () => {
      const mockTransfer: TokenTransfer = {
        hash: '0x789ghi',
        blockNumber: '15000000',
        timeStamp: '1672531200',
        from: '0xsender',
        to: '0xreceiver',
        value: '1000000000000000000', // 1 token with 18 decimals
        contractAddress: '0xtoken',
        tokenName: 'USD Coin',
        tokenSymbol: 'USDC',
        tokenDecimal: '18',
        transactionIndex: '1',
        gas: '65000',
        gasPrice: '30000000000',
        gasUsed: '50000',
        cumulativeGasUsed: '50000',
        input: '0x',
        confirmations: '100',
      };

      const result = processor.processERC20Transfers([mockTransfer]);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        transactionType: TransactionType.ERC20_TRANSFER,
        assetContractAddress: '0xtoken',
        assetSymbolName: 'USDC (USD Coin)',
        valueAmount: '1.0',
      });
    });

    test('should handle tokens with 6 decimals (USDC)', () => {
      const mockTransfer: TokenTransfer = {
        hash: '0x789ghi',
        blockNumber: '15000000',
        timeStamp: '1672531200',
        from: '0xsender',
        to: '0xreceiver',
        value: '1000000', // 1 USDC with 6 decimals
        contractAddress: '0xtoken',
        tokenName: 'USD Coin',
        tokenSymbol: 'USDC',
        tokenDecimal: '6',
        transactionIndex: '1',
        gas: '65000',
        gasPrice: '30000000000',
        gasUsed: '50000',
        cumulativeGasUsed: '50000',
        input: '0x',
        confirmations: '100',
      };

      const result = processor.processERC20Transfers([mockTransfer]);
      expect(result[0].valueAmount).toBe('1.0');
    });
  });

  describe('processERC721Transfers', () => {
    test('should process NFT transfer correctly', () => {
      const mockTransfer: NFTTransfer = {
        hash: '0xnft123',
        blockNumber: '15000000',
        timeStamp: '1672531200',
        from: '0xsender',
        to: '0xreceiver',
        tokenID: '42',
        contractAddress: '0xnftcontract',
        tokenName: 'Bored Ape Yacht Club',
        tokenSymbol: 'BAYC',
        transactionIndex: '1',
        gas: '100000',
        gasPrice: '50000000000',
        gasUsed: '80000',
        cumulativeGasUsed: '80000',
        input: '0x',
        confirmations: '100',
      };

      const result = processor.processERC721Transfers([mockTransfer]);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        transactionType: TransactionType.ERC721_TRANSFER,
        tokenId: '42',
        valueAmount: '1', // NFTs always have value 1
        assetSymbolName: 'BAYC (Bored Ape Yacht Club)',
      });
    });
  });

  describe('processAllTransactions', () => {
    test('should combine and sort all transaction types', () => {
      const normalTx: NormalTransaction = {
        hash: '0x1',
        blockNumber: '15000000',
        timeStamp: '1672531200',
        from: '0xa',
        to: '0xb',
        value: '1000000000000000000',
        gas: '21000',
        gasPrice: '20000000000',
        gasUsed: '21000',
        isError: '0',
        nonce: '1',
        input: '0x',
        contractAddress: '',
        cumulativeGasUsed: '21000',
        confirmations: '100',
      };

      const tokenTx: TokenTransfer = {
        hash: '0x2',
        blockNumber: '15000001',
        timeStamp: '1672531300', // Later timestamp
        from: '0xa',
        to: '0xb',
        value: '1000000',
        contractAddress: '0xtoken',
        tokenName: 'USDC',
        tokenSymbol: 'USDC',
        tokenDecimal: '6',
        transactionIndex: '1',
        gas: '65000',
        gasPrice: '30000000000',
        gasUsed: '50000',
        cumulativeGasUsed: '50000',
        input: '0x',
        confirmations: '100',
      };

      const rawData = {
        normal: [normalTx],
        internal: [],
        erc20: [tokenTx],
        erc721: [],
        erc1155: [],
      };

      const result = processor.processAllTransactions(rawData);

      expect(result).toHaveLength(2);
      // Should be sorted by timestamp descending (newest first)
      expect(result[0].transactionHash).toBe('0x2');
      expect(result[1].transactionHash).toBe('0x1');
    });
  });

  describe('calculateStats', () => {
    test('should calculate statistics correctly', () => {
      const normalTx: NormalTransaction = {
        hash: '0x1',
        blockNumber: '15000000',
        timeStamp: '1672531200',
        from: '0xa',
        to: '0xb',
        value: '1000000000000000000',
        gas: '21000',
        gasPrice: '20000000000',
        gasUsed: '21000',
        isError: '0',
        nonce: '1',
        input: '0x',
        contractAddress: '',
        cumulativeGasUsed: '21000',
        confirmations: '100',
      };

      const failedTx: NormalTransaction = {
        ...normalTx,
        hash: '0x2',
        isError: '1',
      };

      const rawData = {
        normal: [normalTx, failedTx],
        internal: [],
        erc20: [],
        erc721: [],
        erc1155: [],
      };

      const processed = processor.processAllTransactions(rawData);
      const stats = processor.calculateStats(processed, rawData);

      expect(stats.totalTransactions).toBe(2);
      expect(stats.normalTransactions).toBe(2);
      expect(stats.failedTransactions).toBe(1);
      expect(parseFloat(stats.totalGasFees)).toBeGreaterThan(0);
    });
  });
});
