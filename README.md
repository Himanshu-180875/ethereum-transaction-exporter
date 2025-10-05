# Ethereum Transaction Exporter

A robust TypeScript application for fetching, processing, and exporting Ethereum wallet transaction history to CSV format. Supports all major transaction types including ETH transfers, internal transactions, and token transfers (ERC-20, ERC-721, ERC-1155).

## 🚀 Features

- **Comprehensive Transaction Fetching**: Retrieves all transaction types:
  - Normal (External) ETH transfers
  - Internal transfers (smart contract interactions)
  - ERC-20 token transfers
  - ERC-721 NFT transfers
  - ERC-1155 multi-token transfers

- **Production-Ready Architecture**:
  - Clean separation of concerns (services, models, exporters, utils)
  - Dependency injection and SOLID principles
  - Comprehensive error handling with custom error types
  - Retry logic with exponential backoff
  - Rate limiting and request queuing
  - Structured logging with Winston

- **Scalability Features**:
  - Automatic pagination for large wallets
  - Concurrent API requests with p-limit
  - Configurable rate limiting
  - Memory-efficient streaming for large datasets

- **Developer Experience**:
  - Full TypeScript with strict typing
  - Comprehensive unit tests
  - Environment-based configuration
  - Detailed logging and statistics

## 📋 Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0
- Etherscan API key (optional but recommended for higher rate limits)

## 🔧 Installation

1. **Clone the repository**:
```bash
git clone <your-repo-url>
cd eth-transaction-tracker
```

2. **Install dependencies**:
```bash
npm install
```

3. **Configure environment variables**:
```bash
cp .env.example .env
# Edit .env and add your Etherscan API key
```

4. **Build the project**:
```bash
npm run build
```

## 🎯 Usage

### Basic Usage

```bash
# Using npm scripts
npm run dev -- 0xa39b189482f984388a34460636fea9eb181ad1a6

# Or after building
npm start 0xa39b189482f984388a34460636fea9eb181ad1a6
```

### Advanced Usage

```bash
# Specify output file
npm run dev -- 0xa39b189482f984388a34460636fea9eb181ad1a6 -o my_transactions.csv

# Fetch transactions in a specific block range
npm run dev -- 0xa39b189482f984388a34460636fea9eb181ad1a6 -s 15000000 -e 16000000

# Provide API key via CLI
npm run dev -- 0xa39b189482f984388a34460636fea9eb181ad1a6 -k YOUR_API_KEY

# Show help
npm run dev -- --help
```

### Example Addresses for Testing

```bash
# Small wallet (~100 transactions)
npm run dev -- 0xa39b189482f984388a34460636fea9eb181ad1a6

# Medium wallet (~1000 transactions)
npm run dev -- 0xd620AADaBaA20d2af700853C4504028cba7C3333

# Large wallet (160,000+ transactions) - Use with caution
npm run dev -- 0xfb50526f49894b78541b776f5aaefe43e3bd8590 -s 17000000 -e 17100000
```

## 📁 Project Structure

```
eth-transaction-tracker/
├── src/
│   ├── config/              # Configuration management
│   │   └── index.ts
│   ├── models/              # Type definitions
│   │   └── types.ts
│   ├── services/            # Core business logic
│   │   ├── etherscan-api.ts
│   │   ├── http-client.ts
│   │   ├── transaction-processor.ts
│   │   └── transaction-service.ts
│   ├── exporters/           # Data export functionality
│   │   └── csv-exporter.ts
│   ├── utils/               # Utility functions
│   │   ├── logger.ts
│   │   └── validators.ts
│   ├── __tests__/           # Unit tests
│   │   └── validators.test.ts
│   └── index.ts             # Application entry point
├── output/                  # Default output directory
├── logs/                    # Application logs
├── .env.example             # Environment variables template
├── package.json
├── tsconfig.json
└── README.md
```

## 🏗️ Architecture Decisions

