# VaultLine

An Ethereum Sepolia savings vault with personal, time-locked goals.
Connect MetaMask to deposit test ETH, allocate savings to a goal, and withdraw after its unlock date.
Explore public contract data without a wallet, and follow on-chain activity through Etherscan.

![VaultLine frontend without a connected wallet](frontend/demo.png)

**Web app:** not published yet · [Verified contract](https://sepolia.etherscan.io/address/0xD88BC4973087D4364f79ae42f68374d32402425b#code) · [Deployment transaction](https://sepolia.etherscan.io/tx/0x9297df953d377cff973123ee031d9abb3fecfac8641e01aefd3ad4dc56bed6ca)

## Features

- Deposit and withdraw available Sepolia ETH; each deposit and withdrawal must be positive.
- Create one named goal per address with a future unlock date. Funds can be added at any time, but cannot be moved out of the goal or recovered by canceling it before that date.
- Use an informational savings target that can be exceeded; reaching it does not unlock the goal early.
- View contract data and recent public activity, or look up an address's VaultLine balance and goal, without a wallet. Connect MetaMask to manage your own funds.
- Review indexed user events and global administration events from the deployment block, with links to Etherscan.
- Allow the owner to change the combined per-address limit, transfer ownership or irreversibly renounce it. The owner cannot withdraw users' balances through an admin function.

## Deployment

| | |
| --- | --- |
| Network | Ethereum Sepolia (`11155111`) |
| Contract | [`0xD88BC4973087D4364f79ae42f68374d32402425b`](https://sepolia.etherscan.io/address/0xD88BC4973087D4364f79ae42f68374d32402425b#code) |
| Deployment block | `12457973` |
| Source | Verified on Etherscan |
| Initial per-address limit | 10 SepETH, including available and goal balances |

This deployment is a **new, separate contract**. Funds and goals in the [previous deployment](https://sepolia.etherscan.io/address/0x9C0d0E69870f6111CE57449da86fF8Cddf80411B) do not move automatically. The current frontend targets the new instance; use the previous contract's Etherscan interface to interact with funds left there.

## Getting started

Requirements: Git, Foundry with Solidity 0.8.33, Node.js, npm and, for transactions, MetaMask with Sepolia ETH.

```sh
git clone --recurse-submodules https://github.com/C0deWithPablo/vault-line.git
cd vault-line
forge build
forge test
cd frontend
npm ci
npm run dev
```

To produce the static site, run `npm run build` in `frontend`. For static hosting, set `frontend` as the root directory and `dist` as the output directory.

## How it works

The React frontend uses ethers and a public Sepolia RPC for read-only contract information. For account reads and signed transactions it uses the connected wallet's RPC provider. The ABI is generated from the compiled contract; update `frontend/src/vaultLineAbi.json`, the address and deployment block in `frontend/src/App.jsx` after a new deployment.

`getGoal(address)` reads the specified address's goal. `addEtherToGoal` and `withdrawEtherFromGoal` only move balances within the contract: to send unlocked savings to a wallet, first move them to the available balance, then call `withdrawEther`. Goal unlocks are enforced using the block timestamp.

The public activity view displays up to eight user events from the latest 5,000 blocks. The connected wallet's activity view searches from the deployment block in batches, using indexed user addresses. RPC providers may limit or fail historical log queries; errors are shown in the interface. Logs are not a substitute for current contract state.

## Tests and safety

Foundry tests cover deposits, withdrawals, goal operations and time locks, access control, user event indexing, the combined balance limit, a failed transfer, a reentrant receiver and fuzzed limit updates. Tests do not constitute an audit.

The owner may change the limit but cannot reduce existing recorded balances. Renouncing ownership is irreversible. Goal funds cannot be withdrawn or recovered by cancellation before the chosen date, even if the target is reached. The contract is educational and unaudited; do not use it for real funds without independent review.

The deployment script uses `PRIVATE_KEY` from the environment, derives the initial owner and sets the limit to 10 ether. Never commit private keys, seed phrases or secret RPC credentials. The frontend and its public RPC configuration are visible to visitors.

## Project structure

- `src/VaultLine.sol` — contract and goal accounting.
- `test/VaultLineTest.t.sol` — Foundry tests.
- `script/DeployVaultLine.s.sol` — deployment script.
- `frontend/` — React, Vite and ethers application.
