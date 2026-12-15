// SPDX-License-Identifier: MIT

pragma solidity 0.8.38;

import "../lib/openzeppelin-contracts/contracts/access/Ownable.sol";

contract VaultLine is Ownable {

    // Variables
    uint256 public maxBalance;

    mapping(address => uint256) public userBalance;
    
    // Events
    event EtherDeposited(address user_, uint256 amount_);

    event EtherWithdrawn(address user_, uint256 amount_);

    event MaxBalanceModified(uint256 newMaxBalance_);


    // Modifiers
    modifier maxBalanceNotExceeded() {
        require(userBalance[msg.sender] + msg.value <= maxBalance, "Max balance reached");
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

    function setMaxBalance(uint256 newMaxBalance_) external onlyOwner {
        maxBalance = newMaxBalance_;

        emit MaxBalanceModified(newMaxBalance_);
    }




}