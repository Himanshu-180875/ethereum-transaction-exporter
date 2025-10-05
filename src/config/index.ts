/**
 * Configuration management with environment variable support
 */

import * as dotenv from 'dotenv';
import { APIConfig } from '../models/types';

dotenv.config();

export class Config {
  private static instance: Config;

  public readonly etherscanApiKey: string;
  public readonly etherscanBaseUrl: string;
  public readonly maxRetries: number;
  public readonly retryDelayMs: number;
  public readonly requestTimeoutMs: number;
  public readonly maxConcurrentRequests: number;
  public readonly maxRequestsPerSecond: number;
  public readonly logLevel: string;
  public readonly outputDir: string;

  private constructor() {
    this.etherscanApiKey = process.env.ETHERSCAN_API_KEY || '';
    this.etherscanBaseUrl =
      process.env.ETHERSCAN_BASE_URL || 'https://api.etherscan.io/v2/api';
    this.maxRetries = parseInt(process.env.MAX_RETRIES || '3', 10);
    this.retryDelayMs = parseInt(process.env.RETRY_DELAY_MS || '1000', 10);
    this.requestTimeoutMs = parseInt(process.env.REQUEST_TIMEOUT_MS || '30000', 10);
    this.maxConcurrentRequests = parseInt(process.env.MAX_CONCURRENT_REQUESTS || '5', 10);
    this.maxRequestsPerSecond = parseInt(process.env.MAX_REQUESTS_PER_SECOND || '5', 10);
    this.logLevel = process.env.LOG_LEVEL || 'info';
    this.outputDir = process.env.OUTPUT_DIR || './output';

    this.validate();
  }

  public static getInstance(): Config {
    if (!Config.instance) {
      Config.instance = new Config();
    }
    return Config.instance;
  }

  private validate(): void {
    if (!this.etherscanApiKey) {
      console.warn('⚠️  ETHERSCAN_API_KEY not set. Using free tier with rate limits.');
    }

    if (this.maxRetries < 0) {
      throw new Error('MAX_RETRIES must be non-negative');
    }

    if (this.maxConcurrentRequests < 1) {
      throw new Error('MAX_CONCURRENT_REQUESTS must be at least 1');
    }

    if (this.maxRequestsPerSecond < 1) {
      throw new Error('MAX_REQUESTS_PER_SECOND must be at least 1');
    }
  }

  public getAPIConfig(): APIConfig {
    return {
      baseUrl: this.etherscanBaseUrl,
      apiKey: this.etherscanApiKey,
      rateLimit: {
        maxRequestsPerSecond: this.maxRequestsPerSecond,
        maxConcurrentRequests: this.maxConcurrentRequests,
      },
    };
  }

  public toJSON(): Record<string, any> {
    return {
      etherscanBaseUrl: this.etherscanBaseUrl,
      maxRetries: this.maxRetries,
      retryDelayMs: this.retryDelayMs,
      requestTimeoutMs: this.requestTimeoutMs,
      maxConcurrentRequests: this.maxConcurrentRequests,
      maxRequestsPerSecond: this.maxRequestsPerSecond,
      logLevel: this.logLevel,
      outputDir: this.outputDir,
      hasApiKey: !!this.etherscanApiKey,
    };
  }
}

export default Config.getInstance();
