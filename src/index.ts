/**
 * Main entry point for Ethereum Transaction Tracker
 */

import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import TransactionService from './services/transaction-service';
import logger from './utils/logger';
import config from './config';
import Validators from './utils/validators';
import { ValidationError, APIError, TransactionError } from './models/types';

interface Arguments {
  address: string;
  output?: string;
  startBlock?: number;
  endBlock?: number;
  apiKey?: string;
}

async function main(): Promise<void> {
  // Build parser (do not cast parse result directly to Arguments)
  const parser = yargs(hideBin(process.argv))
    .usage('Usage: $0 <address> [options]')
    .command('$0 <address>', 'Fetch and export Ethereum transactions', (y) =>
      y.positional('address', {
        describe: 'Ethereum wallet address',
        type: 'string',
      })
    )
    .option('output', {
      alias: 'o',
      type: 'string',
      description: 'Output CSV file path',
    })
    .option('start-block', {
      alias: 's',
      type: 'number',
      description: 'Starting block number',
      default: 0,
    })
    .option('end-block', {
      alias: 'e',
      type: 'number',
      description: 'Ending block number',
      default: 99999999,
    })
    .option('api-key', {
      alias: 'k',
      type: 'string',
      description:
        'Etherscan API key (can also be set via ETHERSCAN_API_KEY env variable)',
    })
    .example('$0 0xa39b189482f984388a34460636fea9eb181ad1a6', 'Fetch all transactions')
    .example(
      '$0 0xa39b189482f984388a34460636fea9eb181ad1a6 -o my_transactions.csv',
      'Export to specific file'
    )
    .example(
      '$0 0xa39b189482f984388a34460636fea9eb181ad1a6 -s 15000000 -e 16000000',
      'Fetch transactions in block range'
    )
    .help()
    .alias('help', 'h')
    .version('1.0.0')
    .alias('version', 'v');

  // Parse into a generic record, then normalize/validate
  const raw = (await parser.parseAsync()) as Record<string, unknown>;
  const argv = normalizeArgs(raw);

  // Override API key if provided via CLI
  if (argv.apiKey) {
    process.env.ETHERSCAN_API_KEY = argv.apiKey;
  }

  // Display configuration
  displayBanner();
  logger.info('Configuration loaded:');
  try {
    const cfgJson =
      typeof (config as any).toJSON === 'function' ? (config as any).toJSON() : config;
    logger.debug(JSON.stringify(cfgJson, null, 2));
  } catch {
    logger.debug('Unable to stringify config for debug output.');
  }

  try {
    // Initialize service
    const transactionService = new TransactionService();

    // Fetch and export
    const result = await transactionService.fetchAndExport(argv.address, argv.output, {
      startBlock: argv.startBlock,
      endBlock: argv.endBlock,
    });

    // Success message
    logger.info('');
    logger.info('════════════════════════════════════════');
    logger.info('✅ SUCCESS! Transactions exported');
    logger.info(`📄 File: ${result.outputPath}`);
    logger.info(`📊 Total Records: ${result.transactions.length}`);
    logger.info(`💰 Total Gas Fees: ${result.stats.totalGasFees} ETH`);
    logger.info('════════════════════════════════════════');
    logger.info('');

    process.exit(0);
  } catch (error) {
    handleError(error);
    process.exit(1);
  }
}

/**
 * Normalize the raw yargs result into a typed Arguments object,
 * using Validators for validation and normalization.
 */
function normalizeArgs(raw: Record<string, unknown>): Arguments {
  // positional address may be present in raw._.
  const positional =
    raw._ && Array.isArray(raw._) && raw._.length > 0 ? String(raw._[0]) : undefined;

  const rawAddress = (raw.address as string) || positional;
  if (!rawAddress) {
    throw new ValidationError('Ethereum address is required', 'address');
  }

  // Validate and normalize address
  const address = Validators.validateEthereumAddress(rawAddress);

  // Output path (optional)
  const rawOutput = (raw.output as string) || (raw.o as string) || undefined;
  const output = rawOutput ? Validators.validateFilePath(rawOutput) : undefined;

  // start/end block: support both kebab-case and camelCase returned by yargs
  const startRaw =
    typeof raw['start-block'] === 'number'
      ? (raw['start-block'] as number)
      : typeof raw.startBlock === 'number'
        ? (raw.startBlock as number)
        : undefined;

  const endRaw =
    typeof raw['end-block'] === 'number'
      ? (raw['end-block'] as number)
      : typeof raw.endBlock === 'number'
        ? (raw.endBlock as number)
        : undefined;

  const startBlock = Validators.validateBlockNumber(startRaw, 'startBlock');
  const endBlock = Validators.validateBlockNumber(endRaw, 'endBlock');

  Validators.validateBlockRange(startBlock, endBlock);

  const apiKey = (raw['api-key'] as string) || (raw.apiKey as string) || undefined;

  return {
    address,
    output,
    startBlock,
    endBlock,
    apiKey,
  };
}

function displayBanner(): void {
  console.log('');
  console.log('╔═══════════════════════════════════════════════╗');
  console.log('║   Ethereum Transaction Tracker v1.0.0         ║');
  console.log('║   Production-Grade Transaction Exporter       ║');
  console.log('╚═══════════════════════════════════════════════╝');
  console.log('');
}

function handleError(error: unknown): void {
  logger.error('');
  logger.error('════════════════════════════════════════');
  logger.error('❌ ERROR OCCURRED');
  logger.error('════════════════════════════════════════');

  if (error instanceof ValidationError) {
    logger.error(`Validation Error: ${error.message}`);
    if ((error as any).field) {
      logger.error(`Field: ${(error as any).field}`);
    }
  } else if (error instanceof APIError) {
    logger.error(`API Error: ${error.message}`);
    if ((error as any).statusCode) {
      logger.error(`Status Code: ${(error as any).statusCode}`);
    }
    if ((error as any).statusCode === 429) {
      logger.error('');
      logger.error('💡 Tip: You may be hitting rate limits. Try:');
      logger.error('   1. Adding an Etherscan API key');
      logger.error('   2. Reducing MAX_REQUESTS_PER_SECOND');
      logger.error('   3. Waiting a few minutes before retrying');
    }
  } else if (error instanceof TransactionError) {
    logger.error(`Transaction Error: ${error.message}`);
    logger.error(`Error Code: ${(error as any).code}`);
  } else if (error instanceof Error) {
    logger.error(`Error: ${error.message}`);
    logger.debug(error.stack || 'No stack trace available');
  } else {
    logger.error(`Unknown error: ${String(error)}`);
  }

  logger.error('════════════════════════════════════════');
  logger.error('');
}

// Handle unhandled rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise);
  logger.error('Reason:', reason);
  process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

// Run the application
main();
