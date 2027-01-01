import React, {useEffect, useState} from 'react'
import {ethers} from 'ethers'
import CONTRACT_ABI from './vaultLineAbi.json'

// Contract information
const CONTRACT_ADDRESS = '0xD88BC4973087D4364f79ae42f68374d32402425b'
const SEPOLIA_CHAIN_ID = '0xaa36a7'
const SEPOLIA_RPC = 'https://ethereum-sepolia-rpc.publicnode.com'
const DEPLOYMENT_BLOCK = 12457973
const HISTORY_BATCH_SIZE = 1000
const PUBLIC_HISTORY_BLOCKS = 5000
const PUBLIC_ACTIVITY_LIMIT = 8

const EVENT_LABELS = {
    EtherDeposited: 'Deposit',
    EtherWithdrawn: 'Withdrawal',
    GoalCreated: 'Goal created',
    GoalDeposited: 'Added to goal',
    GoalWithdrawn: 'Withdrawn from goal',
    GoalCanceled: 'Goal canceled',
    MaxBalanceModified: 'Limit updated',
    OwnershipTransferred: 'Ownership transferred',
}

const USER_EVENT_NAMES = [
    'EtherDeposited',
    'EtherWithdrawn',
    'GoalCreated',
    'GoalDeposited',
    'GoalWithdrawn',
    'GoalCanceled',
]

function parseAmount(input, allowZero = false) {
    if (!/^\d+(\.\d{1,18})?$/.test(input.trim())) {
        throw new Error('Enter a valid amount with up to 18 decimal places.')
    }
    const value = ethers.parseEther(input.trim())
    if (!allowZero && value <= 0n) {
        throw new Error('The amount must be greater than zero.')
    }
    return value
}

