# VaultLine

**An on-chain Ether vault with personal savings goals.**

VaultLine lets each address deposit and withdraw Ether, track an available balance, and allocate funds toward a named goal. A React frontend connects a wallet to the Sepolia deployment. The project demonstrates on-chain accounting, access control, and event-driven contract design with Solidity, Foundry, OpenZeppelin, and ethers.

**[Explore the deployed contract on Sepolia Etherscan](https://sepolia.etherscan.io/address/0x9C0d0E69870f6111CE57449da86fF8Cddf80411B#code)** · [View deployment transaction](https://sepolia.etherscan.io/tx/0x7c058043bc4a21526b99c660e60f1716ef794594eaea29a8f1d943bf576c169d)

## Sepolia deployment

| | |
| --- | --- |
| **Network** | Ethereum Sepolia testnet |
| **Chain ID** | `11155111` |
| **Contract** | [`0x9C0d0E69870f6111CE57449da86fF8Cddf80411B`](https://sepolia.etherscan.io/address/0x9C0d0E69870f6111CE57449da86fF8Cddf80411B#code) |
| **Source verification** | Verified on Etherscan as a similar match |
| **Initial per-user limit** | 10 ETH of combined available and goal balance |

This is a testnet deployment: interactions use Sepolia ETH, not mainnet ETH. The owner can change the limit after deployment; read `maxBalance()` for its current value.

## Features

- Deposit Ether and withdraw up to your available balance.
- Maintain one active named savings goal per address.
- Move funds between the available balance and the goal, or cancel the goal and return its funds to the available balance.
- Apply an owner-configurable maximum to each user's available and goal balances combined.
- Emit events for deposits, withdrawals, goal operations, and limit changes.

All amounts are denominated in wei. `targetAmount` is an informational goal: the contract does not stop savings from exceeding it or complete a goal automatically. A goal is an accounting allocation, not an additional Ether transfer or a time lock.

## Architecture

```mermaid
flowchart LR
    U[User] --> F[React frontend]
    F -->|Request signatures| W[MetaMask]
    F -->|Read state and logs| R[Wallet RPC provider]
    W -->|Submit signed transactions| R
    R --> V[VaultLine on Sepolia]
    V --> E[State and event logs]
```

The frontend connects to the configured contract through the wallet's RPC provider and requests signatures from the wallet. A backend and an indexer are future integrations, not implemented components.

## Repository structure

- `src/VaultLine.sol` — vault and savings-goal contract.
- `test/VaultLineTest.t.sol` — Foundry contract tests.
- `script/DeployVaultLine.s.sol` — deployment script.
- `frontend/` — React, ethers, and Vite application.

## Contract interface

| Function | Behavior |
| --- | --- |
| `depositEther()` | Accepts Ether and credits the caller, subject to the combined per-user limit. |
| `withdrawEther(amount)` | Sends Ether from the caller's available balance to the caller. |
| `createGoal(name, targetAmount)` | Creates one active goal for the caller. |
| `getGoal()` | Returns the goal of the calling address. RPC reads must set the intended `from` address. |
| `addEtherToGoal(amount)` | Moves available balance into the goal; it does not accept Ether. |
| `withdrawEtherFromGoal(amount)` | Moves funds from the goal back to available balance, not to the wallet. |
| `cancelGoal()` | Deletes the goal and returns its saved amount to available balance. |
| `modifyMaxBalance(newMaxBalance)` | Changes the per-user limit; only the OpenZeppelin `Ownable` owner can call it. |

`userBalance(address)`, `maxBalance()`, and the inherited `owner()` are public reads. The inherited ownership transfer and renunciation functions are also available. Although `userGoal` is declared `private`, blockchain storage is public and the goal is not confidential.

## Getting started

Prerequisites: Git, Foundry, and a Solidity 0.8.33 compiler available to Foundry.

```sh
git clone --recurse-submodules https://github.com/C0deWithPablo/vault-line.git
cd vault-line
forge build
forge test
```

If the repository was cloned without submodules, run `git submodule update --init --recursive`. The GitHub Actions workflow runs formatting, build, and tests.

### Frontend

From `frontend`, install the dependencies and start Vite:

```sh
cd frontend
npm install
npm run dev
```

Connect MetaMask on Ethereum Sepolia. The frontend displays the available balance held in VaultLine, which is separate from the wallet balance, and allows one active savings goal per address. Transactions require wallet confirmation and Sepolia ETH for gas. The administration panel is shown only to the connected owner and includes changing the limit, transferring ownership, and irreversibly renouncing ownership.

The activity panel retrieves the user's events and global administration events from up to the latest 5,000 blocks, not the entire history. It refreshes after confirmed transactions or on demand; RPC providers may limit event queries. Etherscan provides additional history.

For a production build, run `npx vite build` inside `frontend`; Vite writes the static site to `frontend/dist`. A static hosting service can build with `frontend` as its root directory and `dist` as its output directory. The frontend has no `build` npm script currently.

The contract address, Sepolia chain ID, deployment block, history window, and ABI are configured in `frontend/src/App.jsx`. They are public application configuration, not secrets. For another deployment, update the address, chain and deployment block as appropriate; never put private keys, seed phrases, or secret provider credentials in frontend code or public build variables.

## Deployment

`script/DeployVaultLine.s.sol` reads `PRIVATE_KEY`, derives the owner from that key, and constructs the contract with a per-address maximum of **10 ETH**. Review this parameter before attempting a new deployment. The script's Solidity contract is named `DeployVaultLine`.

For a new testnet deployment, use an Ethereum Sepolia RPC and a dedicated test account funded with Sepolia ETH. Keep private keys and provider credentials out of Git and logs; `.env` is ignored, but an encrypted Foundry keystore is preferable to a plaintext key. The current script explicitly reads `PRIVATE_KEY`, so using a keystore requires a different signing setup. Verify the selected chain and constructor parameters before broadcasting. Each deployment creates a separate contract with its own address and state.

Etherscan verification is optional and separate from deployment; automated verification typically requires an Etherscan API key.

### Interact with the deployed contract

Open the [contract on Sepolia Etherscan](https://sepolia.etherscan.io/address/0x9C0d0E69870f6111CE57449da86fF8Cddf80411B#code). The **Read Contract** tab exposes public state; the **Write Contract** tab can connect a wallet on Ethereum Sepolia to submit transactions. Wallet interactions require Sepolia ETH for gas, in addition to any deposit.

The goal returned by `getGoal()` depends on the caller address. When reading through an RPC client, provide the intended `from` address; without it, the returned goal may not belong to the connected user.

## Testing

The Foundry tests cover deposits, withdrawals, access control, limits, goal operations, a simulated failed Ether transfer, and a fuzzed owner update. The fuzz test currently checks that the call does not revert rather than asserting the updated value.

Further useful scenarios include multiple users, the combined available-plus-goal limit, lowering the limit below an existing balance, zero-value Ether operations, repeated goal lifecycle operations, event assertions, and reentrant receivers. Tests do not constitute a security audit.

## Security and limitations

- The owner can change the limit or renounce ownership. Lowering the limit below an existing balance prevents further deposits until the total is low enough; it does not automatically withdraw funds.
- Withdrawals update accounting before calling the recipient and revert if the transfer fails. External calls still warrant adversarial testing and independent review.
- Goal and deposit event fields are not indexed; efficient per-user history requires processing logs off-chain. Events are not a substitute for reading current state.
- The frontend depends on the injected wallet and its RPC provider. Its recent-event view is limited and may fail if the provider restricts log queries.
- Direct or forced Ether transfers may make the contract's Ether balance differ from the sum of recorded user balances.
- One goal per address is supported; there is no yield, guaranteed target completion, or automatic withdrawal.

This is an educational project, not audited software. Do not rely on it for real funds without an independent review.

## Possible next steps

1. Refine the intended savings-goal behavior and extend edge-case tests.
2. Expand frontend testing and transaction-history capabilities.
3. Optionally add an event indexer and a read API for history; the blockchain remains the source of truth.
