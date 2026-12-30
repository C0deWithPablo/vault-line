import React, {useEffect, useState} from 'react'
import {ethers} from 'ethers'

// Contract information
const CONTRACT_ADDRESS = '0x9C0d0E69870f6111CE57449da86fF8Cddf80411B'
const SEPOLIA_CHAIN_ID = '0xaa36a7'
const DEPLOYMENT_BLOCK = 12433300
const HISTORY_BLOCKS = 5000

// Contract ABI
const CONTRACT_ABI = [
        {
            "type": "constructor",
            "inputs": [
                {
                    "name": "maxBalance_",
                    "type": "uint256",
                    "internalType": "uint256"
                },
                {
                    "name": "admin_",
                    "type": "address",
                    "internalType": "address"
                }
            ],
            "stateMutability": "nonpayable"
        },
        {
            "type": "function",
            "name": "addEtherToGoal",
            "inputs": [
                {
                    "name": "amount_",
                    "type": "uint256",
                    "internalType": "uint256"
                }
            ],
            "outputs": [],
            "stateMutability": "nonpayable"
        },
        {
            "type": "function",
            "name": "cancelGoal",
            "inputs": [],
            "outputs": [],
            "stateMutability": "nonpayable"
        },
        {
            "type": "function",
            "name": "createGoal",
            "inputs": [
                {
                    "name": "name_",
                    "type": "string",
                    "internalType": "string"
                },
                {
                    "name": "targetAmount_",
                    "type": "uint256",
                    "internalType": "uint256"
                }
            ],
            "outputs": [],
            "stateMutability": "nonpayable"
        },
        {
            "type": "function",
            "name": "depositEther",
            "inputs": [],
            "outputs": [],
            "stateMutability": "payable"
        },
        {
            "type": "function",
            "name": "getGoal",
            "inputs": [],
            "outputs": [
                {
                    "name": "",
                    "type": "tuple",
                    "internalType": "struct VaultLine.Goal",
                    "components": [
                        {
                            "name": "name",
                            "type": "string",
                            "internalType": "string"
                        },
                        {
                            "name": "targetAmount",
                            "type": "uint256",
                            "internalType": "uint256"
                        },
                        {
                            "name": "savedAmount",
                            "type": "uint256",
                            "internalType": "uint256"
                        },
                        {
                            "name": "isActive",
                            "type": "bool",
                            "internalType": "bool"
                        }
                    ]
                }
            ],
            "stateMutability": "view"
        },
        {
            "type": "function",
            "name": "maxBalance",
            "inputs": [],
            "outputs": [
                {
                    "name": "",
                    "type": "uint256",
                    "internalType": "uint256"
                }
            ],
            "stateMutability": "view"
        },
        {
            "type": "function",
            "name": "modifyMaxBalance",
            "inputs": [
                {
                    "name": "newMaxBalance_",
                    "type": "uint256",
                    "internalType": "uint256"
                }
            ],
            "outputs": [],
            "stateMutability": "nonpayable"
        },
        {
            "type": "function",
            "name": "owner",
            "inputs": [],
            "outputs": [
                {
                    "name": "",
                    "type": "address",
                    "internalType": "address"
                }
            ],
            "stateMutability": "view"
        },
        {
            "type": "function",
            "name": "renounceOwnership",
            "inputs": [],
            "outputs": [],
            "stateMutability": "nonpayable"
        },
        {
            "type": "function",
            "name": "transferOwnership",
            "inputs": [
                {
                    "name": "newOwner",
                    "type": "address",
                    "internalType": "address"
                }
            ],
            "outputs": [],
            "stateMutability": "nonpayable"
        },
        {
            "type": "function",
            "name": "userBalance",
            "inputs": [
                {
                    "name": "",
                    "type": "address",
                    "internalType": "address"
                }
            ],
            "outputs": [
                {
                    "name": "",
                    "type": "uint256",
                    "internalType": "uint256"
                }
            ],
            "stateMutability": "view"
        },
        {
            "type": "function",
            "name": "withdrawEther",
            "inputs": [
                {
                    "name": "amount_",
                    "type": "uint256",
                    "internalType": "uint256"
                }
            ],
            "outputs": [],
            "stateMutability": "nonpayable"
        },
        {
            "type": "function",
            "name": "withdrawEtherFromGoal",
            "inputs": [
                {
                    "name": "amount_",
                    "type": "uint256",
                    "internalType": "uint256"
                }
            ],
            "outputs": [],
            "stateMutability": "nonpayable"
        },
        {
            "type": "event",
            "name": "EtherDeposited",
            "inputs": [
                {
                    "name": "user_",
                    "type": "address",
                    "indexed": false,
                    "internalType": "address"
                },
                {
                    "name": "amount_",
                    "type": "uint256",
                    "indexed": false,
                    "internalType": "uint256"
                }
            ],
            "anonymous": false
        },
        {
            "type": "event",
            "name": "EtherWithdrawn",
            "inputs": [
                {
                    "name": "user_",
                    "type": "address",
                    "indexed": false,
                    "internalType": "address"
                },
                {
                    "name": "amount_",
                    "type": "uint256",
                    "indexed": false,
                    "internalType": "uint256"
                }
            ],
            "anonymous": false
        },
        {
            "type": "event",
            "name": "GoalCanceled",
            "inputs": [
                {
                    "name": "user_",
                    "type": "address",
                    "indexed": false,
                    "internalType": "address"
                },
                {
                    "name": "name_",
                    "type": "string",
                    "indexed": false,
                    "internalType": "string"
                }
            ],
            "anonymous": false
        },
        {
            "type": "event",
            "name": "GoalCreated",
            "inputs": [
                {
                    "name": "user_",
                    "type": "address",
                    "indexed": false,
                    "internalType": "address"
                },
                {
                    "name": "name_",
                    "type": "string",
                    "indexed": false,
                    "internalType": "string"
                },
                {
                    "name": "amount_",
                    "type": "uint256",
                    "indexed": false,
                    "internalType": "uint256"
                }
            ],
            "anonymous": false
        },
        {
            "type": "event",
            "name": "GoalDeposited",
            "inputs": [
                {
                    "name": "user_",
                    "type": "address",
                    "indexed": false,
                    "internalType": "address"
                },
                {
                    "name": "name_",
                    "type": "string",
                    "indexed": false,
                    "internalType": "string"
                },
                {
                    "name": "amount_",
                    "type": "uint256",
                    "indexed": false,
                    "internalType": "uint256"
                }
            ],
            "anonymous": false
        },
        {
            "type": "event",
            "name": "GoalWithdrawn",
            "inputs": [
                {
                    "name": "user_",
                    "type": "address",
                    "indexed": false,
                    "internalType": "address"
                },
                {
                    "name": "name_",
                    "type": "string",
                    "indexed": false,
                    "internalType": "string"
                },
                {
                    "name": "amount_",
                    "type": "uint256",
                    "indexed": false,
                    "internalType": "uint256"
                }
            ],
            "anonymous": false
        },
        {
            "type": "event",
            "name": "MaxBalanceModified",
            "inputs": [
                {
                    "name": "newMaxBalance_",
                    "type": "uint256",
                    "indexed": false,
                    "internalType": "uint256"
                }
            ],
            "anonymous": false
        },
        {
            "type": "event",
            "name": "OwnershipTransferred",
            "inputs": [
                {
                    "name": "previousOwner",
                    "type": "address",
                    "indexed": true,
                    "internalType": "address"
                },
                {
                    "name": "newOwner",
                    "type": "address",
                    "indexed": true,
                    "internalType": "address"
                }
            ],
            "anonymous": false
        },
        {
            "type": "error",
            "name": "OwnableInvalidOwner",
            "inputs": [
                {
                    "name": "owner",
                    "type": "address",
                    "internalType": "address"
                }
            ]
        },
        {
            "type": "error",
            "name": "OwnableUnauthorizedAccount",
            "inputs": [
                {
                    "name": "account",
                    "type": "address",
                    "internalType": "address"
                }
            ]
        }
]

