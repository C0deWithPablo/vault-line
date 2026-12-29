# VaultLine

**An on-chain Ether vault with personal savings goals.**

VaultLine lets each address deposit and withdraw Ether, track an available balance, and allocate funds toward a named goal. Built with Solidity, Foundry, and OpenZeppelin, it demonstrates on-chain accounting, access control, and event-driven contract design.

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
    U[Wallet / caller] -->|Transactions and reads| V[VaultLine contract]
    O[Owner] -->|Change maximum| V
    V -->|Records state and emits events| E[Ethereum network]
```

The repository currently contains a smart contract, tests, and a deployment script. A frontend, backend, and indexer are possible future integrations, not implemented components.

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
git clone --recurse-submodules https://github.com/C0deWithPablo/crypto-bank.git
cd crypto-bank
forge build
forge test
```

If the repository was cloned without submodules, run `git submodule update --init --recursive`. The GitHub Actions workflow runs formatting, build, and tests.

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
- Direct or forced Ether transfers may make the contract's Ether balance differ from the sum of recorded user balances.
- One goal per address is supported; there is no yield, guaranteed target completion, or automatic withdrawal.

This is an educational project, not audited software. Do not rely on it for real funds without an independent review.

## Possible next steps

1. Refine the intended savings-goal behavior and extend edge-case tests.
2. Build a wallet-connected frontend using the contract ABI and deployment address.
3. Optionally add an event indexer and a read API for history; the blockchain remains the source of truth.
