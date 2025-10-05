/**
 * Centralized logging utility using Winston
 */

import winston from 'winston';
import config from '../config';

const logLevels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

const logColors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'blue',
};

winston.addColors(logColors);

const format = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.colorize({ all: true }),
  winston.format.printf((info) => `${info.timestamp} [${info.level}]: ${info.message}`)
);

const transports = [
  new winston.transports.Console(),
  new winston.transports.File({
    filename: 'logs/error.log',
    level: 'error',
    format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  }),
  new winston.transports.File({
    filename: 'logs/combined.log',
    format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  }),
];

class Logger {
  private logger: winston.Logger;

  constructor() {
    this.logger = winston.createLogger({
      level: config.logLevel,
      levels: logLevels,
      format,
      transports,
    });
  }

  public error(message: string, error?: Error | unknown): void {
    if (error instanceof Error) {
      this.logger.error(`${message}: ${error.message}`, {
        stack: error.stack,
        error: error,
      });
    } else {
      this.logger.error(message, { error });
    }
  }

  // Updated: accept optional meta data (any) so callers can pass `error` or other context
  public warn(message: string, meta?: any): void {
    if (meta instanceof Error) {
      this.logger.warn(`${message}: ${meta.message}`, {
        stack: meta.stack,
        meta,
      });
    } else if (meta !== undefined) {
      this.logger.warn(message, { meta });
    } else {
      this.logger.warn(message);
    }
  }

  public info(message: string): void {
    this.logger.info(message);
  }

  public http(message: string): void {
    this.logger.http(message);
  }

  public debug(message: string, data?: any): void {
    if (data !== undefined) {
      this.logger.debug(message, { data });
    } else {
      this.logger.debug(message);
    }
  }

  public logTransactionStats(stats: {
    total: number;
    normal: number;
    internal: number;
    erc20: number;
    erc721: number;
    erc1155: number;
    failed: number;
  }): void {
    this.info('=== Transaction Statistics ===');
    this.info(`Total Transactions: ${stats.total}`);
    this.info(`Normal Transfers: ${stats.normal}`);
    this.info(`Internal Transfers: ${stats.internal}`);
    this.info(`ERC-20 Transfers: ${stats.erc20}`);
    this.info(`ERC-721 Transfers: ${stats.erc721}`);
    this.info(`ERC-1155 Transfers: ${stats.erc1155}`);
    this.info(`Failed Transactions: ${stats.failed}`);
    this.info('==============================');
  }
}

export default new Logger();