const EVENT_LABELS = {
    EtherDeposited: 'Depósito',
    EtherWithdrawn: 'Retirada',
    GoalCreated: 'Meta creada',
    GoalDeposited: 'Aportación a la meta',
    GoalWithdrawn: 'Retirada de la meta',
    GoalCanceled: 'Meta cancelada',
    MaxBalanceModified: 'Límite modificado',
    OwnershipTransferred: 'Propiedad transferida',
}

function parseAmount(input, allowZero = false) {
    if (!/^\d+(\.\d{1,18})?$/.test(input.trim())) {
        throw new Error('Introduce una cantidad válida con hasta 18 decimales.')
    }
    const value = ethers.parseEther(input.trim())
    if (!allowZero && value <= 0n) {
        throw new Error('La cantidad debe ser mayor que cero.')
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
    const [goalName, setGoalName] = useState('')
    const [goalTarget, setGoalTarget] = useState('')
    const [goalAmount, setGoalAmount] = useState('')
    const [newLimit, setNewLimit] = useState('')
    const [newOwner, setNewOwner] = useState('')
    const [events, setEvents] = useState([])
    const [historyRange, setHistoryRange] = useState(null)
    const [historyLoading, setHistoryLoading] = useState(false)
    const [historyError, setHistoryError] = useState('')

    const isSepolia = chainId === SEPOLIA_CHAIN_ID
    const isPending = transaction?.status === 'signing' || transaction?.status === 'pending'
    const isOwner = account && owner && account.toLowerCase() === owner.toLowerCase()

    const connectWallet = async () => {
        if (!window.ethereum) {
            setError('Instala MetaMask para conectar tu wallet.')
            return
        }

        setError('')

        try {
            const accounts = await window.ethereum.request({
                method: 'eth_requestAccounts',
            })

            if (accounts.length === 0) {
                setError('No se ha seleccionado ninguna cuenta.')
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
                setError('Selecciona Ethereum Sepolia en MetaMask para continuar.')
            }
        } catch (err) {
            console.error('Error al conectar:', err)
            setError('No se pudo conectar o cambiar a Sepolia. Revisa MetaMask.')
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
        setBalance('')
        setGoal(null)
        setMaxBalance('')
        setOwner('')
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

                const [balanceInWei, goalData, limit, currentOwner] = await Promise.all([
                    contract.userBalance(account),
                    contract.getGoal({ from: account }),
                    contract.maxBalance(),
                    contract.owner(),
                ])

                if (!cancelled) {
                    setBalance(ethers.formatEther(balanceInWei))
                    setGoal(goalData)
                    setMaxBalance(ethers.formatEther(limit))
                    setOwner(currentOwner)
                }
            } catch (err) {
                console.error('Error al leer el saldo:', err)

                if (!cancelled) {
                    setError('No se pudieron consultar los datos del contrato.')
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
                const from = Math.max(DEPLOYMENT_BLOCK, latest - HISTORY_BLOCKS + 1)
                const topics = Object.keys(EVENT_LABELS).map((name) => contractInterface.getEvent(name).topicHash)
                const logs = []
                for (let start = from; start <= latest; start += 1000) {
                    if (cancelled) return
                    const batch = await provider.getLogs({
                        address: CONTRACT_ADDRESS,
                        topics: [topics],
                        fromBlock: start,
                        toBlock: Math.min(start + 999, latest),
                    })
                    logs.push(...batch)
                }

                const items = logs.map((log) => ({ log, event: contractInterface.parseLog(log) }))
                    .filter(({ event }) => event && (
                        event.name === 'MaxBalanceModified' ||
                        event.name === 'OwnershipTransferred' ||
                        event.args.user_.toLowerCase() === account.toLowerCase()
                    ))
                    .sort((a, b) => b.log.blockNumber - a.log.blockNumber || b.log.index - a.log.index)
                if (!cancelled) {
                    setEvents(items)
                    setHistoryRange({ from, to: latest })
                }
            } catch (err) {
                console.error('Error al consultar eventos:', err)
                if (!cancelled) setHistoryError('No se pudo cargar la actividad. El proveedor RPC puede limitar las consultas de eventos.')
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
                if (!goalName.trim()) throw new Error('Introduce un nombre para la meta.')
                args = [goalName.trim(), parseAmount(goalTarget)]
            } else if (operation === 'addEtherToGoal' || operation === 'withdrawEtherFromGoal') {
                args = [parseAmount(goalAmount)]
            } else if (operation === 'modifyMaxBalance') {
                args = [parseAmount(newLimit, true)]
            } else if (operation === 'transferOwnership') {
                if (!ethers.isAddress(newOwner.trim()) || newOwner.trim().toLowerCase() === ethers.ZeroAddress.toLowerCase()) {
                    throw new Error('Introduce una dirección de propietario válida distinta de cero.')
                }
                args = [ethers.getAddress(newOwner.trim())]
                if (!window.confirm(`¿Transferir la propiedad a ${args[0]}? Perderás el control de administrador.`)) return
            } else if (operation === 'renounceOwnership') {
                if (!window.confirm('¿Renunciar a la propiedad? Es irreversible y nadie podrá modificar el límite.')) return
            } else if (operation === 'cancelGoal') {
                if (!window.confirm('¿Cancelar la meta? Su saldo volverá al saldo disponible.')) return
            } else {
                throw new Error('Operación no reconocida.')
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
                throw new Error('La cuenta o la red han cambiado. Comprueba MetaMask y vuelve a intentarlo.')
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
                throw new Error('No se confirmó correctamente la transacción.')
            }

            setTransaction({ status: 'success', operation, hash: receipt.hash })
            setAmount('')
            setGoalName('')
            setGoalTarget('')
            setGoalAmount('')
            setNewLimit('')
            setNewOwner('')
            setRefresh((current) => current + 1)
        } catch (err) {
            console.error('Error en la transacción:', err)
            if (err.code === 'TRANSACTION_REPLACED' && !err.cancelled && err.receipt?.status === 1) {
                setTransaction({ status: 'success', operation, hash: err.receipt.hash })
                setAmount('')
                setRefresh((current) => current + 1)
            } else {
                setTransaction({ status: 'error', operation, hash })
                if (err.code === 'ACTION_REJECTED' || err.code === 4001 || err.cancelled) {
                    setError('La operación se ha rechazado o cancelado en la wallet.')
                } else if (hash) {
                    setError('No se pudo confirmar el resultado. Consulta la transacción en Etherscan antes de reintentar.')
                } else {
                    setError(err.reason || err.message || 'No se pudo enviar la transacción.')
                }
            }
        }
    }

    return (
        <div className="app-shell">
            <header className="topbar">
                <a className="brand" href="/" aria-label="VaultLine, inicio">
                    <span className="brand-mark" aria-hidden="true">V</span>
                    <span>vaultline<span className="brand-dot">.</span></span>
                </a>
                <span className="network-badge"><span /> Ethereum Sepolia</span>
            </header>

            <main className="dashboard">
                <section className="intro">
                    <span className="eyebrow"><span /> TU ESPACIO DE AHORRO ONCHAIN</span>
                    <h1>Un lugar para<br /><span>hacer crecer tus planes.</span></h1>
                    <p>Tu wallet, tus objetivos. Gestiona tus fondos de prueba en Sepolia de forma sencilla.</p>
                </section>

                <div className="dashboard-grid">
                    <section className="balance-card" aria-labelledby="balance-title">
                        <div className="card-top">
                            <span className="card-label" id="balance-title">TU BALANCE EN VAULTLINE</span>
                            <span className="card-icon" aria-hidden="true">↗</span>
                        </div>
                        <div className="balance-value" aria-live="polite">
                            {!account || !isSepolia ? '—' : loading ? '...' : balance || '—'}
                            <span> SepETH</span>
                        </div>
                        <p className="balance-caption">
                            {account && isSepolia ? 'Disponible para retirar o guardar en una meta.' : 'Conecta tu wallet para consultar tu saldo.'}
                        </p>
                        {account && isSepolia && maxBalance !== '' && (
                            <p className="balance-caption">Límite total por usuario: {maxBalance} SepETH</p>
                        )}
                        <div className="card-divider" />
                        <div className="wallet-info">
                            <span>WALLET</span>
                            <strong>{account ? `${account.slice(0, 6)}...${account.slice(-4)}` : 'Sin conectar'}</strong>
                        </div>
                        
                    </section>

                    <section className="action-card" aria-labelledby="action-title">
                        <span className="section-tag">TU BÓVEDA</span>
                        <h2 id="action-title">Mueve tus fondos</h2>
                        <p className="action-description">Deposita o retira SepETH cuando lo necesites.</p>

                        {!account ? (
                            <div className="connect-prompt">
                                <span className="prompt-icon" aria-hidden="true">◈</span>
                                <p>Conecta tu wallet para empezar a usar VaultLine.</p>
                                <button className="button button-primary" type="button" onClick={connectWallet}>
                                    Conectar MetaMask <span aria-hidden="true">↗</span>
                                </button>
                            </div>
                        ) : !isSepolia ? (
                            <div className="connect-prompt">
                                <p>Selecciona Ethereum Sepolia en MetaMask para continuar.</p>
                                <button className="button button-primary" type="button" onClick={connectWallet}>
                                    Cambiar a Sepolia
                                </button>
                            </div>
                        ) : (
                            <div className="transaction-form">
                                <label htmlFor="amount">Cantidad</label>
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
                                <p className="field-hint">Utiliza un punto para los decimales.</p>
                                <div className="actions">
                                    <button className="button button-primary" type="button" disabled={isPending} onClick={() => submitTransaction('deposit')}>
                                        Depositar <span aria-hidden="true">↗</span>
                                    </button>
                                    <button className="button button-secondary" type="button" disabled={isPending} onClick={() => submitTransaction('withdraw')}>
                                        Retirar <span aria-hidden="true">↗</span>
                                    </button>
                                </div>
                                <p className="gas-note">Necesitarás SepETH en tu wallet para pagar el gas.</p>
                            </div>
                        )}
                    </section>
                </div>

                {account && isSepolia && (
                    <>
                        <div className="dashboard-grid extra-grid">
                            <section className="action-card details-card" aria-labelledby="goal-title">
                                <span className="section-tag">TU OBJETIVO</span>
                                <h2 id="goal-title">Meta de ahorro</h2>
                                {loading ? <p className="action-description">Consultando meta...</p> : !goal ? (
                                    <p className="action-description">No se pudo cargar la meta.</p>
                                ) : goal.isActive ? (
                                    <>
                                        <p className="goal-name">{goal.name}</p>
                                        <p className="action-description">
                                            Ahorrado: <strong>{ethers.formatEther(goal.savedAmount)} SepETH</strong> de {ethers.formatEther(goal.targetAmount)} SepETH
                                        </p>
                                        <p className="field-hint">El objetivo es una referencia; puedes superarlo.</p>
                                        <div className="transaction-form">
                                            <label htmlFor="goal-amount">Cantidad para la meta (SepETH)</label>
                                            <div className="amount-field">
                                                <input id="goal-amount" type="text" inputMode="decimal" placeholder="0.00" value={goalAmount} onChange={(event) => setGoalAmount(event.target.value)} disabled={isPending} />
                                            </div>
                                            <div className="actions form-actions">
                                                <button className="button button-primary" type="button" disabled={isPending} onClick={() => submitTransaction('addEtherToGoal')}>Ahorrar</button>
                                                <button className="button button-secondary" type="button" disabled={isPending} onClick={() => submitTransaction('withdrawEtherFromGoal')}>Sacar de la meta</button>
                                            </div>
                                            <p className="field-hint">Estos movimientos son internos; no envían fondos a tu wallet.</p>
                                            <button className="button button-secondary" type="button" disabled={isPending} onClick={() => submitTransaction('cancelGoal')}>Cancelar meta</button>
                                        </div>
                                    </>
                                ) : (
                                    <div className="transaction-form">
                                        <p className="action-description">Crea una meta para reservar parte de tu saldo disponible.</p>
                                        <label htmlFor="goal-name">Nombre</label>
                                        <div className="amount-field">
                                            <input id="goal-name" type="text" placeholder="Ej. Mi viaje" value={goalName} onChange={(event) => setGoalName(event.target.value)} disabled={isPending} />
                                        </div>
                                        <label className="form-label" htmlFor="goal-target">Objetivo (SepETH)</label>
                                        <div className="amount-field">
                                            <input id="goal-target" type="text" inputMode="decimal" placeholder="0.00" value={goalTarget} onChange={(event) => setGoalTarget(event.target.value)} disabled={isPending} />
                                        </div>
                                        <p className="field-hint">El objetivo es informativo y se puede superar.</p>
                                        <button className="button button-primary" type="button" disabled={isPending} onClick={() => submitTransaction('createGoal')}>Crear meta</button>
                                    </div>
                                )}
                            </section>

                            {isOwner && (
                                <section className="action-card details-card" aria-labelledby="admin-title">
                                    <span className="section-tag">CONFIGURACIÓN</span>
                                    <h2 id="admin-title">Administración</h2>
                                    <p className="action-description">Propietario: <span className="address-text">{owner}</span></p>
                                    <div className="transaction-form">
                                        <label htmlFor="new-limit">Nuevo límite por usuario (SepETH)</label>
                                        <div className="amount-field">
                                            <input id="new-limit" type="text" inputMode="decimal" placeholder="0.00" value={newLimit} onChange={(event) => setNewLimit(event.target.value)} disabled={isPending} />
                                        </div>
                                        <p className="field-hint">Se aplica a la suma del saldo disponible y la meta. Puede ser cero.</p>
                                        <button className="button button-secondary" type="button" disabled={isPending} onClick={() => submitTransaction('modifyMaxBalance')}>Cambiar límite</button>
                                        <label className="form-label" htmlFor="new-owner">Nuevo propietario</label>
                                        <div className="amount-field">
                                            <input id="new-owner" type="text" placeholder="0x..." value={newOwner} onChange={(event) => setNewOwner(event.target.value)} disabled={isPending} />
                                        </div>
                                        <div className="actions form-actions">
                                            <button className="button button-secondary" type="button" disabled={isPending} onClick={() => submitTransaction('transferOwnership')}>Transferir propiedad</button>
                                            <button className="button button-danger" type="button" disabled={isPending} onClick={() => submitTransaction('renounceOwnership')}>Renunciar</button>
                                        </div>
                                        <p className="field-hint">Renunciar es irreversible: nadie podrá cambiar el límite.</p>
                                    </div>
                                </section>
                            )}
                        </div>

                        <section className="action-card history-card" aria-labelledby="history-title">
                            <div className="history-heading">
                                <div>
                                    <span className="section-tag">ACTIVIDAD ONCHAIN</span>
                                    <h2 id="history-title">Actividad reciente</h2>
                                </div>
                                <button className="button button-secondary" type="button" disabled={historyLoading} onClick={() => setRefresh((current) => current + 1)}>Actualizar</button>
                            </div>
                            <p className="action-description">
                                Tus operaciones y los cambios globales del contrato. {historyRange
                                    ? `Bloques ${historyRange.from}–${historyRange.to} (hasta los últimos ${HISTORY_BLOCKS}).`
                                    : `Se consultan hasta los últimos ${HISTORY_BLOCKS} bloques.`}
                            </p>
                            {historyLoading ? <p className="field-hint">Consultando eventos...</p> : historyError ? (
                                <p className="error-message" role="alert">{historyError}</p>
                            ) : events.length === 0 ? (
                                <p className="field-hint">No hay eventos en este intervalo.</p>
                            ) : (
                                <ul className="event-list">
                                    {events.map(({ log, event }) => (
                                        <li key={`${log.transactionHash}-${log.index}`}>
                                            <div>
                                                <strong>{EVENT_LABELS[event.name]}</strong>
                                                <span>
                                                    {event.args.name_ !== undefined && `Meta: ${event.args.name_} · `}
                                                    {event.args.amount_ !== undefined && `${event.name === 'GoalCreated' ? 'Objetivo: ' : ''}${ethers.formatEther(event.args.amount_)} SepETH · `}
                                                    {event.args.newMaxBalance_ !== undefined && `Nuevo límite: ${ethers.formatEther(event.args.newMaxBalance_)} SepETH · `}
                                                    {event.name === 'OwnershipTransferred' && `${event.args.previousOwner} → ${event.args.newOwner} · `}
                                                    Bloque {log.blockNumber}
                                                </span>
                                            </div>
                                            <a href={`https://sepolia.etherscan.io/tx/${log.transactionHash}`} target="_blank" rel="noreferrer">Ver transacción ↗</a>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    </>
                )}

                <div className="info-strip">
                    <span className="info-icon" aria-hidden="true">✦</span>
                    <p><strong>Un pequeño paso hacia tus metas.</strong> Tu saldo en VaultLine es distinto al saldo de tu wallet.</p>
                </div>
                {(transaction || error) && (
                    <div className="status-panel">
                        {transaction && (
                            <div className={`transaction-status transaction-status--${transaction.status}`} role="status">
                                {transaction.status === 'signing' && 'Confirma la operación en MetaMask.'}
                                {transaction.status === 'pending' && 'Transacción enviada. Esperando confirmación...'}
                                {transaction.status === 'success' && 'Transacción confirmada.'}
                                {transaction.status === 'error' && (transaction.hash
                                    ? 'No se pudo confirmar el resultado.'
                                    : 'La operación no se ha enviado.')}
                                {transaction.hash && (
                                    <a href={`https://sepolia.etherscan.io/tx/${transaction.hash}`} target="_blank" rel="noreferrer">
                                        Ver en Etherscan ↗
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
                <a href={`https://sepolia.etherscan.io/address/${CONTRACT_ADDRESS}`} target="_blank" rel="noreferrer">Ver contrato ↗</a>
            </footer>
        </div>
    )
}

export default App