### 1. **Layered Architecture**
- **Services Layer**: Core business logic (API clients, processors)
- **Models Layer**: Type definitions and interfaces
- **Exporters Layer**: Output formatters (CSV, JSON)
- **Utils Layer**: Reusable utilities (logging, validation)

**Rationale**: Clear separation of concerns makes the codebase maintainable, testable, and scalable.

### 2. **HTTPClient with Rate Limiting**
Implemented a custom HTTP client wrapping Axios with:
- Request queuing using `p-limit`
- Automatic rate limiting
- Retry logic with exponential backoff
- Request/response interceptors for logging

**Rationale**: Etherscan has strict rate limits (5 req/sec for free tier, 100ms delay required). This prevents 429 errors and ensures reliable data fetching.

### 3. **Automatic Pagination**
The system automatically handles pagination for large wallets:
```typescript
// Fetches all pages automatically
const transactions = await api.fetchAllPages('account', 'txlist', address);
```

**Rationale**: Etherscan limits results to 10,000 per request. Automatic pagination ensures complete data retrieval without manual intervention.

### 4. **Parallel API Requests**
```typescript
const [normal, internal, erc20, erc721, erc1155] = await Promise.all([...]);
```

**Rationale**: Fetching different transaction types concurrently significantly reduces total execution time.

### 5. **Comprehensive Error Handling**
Custom error types for different scenarios:
- `ValidationError`: Input validation failures
- `APIError`: API-related errors with status codes
- `TransactionError`: Processing errors

**Rationale**: Specific error types allow for better error handling, debugging, and user feedback.

### 6. **Winston Logging**
Structured logging with multiple transports:
- Console output with colors
- File logging (error.log, combined.log)
- Different log levels (error, warn, info, http, debug)

**Rationale**: Production systems need comprehensive logging for debugging, monitoring, and auditing.


## 🧪 Testing

### Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Generate coverage report
npm run test:coverage
```

## 🔐 Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `ETHERSCAN_API_KEY` | Etherscan API key (get from etherscan.io) | - |
| `ETHERSCAN_BASE_URL` | Etherscan API base URL | `https://api.etherscan.io/v2/api` |
| `ETHERSCAN_CHAIN_ID` |  Designed for Ethereum mainnet | - |
| `MAX_CONCURRENT_REQUESTS` | Maximum concurrent API requests | `5` |
| `MAX_REQUESTS_PER_SECOND` | Rate limit for API requests | `5` |
| `MAX_RETRIES` | Number of retry attempts | `3` |
| `RETRY_DELAY_MS` | Initial retry delay in milliseconds | `1000` |
| `REQUEST_TIMEOUT_MS` | Request timeout in milliseconds | `30000` |
| `OUTPUT_DIR` | Default output directory | `./output` |
| `LOG_LEVEL` | Logging level (error, warn, info, debug) | `info` |

## 📊 Output Format

### CSV Structure

| Column | Description |
|--------|-------------|
| Transaction Hash | Unique identifier for the transaction |
| Date & Time | Transaction confirmation timestamp (ISO 8601) |
| From Address | Sender's Ethereum address |
| To Address | Recipient's address or contract |
| Transaction Type | ETH_TRANSFER, INTERNAL_TRANSFER, ERC20_TRANSFER, etc. |
| Asset Contract Address | Contract address (for tokens/NFTs) |
| Asset Symbol / Name | Token symbol and name |
| Token ID | NFT token ID (for ERC-721/1155) |
| Value / Amount | Quantity transferred |
| Gas Fee (ETH) | Total transaction cost in ETH |

### Metadata File

A JSON metadata file is generated alongside the CSV:
```json
{
  "exportedAt": "2025-10-04T12:00:00.000Z",
  "statistics": {
    "totalTransactions": 1250,
    "normalTransactions": 500,
    "internalTransactions": 200,
    "erc20Transfers": 400,
    "erc721Transfers": 100,
    "erc1155Transfers": 50,
    "failedTransactions": 10,
    "totalGasFees": "2.456789"
  }
}
```

## 🚀 Performance Considerations

### For Large Wallets (100k+ transactions)

