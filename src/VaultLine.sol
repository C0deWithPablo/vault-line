// SPDX-License-Identifier: MIT

pragma solidity 0.8.33;

import "../lib/openzeppelin-contracts/contracts/access/Ownable.sol";

contract VaultLine is Ownable {
    // Variables
    struct Goal {
        string name;
        uint256 targetAmount;
        uint256 savedAmount;
        bool isActive;
    }

    uint256 public maxBalance;

    mapping(address => uint256) public userBalance;
    mapping(address => Goal) private userGoal;

    // Events
    event EtherDeposited(address user_, uint256 amount_);

    event EtherWithdrawn(address user_, uint256 amount_);

    event MaxBalanceModified(uint256 newMaxBalance_);

    event GoalCreated(address user_, string name_, uint256 amount_);

    event GoalDeposited(address user_, string name_, uint256 amount_);

    event GoalWithdrawn(address user_, string name_, uint256 amount_);

    event GoalCanceled(address user_, string name_);

    // Modifiers
    modifier maxBalanceNotExceeded() {
        require(
            userBalance[msg.sender] + userGoal[msg.sender].savedAmount + msg.value <= maxBalance, "Max balance reached"
        );
        _;
    }

    constructor(uint256 maxBalance_, address admin_) Ownable(admin_) {
        maxBalance = maxBalance_;
    }

    function depositEther() external payable maxBalanceNotExceeded {
        userBalance[msg.sender] += msg.value;
        emit EtherDeposited(msg.sender, msg.value);
    }

    function withdrawEther(uint256 amount_) external {
        require(amount_ <= userBalance[msg.sender], "Not enough ether");
        userBalance[msg.sender] -= amount_;
        (bool success,) = msg.sender.call{value: amount_}("");
        require(success, "Transfer failed");

        emit EtherWithdrawn(msg.sender, amount_);
    }

    function modifyMaxBalance(uint256 newMaxBalance_) external onlyOwner {
        maxBalance = newMaxBalance_;

        emit MaxBalanceModified(newMaxBalance_);
    }

    function createGoal(string memory name_, uint256 targetAmount_) external {
        require(bytes(name_).length > 0, "Goal must have a name");
        require(targetAmount_ > 0, "Target amount must be positive");
        require(userGoal[msg.sender].isActive != true, "Goal exists");

        userGoal[msg.sender] = Goal(name_, targetAmount_, 0, true);

        emit GoalCreated(msg.sender, name_, targetAmount_);
    }

    function getGoal() external view returns (Goal memory) {
        return userGoal[msg.sender];
    }

    function addEtherToGoal(uint256 amount_) external {
        require(userGoal[msg.sender].isActive, "Goal is not active");
        require(amount_ > 0, "Amount must be positive");
        require(amount_ <= userBalance[msg.sender], "Cannot save more than balance");

        userBalance[msg.sender] -= amount_;
        userGoal[msg.sender].savedAmount += amount_;

        emit GoalDeposited(msg.sender, userGoal[msg.sender].name, amount_);
    }

    function withdrawEtherFromGoal(uint256 amount_) external {
        require(userGoal[msg.sender].isActive, "Goal is not active");
        require(amount_ > 0, "Amount must be positive");
        require(amount_ <= userGoal[msg.sender].savedAmount, "Not enough saved amount");

        userGoal[msg.sender].savedAmount -= amount_;
        userBalance[msg.sender] += amount_;

        emit GoalWithdrawn(msg.sender, userGoal[msg.sender].name, amount_);
    }

    function cancelGoal() external {
        require(userGoal[msg.sender].isActive, "Goal is not active");

        uint256 savedAmount = userGoal[msg.sender].savedAmount;
        userBalance[msg.sender] += savedAmount;
        string memory name = userGoal[msg.sender].name;

        delete userGoal[msg.sender];

        emit GoalCanceled(msg.sender, name);
    }
}
