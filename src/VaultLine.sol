// SPDX-License-Identifier: MIT

pragma solidity 0.8.38;

import "../lib/openzeppelin-contracts/contracts/access/Ownable.sol";

contract VaultLine is Ownable {

    uint256 public maxBalance;


    
    constructor(uint256 maxBalance_, address admin_) Ownable(admin_) {
        maxBalance = maxBalance_;
    }

}