1. **Use Block Ranges**: Instead of fetching all history at once:
```bash
npm run dev -- 0xLARGE_WALLET -s 17000000 -e 17100000
```

2. **Increase Rate Limits** (if you have API key):
```env
MAX_CONCURRENT_REQUESTS=10
MAX_REQUESTS_PER_SECOND=10
```

3. **Monitor Memory**: The application loads all transactions in memory. For extremely large wallets (500k+ transactions), consider:
   - Processing in chunks
   - Streaming to CSV instead of batch writing
   - Using a database for intermediate storage

## 🔄 CI/CD Integration

The project is ready for CI/CD integration:

```yaml
# .github/workflows/test.yml
name: Test
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
        with:
          node-version: '18'
      - run: npm install
      - run: npm run lint
      - run: npm run build
      - run: npm test
```

## 📝 Assumptions

1. **API Key**: The system works without an API key but is rate-limited to 5 req/sec
2. **Block Range**: Default fetches all blocks (0 to 99999999)
3. **Gas Calculation**: Uses gasUsed * gasPrice for accurate gas fees
4. **Token Decimals**: Relies on Etherscan-provided decimal values
5. **Error Transactions**: Failed transactions (isError=1) are included in stats but still exported
6. **Timestamp Format**: All timestamps are converted to ISO 8601 format
7. **Address Case**: All addresses are normalized to lowercase for consistency

## 🎓 Bonus Questions Answered

### 1. Database Schema for Large-Scale System

For a production system handling millions of transactions, I would design the following PostgreSQL schema:

```sql
-- Main transactions table (partitioned by date)
CREATE TABLE transactions (
    id BIGSERIAL,
    hash VARCHAR(66) NOT NULL,
    block_number BIGINT NOT NULL,
    timestamp TIMESTAMP NOT NULL,
    from_address VARCHAR(42) NOT NULL,
    to_address VARCHAR(42),
    value NUMERIC(78, 0),
    gas_used BIGINT,
    gas_price NUMERIC(78, 0),
    transaction_type VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (id, timestamp)
) PARTITION BY RANGE (timestamp);

-- Indexes for fast lookups
CREATE INDEX idx_tx_hash ON transactions(hash);
CREATE INDEX idx_tx_from ON transactions(from_address, timestamp DESC);
CREATE INDEX idx_tx_to ON transactions(to_address, timestamp DESC);
CREATE INDEX idx_tx_block ON transactions(block_number);

-- Token transfers table
CREATE TABLE token_transfers (
    id BIGSERIAL PRIMARY KEY,
    transaction_hash VARCHAR(66) REFERENCES transactions(hash),
    contract_address VARCHAR(42) NOT NULL,
    token_type VARCHAR(20) NOT NULL, -- ERC20, ERC721, ERC1155
    token_id VARCHAR(78),
    token_symbol VARCHAR(50),
    token_name VARCHAR(100),
    value NUMERIC(78, 0),
    from_address VARCHAR(42) NOT NULL,
    to_address VARCHAR(42) NOT NULL,
    timestamp TIMESTAMP NOT NULL
);

CREATE INDEX idx_token_contract ON token_transfers(contract_address);
CREATE INDEX idx_token_from ON token_transfers(from_address, timestamp DESC);

-- Address metadata cache
CREATE TABLE address_metadata (
    address VARCHAR(42) PRIMARY KEY,
    last_sync_block BIGINT,
    last_sync_timestamp TIMESTAMP,
    total_transactions INT DEFAULT 0,
    first_seen_block BIGINT,
    last_seen_block BIGINT
);

-- Sync jobs tracking
CREATE TABLE sync_jobs (
    id BIGSERIAL PRIMARY KEY,
    address VARCHAR(42) NOT NULL,
    start_block BIGINT,
    end_block BIGINT,
    status VARCHAR(20), -- pending, running, completed, failed
    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    error_message TEXT
);
```

