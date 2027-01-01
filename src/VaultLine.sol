// SPDX-License-Identifier: MIT

pragma solidity 0.8.33;

import "../lib/openzeppelin-contracts/contracts/access/Ownable.sol";

/// @title VaultLine
/// @notice Tracks Ether balances and one optional savings goal per address.
contract VaultLine is Ownable {
    // Variables
    /// @notice A savings goal funded from its owner's available balance.
    /// @param name Human-readable goal name.
    /// @param targetAmount Informational savings target in wei; it is not an enforced cap.
    /// @param savedAmount Amount allocated to the goal in wei.
    /// @param isActive Whether the goal is active.
    /// @param unlockTime Earliest block timestamp at which funds can be moved out of the goal.
    struct Goal {
        string name;
        uint256 targetAmount;
        uint256 savedAmount;
        bool isActive;
        uint256 unlockTime;
    }

    /// @notice Maximum combined available and goal balance per address, in wei.
    uint256 public maxBalance;

    /// @notice Available balance, in wei, that each address can withdraw or allocate to a goal.
    mapping(address => uint256) public userBalance;
    /// @dev The goal belonging to each address; private storage is not confidential.
    mapping(address => Goal) private userGoal;

    // Events
    /// @notice Emitted when an address deposits Ether into its available balance.
    /// @param user_ Address credited by the deposit.
    /// @param amount_ Amount deposited in wei.
    event EtherDeposited(address indexed user_, uint256 amount_);

    /// @notice Emitted after Ether is sent to a withdrawing address.
    /// @param user_ Address that withdrew Ether.
    /// @param amount_ Amount withdrawn in wei.
    event EtherWithdrawn(address indexed user_, uint256 amount_);

    /// @notice Emitted when the owner changes the per-address maximum.
    /// @param newMaxBalance_ New maximum in wei.
    event MaxBalanceModified(uint256 newMaxBalance_);

    /// @notice Emitted when an address creates a goal.
    /// @param user_ Address that created the goal.
    /// @param name_ Name of the goal.
    /// @param amount_ Informational target in wei.
    /// @param unlockTime_ Earliest timestamp at which the goal can be withdrawn from or canceled.
    event GoalCreated(address indexed user_, string name_, uint256 amount_, uint256 unlockTime_);

    /// @notice Emitted when an address allocates available balance to its goal.
    /// @param user_ Address that owns the goal.
    /// @param name_ Name of the goal.
    /// @param amount_ Amount allocated in wei.
    event GoalDeposited(address indexed user_, string name_, uint256 amount_);

    /// @notice Emitted when an address moves goal funds back to available balance.
    /// @param user_ Address that owns the goal.
    /// @param name_ Name of the goal.
    /// @param amount_ Amount moved in wei.
    event GoalWithdrawn(address indexed user_, string name_, uint256 amount_);

    /// @notice Emitted when an address cancels its goal.
    /// @param user_ Address that owned the goal.
    /// @param name_ Name of the canceled goal.
    event GoalCanceled(address indexed user_, string name_);

    // Modifiers
    /// @dev Requires the caller's available balance, goal balance, and incoming value not to exceed the limit.
    modifier maxBalanceNotExceeded() {
        require(
            userBalance[msg.sender] + userGoal[msg.sender].savedAmount + msg.value <= maxBalance, "Max balance reached"
        );
        _;
    }

    /// @notice Initializes the per-address maximum and contract owner.
    /// @param maxBalance_ Initial maximum combined balance per address in wei.
    /// @param admin_ Initial owner address.
    constructor(uint256 maxBalance_, address admin_) Ownable(admin_) {
        maxBalance = maxBalance_;
    }

    /// @notice Deposits Ether into the caller's available balance.
    /// @dev Reverts if the combined balance and deposit exceed the maximum.
    function depositEther() external payable maxBalanceNotExceeded {
        require(msg.value > 0, "Amount must be positive");
        userBalance[msg.sender] += msg.value;
        emit EtherDeposited(msg.sender, msg.value);
    }

    /// @notice Withdraws Ether from the caller's available balance to the caller.
    /// @dev Updates the balance before the external call and reverts if the call fails.
    /// @param amount_ Amount to withdraw in wei.
    function withdrawEther(uint256 amount_) external {
        require(amount_ > 0, "Amount must be positive");
        require(amount_ <= userBalance[msg.sender], "Not enough ether");
        userBalance[msg.sender] -= amount_;
        (bool success,) = msg.sender.call{value: amount_}("");
        require(success, "Transfer failed");

        emit EtherWithdrawn(msg.sender, amount_);
    }

    /// @notice Changes the per-address maximum; only the owner may call this function.
    /// @dev Existing balances are not reduced if the maximum is lowered.
    /// @param newMaxBalance_ New maximum combined balance per address in wei.
    function modifyMaxBalance(uint256 newMaxBalance_) external onlyOwner {
        maxBalance = newMaxBalance_;

        emit MaxBalanceModified(newMaxBalance_);
    }

    /// @notice Creates a goal for the caller, who must not already have an active goal.
    /// @dev The target is informational and does not limit the amount that can be saved.
    /// @param name_ Nonempty goal name.
    /// @param targetAmount_ Positive target amount in wei.
    /// @param unlockTime_ Future timestamp after which savings can be withdrawn or the goal canceled.
    function createGoal(string memory name_, uint256 targetAmount_, uint256 unlockTime_) external {
        require(bytes(name_).length > 0, "Goal must have a name");
        require(targetAmount_ > 0, "Target amount must be positive");
        require(unlockTime_ > block.timestamp, "Unlock time must be in the future");
        require(userGoal[msg.sender].isActive != true, "Goal exists");

        userGoal[msg.sender] = Goal(name_, targetAmount_, 0, true, unlockTime_);

        emit GoalCreated(msg.sender, name_, targetAmount_, unlockTime_);
    }

    /// @notice Returns the goal associated with an address.
    /// @param user_ Address whose goal is requested.
    /// @return The address's goal, or its default values when no goal is active.
    function getGoal(address user_) external view returns (Goal memory) {
        return userGoal[user_];
    }

    /// @notice Allocates part of the caller's available balance to their active goal.
    /// @dev This is an internal accounting movement and does not accept additional Ether.
    /// @param amount_ Positive amount to allocate in wei.
    function addEtherToGoal(uint256 amount_) external {
        require(userGoal[msg.sender].isActive, "Goal is not active");
        require(amount_ > 0, "Amount must be positive");
        require(amount_ <= userBalance[msg.sender], "Cannot save more than balance");

        userBalance[msg.sender] -= amount_;
        userGoal[msg.sender].savedAmount += amount_;

        emit GoalDeposited(msg.sender, userGoal[msg.sender].name, amount_);
    }

    /// @notice Moves funds from the caller's active goal to their available balance.
    /// @dev Ether is not sent to the caller until a separate withdrawal is made.
    /// @param amount_ Positive amount to move in wei.
    function withdrawEtherFromGoal(uint256 amount_) external {
        require(userGoal[msg.sender].isActive, "Goal is not active");
        require(block.timestamp >= userGoal[msg.sender].unlockTime, "Goal is locked");
        require(amount_ > 0, "Amount must be positive");
        require(amount_ <= userGoal[msg.sender].savedAmount, "Not enough saved amount");

        userGoal[msg.sender].savedAmount -= amount_;
        userBalance[msg.sender] += amount_;

        emit GoalWithdrawn(msg.sender, userGoal[msg.sender].name, amount_);
    }

    /// @notice Cancels the caller's active goal and returns its saved amount to available balance.
    function cancelGoal() external {
        require(userGoal[msg.sender].isActive, "Goal is not active");
        require(block.timestamp >= userGoal[msg.sender].unlockTime, "Goal is locked");

        uint256 savedAmount = userGoal[msg.sender].savedAmount;
        userBalance[msg.sender] += savedAmount;
        string memory name = userGoal[msg.sender].name;

        delete userGoal[msg.sender];

        emit GoalCanceled(msg.sender, name);
    }
}
