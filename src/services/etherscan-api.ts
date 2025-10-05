/**
 * Etherscan API client with comprehensive transaction fetching
 */
import pLimit from 'p-limit';
import HTTPClient from './http-client';
import Validators from '../utils/validators';
import logger from '../utils/logger';
import config from '../config';
import {
  EtherscanResponse,
  NormalTransaction,
  InternalTransaction,
  TokenTransfer,
  NFTTransfer,
  FetchOptions,
} from '../models/types';

export class EtherscanAPI {
  private httpClient: HTTPClient;
  private readonly apiKey: string;
  private readonly pageSize: number = 10000; // Max allowed by Etherscan

  constructor() {
    const apiConfig = config.getAPIConfig();
    this.httpClient = new HTTPClient(apiConfig.baseUrl, config.requestTimeoutMs);
    this.apiKey = apiConfig.apiKey;
  }

  /**
   * Builds query parameters for API requests
   */
  private buildParams(
    module: string,
    action: string,
    address: string,
    options: FetchOptions = {}
  ): Record<string, string> {
    const params: Record<string, string> = {
      module,
      action,
      address,
      startblock: (options.startBlock || 0).toString(),
      endblock: (options.endBlock || 99999999).toString(),
      page: (options.page || 1).toString(),
      offset: (options.offset || this.pageSize).toString(),
      sort: 'asc',
    };

    if (this.apiKey) {
      params.apikey = this.apiKey;
    }

    const chainId = (options as any).chainId || process.env.ETHERSCAN_CHAIN_ID || '1';
    params.chainid = chainId.toString();

    return params;
  }

  /**
   * Converts params object to query string
   */
  private toQueryString(params: Record<string, string>): string {
    return Object.entries(params)
      .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
      .join('&');
  }

  /**
   * Fetch with automatic pagination
   */
  private async fetchAllPages<T>(
    module: string,
    action: string,
    address: string,
    options: FetchOptions = {}
  ): Promise<T[]> {
    const allResults: T[] = [];

    const requestedOffset = options.offset || this.pageSize || 1000;
    const offset = Math.min(requestedOffset, 10000);
    const maxWindow = 10000;
    const maxPagesPerWindow = Math.max(1, Math.floor(maxWindow / offset));

    let startBlock = options.startBlock || 0;
    const endBlock = options.endBlock || 99999999;

    logger.info(`Fetching ${action} for address ${address.slice(0, 10)}...`);
    logger.debug(
      `offset=${offset}, maxPagesPerWindow=${maxPagesPerWindow}, startBlock=${startBlock}, endBlock=${endBlock}`
    );

    const MAX_WINDOW_ITERATIONS = 10000;
    let windowIterations = 0;

    // Configure retries
    const MAX_RETRIES = 3;
    const NON_FATAL_ACTIONS = new Set(['token1155tx', 'tokennfttx']); // adjust as desired

    while (startBlock <= endBlock && windowIterations < MAX_WINDOW_ITERATIONS) {
      windowIterations++;
      let page = 1;
      let gotAnyInThisWindow = false;

      while (page <= maxPagesPerWindow) {
        const params = this.buildParams(module, action, address, {
          ...options,
          page,
          offset,
          startBlock,
          endBlock,
        });
        const qs = this.toQueryString(params);
        let attempt = 0;
        let lastError: any = null;
        let results: T[] | null = null;

        while (attempt < MAX_RETRIES) {
          attempt++;
          try {
            const response = await this.httpClient.get<EtherscanResponse<T[]>>(`?${qs}`);

            // Log raw response small summary for debugging
            logger.debug(
              `Response for ${action} page ${page} attempt ${attempt}: status=${(response as any).status} message=${(response as any).message}`
            );

            // Run your validator but allow "NOTOK" to be processed more gracefully
            const validated = Validators.validateAPIResponse(response);

            // If Etherscan returns message NOTOK but with useful result (string)
            // Validators.validateAPIResponse may throw — catch that outside
            if (!Array.isArray(validated)) {
              // If a non-array result (e.g., "No transactions found") treat as empty
              results = [];
            } else {
              results = validated;
            }

            // Successful parse -> break retry loop
            lastError = null;
            break;
          } catch (err: any) {
            lastError = err;
            // If the underlying error contains Etherscan text, log it
            const text = err?.message ?? String(err);
            logger.warn(`Attempt ${attempt} failed for ${action} page ${page}: ${text}`);

            // If this was the last attempt, decide whether to fail or continue
            if (attempt >= MAX_RETRIES) {
              // If this action is non-fatal, log and return empty for the entire endpoint
              if (NON_FATAL_ACTIONS.has(action)) {
                logger.warn(
                  `Non-fatal action ${action} failed after ${MAX_RETRIES} attempts. Returning partial results (${allResults.length}) and continuing.`
                );
                return allResults;
              } else {
                // fatal: rethrow to let caller handle
                throw err;
              }
            }

            // exponential backoff before next retry
            const backoffMs = 200 * Math.pow(2, attempt); // 400ms, 800ms, ...
            await new Promise((res) => setTimeout(res, backoffMs));
            continue;
          }
        } // end retries

        if (lastError) {
          // If we ended with an unrecoverable error it would already have thrown.
          break;
        }

        // If results resolved but empty => no more pages in this window
        if (!results || results.length === 0) {
          logger.debug(
            `No results on page ${page} for ${action} (window start ${startBlock}).`
          );
          break;
        }

        // Append and continue
        allResults.push(...results);
        gotAnyInThisWindow = true;
        logger.debug(
          `Fetched page ${page} (window ${startBlock}): ${results.length} items (total: ${allResults.length})`
        );

        if (results.length < offset) {
          // last page in this window
          break;
        }
        page++;
      } // end per-page loop

      if (!gotAnyInThisWindow) {
        logger.info(`No more results for ${action} after startBlock ${startBlock}.`);
        break;
      }

      // Advance startBlock to last fetched block + 1
      const lastItem = allResults[allResults.length - 1] as any;
      const lastBlockNum =
        lastItem && (lastItem.blockNumber || lastItem.blocknum || lastItem.block)
          ? Number(lastItem.blockNumber ?? lastItem.blocknum ?? lastItem.block)
          : NaN;

      if (!Number.isNaN(lastBlockNum)) {
        startBlock = lastBlockNum + 1;
        logger.debug(`Advancing startBlock to ${startBlock} for next window.`);
      } else {
        logger.warn(
          'Could not determine last block number from results; stopping to avoid infinite loop.'
        );
        break;
      }
    } // end window loop

    logger.info(`Total ${action} fetched: ${allResults.length}`);
    return allResults;
  }