**Key Design Decisions**:
- **Partitioning**: By timestamp for better query performance on recent data
- **Indexes**: On addresses and hashes for fast lookups
- **Normalization**: Separate table for token transfers to handle different schemas
- **Metadata Cache**: Tracks sync progress to enable incremental updates
- **Job Tracking**: Enables monitoring and retry of failed syncs

### 2. Handling Complex Transactions (Uniswap Add Liquidity)

Complex DeFi transactions like Uniswap liquidity addition involve multiple steps:

```
User Transaction
  ├─> Approval (ERC-20 token A)
  ├─> Approval (ERC-20 token B)
  ├─> addLiquidity()
      ├─> Internal Transfer (Token A to Pool)
      ├─> Internal Transfer (Token B to Pool)
      └─> Mint LP Tokens to User
```

**Trade-offs and Approach**:

1. **Simple Approach** (Current Implementation):
   - **Pros**: Fast, simple, works for 80% of use cases
   - **Cons**: Loses context of related transactions
   - **Use Case**: Portfolio tracking, tax reporting

2. **Transaction Grouping**:
   ```typescript
   interface TransactionGroup {
     parentHash: string;
     type: 'SWAP' | 'ADD_LIQUIDITY' | 'REMOVE_LIQUIDITY';
     relatedTransactions: ProcessedTransaction[];
     netEffect: {
       tokensIn: TokenAmount[];
       tokensOut: TokenAmount[];
     };
   }
   ```
   - **Pros**: Better user understanding, accurate P&L calculation
   - **Cons**: Requires protocol-specific logic, computationally expensive
   - **Use Case**: DeFi tracking, yield farming analysis

3. **Event Log Parsing**:
   ```typescript
   // Parse contract events for detailed info
   const events = await provider.getLogs({
     address: uniswapPoolAddress,
     topics: [id("Mint(address,uint256,uint256)")],
     fromBlock: tx.blockNumber,
     toBlock: tx.blockNumber
   });
   ```
   - **Pros**: Most accurate, protocol-agnostic
   - **Cons**: Requires archive node, slow, expensive
   - **Use Case**: Auditing, compliance, forensics

4. **Hybrid Approach** (Recommended for Production):
   ```typescript
   class ComplexTransactionHandler {
     async process(tx: Transaction): Promise<ProcessedTransaction[]> {
       // Step 1: Basic classification
       const basic = this.basicProcessor.process(tx);
       
       // Step 2: Check if it's a known DeFi protocol
       if (this.isDeFiProtocol(tx.to)) {
         // Step 3: Apply protocol-specific parser
         const parser = this.getProtocolParser(tx.to);
         return parser.parseWithContext(tx);
       }
       
       return basic;
     }
   }
   ```

**Implementation Strategy**:
```typescript
interface ProtocolParser {
  name: string;
  addresses: string[];
  parse(tx: Transaction, logs: Log[]): ParsedDeFiTransaction;
}

class UniswapV2Parser implements ProtocolParser {
  parse(tx: Transaction, logs: Log[]): ParsedDeFiTransaction {
    // Identify liquidity addition from logs
    const mintEvents = logs.filter(log => 
      log.topics[0] === MINT_EVENT_SIGNATURE
    );
    
    return {
      type: 'ADD_LIQUIDITY',
      pool: extractPoolAddress(logs),
      token0: extractToken0Amount(logs),
      token1: extractToken1Amount(logs),
      lpTokensMinted: extractLPTokens(logs)
    };
  }
}
```

**Trade-offs Summary**:

| Approach | Accuracy | Performance | Complexity | Cost |
|----------|----------|-------------|------------|------|
| Simple | Low | High | Low | Low |
| Grouping | Medium | Medium | Medium | Medium |
| Event Parsing | High | Low | High | High |
| Hybrid | High | Medium | High | Medium |


## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Run linting and tests
6. Submit a pull request

## 📄 License

MIT

## 👤 Author

Himanshu Pahuja

## 🙏 Acknowledgments

- Etherscan for providing comprehensive API
- CoinTracker for the interesting assignment
- TypeScript and Node.js communities