function App() {
    const [account, setAccount] = useState('')
    const [chainId, setChainId] = useState('')
    const [balance, setBalance] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [amount, setAmount] = useState('')
    const [transaction, setTransaction] = useState(null)
    const [refresh, setRefresh] = useState(0)
    const [goal, setGoal] = useState(null)
    const [maxBalance, setMaxBalance] = useState('')
    const [owner, setOwner] = useState('')
    const [vaultBalance, setVaultBalance] = useState('')
    const [publicError, setPublicError] = useState('')
    const [publicEvents, setPublicEvents] = useState([])
    const [publicHistoryRange, setPublicHistoryRange] = useState(null)
    const [publicHistoryLoading, setPublicHistoryLoading] = useState(false)
    const [publicHistoryError, setPublicHistoryError] = useState('')
    const [publicHistoryRefresh, setPublicHistoryRefresh] = useState(0)
    const [searchAddress, setSearchAddress] = useState('')
    const [searchResult, setSearchResult] = useState(null)
    const [searchLoading, setSearchLoading] = useState(false)
    const [searchError, setSearchError] = useState('')
    const [goalName, setGoalName] = useState('')
    const [goalTarget, setGoalTarget] = useState('')
    const [goalUnlockTime, setGoalUnlockTime] = useState('')
    const [goalAmount, setGoalAmount] = useState('')
    const [newLimit, setNewLimit] = useState('')
    const [newOwner, setNewOwner] = useState('')
    const [events, setEvents] = useState([])
    const [historyRange, setHistoryRange] = useState(null)
    const [historyLoading, setHistoryLoading] = useState(false)
    const [historyError, setHistoryError] = useState('')

    const isSepolia = chainId === SEPOLIA_CHAIN_ID
    const isPending = transaction?.status === 'signing' || transaction?.status === 'pending'
    const isOwner = isSepolia && account && owner && account.toLowerCase() === owner.toLowerCase()

    const connectWallet = async () => {
        if (!window.ethereum) {
            setError('Install MetaMask to connect your wallet.')
            return
        }

        setError('')

        try {
            const accounts = await window.ethereum.request({
                method: 'eth_requestAccounts',
            })

            if (accounts.length === 0) {
                setError('No account was selected.')
                return
            }

            const currentChain = await window.ethereum.request({
                method: 'eth_chainId',
            })

            if (currentChain !== SEPOLIA_CHAIN_ID) {
                await window.ethereum.request({
                    method: 'wallet_switchEthereumChain',
                    params: [{ chainId: SEPOLIA_CHAIN_ID }],
                })
            }

            const selectedChain = await window.ethereum.request({
                method: 'eth_chainId',
            })

            setAccount(accounts[0])
            setChainId(selectedChain)
            if (selectedChain !== SEPOLIA_CHAIN_ID) {
                setError('Select Ethereum Sepolia in MetaMask to continue.')
            }
        } catch (err) {
            console.error('Wallet connection failed:', err)
            setError('Could not connect or switch to Sepolia. Check MetaMask.')
        }
    }

    useEffect(() => {
        if (!window.ethereum) return

        const handleAccountsChanged = (accounts) => {
            setAccount(accounts[0] || '')
        }

        const handleChainChanged = (newChainId) => {
            setChainId(newChainId)
        }

        window.ethereum.on('accountsChanged', handleAccountsChanged)
        window.ethereum.on('chainChanged', handleChainChanged)

        return () => {
            window.ethereum.removeListener('accountsChanged', handleAccountsChanged)
            window.ethereum.removeListener('chainChanged', handleChainChanged)
        }
    }, [])

    useEffect(() => {
        let cancelled = false
        const provider = new ethers.JsonRpcProvider(SEPOLIA_RPC, 11155111, { staticNetwork: true })
        const loadPublicData = async () => {
            setPublicError('')
            try {
                const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider)
                const [limit, currentOwner, total] = await Promise.all([
                    contract.maxBalance(),
                    contract.owner(),
                    provider.getBalance(CONTRACT_ADDRESS),
                ])
                if (!cancelled) {
                    setMaxBalance(ethers.formatEther(limit))
                    setOwner(currentOwner)
                    setVaultBalance(ethers.formatEther(total))
                }
            } catch (err) {
                if (!cancelled) {
                    console.error('Error loading public contract data:', err)
                    setMaxBalance('')
                    setOwner('')
                    setVaultBalance('')
                    setPublicError('Could not load contract data from the public RPC. Please try again later.')
                }
            }
        }
        loadPublicData()
        return () => {
            cancelled = true
            provider.destroy()
        }
    }, [refresh])

    useEffect(() => {
        let cancelled = false
        const provider = new ethers.JsonRpcProvider(SEPOLIA_RPC, 11155111, { staticNetwork: true })
        const loadPublicHistory = async () => {
            setPublicHistoryLoading(true)
            setPublicHistoryError('')
            setPublicEvents([])
            setPublicHistoryRange(null)
            try {
                const contractInterface = new ethers.Interface(CONTRACT_ABI)
                const latest = await provider.getBlockNumber()
                if (latest < DEPLOYMENT_BLOCK) {
                    throw new Error('RPC block height is earlier than the contract deployment.')
                }
                const from = Math.max(DEPLOYMENT_BLOCK, latest - PUBLIC_HISTORY_BLOCKS + 1)
                const topics = USER_EVENT_NAMES.map((name) => contractInterface.getEvent(name).topicHash)
                const logs = []
                for (let start = from; start <= latest; start += HISTORY_BATCH_SIZE) {
                    if (cancelled) return
                    const batch = await provider.getLogs({
                        address: CONTRACT_ADDRESS,
                        topics: [topics],
                        fromBlock: start,
                        toBlock: Math.min(start + HISTORY_BATCH_SIZE - 1, latest),
                    })
                    logs.push(...batch)
                }
                if (!cancelled) {
                    const items = logs.map((log) => ({ log, event: contractInterface.parseLog(log) }))
                        .filter(({ event }) => event)
                        .sort((a, b) => b.log.blockNumber - a.log.blockNumber || b.log.index - a.log.index)
                    setPublicEvents(items.slice(0, PUBLIC_ACTIVITY_LIMIT))
                    setPublicHistoryRange({ from, to: latest })
                }
            } catch (err) {
                if (!cancelled) {
                    console.error('Could not load public activity:', err)
                    setPublicHistoryError('Could not load public activity. The RPC provider may limit event queries.')
                }
            } finally {
                if (!cancelled) setPublicHistoryLoading(false)
            }
        }
        loadPublicHistory()
        return () => {
            cancelled = true
            provider.destroy()
        }
    }, [publicHistoryRefresh, refresh])

    const searchAccount = async (event) => {
        event.preventDefault()
        setSearchResult(null)
        setSearchError('')

        const input = searchAddress.trim()
        if (!ethers.isAddress(input)) {
            setSearchError('Enter a valid Ethereum address.')
            return
        }

        setSearchLoading(true)
        const provider = new ethers.JsonRpcProvider(SEPOLIA_RPC, 11155111, { staticNetwork: true })
        try {
            const address = ethers.getAddress(input)
            const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider)
            const blockNumber = await provider.getBlockNumber()
            const [available, accountGoal] = await Promise.all([
                contract.userBalance(address, { blockTag: blockNumber }),
                contract.getGoal(address, { blockTag: blockNumber }),
            ])
            setSearchResult({ address, available, goal: accountGoal, blockNumber })
        } catch (err) {
            console.error('Could not search address:', err)
            setSearchError('Could not load this address from the public RPC. Please try again.')
        } finally {
            provider.destroy()
            setSearchLoading(false)
        }
    }

    useEffect(() => {
        setBalance('')
        setGoal(null)
        if (!account || !isSepolia) {
            setLoading(false)
            return
        }

        let cancelled = false

        const loadBalance = async () => {
            setLoading(true)

            try {
                const provider = new ethers.BrowserProvider(window.ethereum)
                const contract = new ethers.Contract(
                    CONTRACT_ADDRESS,
                    CONTRACT_ABI,
                    provider
                )

                const [balanceInWei, goalData] = await Promise.all([
                    contract.userBalance(account),
                    contract.getGoal(account),
                ])

                if (!cancelled) {
                    setBalance(ethers.formatEther(balanceInWei))
                    setGoal(goalData)
                }
            } catch (err) {
                console.error('Could not read account data:', err)

                if (!cancelled) {
                    setError('Could not load your contract data.')
                }
            } finally {
                if (!cancelled) setLoading(false)
            }
        }

        loadBalance()

        return () => {
            cancelled = true
        }
    }, [account, isSepolia, refresh])

    useEffect(() => {
        setEvents([])
        setHistoryRange(null)
        setHistoryError('')
        if (!account || !isSepolia) {
            setHistoryLoading(false)
            return
        }

        let cancelled = false
        const loadHistory = async () => {
            setHistoryLoading(true)
            try {
                const provider = new ethers.BrowserProvider(window.ethereum)
                const contractInterface = new ethers.Interface(CONTRACT_ABI)
                const latest = await provider.getBlockNumber()
                if (latest < DEPLOYMENT_BLOCK) {
                    throw new Error('RPC block height is earlier than the contract deployment.')
                }
                const userTopics = USER_EVENT_NAMES.map((name) => contractInterface.getEvent(name).topicHash)
                const globalTopics = ['MaxBalanceModified', 'OwnershipTransferred']
                    .map((name) => contractInterface.getEvent(name).topicHash)
                const logs = []
                for (let end = latest; end >= DEPLOYMENT_BLOCK; end -= HISTORY_BATCH_SIZE) {
                    if (cancelled) return
                    const start = Math.max(DEPLOYMENT_BLOCK, end - HISTORY_BATCH_SIZE + 1)
                    const filter = {
                        address: CONTRACT_ADDRESS,
                        fromBlock: start,
                        toBlock: end,
                    }
                    const [userLogs, globalLogs] = await Promise.all([
                        provider.getLogs({ ...filter, topics: [userTopics, ethers.zeroPadValue(account, 32)] }),
                        provider.getLogs({ ...filter, topics: [globalTopics] }),
                    ])
                    logs.push(...userLogs, ...globalLogs)
                    if (!cancelled) {
                        const items = logs.map((log) => ({ log, event: contractInterface.parseLog(log) }))
                            .filter(({ event }) => event)
                            .sort((a, b) => b.log.blockNumber - a.log.blockNumber || b.log.index - a.log.index)
                        setEvents(items)
                        setHistoryRange({ from: start, to: latest })
                    }
                }
            } catch (err) {
                console.error('Could not load events:', err)
                if (!cancelled) setHistoryError('Could not load activity. Your RPC provider may limit event queries.')
            } finally {
                if (!cancelled) setHistoryLoading(false)
            }
        }
        loadHistory()
        return () => { cancelled = true }
    }, [account, isSepolia, refresh])

    const submitTransaction = async (operation) => {
        setError('')
        setTransaction(null)

        let args = []
        let value
        try {
            if (operation === 'deposit' || operation === 'withdraw') {
                value = parseAmount(amount)
            } else if (operation === 'createGoal') {
                if (!goalName.trim()) throw new Error('Enter a name for your goal.')
                const unlockTime = Math.floor(new Date(goalUnlockTime).getTime() / 1000)
                if (!Number.isFinite(unlockTime) || unlockTime <= Math.floor(Date.now() / 1000)) {
                    throw new Error('Choose a future unlock date and time.')
                }
                args = [goalName.trim(), parseAmount(goalTarget), unlockTime]
            } else if (operation === 'addEtherToGoal' || operation === 'withdrawEtherFromGoal') {
                args = [parseAmount(goalAmount)]
            } else if (operation === 'modifyMaxBalance') {
                args = [parseAmount(newLimit, true)]
            } else if (operation === 'transferOwnership') {
                if (!ethers.isAddress(newOwner.trim()) || newOwner.trim().toLowerCase() === ethers.ZeroAddress.toLowerCase()) {
                    throw new Error('Enter a valid non-zero owner address.')
                }
                args = [ethers.getAddress(newOwner.trim())]
                if (!window.confirm(`Transfer ownership to ${args[0]}? You will lose administrator control.`)) return
            } else if (operation === 'renounceOwnership') {
                if (!window.confirm('Renounce ownership? This is irreversible and no one will be able to change the limit.')) return
            } else if (operation === 'cancelGoal') {
                if (!window.confirm('Cancel the goal? Its savings will return to your available balance.')) return
            } else {
                throw new Error('Unrecognized operation.')
            }
        } catch (err) {
            setError(err.message)
            return
        }

        let hash = ''
        try {
            setTransaction({ status: 'signing', operation })

            const currentChain = await window.ethereum.request({ method: 'eth_chainId' })
            const accounts = await window.ethereum.request({ method: 'eth_accounts' })
            if (currentChain !== SEPOLIA_CHAIN_ID || !accounts[0] || accounts[0].toLowerCase() !== account.toLowerCase()) {
                throw new Error('The account or network has changed. Check MetaMask and try again.')
            }

            const provider = new ethers.BrowserProvider(window.ethereum)
            const signer = await provider.getSigner(account)
            const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer)
            let tx
            if (operation === 'deposit') {
                tx = await contract.depositEther({ value })
            } else if (operation === 'withdraw') {
                tx = await contract.withdrawEther(value)
            } else {
                tx = await contract[operation](...args)
            }

            hash = tx.hash
            setTransaction({ status: 'pending', operation, hash })
            const receipt = await tx.wait()
            if (!receipt || receipt.status !== 1) {
                throw new Error('The transaction was not confirmed successfully.')
            }

            setTransaction({ status: 'success', operation, hash: receipt.hash })
            setAmount('')
            setGoalName('')
            setGoalTarget('')
            setGoalUnlockTime('')
            setGoalAmount('')
            setNewLimit('')
            setNewOwner('')
            setRefresh((current) => current + 1)
        } catch (err) {
            console.error('Transaction error:', err)
            if (err.code === 'TRANSACTION_REPLACED' && !err.cancelled && err.receipt?.status === 1) {
                setTransaction({ status: 'success', operation, hash: err.receipt.hash })
                setAmount('')
                setRefresh((current) => current + 1)
            } else {
                setTransaction({ status: 'error', operation, hash })
                if (err.code === 'ACTION_REJECTED' || err.code === 4001 || err.cancelled) {
                    setError('The operation was rejected or canceled in your wallet.')
                } else if (hash) {
                    setError('Could not confirm the result. Check the transaction on Etherscan before retrying.')
                } else {
                    setError(err.reason || err.message || 'Could not send the transaction.')
                }
            }
        }
    }

    return (
        <div className="app-shell">
            <header className="topbar">
                <a className="brand" href="/" aria-label="VaultLine, home">
                    <span className="brand-mark" aria-hidden="true">V</span>
                    <span>vaultline<span className="brand-dot">.</span></span>
                </a>
                <span className="network-badge"><span /> Ethereum Sepolia</span>
            </header>

            <main className="dashboard">
                <section className="intro">
                    <span className="eyebrow"><span /> YOUR ONCHAIN SAVINGS SPACE</span>
                    <h1>A place to<br /><span>grow your plans.</span></h1>
                    <p>Your wallet, your goals. Manage your Sepolia test funds with ease.</p>
                </section>

                <section className="how-it-works" aria-labelledby="how-title">
                    <span className="section-tag">HOW IT WORKS</span>
                    <h2 id="how-title">Three steps towards your goal</h2>
                    <ol className="steps-grid">
                        <li>
                            <span className="step-number">01</span>
                            <h3>Deposit</h3>
                            <p>Connect your wallet and deposit SepETH into your available balance.</p>
                        </li>
                        <li>
                            <span className="step-number">02</span>
                            <h3>Create a goal</h3>
                            <p>Choose a target and unlock date, then set aside funds from your balance.</p>
                        </li>
                        <li>
                            <span className="step-number">03</span>
                            <h3>Unlock your savings</h3>
                            <p>After the chosen date, move your savings back to your available balance before withdrawing them.</p>
                        </li>
                    </ol>
                </section>

                <section className="action-card public-card" aria-labelledby="contract-title">
                    <span className="section-tag">PUBLIC CONTRACT DATA</span>
                    <h2 id="contract-title">Explore VaultLine on Sepolia</h2>
                    <p className="action-description">No wallet needed to explore the contract. Connect one to manage your own savings.</p>
                    {publicError ? <p className="error-message" role="alert">{publicError}</p> : (
                        <div className="contract-stats">
                            <p><span>Total contract balance</span><strong>{vaultBalance !== '' ? `${vaultBalance} SepETH` : 'Loading...'}</strong></p>
                            <p><span>Limit per address</span><strong>{maxBalance !== '' ? `${maxBalance} SepETH` : 'Loading...'}</strong></p>
                            <p><span>Contract address</span><a href={`https://sepolia.etherscan.io/address/${CONTRACT_ADDRESS}`} target="_blank" rel="noreferrer">{CONTRACT_ADDRESS}</a></p>
                        </div>
                    )}
                </section>

                <div className="dashboard-grid explore-grid">
                    <section className="action-card details-card" aria-labelledby="search-title">
                        <span className="section-tag">EXPLORE AN ADDRESS</span>
                        <h2 id="search-title">Look up savings</h2>
                        <p className="action-description">Enter any Ethereum address to see its public VaultLine balance and goal without connecting a wallet.</p>
                        <form className="transaction-form" onSubmit={searchAccount}>
                            <label htmlFor="search-address">Ethereum address</label>
                            <div className="amount-field">
                                <input
                                    id="search-address"
                                    type="text"
                                    placeholder="0x..."
                                    autoComplete="off"
                                    spellCheck="false"
                                    value={searchAddress}
                                    onChange={(event) => {
                                        setSearchAddress(event.target.value)
                                        setSearchResult(null)
                                        setSearchError('')
                                    }}
                                    disabled={searchLoading}
                                />
                            </div>
                            <button className="button button-primary search-button" type="submit" disabled={searchLoading}>
                                {searchLoading ? 'Searching...' : 'Search address'}
                            </button>
                        </form>
                        {searchError && <p className="error-message" role="alert">{searchError}</p>}
                        {searchResult && (
                            <div className="search-result" aria-live="polite">
                                <p className="field-hint">Results for <span className="address-text">{searchResult.address}</span> at block {searchResult.blockNumber}.</p>
                                <p>Available in VaultLine: <strong>{ethers.formatEther(searchResult.available)} SepETH</strong></p>
                                {searchResult.goal.isActive ? (
                                    <>
                                        <p>Goal: <strong>{searchResult.goal.name}</strong></p>
                                        <p>Saved: <strong>{ethers.formatEther(searchResult.goal.savedAmount)} SepETH</strong> of {ethers.formatEther(searchResult.goal.targetAmount)} SepETH</p>
                                        <p>Unlock date: {new Date(Number(searchResult.goal.unlockTime) * 1000).toLocaleString()} (your local time)</p>
                                    </>
                                ) : <p>No active goal for this address.</p>}
                            </div>
                        )}
                    </section>

                    <section className="action-card details-card" aria-labelledby="public-history-title">
                        <div className="history-heading">
                            <div>
                                <span className="section-tag">PUBLIC ONCHAIN ACTIVITY</span>
                                <h2 id="public-history-title">Recent activity</h2>
                            </div>
                            <button className="button button-secondary" type="button" disabled={publicHistoryLoading} onClick={() => setPublicHistoryRefresh((current) => current + 1)}>
                                Refresh activity
                            </button>
                        </div>
                        <p className="action-description">
                            Up to {PUBLIC_ACTIVITY_LIMIT} recent user events from the last {PUBLIC_HISTORY_BLOCKS} blocks.
                            {publicHistoryRange && ` Searched blocks ${publicHistoryRange.from}–${publicHistoryRange.to}.`}
                        </p>
                        {publicHistoryLoading && <p className="field-hint">Loading public activity...</p>}
                        {publicHistoryError && <p className="error-message" role="alert">{publicHistoryError}</p>}
                        {!publicHistoryLoading && !publicHistoryError && publicEvents.length === 0 && (
                            <p className="field-hint">No user events found in this block range.</p>
                        )}
                        {publicEvents.length > 0 && (
                            <ul className="event-list">
                                {publicEvents.map(({ log, event }) => (
                                    <li key={`${log.transactionHash}-${log.index}`}>
                                        <div>
                                            <strong>{EVENT_LABELS[event.name]}</strong>
                                            <span>
                                                {event.args.name_ !== undefined && `Goal: ${event.args.name_} · `}
                                                {event.args.amount_ !== undefined && `${event.name === 'GoalCreated' ? 'Target: ' : ''}${ethers.formatEther(event.args.amount_)} SepETH · `}
                                                Block {log.blockNumber}
                                            </span>
                                            <span>
                                                Address: <a className="address-text" href={`https://sepolia.etherscan.io/address/${event.args.user_}`} target="_blank" rel="noreferrer">{event.args.user_}</a>
                                            </span>
                                        </div>
                                        <a href={`https://sepolia.etherscan.io/tx/${log.transactionHash}`} target="_blank" rel="noreferrer">View transaction ↗</a>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>

                <div className="dashboard-grid">
                    <section className="balance-card" aria-labelledby="balance-title">
                        <div className="card-top">
                            <span className="card-label" id="balance-title">YOUR VAULTLINE BALANCE</span>
                            <span className="card-icon" aria-hidden="true">↗</span>
                        </div>
                        <div className="balance-value" aria-live="polite">
                            {!account || !isSepolia ? '—' : loading ? '...' : balance || '—'}
                            <span> SepETH</span>
                        </div>
                        <p className="balance-caption">
                            {account && isSepolia ? 'Available to withdraw or allocate to a goal.' : 'Connect your wallet to view your balance.'}
                        </p>
                        {account && isSepolia && maxBalance !== '' && (
                            <p className="balance-caption">Total limit per address: {maxBalance} SepETH</p>
                        )}
                        <div className="card-divider" />
                        <div className="wallet-info">
                            <span>WALLET</span>
                            <strong>{account ? `${account.slice(0, 6)}...${account.slice(-4)}` : 'Not connected'}</strong>
                        </div>
                        
                    </section>

                    <section className="action-card" aria-labelledby="action-title">
                        <span className="section-tag">YOUR VAULT</span>
                        <h2 id="action-title">Move your funds</h2>
                        <p className="action-description">Deposit or withdraw available SepETH whenever you need.</p>

                        {!account ? (
                            <div className="connect-prompt">
                                <span className="prompt-icon" aria-hidden="true">◈</span>
                                <p>Connect your wallet to start using VaultLine.</p>
                                <button className="button button-primary" type="button" onClick={connectWallet}>
                                    Connect MetaMask <span aria-hidden="true">↗</span>
                                </button>
                            </div>
                        ) : !isSepolia ? (
                            <div className="connect-prompt">
                                <p>Select Ethereum Sepolia in MetaMask to continue.</p>
                                <button className="button button-primary" type="button" onClick={connectWallet}>
                                    Switch to Sepolia
                                </button>
                            </div>
                        ) : (
                            <div className="transaction-form">
                                <label htmlFor="amount">Amount</label>
                                <div className="amount-field">
                                    <input
                                        id="amount"
                                        type="text"
                                        inputMode="decimal"
                                        placeholder="0.00"
                                        autoComplete="off"
                                        value={amount}
                                        onChange={(event) => setAmount(event.target.value)}
                                        disabled={isPending}
                                    />
                                    <span>SepETH</span>
                                </div>
                                <p className="field-hint">Use a decimal point for fractions.</p>
                                <div className="actions">
                                    <button className="button button-primary" type="button" disabled={isPending} onClick={() => submitTransaction('deposit')}>
                                        Deposit <span aria-hidden="true">↗</span>
                                    </button>
                                    <button className="button button-secondary" type="button" disabled={isPending} onClick={() => submitTransaction('withdraw')}>
                                        Withdraw <span aria-hidden="true">↗</span>
                                    </button>
                                </div>
                                <p className="gas-note">You need SepETH in your wallet to pay for gas.</p>
                            </div>
                        )}
                    </section>
                </div>

                {account && isSepolia && (
                    <>
                        <div className="dashboard-grid extra-grid">
                            <section className="action-card details-card" aria-labelledby="goal-title">
                                <span className="section-tag">YOUR GOAL</span>
                                <h2 id="goal-title">Savings goal</h2>
                                {loading ? <p className="action-description">Loading goal...</p> : !goal ? (
                                    <p className="action-description">Could not load your goal.</p>
                                ) : goal.isActive ? (
                                    <>
                                        <p className="goal-name">{goal.name}</p>
                                        <p className="action-description">
                                            Saved: <strong>{ethers.formatEther(goal.savedAmount)} SepETH</strong> of {ethers.formatEther(goal.targetAmount)} SepETH
                                        </p>
                                        <p className="field-hint">The target is informational; you can exceed it.</p>
                                        <p className="field-hint">Savings cannot be withdrawn and the goal cannot be canceled before {new Date(Number(goal.unlockTime) * 1000).toLocaleString()} (your local time). The blockchain timestamp determines when it unlocks.</p>
                                        <div className="transaction-form">
                                            <label htmlFor="goal-amount">Goal amount (SepETH)</label>
                                            <div className="amount-field">
                                                <input id="goal-amount" type="text" inputMode="decimal" placeholder="0.00" value={goalAmount} onChange={(event) => setGoalAmount(event.target.value)} disabled={isPending} />
                                            </div>
                                            <div className="actions form-actions">
                                                <button className="button button-primary" type="button" disabled={isPending} onClick={() => submitTransaction('addEtherToGoal')}>Add to goal</button>
                                                <button className="button button-secondary" type="button" disabled={isPending} onClick={() => submitTransaction('withdrawEtherFromGoal')}>Withdraw from goal</button>
                                            </div>
                                            <p className="field-hint">These are internal movements; they do not send funds to your wallet.</p>
                                            <button className="button button-secondary" type="button" disabled={isPending} onClick={() => submitTransaction('cancelGoal')}>Cancel goal</button>
                                        </div>
                                    </>
                                ) : (
                                    <div className="transaction-form">
                                        <p className="action-description">Create a goal to set aside part of your available balance.</p>
                                        <label htmlFor="goal-name">Name</label>
                                        <div className="amount-field">
                                            <input id="goal-name" type="text" placeholder="e.g. My trip" value={goalName} onChange={(event) => setGoalName(event.target.value)} disabled={isPending} />
                                        </div>
                                        <label className="form-label" htmlFor="goal-target">Target (SepETH)</label>
                                        <div className="amount-field">
                                            <input id="goal-target" type="text" inputMode="decimal" placeholder="0.00" value={goalTarget} onChange={(event) => setGoalTarget(event.target.value)} disabled={isPending} />
                                        </div>
                                        <label className="form-label" htmlFor="goal-unlock">Unlock date and time (your local time)</label>
                                        <div className="amount-field">
                                            <input id="goal-unlock" type="datetime-local" value={goalUnlockTime} onChange={(event) => setGoalUnlockTime(event.target.value)} disabled={isPending} />
                                        </div>
                                        <p className="field-hint">You cannot withdraw or cancel before this date, even if you reach your target. Choose carefully.</p>
                                        <p className="field-hint">The target is informational and can be exceeded.</p>
                                        <button className="button button-primary" type="button" disabled={isPending} onClick={() => submitTransaction('createGoal')}>Create goal</button>
                                    </div>
                                )}
                            </section>

                            {isOwner && (
                                <section className="action-card details-card" aria-labelledby="admin-title">
                                    <span className="section-tag">SETTINGS</span>
                                    <h2 id="admin-title">Administration</h2>
                                    <p className="action-description">Owner: <span className="address-text">{owner}</span></p>
                                    <div className="transaction-form">
                                        <label htmlFor="new-limit">New limit per address (SepETH)</label>
                                        <div className="amount-field">
                                            <input id="new-limit" type="text" inputMode="decimal" placeholder="0.00" value={newLimit} onChange={(event) => setNewLimit(event.target.value)} disabled={isPending} />
                                        </div>
                                        <p className="field-hint">Applies to available balance and goal savings combined. It may be zero.</p>
                                        <button className="button button-secondary" type="button" disabled={isPending} onClick={() => submitTransaction('modifyMaxBalance')}>Change limit</button>
                                        <label className="form-label" htmlFor="new-owner">New owner</label>
                                        <div className="amount-field">
                                            <input id="new-owner" type="text" placeholder="0x..." value={newOwner} onChange={(event) => setNewOwner(event.target.value)} disabled={isPending} />
                                        </div>
                                        <div className="actions form-actions">
                                            <button className="button button-secondary" type="button" disabled={isPending} onClick={() => submitTransaction('transferOwnership')}>Transfer ownership</button>
                                            <button className="button button-danger" type="button" disabled={isPending} onClick={() => submitTransaction('renounceOwnership')}>Renounce</button>
                                        </div>
                                        <p className="field-hint">Renouncing is irreversible: no one can change the limit afterwards.</p>
                                    </div>
                                </section>
                            )}
                        </div>

                        <section className="action-card history-card" aria-labelledby="history-title">
                            <div className="history-heading">
                                <div>
                                    <span className="section-tag">ONCHAIN ACTIVITY</span>
                                    <h2 id="history-title">Activity history</h2>
                                </div>
                                <button className="button button-secondary" type="button" disabled={historyLoading} onClick={() => setRefresh((current) => current + 1)}>Refresh</button>
                            </div>
                            <p className="action-description">
                                Your operations and global contract changes. {historyRange
                                    ? `Blocks ${historyRange.from}–${historyRange.to}${historyRange.from === DEPLOYMENT_BLOCK ? ', starting from deployment.' : ' searched so far.'}`
                                    : 'Searching from the deployment block.'}
                            </p>
                            {historyLoading && <p className="field-hint">Loading events...</p>}
                            {historyError && <p className="error-message" role="alert">{historyError}</p>}
                            {!historyLoading && !historyError && events.length === 0 && (
                                <p className="field-hint">No events found in this range.</p>
                            )}
                            {events.length > 0 && (
                                <ul className="event-list">
                                    {events.map(({ log, event }) => (
                                        <li key={`${log.transactionHash}-${log.index}`}>
                                            <div>
                                                <strong>{EVENT_LABELS[event.name]}</strong>
                                                <span>
                                                    {event.args.name_ !== undefined && `Goal: ${event.args.name_} · `}
                                                    {event.args.amount_ !== undefined && `${event.name === 'GoalCreated' ? 'Target: ' : ''}${ethers.formatEther(event.args.amount_)} SepETH · `}
                                                    {event.args.unlockTime_ !== undefined && `Unlocks: ${new Date(Number(event.args.unlockTime_) * 1000).toLocaleString()} · `}
                                                    {event.args.newMaxBalance_ !== undefined && `New limit: ${ethers.formatEther(event.args.newMaxBalance_)} SepETH · `}
                                                    {event.name === 'OwnershipTransferred' && `${event.args.previousOwner} → ${event.args.newOwner} · `}
                                                    Block {log.blockNumber}
                                                </span>
                                            </div>
                                            <a href={`https://sepolia.etherscan.io/tx/${log.transactionHash}`} target="_blank" rel="noreferrer">View transaction ↗</a>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    </>
                )}

                <div className="info-strip">
                    <span className="info-icon" aria-hidden="true">✦</span>
                    <p><strong>A small step towards your goals.</strong> Your VaultLine balance is separate from your wallet balance.</p>
                </div>
                {(transaction || error) && (
                    <div className="status-panel">
                        {transaction && (
                            <div className={`transaction-status transaction-status--${transaction.status}`} role="status">
                                {transaction.status === 'signing' && 'Confirm the operation in MetaMask.'}
                                {transaction.status === 'pending' && 'Transaction submitted. Waiting for confirmation...'}
                                {transaction.status === 'success' && 'Transaction confirmed.'}
                                {transaction.status === 'error' && (transaction.hash
                                    ? 'Could not confirm the result.'
                                    : 'The operation was not submitted.')}
                                {transaction.hash && (
                                    <a href={`https://sepolia.etherscan.io/tx/${transaction.hash}`} target="_blank" rel="noreferrer">
                                        View on Etherscan ↗
                                    </a>
                                )}
                            </div>
                        )}
                        {error && <p className="error-message" role="alert">{error}</p>}
                    </div>
                )}
            </main>
            <footer className="footer">
                <span>VAULTLINE <span className="footer-dot">/</span> ETHEREUM SEPOLIA</span>
                <a href={`https://sepolia.etherscan.io/address/${CONTRACT_ADDRESS}`} target="_blank" rel="noreferrer">View contract ↗</a>
            </footer>
        </div>
    )
}

export default App
