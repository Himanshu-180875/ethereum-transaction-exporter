/**
 * HTTP client with retry logic, rate limiting, and error handling
 */

import axios, { AxiosInstance, AxiosRequestConfig, AxiosError } from 'axios';
import pLimit from 'p-limit';
import { APIError } from '../models/types';
import logger from '../utils/logger';
import config from '../config';

export class HTTPClient {
  private axiosInstance: AxiosInstance;
  private requestQueue: pLimit.Limit;
  private lastRequestTime: number = 0;
  private readonly minRequestInterval: number;

  constructor(baseURL: string, timeout: number = 30000) {
    this.axiosInstance = axios.create({
      baseURL,
      timeout,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.requestQueue = pLimit(config.maxConcurrentRequests);
    this.minRequestInterval = 1000 / config.maxRequestsPerSecond;

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // Request interceptor for logging
    this.axiosInstance.interceptors.request.use(
      (config) => {
        logger.http(`HTTP Request: ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => {
        logger.error('HTTP Request Error', error);
        return Promise.reject(error);
      }
    );

    // Response interceptor for logging
    this.axiosInstance.interceptors.response.use(
      (response) => {
        logger.http(`HTTP Response: ${response.status} ${response.config.url}`);
        return response;
      },
      (error) => {
        if (error.response) {
          logger.error(
            `HTTP Response Error: ${error.response.status} ${error.config?.url}`
          );
        }
        return Promise.reject(error);
      }
    );
  }

  /**
   * Rate limiting: ensures minimum time between requests
   */
  private async enforceRateLimit(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;

    if (timeSinceLastRequest < this.minRequestInterval) {
      const delay = this.minRequestInterval - timeSinceLastRequest;
      await this.sleep(delay);
    }

    this.lastRequestTime = Date.now();
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Retry logic with exponential backoff
   */
  private async retryRequest<T>(
    requestFn: () => Promise<T>,
    retries: number = config.maxRetries
  ): Promise<T> {
    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await requestFn();
      } catch (error) {
        lastError = error as Error;

        if (attempt === retries) {
          break;
        }

        // Don't retry on client errors (4xx)
        if (axios.isAxiosError(error) && error.response?.status) {
          const status = error.response.status;
          if (status >= 400 && status < 500 && status !== 429) {
            throw this.handleError(error);
          }
        }

        const delay = config.retryDelayMs * Math.pow(2, attempt);
        logger.warn(
          `Request failed (attempt ${attempt + 1}/${retries + 1}). Retrying in ${delay}ms...`
        );
        await this.sleep(delay);
      }
    }

    throw this.handleError(lastError!);
  }

  private handleError(error: Error | AxiosError): APIError {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const message =
        error.response?.data?.message || error.message || 'Unknown API error';

      if (status === 429) {
        return new APIError('Rate limit exceeded. Please try again later.', status);
      }

      if (status === 401 || status === 403) {
        return new APIError('Invalid or missing API key', status);
      }

      if (status && status >= 500) {
        return new APIError('API server error. Please try again later.', status);
      }

      return new APIError(message, status, error.response?.data);
    }

    return new APIError(error.message);
  }

  /**
   * Public GET request with rate limiting and retry
   */
  public async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return this.requestQueue(async () => {
      await this.enforceRateLimit();

      return this.retryRequest(async () => {
        const response = await this.axiosInstance.get<T>(url, config);
        return response.data;
      });
    });
  }

  /**
   * Public POST request with rate limiting and retry
   */
  public async post<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    return this.requestQueue(async () => {
      await this.enforceRateLimit();

      return this.retryRequest(async () => {
        const response = await this.axiosInstance.post<T>(url, data, config);
        return response.data;
      });
    });
  }
}

export default HTTPClient;