  /**
   * Fetch normal (external) transactions
   */
  public async fetchNormalTransactions(
    address: string,
    options: FetchOptions = {}
  ): Promise<NormalTransaction[]> {
    return this.fetchAllPages<NormalTransaction>('account', 'txlist', address, options);
  }

  /**
   * Fetch internal transactions
   */
  public async fetchInternalTransactions(
    address: string,
    options: FetchOptions = {}
  ): Promise<InternalTransaction[]> {
    return this.fetchAllPages<InternalTransaction>(
      'account',
      'txlistinternal',
      address,
      options
    );
  }

  /**
   * Fetch ERC-20 token transfers
   */
  public async fetchERC20Transfers(
    address: string,
    options: FetchOptions = {}
  ): Promise<TokenTransfer[]> {
    return this.fetchAllPages<TokenTransfer>('account', 'tokentx', address, options);
  }

  /**
   * Fetch ERC-721 (NFT) transfers
   */
  public async fetchERC721Transfers(
    address: string,
    options: FetchOptions = {}
  ): Promise<NFTTransfer[]> {
    return this.fetchAllPages<NFTTransfer>('account', 'tokennfttx', address, options);
  }

  /**
   * Fetch ERC-1155 (Multi-token) transfers
   */
  public async fetchERC1155Transfers(
    address: string,
    options: FetchOptions = {}
  ): Promise<NFTTransfer[]> {
    return this.fetchAllPages<NFTTransfer>('account', 'token1155tx', address, options);
  }

  /**
   * Fetch all transaction types for an address
   */

  public async fetchAllTransactions(
    address: string,
    options: FetchOptions = {}
  ): Promise<{
    normal: NormalTransaction[];
    internal: InternalTransaction[];
    erc20: TokenTransfer[];
    erc721: NFTTransfer[];
    erc1155: NFTTransfer[];
  }> {
    logger.info(`Starting comprehensive fetch for address: ${address}`);

    try {
      const limit = pLimit(2);
      const jitter = (max = 150) =>
        new Promise((r) => setTimeout(r, Math.floor(Math.random() * max)));

      const tasks = [
        limit(() =>
          (async () => {
            await jitter();
            return this.fetchNormalTransactions(address, options);
          })()
        ),
        limit(() =>
          (async () => {
            await jitter();
            return this.fetchInternalTransactions(address, options);
          })()
        ),
        limit(() =>
          (async () => {
            await jitter();
            return this.fetchERC20Transfers(address, options);
          })()
        ),
        limit(() =>
          (async () => {
            await jitter();
            return this.fetchERC721Transfers(address, options);
          })()
        ),
        limit(() =>
          (async () => {
            await jitter();
            return this.fetchERC1155Transfers(address, options);
          })()
        ),
      ];

      const [normal, internal, erc20, erc721, erc1155] = (await Promise.all(tasks)) as [
        NormalTransaction[],
        InternalTransaction[],
        TokenTransfer[],
        NFTTransfer[],
        NFTTransfer[],
      ];

      return { normal, internal, erc20, erc721, erc1155 };
    } catch (error) {
      logger.error('Error fetching all transactions', error);
      throw error;
    }
  }
}

export default EtherscanAPI;
